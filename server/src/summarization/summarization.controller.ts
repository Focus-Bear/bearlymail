import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Request,
  UseGuards,
} from "@nestjs/common";

import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { SUMMARY_TYPES } from "../llm/prompts";
import { AiCapacityGuard } from "../subscriptions/ai-capacity.guard";
import { validatePatterns } from "./pattern-matcher";
import { PhishingCheckService } from "./phishing-check.service";
import {
  SummarizationRule,
  SummarizationService,
} from "./summarization.service";

@Controller("summarize")
@UseGuards(JwtAuthGuard, AiCapacityGuard)
export class SummarizationController {
  constructor(
    private readonly summarizationService: SummarizationService,
    private readonly phishingCheckService: PhishingCheckService,
  ) {}

  // Specific routes must come BEFORE parameterized routes to avoid conflicts
  @Get("rules")
  async getRules(@Request() req) {
    return this.summarizationService.getSummarizationRules(req.user.userId);
  }

  @Post("rules")
  async createRule(
    @Request() req,
    @Body()
    rule: {
      whenToUse: string;
      howToSummarize: string;
      fromPatterns?: string[];
      subjectPatterns?: string[];
      priority?: number;
    },
  ) {
    const patternErrors = [
      ...validatePatterns(rule.fromPatterns ?? []),
      ...validatePatterns(rule.subjectPatterns ?? []),
    ];
    if (patternErrors.length > 0) {
      throw new BadRequestException(patternErrors.join("; "));
    }
    return this.summarizationService.createSummarizationRule(
      req.user.userId,
      rule,
    );
  }

  @Put("rules/:id")
  async updateRule(
    @Request() req,
    @Param("id") id: string,
    @Body()
    updates: {
      whenToUse?: string;
      howToSummarize?: string;
      fromPatterns?: string[];
      subjectPatterns?: string[];
      priority?: number;
    },
  ) {
    const patternErrors = [
      ...validatePatterns(updates.fromPatterns ?? []),
      ...validatePatterns(updates.subjectPatterns ?? []),
    ];
    if (patternErrors.length > 0) {
      throw new BadRequestException(patternErrors.join("; "));
    }
    return this.summarizationService.updateSummarizationRule(
      req.user.userId,
      id,
      updates,
    );
  }

  @Delete("rules/:id")
  async deleteRule(@Request() req, @Param("id") id: string) {
    await this.summarizationService.deleteSummarizationRule(
      req.user.userId,
      id,
    );
    return { message: "Rule deleted" };
  }

  @Post("match-rule/:id")
  async matchRule(@Request() req, @Param("id") id: string) {
    const matchedRule = await this.summarizationService.matchRuleForEmail(
      req.user.userId,
      id,
    );
    return { rule: matchedRule };
  }

  /**
   * POST /summarize/:id/phishing-check — runs the phishing check for an email
   * that was never checked (e.g. summarised before verdicts were stored) and
   * stores the verdict. `checked: false` means the check gave no verdict, so
   * nothing was stored and it can be tried again.
   */
  @Post(":id/phishing-check")
  async checkPhishing(
    @Request() req,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    const stored = await this.phishingCheckService.checkAndStore(
      req.user.userId,
      id,
    );
    return stored ? { checked: true, ...stored } : { checked: false };
  }

  // Parameterized route comes LAST to avoid matching "rules" as an ID
  @Post(":id")
  async summarizeEmail(
    @Request() req,
    @Param("id") id: string,
    @Body() rule: SummarizationRule & { provider?: "gemini" | "openai" },
  ) {
    const result = await this.summarizationService.summarizeEmailWithPhishing(
      req.user.userId,
      id,
      rule,
    );

    // The client's summary-type selector value, so the detail view can restore
    // it in sync with the shown summary on reload. Custom rules round-trip as
    // `custom-<ruleId>`; built-in types are stored as-is.
    let summaryType: string;
    if (rule?.type === SUMMARY_TYPES.CUSTOM) {
      summaryType = rule.ruleId
        ? `custom-${rule.ruleId}`
        : SUMMARY_TYPES.CUSTOM;
    } else {
      summaryType = rule?.type ?? SUMMARY_TYPES.TLDR;
    }

    // undefined when the analysis gave no verdict: the stored one is kept, and
    // the field is left out of the response so the client keeps it too.
    const phishingSignal = result.phishingVerdictMissing
      ? undefined
      : (result.phishingSignal ?? null);

    // Persist the full-thread summary to the DB so subsequent page loads show
    // the refreshed version. Fire-and-forget — the response is already correct.
    this.summarizationService
      .persistSummaryForThread(
        req.user.userId,
        result.threadId,
        result.emailThreadId,
        result.summary,
        { summaryType, phishingSignal },
      )
      .catch(() => {
        // Non-critical: response already contains the correct summary
      });

    return {
      summary: result.summary,
      phishingSignal,
      summaryDebug: result.summaryDebug,
    };
  }
}
