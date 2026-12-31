import { Logger } from "@nestjs/common";

import { BeforeAccountDeletionHooks } from "./account-deletion-hooks";

describe("BeforeAccountDeletionHooks", () => {
  const logger = { warn: jest.fn() } as unknown as Logger;

  it("swallows a failing best-effort step", async () => {
    const hooks = new BeforeAccountDeletionHooks(logger);
    hooks.register(async () => {
      throw new Error("mailbox unreachable");
    });

    await expect(hooks.run("user-fixture")).resolves.toEqual({
      stillSnoozedThreads: 0,
    });
  });

  it("stops at a failing required step before any best-effort step runs", async () => {
    const hooks = new BeforeAccountDeletionHooks(logger);
    const bestEffort = jest.fn().mockResolvedValue({ stillSnoozedThreads: 1 });
    hooks.register(bestEffort);
    hooks.registerRequired(async () => {
      throw new Error("billing not stopped");
    });

    await expect(hooks.run("user-fixture")).rejects.toThrow(
      "billing not stopped",
    );
    expect(bestEffort).not.toHaveBeenCalled();
  });

  it("runs best-effort steps once the required ones succeed", async () => {
    const hooks = new BeforeAccountDeletionHooks(logger);
    const required = jest.fn().mockResolvedValue(undefined);
    hooks.registerRequired(required);
    hooks.register(async () => ({ stillSnoozedThreads: 2 }));

    await expect(hooks.run("user-fixture")).resolves.toEqual({
      stillSnoozedThreads: 2,
    });
    expect(required).toHaveBeenCalledWith("user-fixture");
  });
});
