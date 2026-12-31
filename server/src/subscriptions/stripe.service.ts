import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Stripe from "stripe";

import {
  STRIPE_ALL_SUB_STATUSES_FILTER,
  STRIPE_CHARGING_SUB_STATUSES,
  STRIPE_ENDED_SUB_STATUSES,
  STRIPE_ENV,
  STRIPE_INTERVAL_MONTHS,
  STRIPE_LEGACY_PRICE_ENV_BY_TIER,
  STRIPE_LIST_PAGE_SIZE,
  STRIPE_MINOR_UNITS_PER_DOLLAR,
  STRIPE_MRR_CURRENCY,
  STRIPE_PAYING_SUB_STATUS,
  STRIPE_PRICE_ENV_BY_TIER,
} from "./stripe-billing.constants";

/** Params for opening a Stripe Hosted Checkout session for an org's plan. */
export interface CreateCheckoutParams {
  orgId: string;
  tierId: string;
  priceId: string;
  /** Existing Stripe customer to reuse, or null to create one from the email. */
  customerId: string | null;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}

/** The Stripe billing an org holds, as stored on the org. */
export interface StripeBillingRefs {
  customerId: string | null;
  subscriptionId: string | null;
}

/** Monthly recurring revenue across all paying Stripe subscriptions. */
export interface StripeRecurringRevenue {
  /** List-price MRR in USD, before discounts and tax. */
  mrrUsd: number;
  payingSubscriptionCount: number;
  /** Items left out of mrrUsd: non-USD or non-recurring prices. */
  excludedItemCount: number;
}

/**
 * Thin wrapper over the Stripe Node SDK for BearlyMail's direct Web Billing.
 *
 * Isolates all Stripe API calls (checkout, customer portal, webhook signature
 * verification) and the tier-slug ↔ Price-ID mapping so the rest of the
 * subscriptions layer stays provider-agnostic. When `STRIPE_SECRET_KEY` is
 * unset the service is inert — {@link isConfigured} returns false and the
 * caller falls back to the contact-us flow — so local/dev runs don't need
 * Stripe configured.
 */
