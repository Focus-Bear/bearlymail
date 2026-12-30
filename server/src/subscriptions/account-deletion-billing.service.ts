import {
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { ERROR_MESSAGES } from "../constants/error-messages";
import { Organization } from "../database/entities/organization.entity";
import { getErrorMessage } from "../types/common";
import { UsersService } from "../users/users.service";
import { StripeService } from "./stripe.service";

/**
 * Stops an account's Stripe billing before the account is deleted.
 *
 * Deleting an account deletes the orgs it owns, and with them the only link
 * between BearlyMail and the Stripe subscription. Stripe knew nothing of the
 * deletion, so it went on charging a customer who no longer had an account,
 * and the webhooks for those charges matched no org.
 */
@Injectable()
export class AccountDeletionBillingService implements OnModuleInit {
  private readonly logger = new Logger(AccountDeletionBillingService.name);

  constructor(
    @InjectRepository(Organization)
    private readonly orgRepository: Repository<Organization>,
    private readonly stripeService: StripeService,
    private readonly usersService: UsersService,
  ) {}

  onModuleInit(): void {
    this.usersService.beforeAccountDeletion.registerRequired((userId) =>
      this.cancelOwnedOrgBilling(userId),
    );
  }

  /** Throws, so the account is kept, when any owned org's billing can't be stopped. */
  async cancelOwnedOrgBilling(userId: string): Promise<void> {
    const ownedOrgs = await this.orgRepository.find({
      where: { ownerId: userId },
    });
    for (const org of ownedOrgs) {
      await this.cancelOrgBilling(org);
    }
  }

  private async cancelOrgBilling(org: Organization): Promise<void> {
    if (org.revenueCatOrgSubscriptionId) {
      this.logger.warn(
        `Org ${org.id} is being deleted with a RevenueCat subscription, which must be cancelled in RevenueCat`,
      );
    }
    if (!org.stripeCustomerId && !org.stripeSubscriptionId) return;
    if (!this.stripeService.isConfigured()) {
      this.handleStripeUnavailable(org);
      return;
    }
    try {
      // Immediately, not at period end: the account is gone, so there is no
      // service left to run until then. Refunds stay a human decision.
      const cancelledIds = await this.stripeService.cancelSubscriptionsNow({
        customerId: org.stripeCustomerId,
        subscriptionId: org.stripeSubscriptionId,
      });
      this.logger.log(
        `Org ${org.id} is being deleted: cancelled ${cancelledIds.length} Stripe subscription(s)${cancelledIds.length ? ` (${cancelledIds.join(", ")})` : ""}`,
      );
    } catch (error) {
      this.logger.error(
        `Could not cancel Stripe billing for org ${org.id}, so its owner's account is kept: ${getErrorMessage(error)}`,
      );
      throw new ServiceUnavailableException(
        ERROR_MESSAGES.ACCOUNT_DELETION_BILLING_NOT_CANCELLED,
      );
    }
  }

  /**
   * Without Stripe access a stored subscription can't be stopped, so the
   * deletion is refused. A customer with no stored subscription has no live
   * billing as far as the webhooks have told us, so it doesn't block.
   */
  private handleStripeUnavailable(org: Organization): void {
    if (org.stripeSubscriptionId) {
      this.logger.error(
        `Stripe is not configured here, so org ${org.id}'s subscription ${org.stripeSubscriptionId} can't be cancelled — its owner's account is kept`,
      );
      throw new ServiceUnavailableException(
        ERROR_MESSAGES.ACCOUNT_DELETION_BILLING_NOT_CANCELLED,
      );
    }
    this.logger.warn(
      `Stripe is not configured here; org ${org.id} has a Stripe customer but no stored subscription, so its deletion goes ahead`,
    );
  }
}
