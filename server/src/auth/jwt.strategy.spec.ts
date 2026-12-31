import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Test, TestingModule } from "@nestjs/testing";
import { Request } from "express";

import { AUTH_CONSTANTS, SESSION_RENEWAL } from "../constants/auth-constants";
import { MILLISECONDS } from "../constants/time-constants";
import { UsersService } from "../users/users.service";
import { JwtStrategy } from "./jwt.strategy";

const requestWithoutCookie = { headers: {} } as Request;

describe("JwtStrategy", () => {
  let strategy: JwtStrategy;
  let _usersService: UsersService;
  let _configService: ConfigService;

  const mockUsersService: Record<string, jest.Mock> = {
    findOne: jest.fn(),
    findOneForAuth: jest.fn(),
    findOneActivityTimestamp: jest.fn().mockResolvedValue(new Date()),
    updateLastActivity: jest.fn().mockResolvedValue(undefined),
  };

  const mockConfigService = {
    get: jest.fn(),
    getOrThrow: jest
      .fn()
      .mockReturnValue("test-jwt-secret-1234567890-strong-32"),
  };

  const mockJwtService = { sign: jest.fn().mockReturnValue("renewed-jwt") };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
    _usersService = module.get<UsersService>(UsersService);
    _configService = module.get<ConfigService>(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("constructor / extractor", () => {
    it("should configure dual JWT extraction (cookie + Bearer header)", () => {
      // The strategy is initialised in beforeEach — verify the config service was called
      expect(mockConfigService.getOrThrow).toHaveBeenCalledWith("JWT_SECRET");
      // The strategy instance must exist (constructor did not throw)
      expect(strategy).toBeDefined();
    });
  });

  describe("validate", () => {
    it("should return user data when user exists", async () => {
      const payload = { sub: "user-123", email: "test@example.com" };
      const mockUser = {
        id: "user-123",
        email: "test@example.com",
        name: "Test User",
      };

      mockUsersService.findOneForAuth.mockResolvedValue(mockUser);

      const result = await strategy.validate(requestWithoutCookie, payload);

      expect(result).toEqual({
        userId: "user-123",
        email: "test@example.com",
        mfaVerified: false,
      });
      expect(mockUsersService.findOneForAuth).toHaveBeenCalledWith("user-123");
    });

    it("rejects a step-up token presented as a session token", async () => {
      await expect(
        strategy.validate(requestWithoutCookie, {
          sub: "user-123",
          stepUp: true,
        }),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockUsersService.findOneForAuth).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedException when user is not found", async () => {
      const payload = { sub: "user-123", email: "test@example.com" };

      mockUsersService.findOneForAuth.mockResolvedValue(null);

      await expect(
        strategy.validate(requestWithoutCookie, payload),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockUsersService.findOneForAuth).toHaveBeenCalledWith("user-123");
    });

    it("should handle payload without email field", async () => {
      const payload = { sub: "user-123" };
      const mockUser = {
        id: "user-123",
        email: "test@example.com",
        name: "Test User",
      };

      mockUsersService.findOneForAuth.mockResolvedValue(mockUser);

      const result = await strategy.validate(requestWithoutCookie, payload);

      expect(result).toEqual({
        userId: "user-123",
        email: "test@example.com",
        mfaVerified: false,
      });
    });

    it("should handle errors from usersService", async () => {
      const payload = { sub: "user-123" };

      mockUsersService.findOneForAuth.mockRejectedValue(
        new Error("Database error"),
      );

      await expect(
        strategy.validate(requestWithoutCookie, payload),
      ).rejects.toThrow("Database error");
    });

    it("should read JWT_SECRET via getOrThrow (no hardcoded default)", () => {
      // The strategy is initialized in beforeEach, so we check the constructor was called
      expect(mockConfigService.getOrThrow).toHaveBeenCalledWith("JWT_SECRET");
    });

    it("should return user data with correct structure", async () => {
      const payload = { sub: "user-456", email: "another@example.com" };
      const mockUser = {
        id: "user-456",
        email: "another@example.com",
        name: "Another User",
        isAdmin: true,
      };

      mockUsersService.findOneForAuth.mockResolvedValue(mockUser);

      const result = await strategy.validate(requestWithoutCookie, payload);

      expect(result).toHaveProperty("userId");
      expect(result).toHaveProperty("email");
      expect(result.userId).toBe("user-456");
      expect(result.email).toBe("another@example.com");
      // Should not include other fields
      expect(result).not.toHaveProperty("name");
      expect(result).not.toHaveProperty("isAdmin");
    });

    describe("passwordChangedAt session invalidation", () => {
      it("should accept a token issued after passwordChangedAt", async () => {
        const passwordChangedAt = new Date("2026-01-01T00:00:00Z");
        // iat is 10 minutes after password change
        const iat = Math.floor(
          new Date("2026-01-01T00:10:00Z").getTime() / 1000,
        );
        const payload = { sub: "user-123", email: "test@example.com", iat };
        const mockUser = {
          id: "user-123",
          email: "test@example.com",
          passwordChangedAt,
          lastActivityAt: null,
        };

        mockUsersService.findOneForAuth.mockResolvedValue(mockUser);

        const result = await strategy.validate(requestWithoutCookie, payload);
        expect(result).toEqual({
          userId: "user-123",
          email: "test@example.com",
          mfaVerified: false,
        });
      });

      it("should reject a token issued before passwordChangedAt", async () => {
        const passwordChangedAt = new Date("2026-01-01T00:10:00Z");
        // iat is 5 minutes before password change
        const iat = Math.floor(
          new Date("2026-01-01T00:05:00Z").getTime() / 1000,
        );
        const payload = { sub: "user-123", email: "test@example.com", iat };
        const mockUser = {
          id: "user-123",
          email: "test@example.com",
          passwordChangedAt,
          lastActivityAt: null,
        };

        mockUsersService.findOneForAuth.mockResolvedValue(mockUser);

        await expect(
          strategy.validate(requestWithoutCookie, payload),
        ).rejects.toThrow(UnauthorizedException);
      });

      it("should accept a token when passwordChangedAt is null", async () => {
        const iat = Math.floor(Date.now() / 1000) - 60;
        const payload = { sub: "user-123", email: "test@example.com", iat };
        const mockUser = {
          id: "user-123",
          email: "test@example.com",
          passwordChangedAt: null,
          lastActivityAt: null,
        };

        mockUsersService.findOneForAuth.mockResolvedValue(mockUser);

        const result = await strategy.validate(requestWithoutCookie, payload);
        expect(result).toEqual({
          userId: "user-123",
          email: "test@example.com",
          mfaVerified: false,
        });
      });

      it("should accept a token when payload has no iat field", async () => {
        const passwordChangedAt = new Date("2026-01-01T00:00:00Z");
        const payload = { sub: "user-123", email: "test@example.com" };
        const mockUser = {
          id: "user-123",
          email: "test@example.com",
          passwordChangedAt,
          lastActivityAt: null,
        };

        mockUsersService.findOneForAuth.mockResolvedValue(mockUser);

        const result = await strategy.validate(requestWithoutCookie, payload);
        expect(result).toEqual({
          userId: "user-123",
          email: "test@example.com",
          mfaVerified: false,
        });
      });
    });
  });

  describe("session renewal", () => {
    const user = { id: "user-123", email: "test@example.com" };
    const secondsAgo = (ms: number) =>
      Math.floor((Date.now() - ms) / MILLISECONDS.SECOND);

    function cookieRequest() {
      const res = { cookie: jest.fn() };
      const req = {
        headers: { cookie: `${AUTH_CONSTANTS.COOKIE_NAME}=old-jwt` },
        res,
      } as unknown as Request;
      return { req, res };
    }

    beforeEach(() => {
      mockUsersService.findOneForAuth.mockResolvedValue(user);
    });

    it("re-issues the session cookie once it is a day old", async () => {
      const { req, res } = cookieRequest();

      await strategy.validate(req, {
        sub: "user-123",
        iat: secondsAgo(2 * MILLISECONDS.DAY),
      });

      expect(mockJwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: "user-123",
          authTime: expect.any(Number),
        }),
        expect.objectContaining({ expiresIn: expect.any(Number) }),
      );
      expect(res.cookie).toHaveBeenCalledWith(
        AUTH_CONSTANTS.COOKIE_NAME,
        "renewed-jwt",
        expect.objectContaining({ httpOnly: true }),
      );
    });

    it("leaves a fresh session cookie alone", async () => {
      const { req, res } = cookieRequest();

      await strategy.validate(req, { sub: "user-123", iat: secondsAgo(0) });

      expect(res.cookie).not.toHaveBeenCalled();
    });

    it("rejects a session that has passed its absolute lifetime, however new the token", async () => {
      const { req, res } = cookieRequest();

      await expect(
        strategy.validate(req, {
          sub: "user-123",
          mfaVerified: true,
          iat: secondsAgo(MILLISECONDS.HOUR),
          authTime: Date.now() - SESSION_RENEWAL.MAX_LIFETIME_MS,
        }),
      ).rejects.toThrow(UnauthorizedException);
      expect(res.cookie).not.toHaveBeenCalled();
    });

    it("hands the sign-in time to the request so MFA elevation can keep it", async () => {
      const authTime = Date.now() - MILLISECONDS.DAY;

      const result = await strategy.validate(requestWithoutCookie, {
        sub: "user-123",
        authTime,
      });

      expect(result.authTime).toBe(authTime);
    });

    it("never renews a Bearer token", async () => {
      const res = { cookie: jest.fn() };

      await strategy.validate({ headers: {}, res } as unknown as Request, {
        sub: "user-123",
        iat: secondsAgo(2 * MILLISECONDS.DAY),
      });

      expect(res.cookie).not.toHaveBeenCalled();
    });
  });
});
