import {
  FOCUS_BEAR_CONNECTION_METHODS,
  FOCUS_BEAR_OAUTH,
} from "../constants/focus-bear.constants";
import { MILLISECONDS } from "../constants/time-constants";
import { User } from "../database/entities/user.entity";
import { UsersService } from "../users/users.service";
import { FocusBearOAuthError } from "./focus-bear.types";
import { FocusBearCredentialsService } from "./focus-bear-credentials.service";
import { FocusBearOAuthClient } from "./focus-bear-oauth.client";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-11-17T00:00:00Z");
const ONE_HOUR_SECONDS = 3600;

const CLEARED_OAUTH = {
  focusBearRefreshToken: null,
  focusBearAccessToken: null,
  focusBearAccessTokenRenewAt: null,
};

const columns = (overrides: Partial<User>): Partial<User> => ({
  id: USER_ID,
  focusBearApiToken: null,
  ...CLEARED_OAUTH,
  ...overrides,
});

const SIGNED_IN = columns({
  focusBearRefreshToken: "refresh-1",
  focusBearAccessToken: "access-1",
  focusBearAccessTokenRenewAt: new Date(NOW.getTime() + MILLISECONDS.HOUR),
});

/** An access token as Auth0 issues it: a JWT whose `sub` is the account. */
const accessTokenOf = (account: string, name: string): string =>
  `header.${Buffer.from(JSON.stringify({ sub: account, name })).toString("base64url")}.signature`;

