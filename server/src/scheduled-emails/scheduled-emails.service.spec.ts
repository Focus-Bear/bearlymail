import { Test, TestingModule } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { ContactsService } from "../contacts/contacts.service";
import { ScheduledEmail } from "../database/entities/scheduled-email.entity";
import { EmailProviderManager } from "../emails/email-provider-manager.service";
import { EmailsService } from "../emails/emails.service";
import { UserEncryptionService } from "../encryption/user-encryption.service";
import { FollowUpsService } from "../follow-ups/follow-ups.service";
import { createPassThroughTrackedEmailSender } from "../test/helpers/tracked-email-sender.mock";
import { UsersService } from "../users/users.service";
import {
  CreateScheduledEmailDto,
  ScheduledEmailsService,
} from "./scheduled-emails.service";

const mockRepository = () => ({
  create: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
});

describe("ScheduledEmailsService", () => {
  let service: ScheduledEmailsService;
  let repo: jest.Mocked<Repository<ScheduledEmail>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduledEmailsService,
        createPassThroughTrackedEmailSender(),
        {
          provide: getRepositoryToken(ScheduledEmail),
          useFactory: mockRepository,
        },
        { provide: EmailProviderManager, useValue: {} },
        { provide: EmailsService, useValue: {} },
        { provide: UserEncryptionService, useValue: {} },
        { provide: ContactsService, useValue: {} },
        { provide: UsersService, useValue: {} },
        {
          provide: FollowUpsService,
          useValue: { createFollowUpForSentMessage: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(ScheduledEmailsService);
    repo = module.get(getRepositoryToken(ScheduledEmail));
  });

  describe("scheduleEmail", () => {
    it("saves a scheduled reply with a non-UUID provider thread ID", async () => {
      const dto: CreateScheduledEmailDto = {
        emailType: "reply",
        // Gmail thread IDs are short hex strings — NOT UUIDs.
        // Before the fix, this caused: "invalid input syntax for type uuid".
        threadId: "19deabad8035dc29",
        emailId: "3369f13c-f07b-4549-aee5-e7a15c2ac848",
        to: [{ email: "someone@example.com", name: "Someone" }],
        subject: "Re: Test",
        body: "Scheduled reply body",
        scheduledSendAt: new Date("2025-05-20T08:00:00Z"),
        userTimezone: "Asia/Manila",
      };

      const fakeEntity = { id: "abc-123", ...dto, status: "pending" };
      repo.create.mockReturnValue(fakeEntity as any);
      repo.save.mockResolvedValue(fakeEntity as any);

      const result = await service.scheduleEmail("user-uuid", dto);

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "user-uuid",
          threadId: "19deabad8035dc29",
          emailId: "3369f13c-f07b-4549-aee5-e7a15c2ac848",
          to: [{ email: "someone@example.com", name: "Someone" }],
          subject: "Re: Test",
          body: "Scheduled reply body",
          status: "pending",
        }),
      );
      expect(repo.save).toHaveBeenCalledWith(fakeEntity);
      expect(result.id).toBe("abc-123");
    });

    it("saves a scheduled reply with cc and bcc", async () => {
      const dto: CreateScheduledEmailDto = {
        emailType: "reply",
        threadId: "19deabad8035dc29",
        emailId: "3369f13c-f07b-4549-aee5-e7a15c2ac848",
        to: [{ email: "to@example.com" }],
        cc: [{ email: "cc@example.com" }],
        bcc: [{ email: "bcc@example.com" }],
        subject: "Re: Test",
        body: "Body",
        scheduledSendAt: new Date("2025-05-20T08:00:00Z"),
      };

      const fakeEntity = { id: "def-456", ...dto, status: "pending" };
      repo.create.mockReturnValue(fakeEntity as any);
      repo.save.mockResolvedValue(fakeEntity as any);

      const result = await service.scheduleEmail("user-uuid", dto);

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          cc: [{ email: "cc@example.com" }],
          bcc: [{ email: "bcc@example.com" }],
        }),
      );
      expect(result.id).toBe("def-456");
    });

    it("sets null for optional fields when not provided", async () => {
      const dto: CreateScheduledEmailDto = {
        emailType: "reply",
        to: [{ email: "to@example.com" }],
        subject: "Test",
        body: "Body",
        scheduledSendAt: new Date("2025-05-20T08:00:00Z"),
      };

      const fakeEntity = { id: "ghi-789", status: "pending" };
      repo.create.mockReturnValue(fakeEntity as any);
      repo.save.mockResolvedValue(fakeEntity as any);

      await service.scheduleEmail("user-uuid", dto);

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: null,
          emailId: null,
          cc: null,
          bcc: null,
          attachments: null,
          errorMessage: null,
          sentAt: null,
        }),
      );
    });
  });

  describe("sendScheduledEmail (reply html rendering)", () => {
    const wireSendMocks = (sendReply: jest.Mock) => {
      (service as any).usersService = {
        findOne: jest.fn().mockResolvedValue({ emailSignature: null }),
      };
      (service as any).emailProviderManager = {
        getPrimaryProvider: jest.fn().mockResolvedValue({ sendReply }),
      };
      (service as any).emailsService = {
        getEmailById: jest.fn().mockResolvedValue({ id: "email-1" }),
      };
      (service as any).contactsService = {
        incrementContactFrequency: jest.fn().mockResolvedValue(undefined),
      };
      repo.save.mockResolvedValue({} as any);
    };

    const replyEntity = (body: string): ScheduledEmail =>
      ({
        id: "sched-1",
        userId: "user-1",
        emailType: "reply",
        emailId: "email-1",
        threadId: "19deabad8035dc29",
        to: [{ email: "someone@example.com" }],
        cc: [],
        bcc: [],
        subject: "Re: Test",
        body,
        attachments: null,
        forwardAttachmentIds: null,
      }) as unknown as ScheduledEmail;

    it("sends an htmlBody so HTML replies render (regression: raw <p> tags)", async () => {
      const sendReply = jest.fn().mockResolvedValue({});
      wireSendMocks(sendReply);

      await (service as any).sendScheduledEmail(
        replyEntity("<p>Thanks Nicola.</p><p>cheers,</p>"),
      );

      const arg = sendReply.mock.calls[0][1];
      expect(arg.options.htmlBody).toContain("<p>Thanks Nicola.</p>");
      // HTML-aware signature is appended as <br><br>, not a literal \n\n.
      expect(arg.options.htmlBody).toContain("<br><br>");
    });

    it("leaves htmlBody undefined for a plain-text reply", async () => {
      const sendReply = jest.fn().mockResolvedValue({});
      wireSendMocks(sendReply);

      await (service as any).sendScheduledEmail(
        replyEntity("Thanks Nicola, cheers"),
      );

      expect(sendReply.mock.calls[0][1].options.htmlBody).toBeUndefined();
    });
  });

  describe("sendScheduledEmail (composed message follow-up)", () => {
    const SENT = { messageId: "msg-1", threadId: "thread-9" };

    const wireNewEmailMocks = (createFollowUpForSentMessage: jest.Mock) => {
      const sendEmail = jest.fn().mockResolvedValue(SENT);
      (service as any).usersService = {
        findOne: jest.fn().mockResolvedValue({ emailSignature: null }),
      };
      (service as any).emailProviderManager = {
        getPrimaryProvider: jest.fn().mockResolvedValue({ sendEmail }),
      };
      (service as any).contactsService = {
        incrementContactFrequency: jest.fn().mockResolvedValue(undefined),
      };
      (service as any).followUpsService = { createFollowUpForSentMessage };
      repo.save.mockResolvedValue({} as any);
      return sendEmail;
    };

    const newEmailEntity = (
      expectedReplyHours: number | null,
    ): ScheduledEmail =>
      ({
        id: "sched-2",
        userId: "user-1",
        emailType: "new",
        to: [{ email: "someone@example.com" }],
        cc: [],
        bcc: [],
        subject: "Project kickoff",
        body: "Hello there",
        attachments: null,
        forwardAttachmentIds: null,
        expectedReplyHours,
      }) as unknown as ScheduledEmail;

    it("creates the follow-up on the thread the provider just created", async () => {
      const createFollowUpForSentMessage = jest.fn().mockResolvedValue(null);
      wireNewEmailMocks(createFollowUpForSentMessage);

      await (service as any).sendScheduledEmail(newEmailEntity(48));

      expect(createFollowUpForSentMessage).toHaveBeenCalledWith(
        "user-1",
        SENT.threadId,
        48,
        { subject: "Project kickoff" },
      );
    });

    it("asks for no follow-up when the composer cleared the field", async () => {
      const createFollowUpForSentMessage = jest.fn().mockResolvedValue(null);
      wireNewEmailMocks(createFollowUpForSentMessage);

      await (service as any).sendScheduledEmail(newEmailEntity(null));

      expect(createFollowUpForSentMessage).toHaveBeenCalledWith(
        "user-1",
        SENT.threadId,
        undefined,
        { subject: "Project kickoff" },
      );
    });
  });

  describe("sendScheduledEmail (forward and new email html, #514)", () => {
    const SENT = { messageId: "msg-1", threadId: "thread-9" };
    const ORIGINAL = {
      id: "email-1",
      from: "nicola@example.com",
      fromName: "Nicola",
      to: "me@example.com",
      subject: "Quarterly numbers",
      body: "Numbers attached",
      htmlBody: "<div>Numbers attached</div>",
      receivedAt: new Date("2026-11-20T09:00:00Z"),
    };

    const wireMocks = (getEmailById: jest.Mock) => {
      const sendEmail = jest.fn().mockResolvedValue(SENT);
      (service as any).usersService = {
        findOne: jest.fn().mockResolvedValue({ emailSignature: "Daniel" }),
      };
      (service as any).emailProviderManager = {
        getPrimaryProvider: jest.fn().mockResolvedValue({ sendEmail }),
      };
      (service as any).emailsService = { getEmailById };
      (service as any).contactsService = {
        incrementContactFrequency: jest.fn().mockResolvedValue(undefined),
      };
      (service as any).followUpsService = {
        createFollowUpForSentMessage: jest.fn().mockResolvedValue(null),
      };
      repo.save.mockResolvedValue({} as any);
      return sendEmail;
    };

    const entity = (
      emailType: "forward" | "new",
      body: string | null,
    ): ScheduledEmail =>
      ({
        id: "sched-3",
        userId: "user-1",
        emailType,
        emailId: emailType === "forward" ? "email-1" : null,
        to: [{ email: "someone@example.com" }],
        cc: [],
        bcc: [],
        subject: emailType === "forward" ? "Fwd: Quarterly numbers" : "Hi",
        body,
        attachments: null,
        forwardAttachmentIds: null,
      }) as unknown as ScheduledEmail;

    it("sends a forward with the original email and an HTML part, like an immediate forward", async () => {
      const sendEmail = wireMocks(jest.fn().mockResolvedValue({ ...ORIGINAL }));

      await (service as any).sendScheduledEmail(
        entity("forward", "<p>FYI, see below.</p>"),
      );

      const arg = sendEmail.mock.calls[0][1];
      expect(arg.htmlBody).toContain("<p>FYI, see below.</p>");
      expect(arg.htmlBody).toContain("---------- Forwarded message ---------");
      expect(arg.htmlBody).toContain("Subject: Quarterly numbers");
      expect(arg.htmlBody).toContain("<div>Numbers attached</div>");
      // Header lines and the signature keep their breaks in the HTML part.
      expect(arg.htmlBody).toContain(
        "<br>From: Nicola &lt;nicola@example.com&gt;",
      );
      expect(arg.htmlBody).toContain("Daniel</div>");
      expect(arg.htmlBody).not.toContain("\n");
      // The text part, which Apple Mail sends on its own, has no tags.
      expect(arg.body).toContain("FYI, see below.");
      expect(arg.body).toContain("---------- Forwarded message ---------");
      expect(arg.body).toContain("From: Nicola <nicola@example.com>");
      expect(arg.body).toContain("Numbers attached");
      expect(arg.body).not.toMatch(/<\/?(p|div|br)/);
    });

    it("sends a forward scheduled with no note (stored as NULL), starting at the header", async () => {
      const sendEmail = wireMocks(jest.fn().mockResolvedValue({ ...ORIGINAL }));

      await (service as any).sendScheduledEmail(entity("forward", null));

      const arg = sendEmail.mock.calls[0][1];
      const FORWARD_HEADER = "---------- Forwarded message ---------";
      expect(arg.body.startsWith(FORWARD_HEADER)).toBe(true);
      expect(arg.body).toContain("Numbers attached");
      expect(arg.htmlBody.startsWith(FORWARD_HEADER)).toBe(true);
      expect(arg.htmlBody).toContain("<div>Numbers attached</div>");
      expect(arg.htmlBody).toContain("Daniel</div>");
    });

    it("still sends the note when the original email can no longer be loaded", async () => {
      const sendEmail = wireMocks(
        jest.fn().mockRejectedValue(new Error("not found")),
      );

      await (service as any).sendScheduledEmail(
        entity("forward", "<p>FYI, see below.</p>"),
      );

      const arg = sendEmail.mock.calls[0][1];
      expect(arg.body).toContain("<p>FYI, see below.</p>");
      expect(arg.body).not.toContain("Forwarded message");
      expect(arg.htmlBody).toBeUndefined();
    });

    it("sends a composed HTML email as HTML with the signature on its own line", async () => {
      const sendEmail = wireMocks(jest.fn());

      await (service as any).sendScheduledEmail(
        entity("new", "<p>Hello</p><p>See you Monday.</p>"),
      );

      // The tracked sender uses body as the HTML part when no htmlBody is
      // given, so this is what the recipient renders.
      const arg = sendEmail.mock.calls[0][1];
      expect(arg.body).toContain("<p>Hello</p><p>See you Monday.</p>");
      expect(arg.body).toContain("<br><br>");
      expect(arg.body).not.toContain("\n\n-- \n");
    });
  });
});
