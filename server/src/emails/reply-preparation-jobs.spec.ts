import type { Logger } from "@nestjs/common";
import type { PgBoss } from "pg-boss";

import { JOB_NAMES } from "../constants/job-names";
import { autoResponderJobKey, faqDraftJobKey } from "../queue/job-dedupe";
import { queueReplyPreparationJobs } from "./reply-preparation-jobs";

const EMAIL = { id: "email-1", userId: "user-1", emailThreadId: "thread-1" };

describe("queueReplyPreparationJobs", () => {
  const send = jest.fn();
  const logger = { debug: jest.fn(), error: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    send.mockResolvedValue("job-id");
  });

  it("queues the auto-responder and the Q&A draft for the thread, each deduped per thread", () => {
    queueReplyPreparationJobs(
      { send } as unknown as PgBoss,
      logger as unknown as Logger,
      EMAIL,
    );

    const payload = {
      userId: EMAIL.userId,
      emailThreadId: EMAIL.emailThreadId,
    };
    expect(send).toHaveBeenCalledWith(
      JOB_NAMES.AUTO_RESPONDER,
      payload,
      expect.objectContaining({
        singletonKey: autoResponderJobKey(EMAIL.emailThreadId),
      }),
    );
    expect(send).toHaveBeenCalledWith(
      JOB_NAMES.FAQ_DRAFT,
      payload,
      expect.objectContaining({
        singletonKey: faqDraftJobKey(EMAIL.emailThreadId),
      }),
    );
  });

  it("logs a failed enqueue instead of throwing", async () => {
    send.mockRejectedValue(new Error("queue down"));

    expect(() =>
      queueReplyPreparationJobs(
        { send } as unknown as PgBoss,
        logger as unknown as Logger,
        EMAIL,
      ),
    ).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));

    expect(logger.error).toHaveBeenCalledTimes(2);
  });
});
