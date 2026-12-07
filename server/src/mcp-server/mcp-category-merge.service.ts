import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager, In, Repository } from "typeorm";

import { CategoryRulesService } from "../category-rules/category-rules.service";
import type { CategoryRuleDto } from "../category-rules/category-rules.types";
import { MCP_SETTINGS } from "../constants/mcp-server.constants";
import { MILLISECONDS } from "../constants/time-constants";
import { CategoryConsolidationService } from "../context/category-consolidation.service";
import {
  addCategoryMergeCounts,
  CategoryMergeCounts,
  CategoryMergeTarget,
  EMPTY_CATEGORY_MERGE_COUNTS,
  mergeAlternateNames,
} from "../context/category-merge.helper";
import { ContextService } from "../context/context.service";
import { AuditLog } from "../database/entities/audit-log.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import { UserContext } from "../database/entities/user-context.entity";
import { McpCallContext } from "./mcp-server.types";
import {
  filterCategories,
  findCategory,
  indexCategories,
  McpCategory,
  recordSettingsAudit,
  toRuleView,
} from "./mcp-settings-views";
import {
  McpToolInputError,
  optionalBoolean,
  requiredDistinctIdList,
  requiredId,
  ToolArgs,
} from "./mcp-tool-args";

const { AUDIT_ACTIONS, AUDIT_TARGET_TYPES } = MCP_SETTINGS;

const MERGE_NOTE =
  "Each source's threads, rules (enabled or not), deleted-rule memory and workflow conditions move to the target, the sources are deleted, and their names become alternate names of the target so mail the AI still files under an old name lands in the target.";

interface MergeRequest {
  sources: McpCategory[];
  target: McpCategory;
  dryRun: boolean;
}

interface ThreadCounts {
  total: number;
  recent: number;
}

interface ThreadCountRow {
  categoryId: string;
  total: string;
  recent: string;
}

function toMergeTarget(category: McpCategory): CategoryMergeTarget {
  return { contextId: category.categoryId, name: category.name };
}

function rulesOf(rules: CategoryRuleDto[], categoryIds: string[]) {
  return rules.filter(
    (rule) => rule.categoryId !== null && categoryIds.includes(rule.categoryId),
  );
}

function recentThreadCutoff(): Date {
  return new Date(
    Date.now() - MCP_SETTINGS.MERGE_RECENT_THREAD_DAYS * MILLISECONDS.DAY,
  );
}

/**
 * The merge_categories MCP tool: folds duplicate categories into one survivor
 * with the same re-pointing "Consolidate categories" uses
 * ({@link CategoryConsolidationService.mergeCategoryInto}), but for categories
 * the user picked, all in one transaction, and audited like every MCP change.
 */
@Injectable()
export class McpCategoryMergeService {
  constructor(
    private readonly contextService: ContextService,
    private readonly categoryRulesService: CategoryRulesService,
    private readonly consolidationService: CategoryConsolidationService,
    private readonly dataSource: DataSource,
  ) {}

  async mergeCategories(context: McpCallContext, args: ToolArgs) {
    const request = await this.readMergeRequest(context.principal.userId, args);
    if (request.dryRun) {
      return {
        dryRun: true,
        wouldMerge: await this.previewMerge(context.principal.userId, request),
      };
    }
    return { dryRun: false, merged: await this.applyMerge(context, request) };
  }

  private async readMergeRequest(
    userId: string,
    args: ToolArgs,
  ): Promise<MergeRequest> {
    const sourceIds = requiredDistinctIdList(
      args,
      "sourceCategoryIds",
      MCP_SETTINGS.MAX_MERGE_SOURCE_CATEGORIES,
    );
    const targetId = requiredId(args, "targetCategoryId");
    const dryRun = optionalBoolean(args, "dryRun") ?? false;
    if (sourceIds.includes(targetId)) {
      throw new McpToolInputError(
        "`targetCategoryId` is also listed in `sourceCategoryIds`; a category can't be merged into itself",
      );
    }
    const categories = filterCategories(
      await this.contextService.getUserContext(userId),
    );
    return {
      sources: sourceIds.map((id) => findCategory(categories, id)),
      target: findCategory(categories, targetId),
      dryRun,
    };
  }

  private async previewMerge(userId: string, request: MergeRequest) {
    const { sources, target } = request;
    const sourceIds = sources.map((source) => source.categoryId);
    const [rules, threadCounts, alternateNames] = await Promise.all([
      this.categoryRulesService.listRules(userId),
      this.countThreads(userId, sourceIds),
      this.loadAlternateNames(this.dataSource.getRepository(UserContext), {
        userId,
        categoryIds: [target.categoryId, ...sourceIds],
      }),
    ]);
    const byId = indexCategories([target, ...sources]);
    const sourceViews = sources.map((source) => {
      const counts = threadCounts.get(source.categoryId);
      return {
        categoryId: source.categoryId,
        name: source.name,
        threadCount: counts?.total ?? 0,
        recentThreadCount: counts?.recent ?? 0,
        rulesThatWouldMove: rulesOf(rules, [source.categoryId]).map((rule) =>
          toRuleView(rule, byId),
        ),
      };
    });
    return {
      target: {
        categoryId: target.categoryId,
        name: target.name,
        alternateNamesAfter: this.mergedAlternateNames(request, alternateNames),
      },
      sources: sourceViews,
      recentThreadWindowDays: MCP_SETTINGS.MERGE_RECENT_THREAD_DAYS,
      totals: {
        threads: sourceViews.reduce((sum, view) => sum + view.threadCount, 0),
        recentThreads: sourceViews.reduce(
          (sum, view) => sum + view.recentThreadCount,
          0,
        ),
        rules: sourceViews.reduce(
          (sum, view) => sum + view.rulesThatWouldMove.length,
          0,
        ),
      },
      note: MERGE_NOTE,
    };
  }

