import type Stripe from "stripe";
import { Repository } from "typeorm";

import { Organization } from "../database/entities/organization.entity";
import { StripeService } from "./stripe.service";
import { StripeBillingReconciliationService } from "./stripe-billing-reconciliation.service";

const ORG_ID = "6f1c2a52-0d0b-4c1e-9b7a-3e2f4d5c6b7a";

const subscription = (
  overrides: Partial<Stripe.Subscription> = {},
): Stripe.Subscription =>
  ({
    id: "sub_fixture_live",
    status: "active",
    customer: "cus_fixture",
    metadata: { orgId: ORG_ID },
    cancel_at_period_end: false,
    cancel_at: null,
    ...overrides,
  }) as Stripe.Subscription;

const org = (overrides: Partial<Organization> = {}): Organization =>
  ({
    id: ORG_ID,
    planStatus: "active",
    stripeSubscriptionId: "sub_fixture_live",
    stripeCustomerId: "cus_fixture",
    ...overrides,
  }) as Organization;

/**
 * Builds the service over a fake Stripe listing and an org table that answers
 * lookups by stripeSubscriptionId, id or stripeCustomerId.
 */
function buildService(
  subscriptions: Stripe.Subscription[],
  orgs: Organization[],
  isConfigured = true,
): StripeBillingReconciliationService {
  const orgRepository = {
    findOne: jest.fn(
      async ({ where }: { where: Partial<Organization> }) =>
        orgs.find((candidate) =>
          Object.entries(where).every(
            ([key, value]) => candidate[key as keyof Organization] === value,
          ),
        ) ?? null,
    ),
  };
  const stripeService = {
    isConfigured: () => isConfigured,
    async *listChargingSubscriptions() {
      yield* subscriptions;
    },
  };
  return new StripeBillingReconciliationService(
    orgRepository as unknown as Repository<Organization>,
    stripeService as unknown as StripeService,
  );
}

describe("StripeBillingReconciliationService", () => {
  it("returns null when Stripe is not configured", async () => {
    const service = buildService([], [], false);
    await expect(service.reconcile()).resolves.toBeNull();
  });

  it("finds nothing when the org shows the plan Stripe is charging for", async () => {
    const service = buildService([subscription()], [org()]);
    await expect(service.reconcile()).resolves.toEqual({
      checkedSubscriptions: 1,
      mismatches: [],
    });
  });

  it("flags a subscription charging for an org that no longer exists", async () => {
    const service = buildService([subscription()], []);

    const report = await service.reconcile();

    expect(report?.mismatches).toEqual([
      {
        subscriptionId: "sub_fixture_live",
        organizationId: null,
        stripeStatus: "active",
        reason: "no_org",
      },
    ]);
  });

  it("flags a second subscription on an org billed by another one", async () => {
    const service = buildService(
      [subscription({ id: "sub_fixture_duplicate" })],
      [org()],
    );

    const report = await service.reconcile();

    expect(report?.mismatches).toEqual([
      expect.objectContaining({
        subscriptionId: "sub_fixture_duplicate",
        organizationId: ORG_ID,
        reason: "not_org_subscription",
      }),
    ]);
  });

  it("flags an active subscription whose org shows as expired", async () => {
    const service = buildService(
      [subscription()],
      [org({ planStatus: "expired" })],
    );

    const report = await service.reconcile();

    expect(report?.mismatches).toEqual([
      expect.objectContaining({ reason: "org_not_active" }),
    ]);
  });

  it("finds the org by customer when the subscription has no usable metadata", async () => {
    const service = buildService(
      [subscription({ metadata: { orgId: "not-a-uuid" } })],
      [org({ stripeSubscriptionId: null, planStatus: "expired" })],
    );

    const report = await service.reconcile();

    expect(report?.mismatches).toEqual([
      expect.objectContaining({
        organizationId: ORG_ID,
        reason: "not_org_subscription",
      }),
    ]);
  });

  it("does not flag a past_due subscription whose org is shown as expired while Stripe retries", async () => {
    const service = buildService(
      [subscription({ status: "past_due" })],
      [org({ planStatus: "expired" })],
    );

    const report = await service.reconcile();

    expect(report?.mismatches).toEqual([]);
  });

  it("skips subscriptions already set to cancel", async () => {
    const service = buildService(
      [
        subscription({ cancel_at_period_end: true }),
        subscription({ id: "sub_fixture_dated", cancel_at: 1798675200 }),
      ],
      [],
    );

    await expect(service.reconcile()).resolves.toEqual({
      checkedSubscriptions: 0,
      mismatches: [],
    });
  });
});