describe("FocusBearCredentialsService", () => {
  /** The user's row; the usersService below reads and writes it. */
  let row: Partial<User>;
  let usersService: {
    findOneWithFocusBearCredentials: jest.Mock;
    updateFocusBearCredentials: jest.Mock;
  };
  let oauthClient: {
    isConfigured: jest.Mock;
    refresh: jest.Mock;
    revoke: jest.Mock;
  };
  let service: FocusBearCredentialsService;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    row = { ...SIGNED_IN };
    usersService = {
      findOneWithFocusBearCredentials: jest.fn(async () => ({ ...row })),
      updateFocusBearCredentials: jest.fn(
        async (
          _userId: string,
          decide: (stored: Partial<User>) => Partial<User> | null,
        ) => {
          const stored = { ...row };
          Object.assign(row, decide(stored));
          return stored;
        },
      ),
    };
    oauthClient = {
      isConfigured: jest.fn().mockReturnValue(true),
      refresh: jest.fn().mockResolvedValue({
        access_token: "access-2",
        refresh_token: "refresh-2",
        expires_in: ONE_HOUR_SECONDS,
      }),
      revoke: jest.fn().mockResolvedValue(undefined),
    };
    service = new FocusBearCredentialsService(
      usersService as unknown as UsersService,
      oauthClient as unknown as FocusBearOAuthClient,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("resolve", () => {
    it("uses the cached access token while it isn't due for renewal", async () => {
      await expect(service.resolve(USER_ID)).resolves.toEqual({
        method: FOCUS_BEAR_CONNECTION_METHODS.OAUTH,
        accessToken: "access-1",
      });
      expect(oauthClient.refresh).not.toHaveBeenCalled();
    });

    it("renews a token that's due and keeps the rotated refresh token", async () => {
      row.focusBearAccessTokenRenewAt = new Date(NOW.getTime() - 1);

      await expect(service.resolve(USER_ID)).resolves.toEqual({
        method: FOCUS_BEAR_CONNECTION_METHODS.OAUTH,
        accessToken: "access-2",
      });
      expect(oauthClient.refresh).toHaveBeenCalledWith("refresh-1");
      expect(row).toEqual(
        columns({
          focusBearRefreshToken: "refresh-2",
          focusBearAccessToken: "access-2",
          focusBearAccessTokenRenewAt: new Date(
            NOW.getTime() + MILLISECONDS.HOUR - FOCUS_BEAR_OAUTH.EXPIRY_SKEW_MS,
          ),
        }),
      );
    });

    it("renews at least daily, however long the access token lasts", async () => {
      oauthClient.refresh.mockResolvedValue({
        access_token: "access-2",
        expires_in: 30 * 24 * ONE_HOUR_SECONDS,
      });

      await service.resolve(USER_ID, { forceRenewal: true });

      expect(row).toEqual(
        columns({
          focusBearRefreshToken: "refresh-1",
          focusBearAccessToken: "access-2",
          focusBearAccessTokenRenewAt: new Date(
            NOW.getTime() + FOCUS_BEAR_OAUTH.MAX_ACCESS_TOKEN_AGE_MS,
          ),
        }),
      );
    });

    it("ends the connection when Focus Bear refuses the refresh token", async () => {
      oauthClient.refresh.mockRejectedValue(
        new FocusBearOAuthError(
          FOCUS_BEAR_OAUTH.INVALID_GRANT_ERROR,
          "Focus Bear token endpoint responded 403",
        ),
      );

      await expect(
        service.resolve(USER_ID, { forceRenewal: true }),
      ).resolves.toBeNull();
      expect(row).toEqual(columns({}));
    });

    it("keeps a connection that was renewed elsewhere while this renewal was refused", async () => {
      const renewedElsewhere = columns({
        focusBearRefreshToken: "refresh-from-another-task",
        focusBearAccessToken: "access-from-another-task",
        focusBearAccessTokenRenewAt: new Date(
          NOW.getTime() + MILLISECONDS.HOUR,
        ),
      });
      oauthClient.refresh.mockImplementation(async () => {
        row = { ...renewedElsewhere };
        throw new FocusBearOAuthError(
          FOCUS_BEAR_OAUTH.INVALID_GRANT_ERROR,
          "Focus Bear token endpoint responded 403",
        );
      });

      await expect(
        service.resolve(USER_ID, { forceRenewal: true }),
      ).resolves.toEqual({
        method: FOCUS_BEAR_CONNECTION_METHODS.OAUTH,
        accessToken: "access-from-another-task",
      });
      expect(oauthClient.refresh).toHaveBeenCalledWith("refresh-1");
      expect(row).toEqual(renewedElsewhere);
    });

    it("stays disconnected when a renewal finishes after the user disconnected", async () => {
      oauthClient.refresh.mockImplementation(async () => {
        await service.disconnect(USER_ID);
        return { access_token: "access-2", refresh_token: "refresh-2" };
      });

      await expect(
        service.resolve(USER_ID, { forceRenewal: true }),
      ).resolves.toBeNull();
      expect(row).toEqual(columns({}));
      expect(oauthClient.revoke.mock.calls).toEqual([
        ["refresh-1"],
        ["refresh-2"],
      ]);
    });

    it("keeps the account the user switched to while the old account was being renewed", async () => {
      const otherAccount = accessTokenOf("auth0|other", "sign-in");
      oauthClient.refresh.mockImplementation(async () => {
        await service.saveOAuthTokens(USER_ID, {
          access_token: otherAccount,
          refresh_token: "refresh-other",
          expires_in: ONE_HOUR_SECONDS,
        });
        return {
          access_token: accessTokenOf("auth0|first", "renewed"),
          refresh_token: "refresh-2",
        };
      });

      await expect(
        service.resolve(USER_ID, { forceRenewal: true }),
      ).resolves.toEqual({
        method: FOCUS_BEAR_CONNECTION_METHODS.OAUTH,
        accessToken: otherAccount,
      });
      expect(row.focusBearRefreshToken).toBe("refresh-other");
      expect(oauthClient.revoke).not.toHaveBeenCalled();
    });

    it("keeps the last tokens issued when another server task renewed the same account", async () => {
      const lastIssued = accessTokenOf("auth0|first", "last");
      oauthClient.refresh.mockImplementation(async () => {
        row.focusBearRefreshToken = "refresh-from-another-task";
        row.focusBearAccessToken = accessTokenOf("auth0|first", "other-task");
        return { access_token: lastIssued, refresh_token: "refresh-last" };
      });

      await expect(
        service.resolve(USER_ID, { forceRenewal: true }),
      ).resolves.toEqual({
        method: FOCUS_BEAR_CONNECTION_METHODS.OAUTH,
        accessToken: lastIssued,
      });
      expect(row.focusBearRefreshToken).toBe("refresh-last");
      expect(oauthClient.revoke).not.toHaveBeenCalled();
    });

    it("renews daily when Focus Bear's expiry isn't a number", async () => {
      oauthClient.refresh.mockResolvedValue({
        access_token: "access-2",
        refresh_token: "refresh-2",
        expires_in: "soon",
      });

      await service.resolve(USER_ID, { forceRenewal: true });

      expect(row.focusBearAccessTokenRenewAt).toEqual(
        new Date(NOW.getTime() + FOCUS_BEAR_OAUTH.MAX_ACCESS_TOKEN_AGE_MS),
      );
    });

    it("keeps the connection when the refresh fails for another reason", async () => {
      oauthClient.refresh.mockRejectedValue(new Error("fetch failed"));

      await expect(
        service.resolve(USER_ID, { forceRenewal: true }),
      ).rejects.toThrow("fetch failed");
      expect(row).toEqual(SIGNED_IN);
    });

    it("shares one renewal between saves made at the same time", async () => {
      await Promise.all([
        service.resolve(USER_ID, { forceRenewal: true }),
        service.resolve(USER_ID, { forceRenewal: true }),
      ]);

      expect(oauthClient.refresh).toHaveBeenCalledTimes(1);
    });

    it("falls back to a pasted token when the user never signed in", async () => {
      row = columns({ focusBearApiToken: "pasted" });

      await expect(service.resolve(USER_ID)).resolves.toEqual({
        method: FOCUS_BEAR_CONNECTION_METHODS.PASTED_TOKEN,
        accessToken: "pasted",
      });
    });

    it("returns null when nothing is connected", async () => {
      row = columns({});

      await expect(service.resolve(USER_ID)).resolves.toBeNull();
    });
  });

  describe("status", () => {
    it("reports a signed-in connection over a pasted token", async () => {
      row.focusBearApiToken = "pasted";

      await expect(service.status(USER_ID)).resolves.toEqual({
        connected: true,
        method: FOCUS_BEAR_CONNECTION_METHODS.OAUTH,
        oauthAvailable: true,
      });
    });

    it("reports a pasted token as still connected", async () => {
      row = columns({ focusBearApiToken: "pasted" });
      oauthClient.isConfigured.mockReturnValue(false);

      await expect(service.status(USER_ID)).resolves.toEqual({
        connected: true,
        method: FOCUS_BEAR_CONNECTION_METHODS.PASTED_TOKEN,
        oauthAvailable: false,
      });
    });
  });

  describe("saveOAuthTokens", () => {
    it("stores the tokens and retires a pasted token", async () => {
      row = columns({ focusBearApiToken: "pasted" });

      await service.saveOAuthTokens(USER_ID, {
        access_token: "access-1",
        refresh_token: "refresh-1",
        expires_in: ONE_HOUR_SECONDS,
      });

      expect(row).toEqual(
        expect.objectContaining({
          focusBearApiToken: null,
          focusBearRefreshToken: "refresh-1",
          focusBearAccessToken: "access-1",
        }),
      );
    });

    it("refuses tokens without a refresh token, which couldn't be renewed", async () => {
      await expect(
        service.saveOAuthTokens(USER_ID, { access_token: "access-1" }),
      ).rejects.toBeInstanceOf(FocusBearOAuthError);
      expect(row).toEqual(SIGNED_IN);
    });
  });

  describe("disconnect", () => {
    it("clears every credential and revokes the refresh token", async () => {
      row.focusBearApiToken = "pasted";

      await service.disconnect(USER_ID);

      expect(row).toEqual(columns({}));
      expect(oauthClient.revoke).toHaveBeenCalledWith("refresh-1");
    });

    it("still disconnects when Focus Bear can't revoke the token", async () => {
      oauthClient.revoke.mockRejectedValue(new Error("fetch failed"));

      await expect(service.disconnect(USER_ID)).resolves.toBeUndefined();
      expect(row).toEqual(columns({}));
    });

    it("doesn't call Focus Bear for a pasted token", async () => {
      row = columns({ focusBearApiToken: "pasted" });

      await service.disconnect(USER_ID);

      expect(oauthClient.revoke).not.toHaveBeenCalled();
    });
  });
});
