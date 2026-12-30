import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { isUUID } from "class-validator";
import type Stripe from "stripe";
import { Repository } from "typeorm";

import { ORG_PLAN_STATUS } from "../constants/domain-statuses";
import { Organization } from "../database/entities/organization.entity";
import { StripeService } from "./stripe.service";
import {
  STRIPE_BILLING_MISMATCH_REASONS,
  STRIPE_LIVE_SUB_STATUSES,
  StripeBillingMismatchReason,
} from "./stripe-billing.constants";

/** A Stripe subscription that keeps charging while BearlyMail shows no paid plan for it. */
export interface StripeBillingMismatch {
  subscriptionId: string;
  organizationId: string | null;
  stripeStatus: string;
  reason: StripeBillingMismatchReason;
}

export interface StripeBillingReconciliation {
  /** Charging subscriptions that are not already set to cancel. */
  checkedSubscriptions: number;
  mismatches: StripeBillingMismatch[];
}

/**
 * A subscription set to cancel (at period end or on a date) stops charging by
 * itself, so a missing or expired org for it is not money still being taken.
 */
function isSetToCancel(subscription: Stripe.Subscription): boolean {
  return subscription.cancel_at_period_end || subscription.cancel_at !== null;
}

/**
 * Compares what Stripe is charging with what BearlyMail shows. Stripe is the
 * billing source of truth and the org table is only kept in step by webhooks,
 * so anything that changes an org outside those webhooks (an account deletion,
 * a missed webhook, a legacy RevenueCat event) can leave a customer being
 * charged for a plan BearlyMail shows as gone. This finds those customers.
 */
@Injectable()
export class StripeBillingReconciliationService {
  private readonly logger = new Logger(StripeBillingReconciliationService.name);

  constructor(
    @InjectRepository(Organization)
    private readonly orgRepository: Repository<Organization>,
    private readonly stripeService: StripeService,
  ) {}

  /** Lists every mismatch and logs each as an error. Null when Stripe isn't configured. */
  async reconcile(): Promise<StripeBillingReconciliation | null> {
    if (!this.stripeService.isConfigured()) return null;
    const report: StripeBillingReconciliation = {
      checkedSubscriptions: 0,
      mismatches: [],
    };
    for await (const subscription of this.stripeService.listChargingSubscriptions()) {
      if (isSetToCancel(subscription)) continue;
      report.checkedSubscriptions += 1;
      const mismatch = await this.findMismatch(subscription);
      if (!mismatch) continue;
      report.mismatches.push(mismatch);
      this.logger.error(
        `Stripe subscription ${mismatch.subscriptionId} (${mismatch.stripeStatus}) is still charging but BearlyMail shows no paid plan for it: ${mismatch.reason} (org ${mismatch.organizationId ?? "none"})`,
      );
    }
    return report;
  }

  private async findMismatch(
    subscription: Stripe.Subscription,
  ): Promise<StripeBillingMismatch | null> {
    const org = await this.findOrgFor(subscription);
    const reason = this.mismatchReason(subscription, org);
    if (!reason) return null;
    return {
      subscriptionId: subscription.id,
      organizationId: org?.id ?? null,
      stripeStatus: subscription.status,
      reason,
    };
  }

  private mismatchReason(
    subscription: Stripe.Subscription,
    org: Organization | null,
  ): StripeBillingMismatchReason | null {
    if (!org) return STRIPE_BILLING_MISMATCH_REASONS.NO_ORG;
    if (org.stripeSubscriptionId !== subscription.id) {
      return STRIPE_BILLING_MISMATCH_REASONS.NOT_ORG_SUBSCRIPTION;
    }
    // A past_due or unpaid org is shown as expired on purpose while Stripe
    // retries the card, so only a live subscription must have an active org.
    const isLive = STRIPE_LIVE_SUB_STATUSES.includes(subscription.status);
    if (isLive && org.planStatus !== ORG_PLAN_STATUS.ACTIVE) {
      return STRIPE_BILLING_MISMATCH_REASONS.ORG_NOT_ACTIVE;
    }
    return null;
  }

  /**
   * The org a subscription bills: the one that stores it, else the org named
   * in its metadata, else the org holding its customer.
   */
  private async findOrgFor(
    subscription: Stripe.Subscription,
  ): Promise<Organization | null> {
    const bySubscription = await this.orgRepository.findOne({
      where: { stripeSubscriptionId: subscription.id },
    });
    if (bySubscription) return bySubscription;
    const metadataOrgId = subscription.metadata?.orgId;
    if (metadataOrgId && isUUID(metadataOrgId)) {
      const byMetadata = await this.orgRepository.findOne({
        where: { id: metadataOrgId },
      });
      if (byMetadata) return byMetadata;
    }
    const customerId =
      typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer?.id;
    if (!customerId) return null;
    return this.orgRepository.findOne({
      where: { stripeCustomerId: customerId },
    });
  }
}
