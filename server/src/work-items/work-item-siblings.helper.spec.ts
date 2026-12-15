import type { Repository } from "typeorm";

import type { Email } from "../database/entities/email.entity";
import {
  findWorkItemArchiveEmailIds,
  findWorkItemProviderThreadIds,
  findWorkItemSiblingEmailIds,
} from "./work-item-siblings.helper";

function repositoryReturning(rows: unknown[]) {
  const query = jest.fn().mockResolvedValue(rows);
  return { repository: { query } as unknown as Repository<Email>, query };
}

describe("work-item siblings", () => {
  const originalFlag = process.env.WORK_ITEM_GROUPING_ENABLED;
  afterEach(() => {
    if (originalFlag === undefined) {
      delete process.env.WORK_ITEM_GROUPING_ENABLED;
    } else {
      process.env.WORK_ITEM_GROUPING_ENABLED = originalFlag;
    }
  });

  describe("findWorkItemSiblingEmailIds", () => {
    it("finds the emails in the item's other open threads", async () => {
      const { repository, query } = repositoryReturning([
        { id: "email-2" },
        { id: "email-3" },
      ]);

      const ids = await findWorkItemSiblingEmailIds(repository, "user-1", [
        "email-1",
      ]);

      expect(ids).toEqual(["email-2", "email-3"]);
      const [sql, params] = query.mock.calls[0];
      expect(sql).toContain('thread."isArchived" = false');
      expect(sql).toContain("email.id <> ALL($2)");
      expect(sql).not.toContain('"isRead" = false');
      expect(params).toEqual(["user-1", ["email-1"]]);
    });

    it("limits to unread emails when asked", async () => {
      const { repository, query } = repositoryReturning([]);

      await findWorkItemSiblingEmailIds(repository, "user-1", ["email-1"], {
        unreadOnly: true,
      });

      expect(query.mock.calls[0][0]).toContain('email."isRead" = false');
    });

    it("does not query for an empty selection or with grouping off", async () => {
      const { repository, query } = repositoryReturning([]);

      expect(
        await findWorkItemSiblingEmailIds(repository, "user-1", []),
      ).toEqual([]);
      process.env.WORK_ITEM_GROUPING_ENABLED = "false";
      expect(
        await findWorkItemSiblingEmailIds(repository, "user-1", ["email-1"]),
      ).toEqual([]);
      expect(query).not.toHaveBeenCalled();
    });
  });

  describe("findWorkItemArchiveEmailIds", () => {
    it("keeps a Triage row and an Action row of one item apart", async () => {
      const { repository, query } = repositoryReturning([{ id: "email-2" }]);

      expect(
        await findWorkItemArchiveEmailIds(repository, "user-1", ["email-1"]),
      ).toEqual(["email-2"]);

      const [sql, params] = query.mock.calls[0];
      expect(params).toEqual(["user-1", ["email-1"]]);
      expect(sql).toContain('thread."isArchived" = false');
      // A Triage row archives unstarred threads only.
      expect(sql).toMatch(/ELSE thread\."starCount" = 0\s+END/);
      // An Action row archives starred threads, and unstarred ones it hid.
      expect(sql).toMatch(
        /WHEN given_thread\."starCount" > 0\s+THEN thread\."starCount" > 0\s+OR \(/,
      );
    });

    it("does not query for an empty selection or with grouping off", async () => {
      const { repository, query } = repositoryReturning([]);

      expect(
        await findWorkItemArchiveEmailIds(repository, "user-1", []),
      ).toEqual([]);
      process.env.WORK_ITEM_GROUPING_ENABLED = "false";
      expect(
        await findWorkItemArchiveEmailIds(repository, "user-1", ["email-1"]),
      ).toEqual([]);
      expect(query).not.toHaveBeenCalled();
    });
  });

  describe("findWorkItemProviderThreadIds", () => {
    const email = { id: "email-1", threadId: "provider-thread-1" };

    it("lists every thread of the item, archived ones included", async () => {
      const { repository, query } = repositoryReturning([
        { threadId: "provider-thread-1" },
        { threadId: "provider-thread-2" },
      ]);

      expect(
        await findWorkItemProviderThreadIds(repository, "user-1", email),
      ).toEqual(["provider-thread-1", "provider-thread-2"]);
      expect(query.mock.calls[0][0]).not.toContain("isArchived");
    });

    it("falls back to the email's own thread for ordinary mail", async () => {
      const { repository } = repositoryReturning([]);

      expect(
        await findWorkItemProviderThreadIds(repository, "user-1", email),
      ).toEqual(["provider-thread-1"]);
    });
  });
});
