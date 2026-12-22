import { AUTH_CONSTANTS, SESSION_RENEWAL } from "../constants/auth-constants";
import { MILLISECONDS } from "../constants/time-constants";
import { planSessionRenewal } from "./session-renewal";

const NOW = Date.UTC(2026, 11, 22);
const issuedMsAgo = (ms: number) => (NOW - ms) / MILLISECONDS.SECOND;

describe("planSessionRenewal", () => {
  it("keeps a session cookie younger than a day", () => {
    expect(
      planSessionRenewal(
        { sub: "u", iat: issuedMsAgo(MILLISECONDS.HOUR) },
        NOW,
      ),
    ).toBeNull();
  });

  it("renews an older cookie for a full week, keeping its claims and sign-in time", () => {
    const authTime = NOW - 3 * MILLISECONDS.DAY;
    const renewal = planSessionRenewal(
      {
        sub: "u",
        email: "e",
        mfaVerified: true,
        mfaVerifiedAt: authTime,
        authTime,
        iat: issuedMsAgo(2 * MILLISECONDS.DAY),
        exp: 1,
      },
      NOW,
    );

    expect(renewal).toEqual({
      claims: {
        sub: "u",
        email: "e",
        mfaVerified: true,
        mfaVerifiedAt: authTime,
        authTime,
      },
      lifetimeMs: AUTH_CONSTANTS.COOKIE_MAX_AGE_MS,
    });
  });

  it("counts a token without authTime from its own issue time", () => {
    const iatMsAgo = 2 * MILLISECONDS.DAY;
    const renewal = planSessionRenewal(
      { sub: "u", iat: issuedMsAgo(iatMsAgo) },
      NOW,
    );

    expect(renewal?.claims.authTime).toBe(NOW - iatMsAgo);
  });

  it("shortens the last renewal so the session ends at its absolute cap", () => {
    const remainingMs = 3 * MILLISECONDS.DAY;
    const authTime = NOW - SESSION_RENEWAL.MAX_LIFETIME_MS + remainingMs;

    const renewal = planSessionRenewal(
      { sub: "u", authTime, iat: issuedMsAgo(2 * MILLISECONDS.DAY) },
      NOW,
    );

    expect(renewal?.lifetimeMs).toBe(remainingMs);
  });

  it("stops renewing once the session is within a day of its cap", () => {
    const authTime = NOW - SESSION_RENEWAL.MAX_LIFETIME_MS + MILLISECONDS.HOUR;

    expect(
      planSessionRenewal(
        { sub: "u", authTime, iat: issuedMsAgo(2 * MILLISECONDS.DAY) },
        NOW,
      ),
    ).toBeNull();
  });
});