@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly stripe: Stripe | null;
  private readonly webhookSecret: string | null;
  private readonly priceIdByTier: Record<string, string> = {};
  private readonly tierByPriceId: Record<string, string> = {};
  private readonly legacyPriceIds = new Set<string>();

  constructor(private readonly configService: ConfigService) {
    const secretKey =
      this.configService.get<string>(STRIPE_ENV.SECRET_KEY) || null;
    this.stripe = secretKey ? new Stripe(secretKey) : null;
    this.webhookSecret =
      this.configService.get<string>(STRIPE_ENV.WEBHOOK_SECRET) || null;

    this.mapCurrentPrices();
    this.mapLegacyPrices();

    if (!this.stripe) {
      this.logger.warn(
        `${STRIPE_ENV.SECRET_KEY} not set — Stripe checkout is disabled`,
      );
    } else {
      this.logger.log(
        `Stripe initialized (${Object.keys(this.priceIdByTier).length} tier price(s) mapped, ${this.legacyPriceIds.size} legacy)`,
      );
      this.warnAboutUnpricedTiers();
    }
    if (!this.webhookSecret) {
      this.logger.warn(
        `${STRIPE_ENV.WEBHOOK_SECRET} not set — Stripe webhook verification is disabled`,
      );
    }
  }

  private mapCurrentPrices(): void {
    for (const [tier, envKey] of Object.entries(STRIPE_PRICE_ENV_BY_TIER)) {
      const priceId = this.configService.get<string>(envKey);
      if (priceId) {
        this.priceIdByTier[tier] = priceId;
        this.tierByPriceId[priceId] = tier;
      }
    }
  }

  /**
   * Retired Prices are recognised by webhooks (so their subscribers keep their
   * plan) but never offered at checkout. A Price configured as both current
   * and legacy counts as current.
   */
  private mapLegacyPrices(): void {
    for (const [tier, envKey] of Object.entries(
      STRIPE_LEGACY_PRICE_ENV_BY_TIER,
    )) {
      const priceId = this.configService.get<string>(envKey);
      if (priceId && !this.tierByPriceId[priceId]) {
        this.tierByPriceId[priceId] = tier;
        this.legacyPriceIds.add(priceId);
      }
    }
  }

  /** A tier without a current Price cannot be bought — checkout returns 503. */
  private warnAboutUnpricedTiers(): void {
    const missingEnvKeys = Object.entries(STRIPE_PRICE_ENV_BY_TIER)
      .filter(([tier]) => !this.priceIdByTier[tier])
      .map(([, envKey]) => envKey);
    if (missingEnvKeys.length > 0) {
      this.logger.warn(
        `No Stripe price configured for ${missingEnvKeys.join(", ")} — those tiers cannot be purchased`,
      );
    }
  }

  /** Whether Stripe is configured (secret key present). */
  isConfigured(): boolean {
    return this.stripe !== null;
  }

  /** The Stripe Price ID configured for a tier slug, or null if unmapped. */
  priceIdForTier(tierId: string): string | null {
    return this.priceIdByTier[tierId] ?? null;
  }

  /**
   * The tier slug for a Stripe Price ID (current or retired), or null if it
   * isn't one of ours.
   */
  tierForPriceId(priceId: string): string | null {
    return this.tierByPriceId[priceId] ?? null;
  }

  /** Whether a Price ID is a retired Price that only existing subscribers pay. */
  isLegacyPrice(priceId: string): boolean {
    return this.legacyPriceIds.has(priceId);
  }

  private requireClient(): Stripe {
    if (!this.stripe) {
      throw new ServiceUnavailableException("Stripe is not configured");
    }
    return this.stripe;
  }

  /**
   * Creates a Stripe Hosted Checkout session for a subscription and returns its
   * URL. The org id rides on `client_reference_id` + metadata (on both the
   * session and the resulting subscription) so the webhook can map the purchase
   * back to the org without a separate "link" round-trip.
   */
  async createCheckoutSession(params: CreateCheckoutParams): Promise<string> {
    const stripe = this.requireClient();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: params.priceId, quantity: 1 }],
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      client_reference_id: params.orgId,
      metadata: { orgId: params.orgId, tierId: params.tierId },
      subscription_data: {
        metadata: { orgId: params.orgId, tierId: params.tierId },
      },
      allow_promotion_codes: true,
      ...(params.customerId
        ? { customer: params.customerId }
        : { customer_email: params.customerEmail }),
    });
    if (!session.url) {
      throw new ServiceUnavailableException(
        "Stripe did not return a checkout URL",
      );
    }
    return session.url;
  }

  /**
   * Creates a Stripe Billing Portal session (self-serve manage/cancel/update
   * card) for an existing customer and returns its URL.
   */
  async createBillingPortalSession(
    customerId: string,
    returnUrl: string,
  ): Promise<string> {
    const stripe = this.requireClient();
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
    return session.url;
  }

  /**
   * Sums monthly recurring revenue from every paying (status `active`)
   * subscription, normalising yearly/weekly prices to a month. Returns null
   * when Stripe isn't configured. Stripe is the billing source of truth, so
   * this reads it rather than inferring prices from tiers.
   */
  async getRecurringRevenue(): Promise<StripeRecurringRevenue | null> {
    if (!this.stripe) return null;
    const revenue: StripeRecurringRevenue = {
      mrrUsd: 0,
      payingSubscriptionCount: 0,
      excludedItemCount: 0,
    };
    for await (const subscription of this.stripe.subscriptions.list({
      status: STRIPE_PAYING_SUB_STATUS,
      limit: STRIPE_LIST_PAGE_SIZE,
    })) {
      revenue.payingSubscriptionCount += 1;
      for (const item of subscription.items.data) {
        const monthlyUsd = this.monthlyUsdOf(item);
        if (monthlyUsd === null) {
          revenue.excludedItemCount += 1;
        } else {
          revenue.mrrUsd += monthlyUsd;
        }
      }
    }
    return revenue;
  }

  /**
   * Every subscription that can still charge a customer (see
   * STRIPE_CHARGING_SUB_STATUSES). Stripe filters by one status at a time,
   * hence one listing per status.
   */
  async *listChargingSubscriptions(): AsyncGenerator<Stripe.Subscription> {
    const stripe = this.requireClient();
    for (const status of STRIPE_CHARGING_SUB_STATUSES) {
      yield* stripe.subscriptions.list({
        status,
        limit: STRIPE_LIST_PAGE_SIZE,
      });
    }
  }

  /**
   * Cancels, immediately and without a refund, every subscription that can
   * still charge this billing: all of the customer's (a customer can hold more
   * than one) plus the stored subscription if it sits on another customer.
   * Returns the ids it cancelled. Throws when Stripe isn't configured or a
   * cancellation fails, so the caller can refuse to carry on as if billing
   * had stopped.
   */
  async cancelSubscriptionsNow(refs: StripeBillingRefs): Promise<string[]> {
    const stripe = this.requireClient();
    const seen = new Set<string>();
    const toCancel: string[] = [];
    const consider = (subscription: Stripe.Subscription): void => {
      seen.add(subscription.id);
      if (!STRIPE_ENDED_SUB_STATUSES.includes(subscription.status)) {
        toCancel.push(subscription.id);
      }
    };
    if (refs.customerId) {
      for await (const subscription of stripe.subscriptions.list({
        customer: refs.customerId,
        status: STRIPE_ALL_SUB_STATUSES_FILTER,
        limit: STRIPE_LIST_PAGE_SIZE,
      })) {
        consider(subscription);
      }
    }
    if (refs.subscriptionId && !seen.has(refs.subscriptionId)) {
      consider(await stripe.subscriptions.retrieve(refs.subscriptionId));
    }
    for (const subscriptionId of toCancel) {
      await stripe.subscriptions.cancel(subscriptionId);
    }
    return toCancel;
  }

  private monthlyUsdOf(item: Stripe.SubscriptionItem): number | null {
    const { price } = item;
    const intervalMonths = price.recurring
      ? STRIPE_INTERVAL_MONTHS[price.recurring.interval]
      : undefined;
    if (
      price.currency !== STRIPE_MRR_CURRENCY ||
      price.unit_amount === null ||
      !intervalMonths ||
      !price.recurring
    ) {
      return null;
    }
    const intervalTotalUsd =
      (price.unit_amount * (item.quantity ?? 1)) /
      STRIPE_MINOR_UNITS_PER_DOLLAR;
    return intervalTotalUsd / (intervalMonths * price.recurring.interval_count);
  }

  /**
   * Verifies a Stripe webhook signature over the raw request body and returns
   * the typed event. Throws if Stripe or the signing secret isn't configured,
   * or if the signature is invalid.
   */
  constructWebhookEvent(rawBody: Buffer, signature: string): Stripe.Event {
    const stripe = this.requireClient();
    if (!this.webhookSecret) {
      throw new ServiceUnavailableException(
        "Stripe webhook secret is not configured",
      );
    }
    return stripe.webhooks.constructEvent(
      rawBody,
      signature,
      this.webhookSecret,
    );
  }
}
