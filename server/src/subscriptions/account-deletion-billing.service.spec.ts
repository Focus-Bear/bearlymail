import { ServiceUnavailableException } from "@nestjs/common";
import { Repository } from "typeorm";

import { Organization } from "../database/entities/organization.entity";
import { UsersService } from "../users/users.service";
import { AccountDeletionBillingService } from "./account-deletion-billing.service";
import { StripeService } from "./stripe.service";

const OWNER_ID = "owner-fixture";

const org = (overrides: Partial<Organization> = {}): Organization =>
  ({
    id: "org-fixture",
    ownerId: OWNER_ID,
    stripeCustomerId: "cus_fixture",
    stripeSubscriptionId: "sub_fixture_live",
    revenueCatOrgSubscriptionId: null,
    ...overrides,
  }) as Organization;

function buildService(
  ownedOrgs: Organization[],
  stripe: { isConfigured?: boolean; cancelSubscriptionsNow?: jest.Mock } = {},
) {
  const orgRepository = { find: jest.fn().mockResolvedValue(ownedOrgs) };
  const stripeService = {
    isConfigured: () => stripe.isConfigured ?? true,
    cancelSubscriptionsNow:
      stripe.cancelSubscriptionsNow ??
      jest.fn().mockResolvedValue(["sub_fixture_live"]),
  };
  const registerRequired = jest.fn();
  const usersService = { beforeAccountDeletion: { registerRequired } };
  const service = new AccountDeletionBillingService(
    orgRepository as unknown as Repository<Organization>,
    stripeService as unknown as StripeService,
    usersService as unknown as UsersService,
  );
  return { service, orgRepository, stripeService, registerRequired };
}

describe("AccountDeletionBillingService", () => {
  it("registers as a required step of account deletion", async () => {
    const { service, registerRequired, stripeService } = buildService([org()]);

    service.onModuleInit();
    await registerRequired.mock.calls[0][0](OWNER_ID);

    expect(stripeService.cancelSubscriptionsNow).toHaveBeenCalled();
  });

  it("cancels the Stripe billing of every org the user owns", async () => {
    const { service, orgRepository, stripeService } = buildService([
      org(),
      org({
        id: "org-fixture-2",
        stripeCustomerId: "cus_fixture_2",
        stripeSubscriptionId: null,
      }),
    ]);

    await service.cancelOwnedOrgBilling(OWNER_ID);

    expect(orgRepository.find).toHaveBeenCalledWith({
      where: { ownerId: OWNER_ID },
    });
    expect(stripeService.cancelSubscriptionsNow).toHaveBeenCalledWith({
      customerId: "cus_fixture",
      subscriptionId: "sub_fixture_live",
    });
    expect(stripeService.cancelSubscriptionsNow).toHaveBeenCalledWith({
      customerId: "cus_fixture_2",
      subscriptionId: null,
    });
  });

  it("does nothing for an org that never had Stripe billing", async () => {
    const { service, stripeService } = buildService([
      org({ stripeCustomerId: null, stripeSubscriptionId: null }),
    ]);

    await service.cancelOwnedOrgBilling(OWNER_ID);

    expect(stripeService.cancelSubscriptionsNow).not.toHaveBeenCalled();
  });

  it("keeps the account when Stripe refuses the cancellation", async () => {
    const { service } = buildService([org()], {
      cancelSubscriptionsNow: jest
        .fn()
        .mockRejectedValue(new Error("stripe down")),
    });

    await expect(
      service.cancelOwnedOrgBilling(OWNER_ID),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("keeps the account when a stored subscription can't be cancelled because Stripe isn't configured", async () => {
    const { service, stripeService } = buildService([org()], {
      isConfigured: false,
    });

    await expect(
      service.cancelOwnedOrgBilling(OWNER_ID),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(stripeService.cancelSubscriptionsNow).not.toHaveBeenCalled();
  });

  it("lets the deletion go ahead without Stripe when no subscription is stored", async () => {
    const { service } = buildService([org({ stripeSubscriptionId: null })], {
      isConfigured: false,
    });

    await expect(
      service.cancelOwnedOrgBilling(OWNER_ID),
    ).resolves.toBeUndefined();
  });
});
