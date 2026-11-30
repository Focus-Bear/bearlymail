import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";

import { Office365AccountsService } from "../../office365-accounts/office365-accounts.service";
import { mockPartial } from "../../test/helpers/mock-utils";
import { UsersService } from "../../users/users.service";
import { EmailsService } from "../emails.service";
import { ScanEmailService } from "../scan-email.service";
import { Office365Provider } from "./office365.provider";
import { Office365ReconnectRequiredError } from "./office365/office365-operations";
/**
 * Graph stub for a user who removed BearlyMail's access mid-scan: the inbox
 * lists three messages, other folders none, and every message fetch is a 401.
 */
function graphWhereEveryMessageIsUnauthorized(url: string): Promise<unknown> {
  if (url.includes("/mailFolders/inbox/")) {
    return Promise.resolve({
      data: { value: [{ id: "m1" }, { id: "m2" }, { id: "m3" }] },
    });
  }
  if (url.includes("/mailFolders/")) {
    return Promise.resolve({ data: { value: [] } });
  }
  return Promise.reject({ code: 401 });
}

describe("Office365Provider", () => {
  let provider: Office365Provider;
  let usersService: jest.Mocked<UsersService>;
  let emailsService: jest.Mocked<EmailsService>;
  let scanEmailService: jest.Mocked<ScanEmailService>;
  let office365AccountsService: jest.Mocked<Office365AccountsService>;

  const mockUser = {
    id: "user-123",
    email: "test@example.com",
    updatedAt: new Date(),
  };

  const mockAccount = {
    id: "account-123",
    userId: "user-123",
    email: "test@office365.com",
    accessToken: "access-token",
    refreshToken: "refresh-token",
    isPrimary: true,
    isActive: true,
    needsRelogin: false,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        Office365Provider,
        {
          provide: UsersService,
          useValue: {
            findOne: jest.fn(),
            update: jest.fn(),
            incrementScanProgress: jest.fn(),
          },
        },
        {
          provide: EmailsService,
          useValue: {
            getEmailByMessageId: jest.fn(),
            createEmail: jest.fn(),
            updateEmail: jest.fn(),
            batchUpdateThreadStarCount: jest.fn(),
            batchUpdateThreadArchivedStatuses: jest.fn(),
            getExistingStarredThreads: jest.fn(),
            updateThreadArchivedStatus: jest.fn(),
          },
        },
        {
          provide: ScanEmailService,
          useValue: {
            findByMessageId: jest.fn(),
            createScanEmail: jest.fn(),
          },
        },
        {
          provide: Office365AccountsService,
          useValue: {
            findPrimary: jest.fn(),
            findAllByUser: jest.fn(),
            findById: jest.fn(),
            updateTokens: jest.fn(),
            hasConnectedOffice365: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn(),
          },
        },
        {
          provide: "PG_BOSS",
          useValue: {
            send: jest.fn(),
          },
        },
      ],
    }).compile();

    provider = module.get<Office365Provider>(Office365Provider);
    usersService = module.get(UsersService);
    emailsService = module.get(EmailsService);
    scanEmailService = module.get(ScanEmailService);
    office365AccountsService = module.get(Office365AccountsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("isConnected", () => {
    it("should return true if user has connected Office 365 account", async () => {
      office365AccountsService.hasConnectedOffice365.mockResolvedValue(true);

      const result = await provider.isConnected("user-123");

      expect(result).toBe(true);
      expect(
        office365AccountsService.hasConnectedOffice365,
      ).toHaveBeenCalledWith("user-123");
    });

    it("should return false if user has no connected Office 365 account", async () => {
      office365AccountsService.hasConnectedOffice365.mockResolvedValue(false);

      const result = await provider.isConnected("user-123");

      expect(result).toBe(false);
    });
  });

  describe("processScanEmail", () => {
    it("should skip if user not connected", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(null);

      await provider.processScanEmail("user-123", "msg-123");

      expect(scanEmailService.createScanEmail).not.toHaveBeenCalled();
    });

    it("should skip existing scan emails", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(mockAccount);
      scanEmailService.findByMessageId.mockResolvedValue(
        mockPartial({
          id: "existing-123",
          messageId: "msg-123",
        }),
      );

      await provider.processScanEmail("user-123", "msg-123");

      expect(scanEmailService.createScanEmail).not.toHaveBeenCalled();
    });

    it("should check for existing scan email before processing", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(mockAccount);
      scanEmailService.findByMessageId.mockResolvedValue(null);

      // The actual API call will fail but we're testing the flow
      try {
        await provider.processScanEmail("user-123", "msg-123");
      } catch {
        // Expected to fail due to missing API mock
      }

      expect(scanEmailService.findByMessageId).toHaveBeenCalledWith(
        "user-123",
        "msg-123",
      );
    });
    it("retries once after an auth error, then gives up instead of looping", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(mockAccount);
      scanEmailService.findByMessageId.mockResolvedValue(null);
      const unauthorized = { code: 401, message: "Unauthorized" };
      const get = jest.fn().mockRejectedValue(unauthorized);
      jest
        .spyOn(provider.client, "createGraphClient")
        .mockReturnValue(mockPartial({ get }));
      const refresh = jest
        .spyOn(provider.client, "refreshTokenIfNeeded")
        .mockResolvedValue("new-token");

      await provider.processScanEmail("user-123", "msg-123");

      expect(refresh).toHaveBeenCalledTimes(1);
      expect(get).toHaveBeenCalledTimes(2);
      expect(scanEmailService.createScanEmail).not.toHaveBeenCalled();
    });

    it("counts a message that keeps failing once in scan progress", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(mockAccount);
      scanEmailService.findByMessageId.mockResolvedValue(null);
      jest.spyOn(provider.client, "createGraphClient").mockReturnValue(
        mockPartial({
          get: jest.fn().mockRejectedValue({ code: 401 }),
        }),
      );
      jest
        .spyOn(provider.client, "refreshTokenIfNeeded")
        .mockResolvedValue("new-token");
      const updateScanProgress = jest.spyOn(
        provider as unknown as { updateScanProgress: () => Promise<void> },
        "updateScanProgress",
      );

      await provider.processScanEmail("user-123", "msg-123");

      expect(updateScanProgress).toHaveBeenCalledTimes(1);
    });

    it("asks to reconnect when the token can't be refreshed", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(mockAccount);
      scanEmailService.findByMessageId.mockResolvedValue(null);
      jest.spyOn(provider.client, "createGraphClient").mockReturnValue(
        mockPartial({
          get: jest.fn().mockRejectedValue({ code: 401 }),
        }),
      );
      jest
        .spyOn(provider.client, "refreshTokenIfNeeded")
        .mockRejectedValue(new Error("Token refresh failed"));

      await expect(
        provider.processScanEmail("user-123", "msg-123"),
      ).rejects.toBeInstanceOf(Office365ReconnectRequiredError);
    });
  });

  describe("syncEmails", () => {
    it("should skip sync if user not connected", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(null);

      await provider.syncEmails("user-123");

      expect(emailsService.createEmail).not.toHaveBeenCalled();
    });

    it("should handle missing refresh token", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(
        mockPartial({
          ...mockAccount,
          refreshToken: null,
        }),
      );
      usersService.findOne.mockResolvedValue(mockUser);

      // The implementation throws an error when refresh token is missing
      await expect(provider.syncEmails("user-123")).rejects.toThrow();
    });
  });

  describe("scanHistory", () => {
    it("should skip scan if user not connected", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(null);

      await provider.scanHistory("user-123");

      expect(scanEmailService.createScanEmail).not.toHaveBeenCalled();
    });

    it("stops after the first failed refresh instead of trying every message", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(mockAccount);
      scanEmailService.findByMessageId.mockResolvedValue(null);
      const get = jest.fn(graphWhereEveryMessageIsUnauthorized);
      jest
        .spyOn(provider.client, "createGraphClient")
        .mockReturnValue(mockPartial({ get }));
      const refresh = jest
        .spyOn(provider.client, "refreshTokenIfNeeded")
        .mockRejectedValue(new Error("Token refresh failed"));

      await expect(provider.scanHistory("user-123")).rejects.toThrow(
        "Token refresh failed - please reconnect",
      );

      expect(refresh).toHaveBeenCalledTimes(1);
      expect(get).toHaveBeenCalledWith("/me/messages/m1", expect.anything());
      expect(get).not.toHaveBeenCalledWith(
        "/me/messages/m2",
        expect.anything(),
      );
      expect(usersService.update).not.toHaveBeenCalledWith("user-123", {
        hasScannedHistory: true,
      });
    });

    it("retries the message list once, then asks to reconnect", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(mockAccount);
      jest
        .spyOn(provider.client, "createGraphClient")
        .mockReturnValue(
          mockPartial({ get: jest.fn().mockRejectedValue({ code: 401 }) }),
        );
      const refresh = jest
        .spyOn(provider.client, "refreshTokenIfNeeded")
        .mockResolvedValue("new-token");

      await expect(provider.scanHistory("user-123")).rejects.toThrow(
        "Token refresh failed - please reconnect",
      );

      expect(refresh).toHaveBeenCalledTimes(1);
    });
  });

  describe("sendReply", () => {
    it("should throw error if account not connected", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(null);

      await expect(
        provider.sendReply(
          "user-123",
          "thread-123",
          "to@example.com",
          "Subject",
          "Body",
        ),
      ).rejects.toThrow("Office 365 account not connected");
    });
  });

  describe("sendEmail", () => {
    it("should throw error if account not connected", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(null);

      await expect(
        provider.sendEmail(
          "user-123",
          [{ email: "to@example.com" }],
          "Subject",
          "Body",
        ),
      ).rejects.toThrow("Office 365 account not connected");
    });
  });

  describe("searchEmails", () => {
    it("should return empty array if account not connected", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(null);

      const result = await provider.searchEmails("user-123", "query");

      expect(result).toEqual([]);
    });
  });

  describe("archiveThread", () => {
    it("should throw error if account not connected", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(null);

      await expect(
        provider.archiveThread("user-123", "thread-123"),
      ).rejects.toThrow("Office 365 account not connected");
    });
  });

  describe("unarchiveThread", () => {
    it("should throw error if account not connected", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(null);

      await expect(
        provider.unarchiveThread("user-123", "thread-123"),
      ).rejects.toThrow("Office 365 account not connected");
    });
  });

  describe("syncStarStatusToGmail (star ↔ Outlook importance)", () => {
    // Sync derives starCount from Outlook's `importance` flag on every run.
    // Unless a manual star is pushed back to the provider, the next sync reads
    // "normal" and reverts the star — dropping the thread from Action to Triage.
    // Starring must therefore set every message in the conversation to high
    // importance (and unstarring back to normal) so the star survives resync.
    function mockGraphClientCapturingPatches() {
      const patch = jest.fn().mockResolvedValue({ data: {} });
      const get = jest
        .fn()
        .mockResolvedValue({ data: { value: [{ id: "m1" }, { id: "m2" }] } });
      return { graphClient: { get, patch }, patch, get };
    }

    it("sets every message in the thread to high importance when starred", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(
        mockAccount as never,
      );
      const { graphClient, patch } = mockGraphClientCapturingPatches();
      jest
        .spyOn(provider.client, "createGraphClient")
        .mockReturnValue(graphClient as never);

      await provider.syncStarStatusToGmail("user-123", "thread-123", 3);

      expect(patch).toHaveBeenCalledWith("/me/messages/m1", {
        importance: "high",
      });
      expect(patch).toHaveBeenCalledWith("/me/messages/m2", {
        importance: "high",
      });
    });

    it("sets importance back to normal when unstarred", async () => {
      office365AccountsService.findPrimary.mockResolvedValue(
        mockAccount as never,
      );
      const { graphClient, patch } = mockGraphClientCapturingPatches();
      jest
        .spyOn(provider.client, "createGraphClient")
        .mockReturnValue(graphClient as never);

      await provider.syncStarStatusToGmail("user-123", "thread-123", 0);

      expect(patch).toHaveBeenCalledWith("/me/messages/m1", {
        importance: "normal",
      });
    });
  });
});
