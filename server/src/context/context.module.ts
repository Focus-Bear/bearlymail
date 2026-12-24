import { Module } from "@nestjs/common";
import { forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { AuthModule } from "../auth/auth.module";
import { AwsModule } from "../aws/aws.module";
import { CategoryKeysModule } from "../category-keys/category-keys.module";
import { AutoResponseLog } from "../database/entities/auto-response-log.entity";
import { CategoryArchiveStat } from "../database/entities/category-archive-stat.entity";
import { CategoryConsolidationRun } from "../database/entities/category-consolidation-run.entity";
import { CategoryFamily } from "../database/entities/category-family.entity";
import { CategoryRule } from "../database/entities/category-rule.entity";
import { CategoryRuleTombstone } from "../database/entities/category-rule-tombstone.entity";
import { ContextAnalysis } from "../database/entities/context-analysis.entity";
import { DismissedQa } from "../database/entities/dismissed-qa.entity";
import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import { User } from "../database/entities/user.entity";
import { UserContext } from "../database/entities/user-context.entity";
import { WorkflowRule } from "../database/entities/workflow-rule.entity";
import { EmailsModule } from "../emails/emails.module";
import { LLMModule } from "../llm/llm.module";
import { QueueModule } from "../queue/queue.module";
import { SubscriptionsModule } from "../subscriptions/subscriptions.module";
import { UsersModule } from "../users/users.module";
import { CategoryConsolidationProcessor } from "./category-consolidation.processor";
import { CategoryConsolidationService } from "./category-consolidation.service";
import { CategoryConsolidationRunService } from "./category-consolidation-run.service";
import { CategoryFamilyController } from "./category-family.controller";
import { CategoryFamilyService } from "./category-family.service";
import { ContextController } from "./context.controller";
import { ContextService } from "./context.service";
import { ContextAnalysisProcessor } from "./context-analysis.processor";
import { ContextAnalysisCleanupService } from "./context-analysis-cleanup.service";
import { ContextAnalysisFinalizerService } from "./context-analysis-finalizer.service";
import { ContextAnalysisHelpersService } from "./context-analysis-helpers.service";
import { ContextAnalysisOrchestratorService } from "./context-analysis-orchestrator.service";
import { ContextAnalysisProgressService } from "./context-analysis-progress.service";
import { ContextAnalysisQueryService } from "./context-analysis-query.service";
import { ContextBatchPayloadService } from "./context-batch-payload.service";
import { ContextCategoryService } from "./context-category.service";
import { ContextCompressionService } from "./context-compression.service";
import { ContextCrudService } from "./context-crud.service";
import { ContextDiscoveryBatchProcessor } from "./context-discovery-batch.processor";
import { ContextEnqueueService } from "./context-enqueue.service";
import { ContextFinalizationProcessor } from "./context-finalization.processor";
import { ContextGmailDataService } from "./context-gmail-data.service";
import { ContextPiiRedactionService } from "./context-pii-redaction.service";
import { ContextQaExtractionService } from "./context-qa-extraction.service";
import { LearnQaProcessor } from "./learn-qa.processor";
import { OnboardingAnalysisStartService } from "./onboarding-analysis-start.service";
import { OnboardingCategorySortService } from "./onboarding-category-sort.service";
import { WritingStyleLearningProcessor } from "./writing-style-learning.processor";
import { WritingStyleLearningService } from "./writing-style-learning.service";

@Module({
  imports: [
    SubscriptionsModule,
    CategoryKeysModule,
    TypeOrmModule.forFeature([
      AutoResponseLog,
      UserContext,
      Email,
      EmailThread,
      ContextAnalysis,
      CategoryConsolidationRun,
      CategoryFamily,
      CategoryRule,
      CategoryRuleTombstone,
      CategoryArchiveStat,
      WorkflowRule,
      User,
      DismissedQa,
    ]),
    LLMModule,
    UsersModule,
    QueueModule,
    forwardRef(() => EmailsModule),
    AwsModule,
    forwardRef(() => AuthModule),
  ],
  controllers: [ContextController, CategoryFamilyController],
  providers: [
    ContextService,
    CategoryFamilyService,
    CategoryConsolidationService,
    CategoryConsolidationRunService,
    CategoryConsolidationProcessor,
    ContextAnalysisHelpersService,
    ContextAnalysisQueryService,
    ContextAnalysisOrchestratorService,
    ContextAnalysisFinalizerService,
    ContextEnqueueService,
    ContextBatchPayloadService,
    ContextCrudService,
    ContextCategoryService,
    ContextCompressionService,
    ContextAnalysisProgressService,
    OnboardingAnalysisStartService,
    ContextPiiRedactionService,
    ContextGmailDataService,
    ContextQaExtractionService,
    LearnQaProcessor,
    ContextAnalysisProcessor,
    ContextDiscoveryBatchProcessor,
    ContextFinalizationProcessor,
    ContextAnalysisCleanupService,
    OnboardingCategorySortService,
    WritingStyleLearningService,
    WritingStyleLearningProcessor,
  ],
  exports: [
    ContextService,
    ContextCrudService,
    ContextCategoryService,
    CategoryFamilyService,
    CategoryConsolidationService,
    ContextAnalysisProgressService,
    OnboardingAnalysisStartService,
    WritingStyleLearningService,
  ],
})
export class ContextModule {}
