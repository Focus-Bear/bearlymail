import {
  DAYS,
  MONTHS_PER_YEAR,
  WEEKS_PER_YEAR,
} from "../constants/time-constants";
import { VOLUME_TIER_IDS } from "./volume-tiers.constants";

/**
 * Stripe (direct) billing constants.
 *
 * BearlyMail sells subscriptions on the web directly through Stripe Hosted
 * Checkout. Volume tiers are still keyed by the stable slugs in
 * {@link VOLUME_TIERS} (`bearlymail_starter|growth|enterprise`) — those slugs
 * remain the source of truth for email-volume limits. Each slug maps to a
 * Stripe recurring Price ID supplied via env: the amount charged lives in the
 * Stripe dashboard, and the list price shown in the plan picker
 * (VOLUME_TIERS) must match it.
 */

/** Env var names for the Stripe secret + webhook signing secret. */
export const STRIPE_ENV = {
  SECRET_KEY: "STRIPE_SECRET_KEY",
  WEBHOOK_SECRET: "STRIPE_WEBHOOK_SECRET",
} as const;

/**
 * Tier slug → env var holding the Stripe recurring Price ID that NEW checkouts
 * for that tier use. Keys MUST match the slugs in {@link VOLUME_TIERS}, and
 * each Price's amount must match that tier's list price there.
 *
 * Stripe Price amounts are immutable, so a price change means a new Price:
 * put its ID in these same env vars (the infra stack injects exactly these
 * keys, and a key missing from the secret stops the web task starting) and
 * move the Price it replaces to {@link STRIPE_LEGACY_PRICE_ENV_BY_TIER}.
 */
export const STRIPE_PRICE_ENV_BY_TIER: Record<string, string> = {
  [VOLUME_TIER_IDS.STARTER]: "STRIPE_PRICE_STARTER",
  [VOLUME_TIER_IDS.GROWTH]: "STRIPE_PRICE_GROWTH",
  [VOLUME_TIER_IDS.ENTERPRISE]: "STRIPE_PRICE_ENTERPRISE",
};

/**
 * Optional: retired Prices that existing subscribers are still billed on
 * (Starter $15/mo, Growth $25/mo). Never offered at checkout. Webhooks already
 * map an unknown Price to its tier via the subscription's `tierId` metadata;
 * setting these only keeps Organization.grandfatheredEmailTracking for those
 * subscribers. Unset is fine when nobody is on a retired Price.
 */
export const STRIPE_LEGACY_PRICE_ENV_BY_TIER: Record<string, string> = {
  [VOLUME_TIER_IDS.STARTER]: "STRIPE_PRICE_STARTER_LEGACY",
  [VOLUME_TIER_IDS.GROWTH]: "STRIPE_PRICE_GROWTH_LEGACY",
};

/** Stripe webhook event types we handle. */
export const STRIPE_WEBHOOK_EVENTS = {
  CHECKOUT_COMPLETED: "checkout.session.completed",
  SUBSCRIPTION_UPDATED: "customer.subscription.updated",
  SUBSCRIPTION_DELETED: "customer.subscription.deleted",
  INVOICE_PAID: "invoice.paid",
} as const;

/** Stripe subscription statuses that mean the plan is live and paid. */
export const STRIPE_LIVE_SUB_STATUSES = ["active", "trialing"];

/**
 * Stripe subscription statuses that mean the subscription is over for good.
 * Any other status that isn't live (past_due, unpaid, incomplete, paused) can
 * still charge the customer or become active again.
 */
export const STRIPE_ENDED_SUB_STATUSES = ["canceled", "incomplete_expired"];

/**
 * Stripe subscription statuses that can still take the customer's money:
 * live ones, plus past_due/unpaid, which keep retrying the card. Reconciliation
 * checks these against the org the subscription is meant to be billing.
 */
export const STRIPE_CHARGING_SUB_STATUSES = [
  "active",
  "trialing",
  "past_due",
  "unpaid",
] as const;

/** `status` filter that lists a customer's subscriptions whatever their state. */
export const STRIPE_ALL_SUB_STATUSES_FILTER = "all";

/**
 * Why a charging Stripe subscription doesn't match BearlyMail's records. Each
 * one means BearlyMail shows the customer something other than "paying" while
 * Stripe keeps charging them.
 */
export const STRIPE_BILLING_MISMATCH_REASONS = {
  /** No org links to it: the org (or its owner's account) was deleted. */
  NO_ORG: "no_org",
  /** The org is billed by a different subscription, so this one is a duplicate. */
  NOT_ORG_SUBSCRIPTION: "not_org_subscription",
  /** The org points at it but shows no paid plan (expired, trial, unpaid). */
  ORG_NOT_ACTIVE: "org_not_active",
} as const;

export type StripeBillingMismatchReason =
  (typeof STRIPE_BILLING_MISMATCH_REASONS)[keyof typeof STRIPE_BILLING_MISMATCH_REASONS];

/** Stripe `invoice.billing_reason` value for a recurring renewal (cycle reset). */
export const STRIPE_BILLING_REASON_CYCLE = "subscription_cycle";

/** Stripe subscription status counted as paying (MRR excludes trials). */
export const STRIPE_PAYING_SUB_STATUS = "active";

/** Page size for listing subscriptions (Stripe's maximum). */
export const STRIPE_LIST_PAGE_SIZE = 100;

/** The only currency MRR is summed in; other-currency items are counted, not converted. */
export const STRIPE_MRR_CURRENCY = "usd";

/** Stripe amounts are in the currency's minor unit (cents for USD). */
export const STRIPE_MINOR_UNITS_PER_DOLLAR = 100;

/** Months covered by one billing interval of each unit, for normalising to MRR. */
export const STRIPE_INTERVAL_MONTHS: Record<string, number> = {
  day: MONTHS_PER_YEAR / DAYS.YEAR,
  week: MONTHS_PER_YEAR / WEEKS_PER_YEAR,
  month: 1,
  year: MONTHS_PER_YEAR,
};
