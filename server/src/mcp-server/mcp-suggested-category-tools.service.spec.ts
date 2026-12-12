import { Repository } from "typeorm";

import { ContextService } from "../context/context.service";
import { AuditLog } from "../database/entities/audit-log.entity";
import { ProtoCategory } from "../database/entities/proto-category.entity";
import { ContextKey } from "../database/entities/user-context.entity";
import { PRIORITY_CATEGORY_SOURCE } from "../emails/category-precedence.helper";
import { ProtoCategoriesService } from "../proto-categories/proto-categories.service";
import {
  callContext,
  OWNER,
  QA_PASSED_ID,
  SETTINGS_AUDIT,
} from "./__fixtures__/mcp-settings.fixture";
import { McpSuggestedCategoryToolsService } from "./mcp-suggested-category-tools.service";
import { McpToolInputError } from "./mcp-tool-args";

const SUGGESTION_ID = "77777777-7777-4777-8777-777777777777";
const NEW_CATEGORY_ID = "66666666-6666-4666-8666-666666666666";
const CREATED_AT = new Date("2026-12-05T00:00:00Z");

function suggestion(overrides: Partial<ProtoCategory> = {}): ProtoCategory {
  return {
    id: SUGGESTION_ID,
    userId: OWNER,
    name: "🚀 GitHub Release Notifications",
    description: "New releases and tags",
    emailCount: 3,
    isPromoted: false,
    promotedCategoryId: null,
    createdAt: CREATED_AT,
    creationReasoning: "PR categories are for pull requests only",
    ...overrides,
  } as ProtoCategory;
}

const SUGGESTION_VIEW = {
  suggestedCategoryId: SUGGESTION_ID,
  name: "🚀 GitHub Release Notifications",
  description: "New releases and tags",
  emailCount: 3,
  createdAt: CREATED_AT,
  creationReasoning: "PR categories are for pull requests only",
};

