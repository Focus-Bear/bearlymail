import { ExecutionContext, Injectable, Logger, Optional } from "@nestjs/common";
import { AuthGuard, AuthModuleOptions } from "@nestjs/passport";
import { Request, Response } from "express";

import { NODE_ENV_VALUES } from "../constants/domain-types";
import { GOOGLE_SIGN_IN_CONSENT } from "../constants/google-oauth-scopes";

@Injectable()
export class GoogleAuthGuard extends AuthGuard("google") {
  private readonly logger = new Logger(GoogleAuthGuard.name);

  /**
   * Nest 12 reads `@Optional()` constructor metadata with `Reflect.getOwnMetadata`
   * instead of `Reflect.getMetadata`, so the optional `AuthModuleOptions` parameter
   * declared on the `AuthGuard()` mixin is no longer inherited by subclasses.
   * Without re-declaring it here, Nest treats `AuthModuleOptions` as required and
   * every module using this guard fails to boot unless it imports `PassportModule`.
   */
  constructor(@Optional() options?: AuthModuleOptions) {
    super(options);
  }

  /**
   * Forward the signed connect-state (`?state=`) from the /connect endpoint on
   * to the provider so it round-trips back to the callback. Without this,
   * Passport drops the state, the callback can't tell it's a "connect" flow,
   * and it falls through to login — switching to the provider's account
   * instead of linking the new mailbox to the current user. Plain login has no
   * `state`, so it is unaffected.
   */
  getAuthenticateOptions(context: ExecutionContext) {
    const http = context.switchToHttp();
    const query = http.getRequest<Request>().query ?? {};
    const { state } = query;
    if (typeof state === "string" && state.length > 0) {
      // Linking a mailbox stores its refresh token, which Google only sends
      // from the consent screen.
      return { state, prompt: GOOGLE_SIGN_IN_CONSENT.PROMPT };
    }
    if (
      query[GOOGLE_SIGN_IN_CONSENT.QUERY_PARAM] !==
      GOOGLE_SIGN_IN_CONSENT.QUERY_VALUE
    ) {
      // A consent screen the user left must not use up this sign-in's one retry.
      http
        .getResponse<Response>()
        .clearCookie(GOOGLE_SIGN_IN_CONSENT.COOKIE_NAME);
      return {};
    }
    http
      .getResponse<Response>()
      .cookie(
        GOOGLE_SIGN_IN_CONSENT.COOKIE_NAME,
        GOOGLE_SIGN_IN_CONSENT.QUERY_VALUE,
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === NODE_ENV_VALUES.PRODUCTION,
          // Lax: the cookie must ride along on Google's top-level redirect back.
          sameSite: "lax",
          maxAge: GOOGLE_SIGN_IN_CONSENT.COOKIE_MAX_AGE_MS,
        },
      );
    return { prompt: GOOGLE_SIGN_IN_CONSENT.PROMPT };
  }

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    this.logger.debug(
      `[canActivate] Called for ${request.method} ${request.url?.split("?")[0]} - has code: ${!!request.query?.code}`,
    );
    return super.canActivate(context);
  }

  handleRequest<TUser = unknown>(
    err: Error | null,
    user: TUser | false,
    info: unknown,
    context: ExecutionContext,
  ): TUser {
    const request = context.switchToHttp().getRequest();

    // If authentication succeeded, return the user
    if (user && !err) {
      this.logger.debug(`[handleRequest] Auth successful`);
      return user;
    }

    // If there's an error or no user, attach the error to the request
    // so the controller can handle it and redirect appropriately
    this.logger.warn(
      `[handleRequest] Auth failed - err: ${err?.message || "null"}, user: ${user ? "present" : "false"}, info: ${JSON.stringify(info)}`,
    );

    // The error might come through as `err` or through `info` depending on how Passport handles it
    // Check both sources for the error message
    let errorMessage = "Authentication failed";
    if (err?.message) {
      errorMessage = err.message;
    } else if (info && typeof info === "object" && "message" in info) {
      errorMessage = (info as { message: string }).message;
    } else if (info && typeof info === "string") {
      errorMessage = info;
    }

    request.authError = new Error(errorMessage);
    // Return a placeholder to allow the request to continue to the controller
    return { authFailed: true } as TUser;
  }
}
