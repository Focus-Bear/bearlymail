import { Logger } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { writeDebugLog } from "../auth/auth-logger";
import { GMAIL_ACCESS_ISSUE } from "../constants/domain-statuses";
import { INJECT_TOKENS } from "../constants/inject-tokens";
import { JOB_NAMES } from "../constants/job-names";
import {
  DEFAULT_LEGAL_VERSIONS,
  PRIVACY_CHANGE_SUMMARY_KEYS,
} from "../constants/legal-versions";
import {
  DeletedAccount,
  DeletionReason,
} from "../database/entities/deleted-account.entity";
import { User } from "../database/entities/user.entity";
import { EncryptionHelper } from "../encryption/encryption.helper";
import { LocalModelUserDataService } from "../local-model/local-model-user-data.service";
import { mockPartial } from "../test/helpers/mock-utils";
import { UsersService } from "./users.service";

/** Repository.save stand-in that hands back the entity it was given. */
const saveReturnsUser = async (user: unknown) => user as User;

jest.mock("../utils/error-logger");

jest.mock("../encryption/encryption.helper", () => {
  const noopTransformer = {
    to: (value: unknown) => value,
    from: (value: unknown) => value,
  };
  return {
    EncryptionHelper: {
      hashEmail: jest.fn((email: string) => `hash_${email.toLowerCase()}`),
    },
    makeEmailTransformer: () => noopTransformer,
    makeEncryptedColumnTransformer: () => noopTransformer,
    makeEncryptedJsonTransformer: () => noopTransformer,
    makeGlobalEmailTransformer: () => noopTransformer,
    makeGlobalEncryptedColumnTransformer: () => noopTransformer,
    makeGlobalEncryptedJsonTransformer: () => noopTransformer,
  };
});

jest.mock("../auth/auth-logger", () => ({
  writeDebugLog: jest.fn(),
}));