describe("McpSuggestedCategoryToolsService", () => {
  let protoCategories: {
    findActiveByUser: jest.Mock;
    getPromotionThreshold: jest.Mock;
    findActiveById: jest.Mock;
    promoteToCategory: jest.Mock;
    deleteProtoCategory: jest.Mock;
  };
  let auditLogs: { create: jest.Mock; save: jest.Mock };
  let service: McpSuggestedCategoryToolsService;

  beforeEach(() => {
    protoCategories = {
      findActiveByUser: jest.fn().mockResolvedValue([suggestion()]),
      getPromotionThreshold: jest.fn().mockResolvedValue(20),
      findActiveById: jest.fn().mockResolvedValue(suggestion()),
      promoteToCategory: jest.fn().mockResolvedValue(
        suggestion({
          isPromoted: true,
          promotedCategoryId: NEW_CATEGORY_ID,
        }),
      ),
      deleteProtoCategory: jest.fn().mockResolvedValue(undefined),
    };
    const contextService = {
      getUserContext: jest.fn().mockResolvedValue([
        {
          contextId: QA_PASSED_ID,
          userId: OWNER,
          contextKey: ContextKey.EMAIL_CATEGORY,
          contextValue: "✅ Github QA passed issues",
        },
      ]),
    };
    auditLogs = {
      create: jest.fn((entry: unknown) => entry),
      save: jest.fn().mockResolvedValue(undefined),
    };
    service = new McpSuggestedCategoryToolsService(
      protoCategories as unknown as ProtoCategoriesService,
      contextService as unknown as ContextService,
      auditLogs as unknown as Repository<AuditLog>,
    );
  });

  it("lists the caller's suggestions with the promotion threshold", async () => {
    const result = await service.listSuggestedCategories(callContext(OWNER));

    expect(protoCategories.findActiveByUser).toHaveBeenCalledWith(OWNER);
    expect(result).toEqual({
      count: 1,
      promotionThreshold: 20,
      suggestedCategories: [SUGGESTION_VIEW],
    });
  });

  describe("promoteSuggestedCategory", () => {
    it("promotes like the app's Convert to category and audits it", async () => {
      const result = await service.promoteSuggestedCategory(
        callContext(OWNER),
        { suggestedCategoryId: SUGGESTION_ID },
      );

      expect(protoCategories.findActiveById).toHaveBeenCalledWith(
        OWNER,
        SUGGESTION_ID,
      );
      expect(protoCategories.promoteToCategory).toHaveBeenCalledWith(
        expect.objectContaining({ id: SUGGESTION_ID }),
        PRIORITY_CATEGORY_SOURCE,
      );
      expect(result).toEqual({
        promoted: SUGGESTION_VIEW,
        categoryId: NEW_CATEGORY_ID,
        foldedIntoExistingCategory: false,
      });
      expect(auditLogs.save).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: OWNER,
          action: SETTINGS_AUDIT.SUGGESTED_CATEGORY_PROMOTED,
          targetId: SUGGESTION_ID,
        }),
      );
    });

    it("reports when the suggestion was folded into a category the user already had", async () => {
      protoCategories.promoteToCategory.mockResolvedValueOnce(
        suggestion({ isPromoted: true, promotedCategoryId: QA_PASSED_ID }),
      );

      const result = await service.promoteSuggestedCategory(
        callContext(OWNER),
        { suggestedCategoryId: SUGGESTION_ID },
      );

      expect(result.categoryId).toBe(QA_PASSED_ID);
      expect(result.foldedIntoExistingCategory).toBe(true);
    });

    it("refuses a suggestion that isn't the caller's or is already promoted", async () => {
      protoCategories.findActiveById.mockResolvedValueOnce(null);

      await expect(
        service.promoteSuggestedCategory(callContext(OWNER), {
          suggestedCategoryId: SUGGESTION_ID,
        }),
      ).rejects.toBeInstanceOf(McpToolInputError);
      expect(protoCategories.promoteToCategory).not.toHaveBeenCalled();
      expect(auditLogs.save).not.toHaveBeenCalled();
    });

    it("rejects an id that isn't a UUID before any lookup", async () => {
      await expect(
        service.promoteSuggestedCategory(callContext(OWNER), {
          suggestedCategoryId: "releases",
        }),
      ).rejects.toBeInstanceOf(McpToolInputError);
      expect(protoCategories.findActiveById).not.toHaveBeenCalled();
    });
  });

  describe("deleteSuggestedCategory", () => {
    it("changes nothing on a dry run", async () => {
      const result = await service.deleteSuggestedCategory(callContext(OWNER), {
        suggestedCategoryId: SUGGESTION_ID,
        dryRun: true,
      });

      expect(result).toEqual({ dryRun: true, wouldDelete: SUGGESTION_VIEW });
      expect(protoCategories.deleteProtoCategory).not.toHaveBeenCalled();
      expect(auditLogs.save).not.toHaveBeenCalled();
    });

    it("deletes the caller's suggestion and audits what was removed", async () => {
      const result = await service.deleteSuggestedCategory(callContext(OWNER), {
        suggestedCategoryId: SUGGESTION_ID,
      });

      expect(protoCategories.deleteProtoCategory).toHaveBeenCalledWith(
        OWNER,
        SUGGESTION_ID,
      );
      expect(result).toEqual({ dryRun: false, deleted: SUGGESTION_VIEW });
      expect(auditLogs.save).toHaveBeenCalledWith(
        expect.objectContaining({
          action: SETTINGS_AUDIT.SUGGESTED_CATEGORY_DELETED,
          targetId: SUGGESTION_ID,
          metadata: expect.objectContaining({ before: SUGGESTION_VIEW }),
        }),
      );
    });

    it("refuses an unknown suggestion without deleting", async () => {
      protoCategories.findActiveById.mockResolvedValueOnce(null);

      await expect(
        service.deleteSuggestedCategory(callContext(OWNER), {
          suggestedCategoryId: SUGGESTION_ID,
        }),
      ).rejects.toBeInstanceOf(McpToolInputError);
      expect(protoCategories.deleteProtoCategory).not.toHaveBeenCalled();
    });
  });
});
