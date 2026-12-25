import { ExecutionContext } from "@nestjs/common";

import { GOOGLE_SIGN_IN_CONSENT } from "../constants/google-oauth-scopes";
import { GoogleAuthGuard } from "./google-auth.guard";

function contextFor(query: Record<string, string>) {
  const response = { cookie: jest.fn(), clearCookie: jest.fn() };
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ query }),
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
  return { context, response };
}

describe("GoogleAuthGuard.getAuthenticateOptions", () => {
  const guard = new GoogleAuthGuard();

  it("signs in without the consent screen by default", () => {
    const { context, response } = contextFor({});

    expect(guard.getAuthenticateOptions(context)).toEqual({});
    expect(response.cookie).not.toHaveBeenCalled();
  });

  it("forgets a consent screen the user left, so this sign-in can still ask for it", () => {
    const { context, response } = contextFor({});

    guard.getAuthenticateOptions(context);

    expect(response.clearCookie).toHaveBeenCalledWith(
      GOOGLE_SIGN_IN_CONSENT.COOKIE_NAME,
    );
  });

  it("asks for consent and remembers it when the sign-in requests consent", () => {
    const { context, response } = contextFor({
      [GOOGLE_SIGN_IN_CONSENT.QUERY_PARAM]: GOOGLE_SIGN_IN_CONSENT.QUERY_VALUE,
    });

    expect(guard.getAuthenticateOptions(context)).toEqual({
      prompt: GOOGLE_SIGN_IN_CONSENT.PROMPT,
    });
    expect(response.cookie).toHaveBeenCalledWith(
      GOOGLE_SIGN_IN_CONSENT.COOKIE_NAME,
      GOOGLE_SIGN_IN_CONSENT.QUERY_VALUE,
      expect.objectContaining({ httpOnly: true, sameSite: "lax" }),
    );
  });

  it("forwards the connect state and asks for consent so the new mailbox gets a refresh token", () => {
    const { context } = contextFor({ state: "signed-state" });

    expect(guard.getAuthenticateOptions(context)).toEqual({
      state: "signed-state",
      prompt: GOOGLE_SIGN_IN_CONSENT.PROMPT,
    });
  });
});