describe("UsersService", () => {
  let boss: { send: jest.Mock };
  let service: UsersService;
  let repository: jest.Mocked<Repository<User>>;
  let deletedAccountRepository: jest.Mocked<Repository<DeletedAccount>>;
  let deleteLocalModelData: jest.Mock;

  const mockUser: User = {
    id: "user-1",
    email: "test@example.com",
    emailHash: "hash_test@example.com",
    scanProgress: 0,
    scanTotal: 100,
    hasScannedHistory: false,
    termsAcceptedAt: null,
    termsVersion: null,
    privacyAcceptedAt: null,
    privacyVersion: null,
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
  } as User;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            find: jest.fn(),
            update: jest.fn(),
            query: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(DeletedAccount),
          useValue: {
            findOne: jest.fn(),
            upsert: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: INJECT_TOKENS.PG_BOSS,
          useValue: { send: jest.fn().mockResolvedValue("job-id") },
        },
        {
          provide: LocalModelUserDataService,
          useValue: { deleteUserData: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    repository = module.get(getRepositoryToken(User));
    boss = module.get(INJECT_TOKENS.PG_BOSS);
    deletedAccountRepository = module.get(getRepositoryToken(DeletedAccount));
    jest.clearAllMocks();
    deleteLocalModelData = module.get(LocalModelUserDataService)
      .deleteUserData as jest.Mock;
    deleteLocalModelData.mockResolvedValue(0);
  });

  describe("create", () => {
    it("should create a user with email hash", async () => {
      const userData = {
        email: "test@example.com",
        name: "Test User",
      };
      repository.create.mockReturnValue(mockUser);
      repository.save.mockResolvedValue(mockUser);

      const result = await service.create(userData);

      expect(EncryptionHelper.hashEmail).toHaveBeenCalledWith(
        "test@example.com",
      );
      expect(repository.create).toHaveBeenCalledWith({
        ...userData,
        emailHash: "hash_test@example.com",
      });
      expect(repository.save).toHaveBeenCalled();
      expect(result).toEqual(mockUser);
    });

    it("should not generate email hash if already provided", async () => {
      const userData = {
        email: "test@example.com",
        emailHash: "existing-hash",
      };
      repository.create.mockReturnValue(mockUser);
      repository.save.mockResolvedValue(mockUser);

      await service.create(userData);

      expect(EncryptionHelper.hashEmail).not.toHaveBeenCalled();
      expect(repository.create).toHaveBeenCalledWith(userData);
    });

    it("should create user without email", async () => {
      const userData = { name: "Test User" };
      repository.create.mockReturnValue(mockUser);
      repository.save.mockResolvedValue(mockUser);

      await service.create(userData);

      expect(EncryptionHelper.hashEmail).not.toHaveBeenCalled();
      expect(repository.create).toHaveBeenCalledWith(userData);
    });
  });

  describe("findOne", () => {
    it("should return user by id", async () => {
      repository.findOne.mockResolvedValue(mockUser);

      const result = await service.findOne("user-1");

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: "user-1" },
      });
      expect(result).toEqual(mockUser);
    });

    it("should return undefined when user not found", async () => {
      repository.findOne.mockResolvedValue(undefined);

      const result = await service.findOne("nonexistent");

      expect(result).toBeUndefined();
    });
  });

  describe("findByEmail", () => {
    it("should find user by email hash", async () => {
      repository.findOne.mockResolvedValue(mockUser);

      const result = await service.findByEmail("test@example.com");

      expect(EncryptionHelper.hashEmail).toHaveBeenCalledWith(
        "test@example.com",
      );
      expect(repository.findOne).toHaveBeenCalledWith({
        where: { emailHash: "hash_test@example.com" },
      });
      expect(result).toEqual(mockUser);
    });

    it("should return null when user not found", async () => {
      repository.findOne.mockResolvedValue(null);

      const result = await service.findByEmail("nonexistent@example.com");

      expect(result).toBeNull();
    });
  });

  describe("findAll", () => {
    it("should return all users", async () => {
      const users = [mockUser];
      repository.find.mockResolvedValue(users);

      const result = await service.findAll();

      expect(repository.find).toHaveBeenCalled();
      expect(result).toEqual(users);
    });

    it("should return empty array when no users", async () => {
      repository.find.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });
  });

  describe("markNeedsRelogin", () => {
    it("sets needsRelogin plus the logout reason and timestamp", async () => {
      const existingUser = { ...mockUser };
      jest.spyOn(service, "findOneLightweight").mockResolvedValue(existingUser);
      repository.findOne.mockResolvedValue(existingUser);
      repository.save.mockImplementation(saveReturnsUser);

      const before = Date.now();
      await service.markNeedsRelogin("user-1", "gmail_invalid_token");
      const after = Date.now();

      expect(repository.save).toHaveBeenCalledTimes(1);
      const saved = repository.save.mock.calls[0][0] as User;
      expect(saved.needsRelogin).toBe(true);
      expect(saved.lastLogoutReason).toBe("gmail_invalid_token");
      expect(saved.lastLogoutAt).toBeInstanceOf(Date);
      expect(saved.lastLogoutAt!.getTime()).toBeGreaterThanOrEqual(before);
      expect(saved.lastLogoutAt!.getTime()).toBeLessThanOrEqual(after);
    });

    describe("inside the post-login grace period", () => {
      const recentlyUpdatedUser = (): User => ({
        ...mockUser,
        needsRelogin: false,
        updatedAt: new Date(),
      });

      it("does not flag by default", async () => {
        jest
          .spyOn(service, "findOneLightweight")
          .mockResolvedValue(recentlyUpdatedUser());

        await service.markNeedsRelogin("user-1", "gmail_sync_auth_error");

        expect(repository.save).not.toHaveBeenCalled();
      });

      it("flags when bypassGracePeriod is set", async () => {
        const existingUser = recentlyUpdatedUser();
        jest
          .spyOn(service, "findOneLightweight")
          .mockResolvedValue(existingUser);
        repository.findOne.mockResolvedValue(existingUser);
        repository.save.mockImplementation(saveReturnsUser);

        await service.markNeedsRelogin("user-1", "gmail_insufficient_scope", {
          bypassGracePeriod: true,
        });

        expect(repository.save).toHaveBeenCalledTimes(1);
        const saved = repository.save.mock.calls[0][0] as User;
        expect(saved.needsRelogin).toBe(true);
        expect(saved.lastLogoutReason).toBe("gmail_insufficient_scope");
      });
    });

    it("does not rewrite an already-flagged user even when bypassing the grace period", async () => {
      jest
        .spyOn(service, "findOneLightweight")
        .mockResolvedValue({ ...mockUser, needsRelogin: true });

      await service.markNeedsRelogin("user-1", "gmail_insufficient_scope", {
        bypassGracePeriod: true,
      });

      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  describe("markSyncWindowLimited", () => {
    it("persists syncWindowLimited=true for the user", async () => {
      const existingUser = { ...mockUser, syncWindowLimited: false };
      repository.findOne.mockResolvedValue(existingUser);
      repository.save.mockImplementation(saveReturnsUser);

      await service.markSyncWindowLimited("user-1");

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: "user-1" },
      });
      expect(repository.save).toHaveBeenCalledTimes(1);
      const saved = repository.save.mock.calls[0][0] as User;
      expect(saved.syncWindowLimited).toBe(true);
    });
  });

  describe("Gmail access issue", () => {
    function mockUpdateBuilder(affected: number) {
      const builder = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected }),
      };
      (
        repository as unknown as { createQueryBuilder: jest.Mock }
      ).createQueryBuilder = jest.fn().mockReturnValue(builder);
      return builder;
    }

    it("records the issue with a timestamp, only when it changes", async () => {
      const builder = mockUpdateBuilder(1);

      await service.recordGmailAccessIssue(
        "user-1",
        GMAIL_ACCESS_ISSUE.MISSING,
      );

      expect(builder.set).toHaveBeenCalledWith({
        gmailAccessIssue: GMAIL_ACCESS_ISSUE.MISSING,
        gmailAccessIssueAt: expect.any(Date),
      });
      expect(builder.andWhere).toHaveBeenCalledWith(
        '"gmailAccessIssue" IS DISTINCT FROM :issue',
        { issue: GMAIL_ACCESS_ISSUE.MISSING },
      );
    });

    it("clears the issue and its timestamp only when one is set", async () => {
      const builder = mockUpdateBuilder(1);

      await service.clearGmailAccessIssue("user-1");

      expect(builder.set).toHaveBeenCalledWith({
        gmailAccessIssue: null,
        gmailAccessIssueAt: null,
      });
      expect(builder.andWhere).toHaveBeenCalledWith(
        '"gmailAccessIssue" IS NOT NULL',
      );
    });
  });

  describe("update", () => {
    it("should update user", async () => {
      const existingUser = { ...mockUser };
      const updatedUser = { ...mockUser, name: "Updated Name" };
      repository.findOne.mockResolvedValue(existingUser);
      repository.save.mockResolvedValue(updatedUser);

      const result = await service.update("user-1", { name: "Updated Name" });

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: "user-1" },
      });
      expect(repository.save).toHaveBeenCalled();
      expect(result).toEqual(updatedUser);
    });

    it("should generate email hash when email is updated", async () => {
      const existingUser = { ...mockUser };
      repository.findOne.mockResolvedValue(existingUser);
      repository.save.mockImplementation(saveReturnsUser);

      await service.update("user-1", { email: "new@example.com" });

      expect(EncryptionHelper.hashEmail).toHaveBeenCalledWith(
        "new@example.com",
      );
      expect(existingUser.emailHash).toBe("hash_new@example.com");
    });

    it("should not generate email hash if emailHash is provided in update", async () => {
      const existingUser = { ...mockUser };
      repository.findOne.mockResolvedValue(existingUser);
      repository.save.mockImplementation(saveReturnsUser);

      await service.update("user-1", {
        email: "new@example.com",
        emailHash: "provided-hash",
      });

      expect(EncryptionHelper.hashEmail).not.toHaveBeenCalled();
      expect(existingUser.emailHash).toBe("provided-hash");
    });

    it("should throw error if user not found", async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(
        service.update("nonexistent", { name: "Test" }),
      ).rejects.toThrow("User with id nonexistent not found");
    });

    // Diagnostic for the recurring "logged out again" reports: every relogin
    // flip must emit a single greppable [NEEDS_RELOGIN] WARN line so the cause
    // is visible in CloudWatch (where the worker filters out debug/verbose).
    it("logs a [NEEDS_RELOGIN] warning when needsRelogin is set to true", async () => {
      const existingUser = { ...mockUser, needsRelogin: false };
      repository.findOne.mockResolvedValue(existingUser);
      repository.save.mockImplementation(saveReturnsUser);
      const loggerInstance = (service as unknown as { logger: Logger }).logger;
      const warnSpy = jest
        .spyOn(loggerInstance, "warn")
        .mockImplementation(() => undefined);

      await service.update("user-1", { needsRelogin: true });

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining("[NEEDS_RELOGIN] user=user-1"),
      );
      warnSpy.mockRestore();
    });

    it("does NOT log a [NEEDS_RELOGIN] warning for ordinary updates", async () => {
      const existingUser = { ...mockUser };
      repository.findOne.mockResolvedValue(existingUser);
      repository.save.mockImplementation(saveReturnsUser);
      const loggerInstance = (service as unknown as { logger: Logger }).logger;
      const warnSpy = jest
        .spyOn(loggerInstance, "warn")
        .mockImplementation(() => undefined);

      await service.update("user-1", { name: "Updated Name" });

      expect(warnSpy).not.toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it("traces the update to the console, never to the debug.log file", async () => {
      repository.findOne.mockResolvedValue({ ...mockUser });
      repository.save.mockImplementation(saveReturnsUser);
      const loggerInstance = (service as unknown as { logger: Logger }).logger;
      const debugSpy = jest
        .spyOn(loggerInstance, "debug")
        .mockImplementation(() => undefined);

      await service.update("user-1", { name: "Updated Name" });

      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining("User user-1 updated"),
      );
      expect(writeDebugLog).not.toHaveBeenCalled();
      debugSpy.mockRestore();
    });
  });

  describe("updateFocusBearCredentials", () => {
    const stored = {
      id: "user-1",
      focusBearRefreshToken: "refresh-1",
    } as User;
    let query: Record<"select" | "where" | "setLock" | "getOne", jest.Mock>;
    let updateRow: jest.Mock;

    beforeEach(() => {
      query = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        setLock: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(stored),
      };
      updateRow = jest.fn().mockResolvedValue({ affected: 1 });
      const manager = {
        getRepository: () => ({
          createQueryBuilder: () => query,
          update: updateRow,
        }),
      };
      (repository as unknown as { manager: unknown }).manager = {
        transaction: (work: (m: typeof manager) => Promise<User>) =>
          work(manager),
      };
    });

    it("decides on the credentials it locked and returns what was stored before", async () => {
      const decide = jest.fn(() => ({ focusBearRefreshToken: null }));

      await expect(
        service.updateFocusBearCredentials("user-1", decide),
      ).resolves.toBe(stored);

      expect(query.setLock).toHaveBeenCalledWith("pessimistic_write");
      expect(decide).toHaveBeenCalledWith(stored);
      expect(updateRow).toHaveBeenCalledWith("user-1", {
        focusBearRefreshToken: null,
      });
    });

    it("writes nothing when the decision is to leave them", async () => {
      await service.updateFocusBearCredentials("user-1", () => null);

      expect(updateRow).not.toHaveBeenCalled();
    });

    it("fails for a user that no longer exists", async () => {
      query.getOne.mockResolvedValue(null);

      await expect(
        service.updateFocusBearCredentials("user-1", () => ({})),
      ).rejects.toThrow("User with id user-1 not found");
      expect(updateRow).not.toHaveBeenCalled();
    });
  });

  describe("completeOnboarding", () => {
    it("marks onboarding and history-scan done but leaves hasSeenTour so the tour still fires (#300)", async () => {
      repository.update.mockResolvedValue({ affected: 1 } as never);
      repository.findOne.mockResolvedValue(mockUser);

      await service.completeOnboarding("user-1");

      expect(repository.update).toHaveBeenCalledWith("user-1", {
        hasCompletedOnboarding: true,
        hasScannedHistory: true,
      });
      // Guard against re-introducing the bug where finishing setup pre-marked the
      // tour as seen, so new users never saw it.
      const [, payload] = repository.update.mock.calls[0];
      expect(payload).not.toHaveProperty("hasSeenTour");
    });
  });

  describe("incrementScanProgress", () => {
    beforeEach(() => {
      process.env.TERMS_VERSION = "1.0.0";
      process.env.PRIVACY_VERSION = "1.0.0";
    });

    it("should increment scan progress atomically", async () => {
      repository.query.mockResolvedValue([{ affected: 1 }]);
      const userWithProgress = {
        ...mockUser,
        scanProgress: 50,
        scanTotal: 100,
      };
      repository.findOne.mockResolvedValue(userWithProgress);

      const result = await service.incrementScanProgress("user-1");

      expect(repository.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE users"),
        ["user-1", 1],
      );
      expect(result.scanProgress).toBe(50);
      expect(result.scanTotal).toBe(100);
    });

    it("should mark scan as complete when progress reaches total", async () => {
      repository.query.mockResolvedValue([{ affected: 1 }]);
      const userComplete = {
        ...mockUser,
        scanProgress: 100,
        scanTotal: 100,
        hasScannedHistory: false,
      };
      repository.findOne.mockResolvedValue(userComplete);
      repository.update.mockResolvedValue(mockPartial({ affected: 1 }));

      const result = await service.incrementScanProgress("user-1");

      expect(result.isComplete).toBe(true);
      expect(repository.update).toHaveBeenCalledWith("user-1", {
        hasScannedHistory: true,
      });
    });

    it("should not mark complete if already marked", async () => {
      repository.query.mockResolvedValue([{ affected: 1 }]);
      const userAlreadyComplete = {
        ...mockUser,
        scanProgress: 100,
        scanTotal: 100,
        hasScannedHistory: true,
      };
      repository.findOne.mockResolvedValue(userAlreadyComplete);

      const result = await service.incrementScanProgress("user-1");

      expect(result.isComplete).toBe(true);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it("should return zero progress if user not found after increment", async () => {
      repository.query.mockResolvedValue([{ affected: 1 }]);
      repository.findOne.mockResolvedValue(null);

      const result = await service.incrementScanProgress("user-1");

      expect(result).toEqual({
        scanProgress: 0,
        scanTotal: 0,
        isComplete: false,
      });
    });

    it("should not mark complete if scanTotal is 0", async () => {
      repository.query.mockResolvedValue([{ affected: 1 }]);
      const userNoTotal = { ...mockUser, scanProgress: 0, scanTotal: 0 };
      repository.findOne.mockResolvedValue(userNoTotal);

      const result = await service.incrementScanProgress("user-1");

      expect(result.isComplete).toBe(false);
      expect(repository.update).not.toHaveBeenCalled();
    });
  });

  describe("acceptConsent", () => {
    beforeEach(() => {
      process.env.TERMS_VERSION = "2.0.0";
      process.env.PRIVACY_VERSION = "2.0.0";
    });

    it("queues the first email sync when a new user accepts the terms", async () => {
      repository.findOne
        .mockResolvedValueOnce(
          mockPartial<User>({
            id: "user-1",
            termsAcceptedAt: null,
            hasCompletedOnboarding: false,
          }),
        )
        .mockResolvedValue({ ...mockUser, termsAcceptedAt: new Date() });
      repository.update.mockResolvedValue(mockPartial({ affected: 1 }));

      await service.acceptConsent("user-1", true, true);

      expect(boss.send).toHaveBeenCalledWith(
        JOB_NAMES.FETCH_USER_EMAILS,
        { userId: "user-1" },
        expect.objectContaining({ singletonKey: "fetch-user-emails-user-1" }),
      );
    });

    it("does not queue another sync for a user who had already accepted", async () => {
      repository.findOne.mockResolvedValue({
        ...mockUser,
        termsAcceptedAt: new Date("2026-01-01"),
      });
      repository.update.mockResolvedValue(mockPartial({ affected: 1 }));

      await service.acceptConsent("user-1", true, true);

      expect(boss.send).not.toHaveBeenCalled();
    });

    it("still records the acceptance when queueing the sync fails", async () => {
      repository.findOne
        .mockResolvedValueOnce(
          mockPartial<User>({
            id: "user-1",
            termsAcceptedAt: null,
            hasCompletedOnboarding: false,
          }),
        )
        .mockResolvedValue({ ...mockUser, termsAcceptedAt: new Date() });
      repository.update.mockResolvedValue(mockPartial({ affected: 1 }));
      boss.send.mockRejectedValueOnce(new Error("queue down"));

      await expect(
        service.acceptConsent("user-1", true, true),
      ).resolves.toBeDefined();
      expect(repository.update).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({ termsAcceptedAt: expect.any(Date) }),
      );
    });

    it("should accept terms and privacy", async () => {
      const userWithConsent = {
        ...mockUser,
        termsAcceptedAt: new Date(),
        termsVersion: "2.0.0",
        privacyAcceptedAt: new Date(),
        privacyVersion: "2.0.0",
      };
      repository.update.mockResolvedValue(mockPartial({ affected: 1 }));
      repository.findOne.mockResolvedValue(userWithConsent);

      const result = await service.acceptConsent("user-1", true, true);

      expect(repository.update).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({
          termsAcceptedAt: expect.any(Date),
          termsVersion: "2.0.0",
          privacyAcceptedAt: expect.any(Date),
          privacyVersion: "2.0.0",
        }),
      );
      expect(result).toEqual(userWithConsent);
    });

    it("should accept only terms", async () => {
      const userWithTerms = {
        ...mockUser,
        termsAcceptedAt: new Date(),
        termsVersion: "2.0.0",
      };
      repository.update.mockResolvedValue(mockPartial({ affected: 1 }));
      repository.findOne.mockResolvedValue(userWithTerms);

      await service.acceptConsent("user-1", true, false);

      expect(repository.update).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({
          termsAcceptedAt: expect.any(Date),
          termsVersion: "2.0.0",
        }),
      );
      expect(repository.update).not.toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({
          privacyAcceptedAt: expect.any(Date),
        }),
      );
    });

    it("should accept only privacy", async () => {
      const userWithPrivacy = {
        ...mockUser,
        privacyAcceptedAt: new Date(),
        privacyVersion: "2.0.0",
      };
      repository.update.mockResolvedValue(mockPartial({ affected: 1 }));
      repository.findOne.mockResolvedValue(userWithPrivacy);

      await service.acceptConsent("user-1", false, true);

      expect(repository.update).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({
          privacyAcceptedAt: expect.any(Date),
          privacyVersion: "2.0.0",
        }),
      );
    });
  });

  describe("getConsentStatus", () => {
    beforeEach(() => {
      process.env.TERMS_VERSION = "2.0.0";
      process.env.PRIVACY_VERSION = "2.0.0";
    });

    it("should return needs acceptance when user has not accepted", async () => {
      const userNoConsent = {
        ...mockUser,
        termsAcceptedAt: null,
        privacyAcceptedAt: null,
      };
      repository.findOne.mockResolvedValue(userNoConsent);

      const result = await service.getConsentStatus("user-1");

      expect(result.needsTermsAcceptance).toBe(true);
      expect(result.needsPrivacyAcceptance).toBe(true);
    });

    it("should return needs acceptance when version mismatch", async () => {
      const userOldVersion = {
        ...mockUser,
        termsAcceptedAt: new Date(),
        termsVersion: "1.0.0",
        privacyAcceptedAt: new Date(),
        privacyVersion: "1.0.0",
      };
      repository.findOne.mockResolvedValue(userOldVersion);

      const result = await service.getConsentStatus("user-1");

      expect(result.needsTermsAcceptance).toBe(true);
      expect(result.needsPrivacyAcceptance).toBe(true);
    });

    it("should return no needs acceptance when up to date", async () => {
      const userUpToDate = {
        ...mockUser,
        termsAcceptedAt: new Date(),
        termsVersion: "2.0.0",
        privacyAcceptedAt: new Date(),
        privacyVersion: "2.0.0",
      };
      repository.findOne.mockResolvedValue(userUpToDate);

      const result = await service.getConsentStatus("user-1");

      expect(result.needsTermsAcceptance).toBe(false);
      expect(result.needsPrivacyAcceptance).toBe(false);
      expect(result.termsVersion).toBe("2.0.0");
      expect(result.privacyVersion).toBe("2.0.0");
      expect(result.currentTermsVersion).toBe("2.0.0");
      expect(result.currentPrivacyVersion).toBe("2.0.0");
    });

    it("should throw error if user not found", async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.getConsentStatus("nonexistent")).rejects.toThrow(
        "User not found",
      );
    });

    it("should use default versions when env vars not set", async () => {
      delete process.env.TERMS_VERSION;
      delete process.env.PRIVACY_VERSION;

      const userUpToDate = {
        ...mockUser,
        termsAcceptedAt: new Date(),
        termsVersion: DEFAULT_LEGAL_VERSIONS.TERMS,
        privacyAcceptedAt: new Date(),
        privacyVersion: DEFAULT_LEGAL_VERSIONS.PRIVACY,
      };
      repository.findOne.mockResolvedValue(userUpToDate);

      const result = await service.getConsentStatus("user-1");

      expect(result.currentTermsVersion).toBe(DEFAULT_LEGAL_VERSIONS.TERMS);
      expect(result.currentPrivacyVersion).toBe(DEFAULT_LEGAL_VERSIONS.PRIVACY);
      expect(result.needsTermsAcceptance).toBe(false);
      expect(result.needsPrivacyAcceptance).toBe(false);
    });

    it("asks users who accepted the pre-open-tracking privacy policy (1.1.0) to re-accept", async () => {
      delete process.env.TERMS_VERSION;
      delete process.env.PRIVACY_VERSION;
      repository.findOne.mockResolvedValue({
        ...mockUser,
        termsAcceptedAt: new Date(),
        termsVersion: DEFAULT_LEGAL_VERSIONS.TERMS,
        privacyAcceptedAt: new Date(),
        privacyVersion: "1.1.0",
      });

      const result = await service.getConsentStatus("user-1");

      expect(result.needsPrivacyAcceptance).toBe(true);
      expect(result.currentPrivacyVersion).toBe(DEFAULT_LEGAL_VERSIONS.PRIVACY);
    });

    it("asks users who accepted the original privacy policy to accept the updated one", async () => {
      delete process.env.TERMS_VERSION;
      delete process.env.PRIVACY_VERSION;
      repository.findOne.mockResolvedValue({
        ...mockUser,
        termsAcceptedAt: new Date(),
        termsVersion: DEFAULT_LEGAL_VERSIONS.TERMS,
        privacyAcceptedAt: new Date(),
        privacyVersion: "1.0.0",
      });

      const result = await service.getConsentStatus("user-1");

      expect(result.needsTermsAcceptance).toBe(false);
      expect(result.needsPrivacyAcceptance).toBe(true);
    });
  });

  describe("getOnboardingStatus privacy change summaries", () => {
    const acceptedPrivacy = (privacyVersion: string | null) => ({
      ...mockUser,
      termsAcceptedAt: new Date(),
      termsVersion: DEFAULT_LEGAL_VERSIONS.TERMS,
      privacyAcceptedAt: privacyVersion ? new Date() : null,
      privacyVersion,
    });

    beforeEach(() => {
      delete process.env.TERMS_VERSION;
      delete process.env.PRIVACY_VERSION;
    });

    it("has a change summary for the current privacy version", () => {
      expect(
        PRIVACY_CHANGE_SUMMARY_KEYS[DEFAULT_LEGAL_VERSIONS.PRIVACY],
      ).toBeDefined();
    });

    it("shows only the latest change to users one version behind", async () => {
      repository.findOne.mockResolvedValue(acceptedPrivacy("1.3.0"));

      const result = await service.getOnboardingStatus("user-1");

      expect(result.needsPrivacyAcceptance).toBe(true);
      expect(result.privacyChangeSummaryKeys).toEqual([
        PRIVACY_CHANGE_SUMMARY_KEYS["1.4.0"],
      ]);
    });

    it("shows every unaccepted change, oldest first, to users further behind", async () => {
      repository.findOne.mockResolvedValue(acceptedPrivacy("1.1.0"));

      const result = await service.getOnboardingStatus("user-1");

      expect(result.privacyChangeSummaryKeys).toEqual([
        PRIVACY_CHANGE_SUMMARY_KEYS["1.2.0"],
        PRIVACY_CHANGE_SUMMARY_KEYS["1.3.0"],
        PRIVACY_CHANGE_SUMMARY_KEYS["1.4.0"],
      ]);
    });

    it("shows no change summary on first acceptance or once accepted", async () => {
      repository.findOne.mockResolvedValue(acceptedPrivacy(null));
      expect(
        (await service.getOnboardingStatus("user-1")).privacyChangeSummaryKeys,
      ).toEqual([]);

      repository.findOne.mockResolvedValue(
        acceptedPrivacy(DEFAULT_LEGAL_VERSIONS.PRIVACY),
      );
      expect(
        (await service.getOnboardingStatus("user-1")).privacyChangeSummaryKeys,
      ).toEqual([]);
    });
  });

  describe("hashEmail", () => {
    it("should delegate to EncryptionHelper.hashEmail", () => {
      const result = service.hashEmail("test@example.com");
      expect(EncryptionHelper.hashEmail).toHaveBeenCalledWith(
        "test@example.com",
      );
      expect(result).toBe("hash_test@example.com");
    });
  });

  describe("findExistingUserIds", () => {
    it("returns the ids that still have an account", async () => {
      repository.query.mockResolvedValue([{ id: "user-1" }]);

      const result = await service.findExistingUserIds(["user-1", "user-2"]);

      expect(result).toEqual(new Set(["user-1"]));
      expect(repository.query).toHaveBeenCalledWith(
        expect.stringContaining("ANY($1::uuid[])"),
        [["user-1", "user-2"]],
      );
    });
  });

  describe("findUsersForDeletion", () => {
    it("returns user IDs from the raw query result", async () => {
      repository.query.mockResolvedValue([{ id: "user-1" }, { id: "user-2" }]);

      const result = await service.findUsersForDeletion(30);

      expect(result).toEqual(["user-1", "user-2"]);
    });

    it("passes a threshold date computed from the given retention days", async () => {
      repository.query.mockResolvedValue([]);
      const before = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      await service.findUsersForDeletion(30);

      const after = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const calledWith: Date = repository.query.mock.calls[0][1][0];
      expect(calledWith.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(calledWith.getTime()).toBeLessThanOrEqual(after.getTime() + 100);
    });

    it("uses COALESCE and excludes admins in the SQL query", async () => {
      repository.query.mockResolvedValue([]);

      await service.findUsersForDeletion(30);

      const sql: string = repository.query.mock.calls[0][0];
      expect(sql).toContain("COALESCE");
      expect(sql).toContain("lastActivityAt");
      expect(sql).toContain("createdAt");
      expect(sql).toContain('"isAdmin" = false');
    });

    it("returns an empty array when no users are eligible", async () => {
      repository.query.mockResolvedValue([]);

      const result = await service.findUsersForDeletion(30);

      expect(result).toEqual([]);
    });
  });

  describe("findDeletedAccountByEmailHash", () => {
    it("should return deleted account record when found", async () => {
      const mockDeleted = {
        id: "del-1",
        emailHash: "some-hash",
        passwordHash: "bcrypt-hash",
        deletionReason: DeletionReason.INACTIVITY,
        deletedAt: new Date(),
      } as DeletedAccount;
      deletedAccountRepository.findOne.mockResolvedValue(mockDeleted);

      const result = await service.findDeletedAccountByEmailHash("some-hash");

      expect(deletedAccountRepository.findOne).toHaveBeenCalledWith({
        where: { emailHash: "some-hash" },
      });
      expect(result).toEqual(mockDeleted);
    });

    it("should return null when no deleted account found", async () => {
      deletedAccountRepository.findOne.mockResolvedValue(null);

      const result =
        await service.findDeletedAccountByEmailHash("unknown-hash");

      expect(result).toBeNull();
    });
  });

  describe("deleteAccount", () => {
    let managerUpsert: jest.Mock;
    let managerUserDelete: jest.Mock;
    let managerQuery: jest.Mock;
    let transaction: jest.Mock;

    beforeEach(() => {
      managerUpsert = jest.fn().mockResolvedValue(undefined);
      managerUserDelete = jest.fn().mockResolvedValue({ affected: 1 });
      // FK-catalogue discovery returns no user-owned tables by default; tests
      // that care about the delete order override this.
      managerQuery = jest.fn().mockResolvedValue([]);
      const mockManager = {
        query: managerQuery,
        getRepository: jest.fn((entity: unknown) =>
          entity === DeletedAccount
            ? { upsert: managerUpsert }
            : { delete: managerUserDelete },
        ),
      };
      transaction = jest.fn(
        async (cb: (m: typeof mockManager) => Promise<void>) => cb(mockManager),
      );
      (repository as unknown as { manager: unknown }).manager = { transaction };
    });

    it("deletes the user's local-model data after the database delete commits", async () => {
      repository.findOne.mockResolvedValue(mockUser);

      await service.deleteAccount("user-1");

      expect(deleteLocalModelData).toHaveBeenCalledWith("user-1");
      expect(transaction.mock.invocationCallOrder[0]).toBeLessThan(
        deleteLocalModelData.mock.invocationCallOrder[0],
      );
    });

    it("still completes the account deletion when local-model cleanup fails", async () => {
      repository.findOne.mockResolvedValue(mockUser);
      deleteLocalModelData.mockRejectedValue(new Error("S3 unavailable"));
      jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);

      await expect(service.deleteAccount("user-1")).resolves.toEqual({
        stillSnoozedThreads: 0,
      });
      expect(managerUserDelete).toHaveBeenCalledWith("user-1");
    });

    it("runs the pre-deletion steps before deleting and returns what they report", async () => {
      repository.findOne.mockResolvedValue(mockUser);
      const restoreSnoozed = jest
        .fn()
        .mockResolvedValue({ stillSnoozedThreads: 3 });
      service.beforeAccountDeletion.register(restoreSnoozed);

      await expect(service.deleteAccount("user-1")).resolves.toEqual({
        stillSnoozedThreads: 3,
      });
      expect(restoreSnoozed).toHaveBeenCalledWith("user-1");
      expect(restoreSnoozed.mock.invocationCallOrder[0]).toBeLessThan(
        transaction.mock.invocationCallOrder[0],
      );
    });

    it("still deletes the account when a pre-deletion step fails", async () => {
      repository.findOne.mockResolvedValue(mockUser);
      jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
      service.beforeAccountDeletion.register(
        jest.fn().mockRejectedValue(new Error("Gmail unavailable")),
      );

      await expect(service.deleteAccount("user-1")).resolves.toEqual({
        stillSnoozedThreads: 0,
      });
      expect(managerUserDelete).toHaveBeenCalledWith("user-1");
    });

    it("should save a tombstone to deleted_accounts before deleting", async () => {
      const userWithPassword = {
        ...mockUser,
        emailHash: "hash_test@example.com",
        password: "bcrypt-hash",
      } as User;
      repository.findOne.mockResolvedValue(userWithPassword);

      await service.deleteAccount("user-1", DeletionReason.INACTIVITY);

      expect(managerUpsert).toHaveBeenCalledWith(
        {
          emailHash: "hash_test@example.com",
          passwordHash: "bcrypt-hash",
          deletionReason: DeletionReason.INACTIVITY,
        },
        { conflictPaths: ["emailHash"] },
      );
      expect(managerUserDelete).toHaveBeenCalledWith("user-1");
    });

    it("should default to MANUAL deletion reason", async () => {
      const userWithPassword = {
        ...mockUser,
        emailHash: "hash_test@example.com",
        password: "bcrypt-hash",
      } as User;
      repository.findOne.mockResolvedValue(userWithPassword);

      await service.deleteAccount("user-1");

      expect(managerUpsert).toHaveBeenCalledWith(
        expect.objectContaining({ deletionReason: DeletionReason.MANUAL }),
        expect.anything(),
      );
    });

    it("should skip upsert when user has no emailHash", async () => {
      const userNoHash = {
        ...mockUser,
        emailHash: null,
        password: "bcrypt-hash",
      } as unknown as User;
      repository.findOne.mockResolvedValue(userNoHash);

      await service.deleteAccount("user-1");

      expect(managerUpsert).not.toHaveBeenCalled();
      expect(managerUserDelete).toHaveBeenCalledWith("user-1");
    });

    it("deletes discovered user-owned tables in dependency order before the user row", async () => {
      const userWithPassword = {
        ...mockUser,
        emailHash: "hash_test@example.com",
        password: "bcrypt-hash",
      } as User;
      repository.findOne.mockResolvedValue(userWithPassword);
      // deals references deal_stages, so deals must be deleted first.
      managerQuery.mockImplementation((sql: string) => {
        if (sql.includes("pg_constraint")) {
          return Promise.resolve([
            { child: "emails", column: "userId", parent: "users" },
            { child: "deals", column: "userId", parent: "users" },
            { child: "deal_stages", column: "userId", parent: "users" },
            { child: "deals", column: "stageId", parent: "deal_stages" },
          ]);
        }
        return Promise.resolve([]);
      });

      await service.deleteAccount("user-1");

      const deleteSqls = managerQuery.mock.calls
        .map((call) => call[0] as string)
        .filter((sql) => sql.startsWith("DELETE FROM"));
      const dealsIdx = deleteSqls.findIndex((sql) => sql.includes('"deals"'));
      const stagesIdx = deleteSqls.findIndex((sql) =>
        sql.includes('"deal_stages"'),
      );
      expect(dealsIdx).toBeGreaterThanOrEqual(0);
      expect(stagesIdx).toBeGreaterThan(dealsIdx);
      expect(managerUserDelete).toHaveBeenCalledWith("user-1");
    });

    it("does not delete the user row when a child-table delete fails (atomic)", async () => {
      const userWithPassword = {
        ...mockUser,
        emailHash: "hash_test@example.com",
        password: "bcrypt-hash",
      } as User;
      repository.findOne.mockResolvedValue(userWithPassword);
      managerQuery.mockImplementation((sql: string) => {
        if (sql.includes("pg_constraint")) {
          return Promise.resolve([
            { child: "emails", column: "userId", parent: "users" },
          ]);
        }
        return Promise.reject(new Error("FK violation"));
      });

      await expect(service.deleteAccount("user-1")).rejects.toThrow(
        "FK violation",
      );
      expect(managerUserDelete).not.toHaveBeenCalled();
    });
  });
});
