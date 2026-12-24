import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { PassportStrategy } from "@nestjs/passport";
import { Request } from "express";
import { ExtractJwt, Strategy } from "passport-jwt";

import { AUTH_CONSTANTS } from "../constants/auth-constants";
import { NODE_ENV_VALUES } from "../constants/domain-types";
import { MILLISECONDS } from "../constants/time-constants";
import { UsersService } from "../users/users.service";
import { jwtCookieOptions } from "./jwt-cookie.util";
import { readCookie } from "./read-cookie.util";
import {
  isSessionPastMaxLifetime,
  planSessionRenewal,
} from "./session-renewal";

interface JwtPayload {
  sub: string;
  email?: string;
  /** Issued-at timestamp (seconds since epoch) — set automatically by JwtService.sign() */
  iat?: number;
  /**
   * Set to true in MFA-elevated tokens (after TOTP verification).
   * Required for access to admin endpoints (SAQ Q35 / GAP-2).
   */
  mfaVerified?: boolean;
  /** Set on step-up tokens, which are not session tokens. */
  stepUp?: boolean;
  /**
   * Epoch-ms timestamp of the TOTP verification that produced this elevated
   * token. AdminGuard treats elevation as valid only within a recency window,
   * independent of the token's own (session-length) expiry.
   */
  mfaVerifiedAt?: number;
  /** Epoch ms of the sign-in that started this session (see session-renewal.ts). */
  authTime?: number;
}

/**
 * Extracts the JWT from the HttpOnly cookie. Returns null when the cookie is
 * absent so passport-jwt falls through to the next extractor.
 */
function extractFromCookie(req: Request): string | null {
  return readCookie(req, AUTH_CONSTANTS.COOKIE_NAME);
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {
    super({
      passReqToCallback: true,
      // Dual-read: HttpOnly cookie first (browser clients), Bearer header as fallback
      // (API clients, mobile apps, backward-compat during transition). OWASP ASVS GAP-4.
      jwtFromRequest: ExtractJwt.fromExtractors([
        extractFromCookie,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>("JWT_SECRET"),
    });
  }

  async validate(req: Request, payload: JwtPayload) {
    // A step-up token only confirms a sensitive action (X-Step-Up-Token); it
    // is signed with the same key but must never work as a session.
    if (payload.stepUp || isSessionPastMaxLifetime(payload, Date.now())) {
      throw new UnauthorizedException();
    }
    const user = await this.usersService.findOneForAuth(payload.sub);
    if (!user) {
      throw new UnauthorizedException();
    }

    // Invalidate tokens that were issued before the user's last password change.
    // This satisfies OWASP ASVS requirements 3.3.1 and 3.3.2: logout and password
    // changes must invalidate existing session tokens.
    if (user.passwordChangedAt && Number.isFinite(payload.iat)) {
      const tokenIssuedAtMs = (payload.iat as number) * MILLISECONDS.SECOND;
      if (tokenIssuedAtMs < user.passwordChangedAt.getTime()) {
        throw new UnauthorizedException(
          "Session invalidated due to password change. Please log in again.",
        );
      }
    }

    // lastActivityAt is now included in the findOneForAuth SELECT — no extra DB query needed
    const lastActivity = user.lastActivityAt ?? null;
    const needsTouch =
      !lastActivity || Date.now() - lastActivity.getTime() > MILLISECONDS.HOUR;
    if (needsTouch) {
      // Fire-and-forget, but never silently: persistent failures here are an
      // early signal of DB trouble on the auth hot path.
      this.usersService.updateLastActivity(payload.sub).catch((error) => {
        this.logger.warn(
          `Failed to update lastActivityAt for user ${payload.sub}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
    }

    this.renewSessionCookie(req, payload);

    return {
      userId: user.id,
      email: user.email,
      mfaVerified: payload.mfaVerified === true,
      mfaVerifiedAt: payload.mfaVerifiedAt,
      authTime: payload.authTime,
    };
  }

  /**
   * Re-issues an ageing session cookie so an active user is not signed out
   * seven days after signing in. Only the browser cookie is renewed: a Bearer
   * token belongs to its caller, which has nowhere to receive a new one.
   */
  private renewSessionCookie(req: Request, payload: JwtPayload): void {
    if (!readCookie(req, AUTH_CONSTANTS.COOKIE_NAME)) return;
    const renewal = planSessionRenewal(payload, Date.now());
    if (!renewal || !req.res) return;
    const token = this.jwtService.sign(renewal.claims, {
      expiresIn: Math.floor(renewal.lifetimeMs / MILLISECONDS.SECOND),
    });
    req.res.cookie(
      AUTH_CONSTANTS.COOKIE_NAME,
      token,
      jwtCookieOptions(
        process.env.NODE_ENV === NODE_ENV_VALUES.PRODUCTION,
        renewal.lifetimeMs,
      ),
    );
  }
}
