import { Test, TestingModule } from "@nestjs/testing";
import { createHmac } from "crypto";
import { Response } from "express";

import { AUTH_CONSTANTS, OAUTH_ERROR_TYPES } from "../constants/auth-constants";
import {
  GOOGLE_CONSENT_REQUIRED_MESSAGE,
  GOOGLE_SIGN_IN_CONSENT,
  GOOGLE_SIGN_IN_WITH_CONSENT_PATH,
  MISSING_GMAIL_PERMISSION_MESSAGE,
} from "../constants/google-oauth-scopes";
import { INJECT_TOKENS } from "../constants/inject-tokens";
import { JOB_NAMES } from "../constants/job-names";
import { UserEncryptionService } from "../encryption/user-encryption.service";
import { GoogleAccountsService } from "../google-accounts/google-accounts.service";
import { Office365AccountsService } from "../office365-accounts/office365-accounts.service";
import { WaitlistService } from "../waitlist/waitlist.service";
import { ZohoAccountsService } from "../zoho-accounts/zoho-accounts.service";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { GooglePermissionGrantService } from "./google-permission-grant.service";
import { StepUpAuthGuard } from "./step-up.guard";

const FRONTEND_URL = "https://app.bearlymail.test";

interface MockResponse {
  cookie: jest.Mock;
  clearCookie: jest.Mock;
  redirect: jest.Mock;
}

function createMockResponse(): MockResponse {
  return {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
    redirect: jest.fn(),
  };
}

function asResponse(mock: MockResponse): Response {
  return mock as unknown as Response;
}

// Mirrors the HMAC signing in oauth-state.util.ts so the controller's
// signature verification accepts the state these tests produce.
const CONNECT_NONCE = "test-connect-nonce";
/** The binding cookie a browser holds after asking for a connect URL. */
const CONNECT_COOKIE = { cookie: `bm_oauth_connect=${CONNECT_NONCE}` };

function encodeState(payload: Record<string, string>): string {
  const withNonce =
    payload.action === "connect"
      ? { ...payload, nonce: CONNECT_NONCE }
      : payload;
  const json = JSON.stringify({ ...withNonce, iat: Date.now() });
  const body = Buffer.from(json).toString("base64url");
  const sig = createHmac("sha256", process.env.JWT_SECRET as string)
    .update(json)
    .digest("base64url");
  return `${body}.${sig}`;
}

/**
 * Fully asserts the JWT cookie options (mirrors the helper in
 * auth.controller.spec.ts) so security-relevant flags are always verified.
 */
const expectedCookieOptions = expect.objectContaining({
  httpOnly: true,
  secure: false,
  sameSite: "strict",
  maxAge: AUTH_CONSTANTS.COOKIE_MAX_AGE_MS,
});

function expectedErrorRedirect(message: string, type: string): string {
  const params = new URLSearchParams({
    error: "auth_failed",
    message,
    type,
  });
  return `${FRONTEND_URL}/auth-error?${params.toString()}`;
}

