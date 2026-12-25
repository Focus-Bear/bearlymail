import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { PgBoss } from "pg-boss";
import {
  EntityManager,
  IsNull,
  LessThan,
  MoreThan,
  Repository,
  SelectQueryBuilder,
} from "typeorm";

import { writeDebugLog } from "../auth/auth-logger";
import {
  GMAIL_WRITE_NOTICE,
  GmailAccessIssue,
} from "../constants/domain-statuses";
import { ERROR_MESSAGES } from "../constants/error-messages";
import { INJECT_TOKENS } from "../constants/inject-tokens";
import { JOB_NAMES } from "../constants/job-names";
import {
  DEFAULT_LEGAL_VERSIONS,
  PRIVACY_CHANGE_SUMMARY_KEYS,
} from "../constants/legal-versions";
import { MILLISECONDS, MINUTES } from "../constants/time-constants";
import {
  DeletedAccount,
  DeletionReason,
} from "../database/entities/deleted-account.entity";
import { User } from "../database/entities/user.entity";
import { EncryptionHelper } from "../encryption/encryption.helper";
import { LocalModelUserDataService } from "../local-model/local-model-user-data.service";
import { fetchUserEmailsJobKey } from "../queue/job-dedupe";
import { getJobPriority } from "../queue/job-priorities";
import { getErrorMessage } from "../types/common";
import { logErrorToFile } from "../utils/error-logger";
import {
  type AccountDeletionReport,
  BeforeAccountDeletionHooks,
} from "./account-deletion-hooks";
import { hasEmailProcessingConsent } from "./email-processing-consent";

const DEFAULT_INACTIVITY_THRESHOLD_DAYS = 3;

/** Table every user-owned row ultimately hangs off, for FK discovery. */
const USERS_TABLE = "users";
const RECENT_LOGIN_GRACE_MS = MINUTES.FIVE * MILLISECONDS.MINUTE;

export interface MarkNeedsReloginOptions {
  /** Flag even inside the post-login grace window (see `markNeedsRelogin`). */
  bypassGracePeriod?: boolean;
}

/**
 * Stack-frame window captured for `[NEEDS_RELOGIN]` diagnostics. We skip the
 * first two frames (the Error constructor + `logNeedsReloginFlip` itself) and
 * keep the next few callers — enough to identify the originating code path
 * without dumping the entire stack.
 */
const NEEDS_RELOGIN_STACK_START = 2;
const NEEDS_RELOGIN_STACK_END = 8;

function getInactivityThresholdDays(): number {
  const envVal = parseInt(process.env.AI_INACTIVITY_THRESHOLD_DAYS ?? "", 10);
  return Number.isFinite(envVal) && envVal > 0
    ? envVal
    : DEFAULT_INACTIVITY_THRESHOLD_DAYS;
}

function currentConsentVersions() {
  return {
    currentTermsVersion:
      process.env.TERMS_VERSION || DEFAULT_LEGAL_VERSIONS.TERMS,
    currentPrivacyVersion:
      process.env.PRIVACY_VERSION || DEFAULT_LEGAL_VERSIONS.PRIVACY,
  };
}

function consentNeeds(
  user: User,
  currentTermsVersion: string,
  currentPrivacyVersion: string,
) {
  return {
    needsTermsAcceptance:
      !user.termsAcceptedAt || user.termsVersion !== currentTermsVersion,
    needsPrivacyAcceptance:
      !user.privacyAcceptedAt || user.privacyVersion !== currentPrivacyVersion,
  };
}

