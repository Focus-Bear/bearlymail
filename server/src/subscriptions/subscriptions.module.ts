import { forwardRef, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";

import { Organization } from "../database/entities/organization.entity";
import { OrganizationMember } from "../database/entities/organization-member.entity";
import { User } from "../database/entities/user.entity";
import { OrganizationsModule } from "../organizations/organizations.module";
import { UsersModule } from "../users/users.module";
import { AccountDeletionBillingService } from "./account-deletion-billing.service";
import { AiCapacityGuard } from "./ai-capacity.guard";
import { CrmPlanGuard } from "./crm-plan.guard";
import { StripeService } from "./stripe.service";
import { StripeBillingReconciliationService } from "./stripe-billing-reconciliation.service";
import { SubscriptionGuard } from "./subscription.guard";
import { SubscriptionsController } from "./subscriptions.controller";
import { SubscriptionsService } from "./subscriptions.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Organization, OrganizationMember]),
    ConfigModule,
    UsersModule,
    forwardRef(() => OrganizationsModule),
  ],
  controllers: [SubscriptionsController],
  providers: [
    SubscriptionsService,
    StripeService,
    StripeBillingReconciliationService,
    AccountDeletionBillingService,
    SubscriptionGuard,
    AiCapacityGuard,
    CrmPlanGuard,
  ],
  exports: [
    SubscriptionsService,
    SubscriptionGuard,
    AiCapacityGuard,
    CrmPlanGuard,
    StripeService,
    StripeBillingReconciliationService,
  ],
})
export class SubscriptionsModule {}