describe("AuthController OAuth callbacks", () => {
  let controller: AuthController;
  let originalFrontendUrl: string | undefined;

  const loginData = { access_token: "oauth-jwt", user: { id: "user-1" } };

  const mockAuthService = {
    login: jest.fn(),
  };

  const mockGoogleAccountsService = {
    findAllByUser: jest.fn(),
    updateTokens: jest.fn(),
    create: jest.fn(),
  };

  // The real service wraps the task in the owner's KMS key; the tests only need
  // the task to run, plus the ability to assert it was wrapped at all.
  const mockUserEncryptionService = {
    withUserKey: jest.fn((_userId: string, task: () => Promise<unknown>) =>
      task(),
    ),
  };

  const mockOffice365AccountsService = {
    findAllByUser: jest.fn(),
    updateTokens: jest.fn(),
    create: jest.fn(),
  };

  const mockZohoAccountsService = {
    findAllByUser: jest.fn(),
    updateTokens: jest.fn(),
    create: jest.fn(),
  };

  const mockGooglePermissionGrantService = { getCallbackRedirect: jest.fn() };

  const mockBoss = {
    send: jest.fn(),
  };

  beforeAll(() => {
    originalFrontendUrl = process.env.FRONTEND_URL;
    process.env.FRONTEND_URL = FRONTEND_URL;
  });

  afterAll(() => {
    if (originalFrontendUrl === undefined) {
      delete process.env.FRONTEND_URL;
    } else {
      process.env.FRONTEND_URL = originalFrontendUrl;
    }
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: GoogleAccountsService, useValue: mockGoogleAccountsService },
        {
          provide: Office365AccountsService,
          useValue: mockOffice365AccountsService,
        },
        { provide: ZohoAccountsService, useValue: mockZohoAccountsService },
        { provide: UserEncryptionService, useValue: mockUserEncryptionService },
        { provide: WaitlistService, useValue: {} },
        { provide: INJECT_TOKENS.PG_BOSS, useValue: mockBoss },
        {
          provide: GooglePermissionGrantService,
          useValue: mockGooglePermissionGrantService,
        },
      ],
    })
      // These tests call handlers directly; the guard is covered by step-up.guard.spec.
      .overrideGuard(StepUpAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
    mockAuthService.login.mockResolvedValue(loginData);
    mockBoss.send.mockResolvedValue("job-id");
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("googleAuthRedirect", () => {
    const googleUser = { id: "user-1", email: "user@example.com" };

    it("should log in, set the JWT cookie, and redirect to the inbox on success", async () => {
      const res = createMockResponse();

      await controller.googleAuthRedirect(
        { user: googleUser },
        asResponse(res),
        undefined,
      );

      expect(mockAuthService.login).toHaveBeenCalledWith(googleUser);
      expect(res.cookie).toHaveBeenCalledWith(
        AUTH_CONSTANTS.COOKIE_NAME,
        "oauth-jwt",
        expectedCookieOptions,
      );
      expect(res.redirect).toHaveBeenCalledWith(`${FRONTEND_URL}/inbox`);
    });

    it("should redirect to the auth-error page when the guard reports an error", async () => {
      const res = createMockResponse();

      await controller.googleAuthRedirect(
        {
          authError: new Error("Your account is pending approval."),
          user: { authFailed: true },
        },
        asResponse(res),
        undefined,
      );

      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.cookie).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        expectedErrorRedirect(
          "Your account is pending approval.",
          "pending_approval",
        ),
      );
    });

    it("should send a user who declined Gmail access to the grant-permission explanation", async () => {
      const res = createMockResponse();

      await controller.googleAuthRedirect(
        {
          authError: new Error(MISSING_GMAIL_PERMISSION_MESSAGE),
          user: { authFailed: true },
        },
        asResponse(res),
        undefined,
      );

      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        expectedErrorRedirect(
          MISSING_GMAIL_PERMISSION_MESSAGE,
          OAUTH_ERROR_TYPES.MISSING_GMAIL_PERMISSION,
        ),
      );
    });

    it("restarts sign-in with the consent screen when Google sent no usable refresh token", async () => {
      const res = createMockResponse();

      await controller.googleAuthRedirect(
        {
          authError: new Error(GOOGLE_CONSENT_REQUIRED_MESSAGE),
          user: { authFailed: true },
        },
        asResponse(res),
        undefined,
      );

      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        GOOGLE_SIGN_IN_WITH_CONSENT_PATH,
      );
    });

    it("never restarts a connect flow as a plain sign-in", async () => {
      const res = createMockResponse();

      await controller.googleAuthRedirect(
        {
          authError: new Error(GOOGLE_CONSENT_REQUIRED_MESSAGE),
          user: { authFailed: true },
        },
        asResponse(res),
        "signed-connect-state",
      );

      expect(res.redirect).toHaveBeenCalledWith(
        expectedErrorRedirect(
          GOOGLE_CONSENT_REQUIRED_MESSAGE,
          OAUTH_ERROR_TYPES.AUTH_ERROR,
        ),
      );
    });

    it("shows the error instead of looping when the consent screen still gave no refresh token", async () => {
      const res = createMockResponse();

      await controller.googleAuthRedirect(
        {
          headers: {
            cookie: `${GOOGLE_SIGN_IN_CONSENT.COOKIE_NAME}=${GOOGLE_SIGN_IN_CONSENT.QUERY_VALUE}`,
          },
          authError: new Error(GOOGLE_CONSENT_REQUIRED_MESSAGE),
          user: { authFailed: true },
        },
        asResponse(res),
        undefined,
      );

      expect(res.clearCookie).toHaveBeenCalledWith(
        GOOGLE_SIGN_IN_CONSENT.COOKIE_NAME,
      );
      expect(res.redirect).toHaveBeenCalledWith(
        expectedErrorRedirect(
          GOOGLE_CONSENT_REQUIRED_MESSAGE,
          OAUTH_ERROR_TYPES.AUTH_ERROR,
        ),
      );
    });

    it("should use a generic message and auth_error type when auth failed without an error object", async () => {
      const res = createMockResponse();

      await controller.googleAuthRedirect(
        { user: { authFailed: true } },
        asResponse(res),
        undefined,
      );

      expect(res.redirect).toHaveBeenCalledWith(
        expectedErrorRedirect("Authentication failed", "auth_error"),
      );
    });

    it("should link a new Google account to the state userId in the connect flow", async () => {
      const res = createMockResponse();
      mockGoogleAccountsService.findAllByUser.mockResolvedValue([]);
      const connectUser = {
        googleId: "google-123",
        googleAccessToken: "access-token",
        googleRefreshToken: "refresh-token",
        email: "linked@example.com",
        name: "Linked User",
      };

      await controller.googleAuthRedirect(
        { user: connectUser, headers: CONNECT_COOKIE },
        asResponse(res),
        encodeState({ action: "connect", userId: "owner-1" }),
      );

      expect(mockGoogleAccountsService.findAllByUser).toHaveBeenCalledWith(
        "owner-1",
      );
      expect(mockGoogleAccountsService.create).toHaveBeenCalledWith({
        userId: "owner-1",
        googleId: "google-123",
        email: "linked@example.com",
        name: "Linked User",
        accessToken: "access-token",
        refreshToken: "refresh-token",
        isPrimary: true,
      });
      expect(mockBoss.send).toHaveBeenCalledWith(
        JOB_NAMES.SYNC_CONTACTS,
        { userId: "owner-1" },
        expect.objectContaining({ singletonKey: "sync-contacts-owner-1" }),
      );
      expect(mockBoss.send).toHaveBeenCalledWith(
        JOB_NAMES.FETCH_USER_EMAILS,
        { userId: "owner-1" },
        expect.objectContaining({
          singletonKey: "fetch-user-emails-owner-1",
        }),
      );
      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        `${FRONTEND_URL}/settings?googleConnected=true`,
      );
    });

    it("should update tokens instead of creating when the Google account already exists", async () => {
      const res = createMockResponse();
      mockGoogleAccountsService.findAllByUser.mockResolvedValue([
        { id: "account-1", googleId: "google-123" },
      ]);

      await controller.googleAuthRedirect(
        {
          headers: CONNECT_COOKIE,
          user: {
            googleId: "google-123",
            googleAccessToken: "new-access",
            googleRefreshToken: "new-refresh",
            email: "linked@example.com",
          },
        },
        asResponse(res),
        encodeState({ action: "connect", userId: "owner-1" }),
      );

      expect(mockGoogleAccountsService.updateTokens).toHaveBeenCalledWith(
        "account-1",
        "owner-1",
        "new-access",
        "new-refresh",
      );
      expect(mockGoogleAccountsService.create).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        `${FRONTEND_URL}/settings?googleConnected=true`,
      );
    });

    it("ignores a connect-state this browser didn't start (link handed over by someone else)", async () => {
      const res = createMockResponse();
      mockGoogleAccountsService.findAllByUser.mockResolvedValue([]);

      await controller.googleAuthRedirect(
        {
          user: {
            googleId: "victim-google",
            googleAccessToken: "access-token",
            googleRefreshToken: "refresh-token",
            email: "victim@example.com",
          },
          headers: {},
        },
        asResponse(res),
        encodeState({ action: "connect", userId: "attacker-1" }),
      );

      expect(mockGoogleAccountsService.create).not.toHaveBeenCalledWith(
        expect.objectContaining({ userId: "attacker-1" }),
      );
    });

    it("should fall through to the normal login flow when state is not a connect action", async () => {
      const res = createMockResponse();

      await controller.googleAuthRedirect(
        { user: googleUser },
        asResponse(res),
        encodeState({ action: "disconnect", userId: "owner-1" }),
      );

      expect(mockGoogleAccountsService.findAllByUser).not.toHaveBeenCalled();
      expect(mockAuthService.login).toHaveBeenCalledWith(googleUser);
      expect(res.redirect).toHaveBeenCalledWith(`${FRONTEND_URL}/inbox`);
    });

    describe("incremental Google permission grant", () => {
      const grantRequest = { user: googleUser };
      const grantUrl = `${FRONTEND_URL}/email/abc?googlePermission=granted`;

      it("follows the grant's redirect without logging in", async () => {
        mockGooglePermissionGrantService.getCallbackRedirect.mockResolvedValue(
          grantUrl,
        );
        const res = createMockResponse();

        await controller.googleAuthRedirect(
          grantRequest,
          asResponse(res),
          "signed-state",
        );

        expect(
          mockGooglePermissionGrantService.getCallbackRedirect,
        ).toHaveBeenCalledWith("signed-state", grantRequest, FRONTEND_URL);
        expect(mockAuthService.login).not.toHaveBeenCalled();
        expect(res.cookie).not.toHaveBeenCalled();
        expect(res.redirect).toHaveBeenCalledWith(grantUrl);
      });

      it("returns a cancelled grant to the app, not the sign-in error page", async () => {
        mockGooglePermissionGrantService.getCallbackRedirect.mockResolvedValue(
          `${FRONTEND_URL}/email/abc?googlePermission=declined`,
        );
        const res = createMockResponse();

        await controller.googleAuthRedirect(
          { authError: new Error("denied"), user: { authFailed: true } },
          asResponse(res),
          "signed-state",
        );

        expect(res.redirect).toHaveBeenCalledTimes(1);
        expect(res.redirect).toHaveBeenCalledWith(
          `${FRONTEND_URL}/email/abc?googlePermission=declined`,
        );
      });
    });
  });

  describe("microsoftAuthRedirect", () => {
    const microsoftUser = {
      id: "user-1",
      microsoftId: "ms-123",
      microsoftAccessToken: "ms-access",
      microsoftRefreshToken: "ms-refresh",
      microsoftProfile: {
        id: "ms-123",
        mail: "user@outlook.com",
        displayName: "MS User",
      },
    };

    it("should log in, save the Office365 account, set the cookie, and redirect to the inbox", async () => {
      const res = createMockResponse();
      mockOffice365AccountsService.findAllByUser.mockResolvedValue([]);

      await controller.microsoftAuthRedirect(
        { user: microsoftUser },
        asResponse(res),
        undefined,
      );

      expect(mockAuthService.login).toHaveBeenCalledWith(microsoftUser);
      expect(mockOffice365AccountsService.findAllByUser).toHaveBeenCalledWith(
        "user-1",
      );
      expect(mockOffice365AccountsService.create).toHaveBeenCalledWith({
        userId: "user-1",
        microsoftId: "ms-123",
        email: "user@outlook.com",
        name: "MS User",
        accessToken: "ms-access",
        refreshToken: "ms-refresh",
        isPrimary: true,
      });
      expect(res.cookie).toHaveBeenCalledWith(
        AUTH_CONSTANTS.COOKIE_NAME,
        "oauth-jwt",
        expectedCookieOptions,
      );
      expect(res.redirect).toHaveBeenCalledWith(`${FRONTEND_URL}/inbox`);
    });

    it("reads and writes the provider account under the owner's encryption key", async () => {
      // OAuth callbacks are unauthenticated, so no interceptor has put the
      // user's KMS key in ALS. Without withUserKey the per-user columns are
      // read and written under the GLOBAL key: existing tokens fail to decrypt
      // and freshly written ones become unreadable to the authenticated path.
      const res = createMockResponse();
      mockOffice365AccountsService.findAllByUser.mockResolvedValue([]);
      const callOrder: string[] = [];
      mockUserEncryptionService.withUserKey.mockImplementationOnce(
        async (_userId: string, task: () => Promise<unknown>) => {
          callOrder.push("withUserKey");
          return task();
        },
      );
      mockOffice365AccountsService.findAllByUser.mockImplementationOnce(
        async () => {
          callOrder.push("findAllByUser");
          return [];
        },
      );

      await controller.microsoftAuthRedirect(
        { user: microsoftUser },
        asResponse(res),
        undefined,
      );

      expect(mockUserEncryptionService.withUserKey).toHaveBeenCalledWith(
        "user-1",
        expect.any(Function),
      );
      expect(callOrder).toEqual(["withUserKey", "findAllByUser"]);
    });

    it("should redirect to the auth-error page when the guard reports an error", async () => {
      const res = createMockResponse();

      await controller.microsoftAuthRedirect(
        {
          authError: new Error("Please join the waitlist first."),
          user: { authFailed: true },
        },
        asResponse(res),
        undefined,
      );

      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        expectedErrorRedirect(
          "Please join the waitlist first.",
          "not_on_waitlist",
        ),
      );
    });

    it("should update tokens for an existing account in the connect flow using the state userId", async () => {
      const res = createMockResponse();
      mockOffice365AccountsService.findAllByUser.mockResolvedValue([
        { id: "account-1", microsoftId: "ms-123" },
      ]);

      await controller.microsoftAuthRedirect(
        { user: microsoftUser, headers: CONNECT_COOKIE },
        asResponse(res),
        encodeState({ action: "connect", userId: "owner-1" }),
      );

      expect(mockOffice365AccountsService.findAllByUser).toHaveBeenCalledWith(
        "owner-1",
      );
      expect(mockOffice365AccountsService.updateTokens).toHaveBeenCalledWith(
        "account-1",
        "owner-1",
        "ms-access",
        "ms-refresh",
      );
      expect(mockBoss.send).toHaveBeenCalledWith(
        JOB_NAMES.FETCH_USER_EMAILS,
        { userId: "owner-1" },
        expect.objectContaining({
          singletonKey: "fetch-user-emails-owner-1",
        }),
      );
      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        `${FRONTEND_URL}/settings?office365Connected=true`,
      );
    });
  });

  describe("zohoAuthRedirect", () => {
    const zohoUser = {
      id: "user-1",
      zohoId: "zoho-123",
      zohoAccessToken: "zoho-access",
      zohoRefreshToken: "zoho-refresh",
      accountsServer: "https://accounts.zoho.com",
      zohoProfile: {
        Zuid: "zoho-123",
        Email: "user@zoho.com",
        Display_Name: "Zoho User",
      },
    };

    it("should save a new Zoho account, log in, set the cookie, and redirect to the inbox", async () => {
      const res = createMockResponse();
      mockZohoAccountsService.findAllByUser.mockResolvedValue([]);

      await controller.zohoAuthRedirect(
        { user: zohoUser },
        asResponse(res),
        undefined,
      );

      expect(mockZohoAccountsService.findAllByUser).toHaveBeenCalledWith(
        "user-1",
      );
      expect(mockZohoAccountsService.create).toHaveBeenCalledWith({
        userId: "user-1",
        zohoId: "zoho-123",
        email: "user@zoho.com",
        name: "Zoho User",
        accessToken: "zoho-access",
        refreshToken: "zoho-refresh",
        accountsServer: "https://accounts.zoho.com",
        isPrimary: true,
      });
      expect(mockAuthService.login).toHaveBeenCalledWith(zohoUser);
      expect(res.cookie).toHaveBeenCalledWith(
        AUTH_CONSTANTS.COOKIE_NAME,
        "oauth-jwt",
        expectedCookieOptions,
      );
      expect(res.redirect).toHaveBeenCalledWith(`${FRONTEND_URL}/inbox`);
    });

    it("should update tokens instead of creating when the Zoho account already exists", async () => {
      const res = createMockResponse();
      mockZohoAccountsService.findAllByUser.mockResolvedValue([
        { id: "account-1", zohoId: "zoho-123" },
      ]);

      await controller.zohoAuthRedirect(
        { user: zohoUser },
        asResponse(res),
        undefined,
      );

      expect(mockZohoAccountsService.updateTokens).toHaveBeenCalledWith(
        "account-1",
        "user-1",
        "zoho-access",
        "zoho-refresh",
        "https://accounts.zoho.com",
      );
      expect(mockZohoAccountsService.create).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(`${FRONTEND_URL}/inbox`);
    });

    it("should redirect to the auth-error page listing missing profile fields", async () => {
      const res = createMockResponse();

      await controller.zohoAuthRedirect(
        {
          user: {
            id: "user-1",
            zohoId: "zoho-123",
            zohoProfile: { Zuid: "zoho-123", Email: "user@zoho.com" },
          },
        },
        asResponse(res),
        undefined,
      );

      expect(mockZohoAccountsService.create).not.toHaveBeenCalled();
      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        expectedErrorRedirect(
          "Incomplete Zoho profile received. Missing: accessToken, accountsServer",
          "auth_error",
        ),
      );
    });

    it("should redirect to the auth-error page when the guard reports an error", async () => {
      const res = createMockResponse();

      await controller.zohoAuthRedirect(
        {
          authError: new Error("Zoho authentication failed"),
          user: { authFailed: true },
        },
        asResponse(res),
        undefined,
      );

      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        expectedErrorRedirect("Zoho authentication failed", "auth_error"),
      );
    });

    it("should link the Zoho account to the state userId in the connect flow", async () => {
      const res = createMockResponse();
      mockZohoAccountsService.findAllByUser.mockResolvedValue([]);
      const connectUser = {
        zohoId: "zoho-123",
        zohoAccessToken: "zoho-access",
        zohoRefreshToken: "zoho-refresh",
        accountsServer: "https://accounts.zoho.com",
        zohoProfile: {
          ZUID: "zoho-123",
          Email: "user@zoho.com",
          Display_Name: "Zoho User",
        },
      };

      await controller.zohoAuthRedirect(
        { user: connectUser, headers: CONNECT_COOKIE },
        asResponse(res),
        encodeState({ action: "connect", userId: "owner-1" }),
      );

      expect(mockZohoAccountsService.findAllByUser).toHaveBeenCalledWith(
        "owner-1",
      );
      expect(mockZohoAccountsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "owner-1",
          zohoId: "zoho-123",
          isPrimary: true,
        }),
      );
      expect(mockAuthService.login).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        `${FRONTEND_URL}/settings?zohoConnected=true`,
      );
    });
  });
});