/** Orders "major.minor.patch" versions numerically (1.10.0 after 1.9.0). */
function compareVersions(first: string, second: string): number {
  const firstParts = first.split(".").map(Number);
  const secondParts = second.split(".").map(Number);
  for (let index = 0; index < firstParts.length; index++) {
    const difference = firstParts[index] - (secondParts[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/**
 * What changed since the Privacy Policy version the user last accepted, oldest
 * first, so someone several versions behind sees every change they have not
 * accepted. Empty for first-time acceptance or when nothing needs accepting.
 */
function privacyChangeSummaryKeys(
  user: User,
  needsPrivacyAcceptance: boolean,
  currentPrivacyVersion: string,
): string[] {
  if (!needsPrivacyAcceptance || !user.privacyAcceptedAt) return [];
  const acceptedVersion = user.privacyVersion ?? "";
  return Object.keys(PRIVACY_CHANGE_SUMMARY_KEYS)
    .filter(
      (version) =>
        compareVersions(version, acceptedVersion) > 0 &&
        compareVersions(version, currentPrivacyVersion) <= 0,
    )
    .sort(compareVersions)
    .map((version) => PRIVACY_CHANGE_SUMMARY_KEYS[version]);
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  /** Steps other modules run before an account is deleted, e.g. restoring snoozed threads. */
  readonly beforeAccountDeletion = new BeforeAccountDeletionHooks(this.logger);

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(DeletedAccount)
    private deletedAccountRepository: Repository<DeletedAccount>,
    private readonly localModelUserDataService: LocalModelUserDataService,
    @Inject(INJECT_TOKENS.PG_BOSS) private readonly boss: PgBoss,
  ) {}

  /**
   * Central diagnostic for the recurring "logged out again" reports.
   *
   * Every code path that forces a user back to the login screen ends up calling
   * `update(id, { needsRelogin: true })`, so logging here guarantees we capture
   * ALL of them — even callers that don't log themselves. We emit a single
   * greppable `[NEEDS_RELOGIN]` line (at WARN so it survives the worker's
   * `["log","error","warn"]` level filter and reaches CloudWatch) with a trimmed
   * caller stack identifying exactly which path tripped the flag.
   */
  private logNeedsReloginFlip(
    id: string,
    updates: Partial<User>,
    previous: User,
  ): void {
    if (updates.needsRelogin !== true || previous.needsRelogin === true) return;
    const otherFields = Object.keys(updates).filter(
      (key) => key !== "needsRelogin",
    );
    const callerStack = (new Error().stack ?? "")
      .split("\n")
      .slice(NEEDS_RELOGIN_STACK_START, NEEDS_RELOGIN_STACK_END)
      .map((line) => line.trim())
      .join(" <- ");
    this.logger.warn(
      `[NEEDS_RELOGIN] user=${id} ` +
        `coUpdatedFields=[${otherFields.join(",")}] caller: ${callerStack || "unavailable"}`,
    );
  }

  /**
   * Flag a user as needing re-login and record *why*, for the admin logout
   * diagnostics view. Use this instead of `update(id, { needsRelogin: true })`
   * at every forced-logout site so the reason is always captured. The reason is
   * a short machine code (e.g. "gmail_invalid_token"), never PII.
   *
   * Centralised guards:
   *   - skip if the user just logged in (5-min grace window) — avoids false
   *     logouts when token propagation hasn't settled yet
   *   - skip if `needsRelogin` is already true — avoids redundant DB writes
   *     and `[NEEDS_RELOGIN]` log spam
   *
   * `bypassGracePeriod` is for failures retrying can never fix (a grant that is
   * missing a required scope). The grace window is keyed off `updatedAt`, which
   * any write to the user row re-arms, so honouring it for such failures can
   * strand the user forever with no reconnect prompt.
   *
   * Emits a WARN line (visible in CloudWatch) — file-based debug logging is a
   * no-op in production, so console logging is the only reliable signal there.
   */
  async markNeedsRelogin(
    userId: string,
    reason: string,
    options: MarkNeedsReloginOptions = {},
  ): Promise<void> {
    const user = await this.findOneLightweight(userId);
    if (!user || user.needsRelogin) return;

    const recentLoginCutoff = new Date(Date.now() - RECENT_LOGIN_GRACE_MS);
    const isRecentLogin =
      !!user.updatedAt && user.updatedAt > recentLoginCutoff;
    if (isRecentLogin && !options.bypassGracePeriod) return;

    this.logger.warn(`[NEEDS_RELOGIN] user=${userId} reason=${reason}`);
    await this.update(userId, {
      needsRelogin: true,
      lastLogoutReason: reason,
      lastLogoutAt: new Date(),
    });
  }

  /**
   * Flags that the user's initial email sync skipped older mail because of the
   * sync-window policy (500-email cap / 7-day window). Read by the client via
   * GET /users/me to show the "we're not syncing your old emails" banner.
   */
  async markSyncWindowLimited(userId: string): Promise<void> {
    this.logger.log(
      `[SYNC_WINDOW] user=${userId} initial sync skipped older mail — setting syncWindowLimited`,
    );
    await this.update(userId, { syncWindowLimited: true });
  }

  /**
   * Records why Gmail can't be read. Writes only when the issue changes, so a
   * failure repeated every sync cycle neither logs nor touches the row again.
   */
  async recordGmailAccessIssue(
    userId: string,
    issue: GmailAccessIssue,
  ): Promise<void> {
    const result = await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({ gmailAccessIssue: issue, gmailAccessIssueAt: new Date() })
      .where("id = :userId", { userId })
      .andWhere('"gmailAccessIssue" IS DISTINCT FROM :issue', { issue })
      .execute();
    if (result.affected) {
      this.logger.warn(`[GMAIL_ACCESS] user=${userId} issue=${issue}`);
    }
  }

  /** Clears a recorded Gmail access issue after a fetch succeeds. */
  async clearGmailAccessIssue(userId: string): Promise<void> {
    const result = await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({ gmailAccessIssue: null, gmailAccessIssueAt: null })
      .where("id = :userId", { userId })
      .andWhere('"gmailAccessIssue" IS NOT NULL')
      .execute();
    if (result.affected) {
      this.logger.log(`[GMAIL_ACCESS] user=${userId} issue cleared`);
    }
  }

  /**
   * Records that a background job skipped a Gmail write because the grant is
   * read-only, so the app shows its notice. Only the first skip arms it: a
   * dismissed notice stays dismissed.
   */
  async recordSkippedGmailWrite(userId: string): Promise<void> {
    const result = await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({ gmailWriteNotice: GMAIL_WRITE_NOTICE.PENDING })
      .where("id = :userId", { userId })
      .andWhere('"gmailWriteNotice" IS NULL')
      .execute();
    if (result.affected) {
      this.logger.log(
        `[GMAIL_WRITE] user=${userId} first Gmail write skipped (read-only grant)`,
      );
    }
  }

  async dismissGmailWriteNotice(userId: string): Promise<void> {
    await this.userRepository.update(
      { id: userId },
      { gmailWriteNotice: GMAIL_WRITE_NOTICE.DISMISSED },
    );
  }

  async create(userData: Partial<User>): Promise<User> {
    // Generate email hash if email is provided
    if (userData.email && !userData.emailHash) {
      userData.emailHash = EncryptionHelper.hashEmail(userData.email);
    }
    const user = this.userRepository.create(userData);
    return this.userRepository.save(user);
  }

  /**
   * @deprecated Use optimized methods like findOneForAuth or findOneWithTokens instead
   * This method selects all columns including encrypted ones, which is slow.
   */
  async findOne(id: string): Promise<User> {
    return this.userRepository.findOne({ where: { id } });
  }

  /**
   * Lightweight query - selects only non-encrypted, frequently-used columns.
   * Use when you need basic user info without encrypted fields.
   */
  async findOneLightweight(id: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder("user")
      .select([
        "user.id",
        "user.emailHash",
        "user.isAdmin",
        "user.isApproved",
        "user.needsRelogin",
        "user.hasSeenTour",
        "user.hasScannedHistory",
        "user.scanProgress",
        "user.scanTotal",
        "user.subscriptionStatus",
        "user.subscriptionExpiresAt",
        "user.trialStartedAt",
        "user.lastEmailSyncAt",
        "user.lastLogoutReason",
        "user.gmailAccessIssue",
        "user.gmailAccessIssueAt",
        "user.createdAt",
        "user.updatedAt",
      ])
      .where("user.id = :id", { id })
      .getOne();
  }

  /**
   * Optimized for JWT validation - selects only id, email, isAdmin, isApproved.
   * Use in authentication flows where you only need basic user info.
   */
  /**
   * Optimized for summarisation: the account owner's email + name so the
   * summary prompt can anchor "you" to the real person (prevents the summary
   * from referring to the account owner by name or inverting who sent what).
   * Name/displayName are encrypted columns — the transformer decrypts them.
   */
  async findOneForSummary(
    id: string,
  ): Promise<Pick<User, "email" | "name" | "displayName"> | null> {
    return this.userRepository
      .createQueryBuilder("user")
      .select(["user.id", "user.email", "user.name", "user.displayName"])
      .where("user.id = :id", { id })
      .getOne();
  }

  async findOneForAuth(
    id: string,
  ): Promise<
    | (User & { lastActivityAt: Date | null; passwordChangedAt: Date | null })
    | null
  > {
    return this.userRepository
      .createQueryBuilder("user")
      .select([
        "user.id",
        "user.email",
        "user.isAdmin",
        "user.isApproved",
        "user.lastActivityAt",
        "user.passwordChangedAt",
      ])
      .where("user.id = :id", { id })
      .getOne() as Promise<
      | (User & {
          lastActivityAt: Date | null;
          passwordChangedAt: Date | null;
        })
      | null
    >;
  }

  /**
   * Optimized for Gmail provider - selects id + Google calendar tokens + email + updatedAt.
   * Use when you only need Google calendar access/refresh tokens (email and updatedAt included for logging).
   */
  async findOneWithTokens(id: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder("user")
      .select([
        "user.id",
        "user.email",
        "user.googleCalendarAccessToken",
        "user.googleCalendarRefreshToken",
        "user.lastEmailSyncAt",
        "user.updatedAt",
        "user.needsRelogin",
        "user.lastLogoutReason",
        "user.googleGrantedScopes",
      ])
      .where("user.id = :id", { id })
      .getOne();
  }

  /**
   * Selects id + the Focus Bear credentials only, for the Focus Bear task suggestions.
   */
  async findOneWithFocusBearCredentials(id: string): Promise<User | null> {
    return this.focusBearCredentialsQuery(this.userRepository, id).getOne();
  }

  /**
   * Changes the Focus Bear credentials. `decide` gets the stored ones while the
   * row is locked and returns the columns to write, or null to leave them; the
   * result is what was stored before. Use this, not `update()`, for these
   * columns: they aren't loaded with the user (see User.focusBearApiToken), so
   * save() would take a null for "unchanged".
   */
  async updateFocusBearCredentials(
    id: string,
    decide: (stored: User) => Partial<User> | null,
  ): Promise<User> {
    return this.userRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const stored = await this.focusBearCredentialsQuery(users, id)
        .setLock("pessimistic_write")
        .getOne();
      if (!stored) {
        throw new Error(`User with id ${id} not found`);
      }
      const updates = decide(stored);
      if (updates) {
        await users.update(id, updates);
      }
      return stored;
    });
  }

  private focusBearCredentialsQuery(
    users: Repository<User>,
    id: string,
  ): SelectQueryBuilder<User> {
    return users
      .createQueryBuilder("user")
      .select([
        "user.id",
        "user.focusBearApiToken",
        "user.focusBearRefreshToken",
        "user.focusBearAccessToken",
        "user.focusBearAccessTokenRenewAt",
      ])
      .where("user.id = :id", { id });
  }

  /**
   * Fastest query - only checks if user exists.
   * Returns true if user exists, false otherwise.
   */
  async hasUser(id: string): Promise<boolean> {
    const result = await this.userRepository
      .createQueryBuilder("user")
      .select("user.id")
      .where("user.id = :id", { id })
      .getOne();
    return !!result;
  }

  hashEmail(email: string): string {
    return EncryptionHelper.hashEmail(email);
  }

  async findByEmail(email: string): Promise<User | null> {
    const emailHash = EncryptionHelper.hashEmail(email);
    return this.userRepository.findOne({ where: { emailHash } });
  }

  /** The user holding an unexpired email verification link, by the link token's SHA-256. */
  async findByEmailVerificationTokenHash(
    tokenHash: string,
  ): Promise<User | null> {
    return this.userRepository.findOne({
      where: {
        emailVerificationTokenHash: tokenHash,
        emailVerificationTokenExpiresAt: MoreThan(new Date()),
      },
    });
  }

  /** The user holding an unexpired password setup/reset link, by the link token's SHA-256. */
  async findByPasswordSetupTokenHash(tokenHash: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: {
        passwordSetupTokenHash: tokenHash,
        passwordSetupTokenExpiresAt: MoreThan(new Date()),
      },
    });
  }

  /**
   * Find a user by their hashed password reset token.
   * Used in the reset-password flow to avoid a full table scan.
   */
  async findByPasswordResetToken(hashedToken: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { passwordResetToken: hashedToken },
    });
  }

  async findAll(): Promise<User[]> {
    return this.userRepository.find();
  }

  async update(id: string, updates: Partial<User>): Promise<User> {
    // If email is being updated, also update emailHash
    if (updates.email && !updates.emailHash) {
      updates.emailHash = EncryptionHelper.hashEmail(updates.email);
    }
    // Use save() instead of update() to trigger @UpdateDateColumn() automatically
    // First ensure we have the entity loaded
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new Error(`User with id ${id} not found`);
    }
    this.logNeedsReloginFlip(id, updates, user);
    const beforeUpdatedAt = user.updatedAt?.toISOString() || "null";
    // Apply updates to the entity
    Object.assign(user, updates);
    // Save will trigger @UpdateDateColumn() to update updatedAt automatically
    const savedUser = await this.userRepository.save(user);
    const afterUpdatedAt = savedUser.updatedAt?.toISOString() || "null";
    // Console, not the debug.log file: `id` can come from a request (e.g. a
    // verified OAuth state), and request data has no business in local files.
    this.logger.debug(
      `User ${id} updated. updatedAt: ${beforeUpdatedAt} -> ${afterUpdatedAt}`,
    );
    return savedUser;
  }

  async incrementScanProgress(
    id: string,
    amount: number = 1,
  ): Promise<{ scanProgress: number; scanTotal: number; isComplete: boolean }> {
    // Use raw SQL for atomic increment to avoid race conditions
    await this.userRepository.query(
      `UPDATE users 
       SET "scanProgress" = LEAST(COALESCE("scanProgress", 0) + $2, COALESCE("scanTotal", 0))
       WHERE id = $1 AND "scanTotal" IS NOT NULL AND "scanTotal" > 0`,
      [id, amount],
    );

    const user = await this.findOne(id);
    if (!user) {
      return { scanProgress: 0, scanTotal: 0, isComplete: false };
    }

    const scanProgress = user.scanProgress || 0;
    const scanTotal = user.scanTotal || 0;
    const isComplete = scanProgress >= scanTotal && scanTotal > 0;

    // Mark as complete if we've reached the total (only once)
    if (isComplete && !user.hasScannedHistory) {
      await this.userRepository.update(id, { hasScannedHistory: true });
    }

    return { scanProgress, scanTotal, isComplete };
  }

  /** See hasEmailProcessingConsent: no mailbox access before the terms are accepted. */
  async hasEmailProcessingConsent(userId: string): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: { id: true, termsAcceptedAt: true, hasCompletedOnboarding: true },
    });
    return hasEmailProcessingConsent(user);
  }

  async acceptConsent(
    userId: string,
    termsAccepted: boolean,
    privacyAccepted: boolean,
  ): Promise<User> {
    const hadConsent = await this.hasEmailProcessingConsent(userId);
    const now = new Date();
    const { currentTermsVersion, currentPrivacyVersion } =
      currentConsentVersions();

    const updates: Partial<User> = {};
    if (termsAccepted) {
      updates.termsAcceptedAt = now;
      updates.termsVersion = currentTermsVersion;
    }
    if (privacyAccepted) {
      updates.privacyAcceptedAt = now;
      updates.privacyVersion = currentPrivacyVersion;
    }

    await this.userRepository.update(userId, updates);
    if (termsAccepted && !hadConsent) {
      await this.queueFirstEmailSync(userId);
    }
    return this.findOne(userId);
  }

  /**
   * Every sync enqueued before the terms were accepted (at login, or when the
   * mailbox was connected) was skipped, so start the first import now. No
   * `singletonSeconds`: the skipped login sync must not throttle this one away.
   * Best effort — the 5-minute fetch cron picks the user up if this fails.
   */
  private async queueFirstEmailSync(userId: string): Promise<void> {
    try {
      await this.boss.send(
        JOB_NAMES.FETCH_USER_EMAILS,
        { userId },
        {
          priority: getJobPriority(JOB_NAMES.FETCH_USER_EMAILS, true),
          singletonKey: fetchUserEmailsJobKey(userId),
        },
      );
    } catch (error) {
      this.logger.warn(
        `Failed to queue the first email sync for user ${userId}: ${getErrorMessage(error)}`,
      );
    }
  }

  async getConsentStatus(userId: string): Promise<{
    needsTermsAcceptance: boolean;
    needsPrivacyAcceptance: boolean;
    termsVersion?: string;
    privacyVersion?: string;
    currentTermsVersion: string;
    currentPrivacyVersion: string;
  }> {
    const user = await this.findOne(userId);
    if (!user) {
      throw new Error(ERROR_MESSAGES.USER_NOT_FOUND);
    }

    const { currentTermsVersion, currentPrivacyVersion } =
      currentConsentVersions();
    const { needsTermsAcceptance, needsPrivacyAcceptance } = consentNeeds(
      user,
      currentTermsVersion,
      currentPrivacyVersion,
    );

    return {
      needsTermsAcceptance,
      needsPrivacyAcceptance,
      termsVersion: user.termsVersion,
      privacyVersion: user.privacyVersion,
      currentTermsVersion,
      currentPrivacyVersion,
    };
  }

  async getOnboardingStatus(userId: string): Promise<{
    hasCompletedOnboarding: boolean;
    needsTermsAcceptance: boolean;
    needsPrivacyAcceptance: boolean;
    privacyChangeSummaryKeys: string[];
  }> {
    const user = await this.findOne(userId);
    if (!user) {
      throw new Error(ERROR_MESSAGES.USER_NOT_FOUND);
    }

    const { currentTermsVersion, currentPrivacyVersion } =
      currentConsentVersions();
    const { needsTermsAcceptance, needsPrivacyAcceptance } = consentNeeds(
      user,
      currentTermsVersion,
      currentPrivacyVersion,
    );

    return {
      hasCompletedOnboarding: user.hasCompletedOnboarding,
      needsTermsAcceptance,
      needsPrivacyAcceptance,
      privacyChangeSummaryKeys: privacyChangeSummaryKeys(
        user,
        needsPrivacyAcceptance,
        currentPrivacyVersion,
      ),
    };
  }

  async completeOnboarding(userId: string): Promise<User> {
    // Deliberately do NOT set `hasSeenTour` here. Finishing the setup wizard must
    // still leave `hasSeenTour` false so the inbox tour fires for the new user on
    // their first inbox load; the tour marks itself seen via /users/tour-complete
    // once finished or skipped (issue #300).
    await this.userRepository.update(userId, {
      hasCompletedOnboarding: true,
      hasScannedHistory: true,
    });
    return this.findOne(userId);
  }

  async findOneActivityTimestamp(userId: string): Promise<Date | null> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: {
        id: true,
        lastActivityAt: true,
      },
    });
    return user?.lastActivityAt ?? null;
  }

  async updateLastActivity(userId: string): Promise<void> {
    await this.userRepository.update(userId, { lastActivityAt: new Date() });
  }

  async isUserActive(
    userId: string,
    thresholdDays = getInactivityThresholdDays(),
  ): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: {
        id: true,
        lastActivityAt: true,
      },
    });
    if (!user?.lastActivityAt) return false;
    const HOURS_PER_DAY = 24;
    const MINUTES_PER_HOUR = 60;
    const SECONDS_PER_MINUTE = 60;
    const MS_PER_SECOND = 1000;
    const msPerDay =
      HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MS_PER_SECOND;
    const threshold = new Date(Date.now() - thresholdDays * msPerDay);
    return user.lastActivityAt > threshold;
  }

  async wasUserInactive(
    userId: string,
    thresholdDays = getInactivityThresholdDays(),
  ): Promise<boolean> {
    return !(await this.isUserActive(userId, thresholdDays));
  }

  async findInactiveUserIds(
    thresholdDays = getInactivityThresholdDays(),
  ): Promise<string[]> {
    const HOURS_PER_DAY = 24;
    const MINUTES_PER_HOUR = 60;
    const SECONDS_PER_MINUTE = 60;
    const MS_PER_SECOND = 1000;
    const msPerDay =
      HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MS_PER_SECOND;
    const threshold = new Date(Date.now() - thresholdDays * msPerDay);
    const users = await this.userRepository.find({
      where: [
        { lastActivityAt: LessThan(threshold) },
        { lastActivityAt: IsNull() },
      ],
      select: {
        id: true,
      },
    });
    return users.map((user) => user.id);
  }

  /**
   * Returns IDs of non-admin users whose last activity (or account creation if
   * activity was never recorded) falls outside the given retention window.
   * Used by the data-retention cleanup job to find accounts eligible for deletion.
   */
  /** Which of these ids still have an account. */
  async findExistingUserIds(userIds: string[]): Promise<Set<string>> {
    const rows: { id: string }[] = await this.userRepository.query(
      `SELECT id FROM users WHERE id = ANY($1::uuid[])`,
      [userIds],
    );
    return new Set(rows.map((row) => row.id));
  }

  async findUsersForDeletion(thresholdDays: number): Promise<string[]> {
    const HOURS_PER_DAY = 24;
    const MINUTES_PER_HOUR = 60;
    const SECONDS_PER_MINUTE = 60;
    const MS_PER_SECOND = 1000;
    const msPerDay =
      HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MS_PER_SECOND;
    const threshold = new Date(Date.now() - thresholdDays * msPerDay);

    // COALESCE gives new users a grace period based on createdAt when
    // lastActivityAt has not been recorded yet.  Admin accounts are always
    // excluded so infrastructure access cannot be accidentally deleted.
    const rows: { id: string }[] = await this.userRepository.query(
      `SELECT id FROM users
       WHERE COALESCE("lastActivityAt", "createdAt") < $1
         AND "isAdmin" = false`,
      [threshold],
    );

    return rows.map((row) => row.id);
  }

  /**
   * Returns the deleted account record for an email hash, if one exists.
   * Used by AuthService to show a "data deleted" message on login.
   */
  async findDeletedAccountByEmailHash(
    emailHash: string,
  ): Promise<DeletedAccount | null> {
    return this.deletedAccountRepository.findOne({ where: { emailHash } });
  }

  async deleteAccount(
    userId: string,
    reason: DeletionReason = DeletionReason.MANUAL,
  ): Promise<AccountDeletionReport> {
    const user = await this.findOne(userId);
    if (!user) {
      throw new Error(ERROR_MESSAGES.USER_NOT_FOUND);
    }

    // Runs while the mailbox tokens still exist, e.g. to put snoozed threads
    // back in the provider's inbox. Never throws.
    const report = await this.beforeAccountDeletion.run(userId);

    const logMsg = `[UsersService.deleteAccount] Deleting account for user ${userId} (reason: ${reason})`;
    writeDebugLog(logMsg);

    // Run the whole deletion in one transaction. Previously the tombstone
    // upsert, the child-table deletes, and the final user delete ran outside a
    // transaction, so if any step threw — e.g. the hardcoded table list below
    // was missing a user-owned table and its foreign key blocked the final
    // `DELETE FROM users` — the deletes that had already run stayed committed
    // (disconnecting the email account etc.) while the user row survived,
    // leaving an account that still logged in. A transaction makes it
    // all-or-nothing.
    await this.userRepository.manager.transaction(async (manager) => {
      if (user.emailHash) {
        await manager.getRepository(DeletedAccount).upsert(
          {
            emailHash: user.emailHash,
            passwordHash: user.password ?? null,
            deletionReason: reason,
          },
          { conflictPaths: ["emailHash"] },
        );
      }

      await this.deleteUserRelatedData(manager, userId);
      await manager.getRepository(User).delete(userId);
    });

    await this.deleteLocalModelData(userId);

    const completedMsg = `[UsersService.deleteAccount] Successfully deleted account for user ${userId}`;
    writeDebugLog(completedMsg);
    return report;
  }

  /**
   * The training export holds the user's email in plaintext, so it must not
   * outlive the account. Runs after the DB transaction commits: S3 isn't
   * transactional, and a storage failure shouldn't resurrect a half-deleted
   * account, so it's logged loudly for follow-up instead of rethrown.
   */
  private async deleteLocalModelData(userId: string): Promise<void> {
    try {
      await this.localModelUserDataService.deleteUserData(userId);
    } catch (error: unknown) {
      this.logger.error(
        `[UsersService.deleteAccount] Failed to delete local-model data for user ${userId}`,
        error,
      );
      logErrorToFile(
        `Failed to delete local-model data (userId: ${userId})`,
        error,
        "UsersService",
      );
    }
  }

  /**
   * Deletes every row a user owns, so the final `DELETE FROM users` cannot be
   * blocked by a stray foreign key.
   *
   * The set of tables is discovered from the database's own foreign-key
   * catalogue rather than hardcoded, so tables added later are covered
   * automatically (the previous hardcoded list had drifted well behind the
   * schema, which is what broke account deletion). Rows in deeper tables
   * (grandchildren) are removed by their `ON DELETE CASCADE` keys when the
   * parent row goes.
   */
  private async deleteUserRelatedData(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    const ordered = await this.getUserOwnedTablesInDeleteOrder(manager);
    for (const { table, column } of ordered) {
      await manager.query(`DELETE FROM "${table}" WHERE "${column}" = $1`, [
        userId,
      ]);
    }
  }

  /**
   * Returns the tables that reference `users` directly, ordered so that a table
   * is deleted before any other user-owned table it references. This keeps a
   * non-cascading foreign key between two user-owned tables from blocking a
   * delete, without hardcoding any table names.
   */
  private async getUserOwnedTablesInDeleteOrder(
    manager: EntityManager,
  ): Promise<{ table: string; column: string }[]> {
    // Every single-column foreign key in the current schema: the child table,
    // its FK column, and the table it points at. conkey[1] is the first column
    // of the constraint (all of these user FKs are single-column).
    const fks: { child: string; column: string; parent: string }[] =
      await manager.query(`
        SELECT
          con.conrelid::regclass::text AS child,
          att.attname AS "column",
          con.confrelid::regclass::text AS parent
        FROM pg_constraint con
        JOIN pg_attribute att
          ON att.attrelid = con.conrelid AND att.attnum = con.conkey[1]
        WHERE con.contype = 'f'
      `);

    const stripQuotes = (name: string): string => name.replace(/"/g, "");

    // Tables with a direct FK to `users` — the ones we delete by userId.
    const directChildren = new Map<string, string>();
    for (const fk of fks) {
      if (stripQuotes(fk.parent) === USERS_TABLE) {
        directChildren.set(stripQuotes(fk.child), stripQuotes(fk.column));
      }
    }

    // Dependencies among those children: X -> Y when X references Y. X must be
    // deleted before Y so a non-cascading X->Y key can't block Y's delete.
    const dependsOn = new Map<string, Set<string>>();
    for (const table of directChildren.keys()) {
      dependsOn.set(table, new Set());
    }
    for (const fk of fks) {
      const child = stripQuotes(fk.child);
      const parent = stripQuotes(fk.parent);
      if (
        child !== parent &&
        directChildren.has(child) &&
        directChildren.has(parent)
      ) {
        dependsOn.get(child)?.add(parent);
      }
    }

    // Post-order DFS lists a table after everything it references; reversing it
    // gives referencing tables first, which is the safe delete order.
    const ordered: { table: string; column: string }[] = [];
    const visited = new Set<string>();
    const visit = (table: string, stack: Set<string>): void => {
      if (visited.has(table) || stack.has(table)) return;
      stack.add(table);
      for (const dep of dependsOn.get(table) ?? []) {
        visit(dep, stack);
      }
      stack.delete(table);
      visited.add(table);
      ordered.push({ table, column: directChildren.get(table) as string });
    };
    for (const table of directChildren.keys()) {
      visit(table, new Set());
    }

    return ordered.reverse();
  }
}
