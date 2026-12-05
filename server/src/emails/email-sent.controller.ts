import { Controller, Get, Query, Request, UseGuards } from "@nestjs/common";

import { EmailProviderRequiredGuard } from "../auth/email-provider-required.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { SENT_EMAILS } from "../constants/sent-emails.constants";
import { AuthenticatedRequest } from "../types/common";
import { EmailSentService, SentEmailsPage } from "./email-sent.service";

interface SentEmailsQuery {
  limit?: string;
  offset?: string;
}

function parseNonNegativeInt(value: string | undefined): number | null {
  const parsed = value === undefined ? NaN : parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * The Sent view. Registered before EmailsController so the static `sent`
 * path is not shadowed by its `@Get(":id")`.
 */
@Controller("emails")
@UseGuards(JwtAuthGuard, EmailProviderRequiredGuard)
export class EmailSentController {
  constructor(private readonly emailSentService: EmailSentService) {}

  /** Always the caller's own sent mail: the user id comes from the token, never the query. */
  @Get("sent")
  async getSentEmails(
    @Request() req: AuthenticatedRequest,
    @Query() query: SentEmailsQuery,
  ): Promise<SentEmailsPage> {
    const requestedLimit =
      parseNonNegativeInt(query.limit) ?? SENT_EMAILS.DEFAULT_PAGE_SIZE;
    const limit = Math.min(
      Math.max(1, requestedLimit),
      SENT_EMAILS.MAX_PAGE_SIZE,
    );
    const offset = parseNonNegativeInt(query.offset) ?? 0;
    return this.emailSentService.getSentEmails(req.user.userId, {
      limit,
      offset,
    });
  }
}
