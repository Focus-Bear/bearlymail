import { getMetadataArgsStorage } from "typeorm";

import { User } from "./user.entity";

/**
 * `save()` on a loaded user writes every encrypted column back, changed or not
 * (a new IV makes each one look changed). The Focus Bear refresh token is
 * replaced on every renewal, so a user loaded a moment earlier would put the
 * used one back, or undo a disconnect.
 */
describe("User entity Focus Bear credentials", () => {
  it.each([
    "focusBearApiToken",
    "focusBearRefreshToken",
    "focusBearAccessToken",
    "focusBearAccessTokenRenewAt",
  ])("leaves %s out of an ordinary user load", (propertyName) => {
    const column = getMetadataArgsStorage().columns.find(
      (col) => col.target === User && col.propertyName === propertyName,
    );

    expect(column?.options.select).toBe(false);
  });
});