  private async applyMerge(context: McpCallContext, request: MergeRequest) {
    const { userId } = context.principal;
    const { sources, target } = request;
    const sourceIds = sources.map((source) => source.categoryId);
    const movedRuleIds = rulesOf(
      await this.categoryRulesService.listRules(userId),
      sourceIds,
    ).map((rule) => rule.id);

    return this.dataSource.transaction(async (manager) => {
      const contexts = manager.getRepository(UserContext);
      const alternateNamesBefore = await this.loadTargetAlternateNames(
        contexts,
        userId,
        target,
      );
      const counts = await this.mergeEachSource(userId, request, manager);
      const alternateNamesAfter = await this.loadTargetAlternateNames(
        contexts,
        userId,
        target,
      );
      await recordSettingsAudit(manager.getRepository(AuditLog), context, {
        action: AUDIT_ACTIONS.CATEGORY_MERGED,
        targetType: AUDIT_TARGET_TYPES.CATEGORY,
        targetId: target.categoryId,
        details: {
          before: {
            target,
            sources,
            targetAlternateNames: alternateNamesBefore,
          },
          after: { target, targetAlternateNames: alternateNamesAfter },
          ruleIds: movedRuleIds,
          counts,
        },
      });
      return {
        target: { ...target, alternateNames: alternateNamesAfter },
        sources: sources.map(({ categoryId, name }) => ({ categoryId, name })),
        ...counts,
      };
    });
  }

  /** One source at a time, so each sees the target's alternate names so far. */
  private async mergeEachSource(
    userId: string,
    { sources, target }: MergeRequest,
    manager: EntityManager,
  ): Promise<CategoryMergeCounts> {
    let totals = EMPTY_CATEGORY_MERGE_COUNTS;
    for (const source of sources) {
      const counts = await this.consolidationService.mergeCategoryInto(
        userId,
        toMergeTarget(source),
        toMergeTarget(target),
        manager,
      );
      totals = addCategoryMergeCounts(totals, counts);
    }
    return totals;
  }

  private mergedAlternateNames(
    { sources, target }: MergeRequest,
    alternateNames: ReadonlyMap<string, string[]>,
  ): string[] {
    return mergeAlternateNames(
      {
        name: target.name,
        alternateNames: alternateNames.get(target.categoryId),
      },
      sources.map((source) => ({
        name: source.name,
        alternateNames: alternateNames.get(source.categoryId),
      })),
    );
  }

  private async loadTargetAlternateNames(
    contexts: Repository<UserContext>,
    userId: string,
    target: McpCategory,
  ): Promise<string[]> {
    const byId = await this.loadAlternateNames(contexts, {
      userId,
      categoryIds: [target.categoryId],
    });
    return byId.get(target.categoryId) ?? [];
  }

  /** alternateNames is encrypted JSON, so it's read through the entity transformer. */
  private async loadAlternateNames(
    contexts: Repository<UserContext>,
    { userId, categoryIds }: { userId: string; categoryIds: string[] },
  ): Promise<Map<string, string[]>> {
    const rows = await contexts.find({
      where: { userId, contextId: In(categoryIds) },
      select: { contextId: true, alternateNames: true },
    });
    return new Map(
      rows.map((row) => [row.contextId, row.alternateNames ?? []]),
    );
  }

  /** All-time (archived included) and recent thread counts per category. */
  private async countThreads(
    userId: string,
    categoryIds: string[],
  ): Promise<Map<string, ThreadCounts>> {
    const rows = await this.dataSource
      .getRepository(EmailThread)
      .createQueryBuilder("thread")
      .select("thread.categoryId", "categoryId")
      .addSelect("COUNT(*)", "total")
      .addSelect(
        `COUNT(*) FILTER (WHERE "thread"."createdAt" >= :since)`,
        "recent",
      )
      .where("thread.userId = :userId", { userId })
      .andWhere("thread.categoryId IN (:...categoryIds)", { categoryIds })
      .setParameter("since", recentThreadCutoff())
      .groupBy("thread.categoryId")
      .getRawMany<ThreadCountRow>();
    return new Map(
      rows.map((row) => [
        row.categoryId,
        { total: Number(row.total), recent: Number(row.recent) },
      ]),
    );
  }
}
