import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { MCP_SETTINGS } from "../constants/mcp-server.constants";
import { ContextService } from "../context/context.service";
import { AuditLog } from "../database/entities/audit-log.entity";
import { ProtoCategory } from "../database/entities/proto-category.entity";
import { PRIORITY_CATEGORY_SOURCE } from "../emails/category-precedence.helper";
import { ProtoCategoriesService } from "../proto-categories/proto-categories.service";
import { McpCallContext } from "./mcp-server.types";
import { filterCategories, recordSettingsAudit } from "./mcp-settings-views";
import {
  McpToolInputError,
  optionalBoolean,
  requiredId,
  ToolArgs,
} from "./mcp-tool-args";

const { AUDIT_ACTIONS, AUDIT_TARGET_TYPES } = MCP_SETTINGS;

const SUGGESTED_CATEGORY_ID_ARG = "suggestedCategoryId";

function toSuggestedCategoryView(suggestion: ProtoCategory) {
  return {
    suggestedCategoryId: suggestion.id,
    name: suggestion.name,
    description: suggestion.description,
    emailCount: suggestion.emailCount,
    createdAt: suggestion.createdAt,
    creationReasoning: suggestion.creationReasoning,
  };
}

/**
 * The MCP tools for suggested ("proto") categories: the ones BearlyMail has
 * proposed for mail that fit no existing category, whose mail stays in Other
 * until they're promoted. Promotion and deletion go through the same
 * ProtoCategoriesService calls as the app's "Convert to category" and delete.
 */
@Injectable()
export class McpSuggestedCategoryToolsService {
  constructor(
    private readonly protoCategoriesService: ProtoCategoriesService,
    private readonly contextService: ContextService,
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
  ) {}

  async listSuggestedCategories(context: McpCallContext) {
    const { userId } = context.principal;
    const [suggestions, promotionThreshold] = await Promise.all([
      this.protoCategoriesService.findActiveByUser(userId),
      this.protoCategoriesService.getPromotionThreshold(userId),
    ]);
    return {
      count: suggestions.length,
      promotionThreshold,
      suggestedCategories: suggestions.map(toSuggestedCategoryView),
    };
  }

  async promoteSuggestedCategory(context: McpCallContext, args: ToolArgs) {
    const { userId } = context.principal;
    const suggestion = await this.findSuggestion(userId, args);
    const categoryIdsBefore = new Set(
      filterCategories(await this.contextService.getUserContext(userId)).map(
        (category) => category.categoryId,
      ),
    );

    // Same precedence as the app's manual "Convert to category": it moves the
    // automatically filed "Other" mail the suggestion grouped, and leaves
    // categories set by the user or a rule alone.
    const promoted = await this.protoCategoriesService.promoteToCategory(
      suggestion,
      PRIORITY_CATEGORY_SOURCE,
    );
    const result = {
      promoted: toSuggestedCategoryView(suggestion),
      categoryId: promoted.promotedCategoryId,
      foldedIntoExistingCategory:
        promoted.promotedCategoryId !== null &&
        categoryIdsBefore.has(promoted.promotedCategoryId),
    };
    await recordSettingsAudit(this.auditLogRepository, context, {
      action: AUDIT_ACTIONS.SUGGESTED_CATEGORY_PROMOTED,
      targetType: AUDIT_TARGET_TYPES.SUGGESTED_CATEGORY,
      targetId: suggestion.id,
      details: result,
    });
    return result;
  }

  async deleteSuggestedCategory(context: McpCallContext, args: ToolArgs) {
    const { userId } = context.principal;
    const dryRun = optionalBoolean(args, "dryRun") ?? false;
    const suggestion = toSuggestedCategoryView(
      await this.findSuggestion(userId, args),
    );
    if (dryRun) {
      return { dryRun: true, wouldDelete: suggestion };
    }

    await this.protoCategoriesService.deleteProtoCategory(
      userId,
      suggestion.suggestedCategoryId,
    );
    await recordSettingsAudit(this.auditLogRepository, context, {
      action: AUDIT_ACTIONS.SUGGESTED_CATEGORY_DELETED,
      targetType: AUDIT_TARGET_TYPES.SUGGESTED_CATEGORY,
      targetId: suggestion.suggestedCategoryId,
      details: { before: suggestion },
    });
    return { dryRun: false, deleted: suggestion };
  }

  private async findSuggestion(
    userId: string,
    args: ToolArgs,
  ): Promise<ProtoCategory> {
    const suggestedCategoryId = requiredId(args, SUGGESTED_CATEGORY_ID_ARG);
    const suggestion = await this.protoCategoriesService.findActiveById(
      userId,
      suggestedCategoryId,
    );
    if (!suggestion) {
      throw new McpToolInputError(
        `No suggested category found with id ${suggestedCategoryId} (it may already be promoted or deleted). list_suggested_categories returns the current ones.`,
      );
    }
    return suggestion;
  }
}
