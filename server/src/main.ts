import {
  INestApplication,
  Logger,
  LogLevel,
  ValidationPipe,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module";
import { BOOLEAN_STRING_VALUES } from "./constants/domain-types";
import { HTTP_HEADERS } from "./constants/http-headers";
import {
  MCP_ATTACHMENT_UPLOADS,
  MCP_SERVER,
} from "./constants/mcp-server.constants";
import bootstrapDataSource from "./data-source";
import {
  verifyEncryptionRoundTrip,
  verifyExistingDataDecryption,
} from "./encryption/encryption-boot-check";
import { encryptionKeyProvider } from "./encryption/encryption-key-provider";
import { ErrorTrackingService } from "./error-tracking/error-tracking.service";
import { initializeGlobalErrorTracking } from "./error-tracking/error-tracking-setup";
import { AllExceptionsFilter } from "./filters/http-exception.filter";
import { setPromptsLogger } from "./llm/prompts";
import {
  mcpAttachmentUploadBodyParser,
  mcpJsonBodyParser,
} from "./mcp-server/mcp-body-parser.middleware";
import { logErrorToFile, setupGlobalErrorHandlers } from "./utils/error-logger";
import { applyLoadBalancerKeepAlive } from "./utils/http-server-timeouts";
import { logError, logLog, logWarn } from "./utils/logger";
import { isDevelopment } from "./utils/logs-dir";
import { securityHeadersMiddleware } from "./utils/security-headers.middleware";
import { applyTrustProxy } from "./utils/trust-proxy";

// Restrict log levels in production. The default Nest logger emits every level
// including `debug`/`verbose`, which was flooding CloudWatch (e.g. per-error
// "Captured global error to PostHog", per-tick autoscaling/metrics debug logs).
// The worker entrypoint (worker.ts) already applies the same restriction.
const LOG_LEVELS: LogLevel[] = isDevelopment
  ? ["log", "error", "warn", "debug", "verbose"]
  : ["log", "error", "warn"];

// Initialize PostHog for global error tracking
initializeGlobalErrorTracking();

// Set up global error handlers for unhandled rejections and exceptions
setupGlobalErrorHandlers("Server");

/**
 * Middleware that must run before Nest registers its own body parser at
 * init: security headers (CASA Tier 2/3 compliance), the raw-bytes parser for
 * attachment uploads, and the larger JSON limit `/mcp` needs for base64 draft
 * attachments.
 */
function applyEarlyMiddleware(app: INestApplication): void {
  app.use(securityHeadersMiddleware);
  app.use(`/${MCP_ATTACHMENT_UPLOADS.ROUTE}`, mcpAttachmentUploadBodyParser);
  app.use(`/${MCP_SERVER.ROUTE}`, mcpJsonBodyParser);
}

async function bootstrap() {
  setPromptsLogger({ log: logLog, warn: logWarn, error: logError });
  const logger = new Logger("Bootstrap");
  // Log the deployed commit SHA so support/devs can identify the exact build from server logs.
  // COMMIT_HASH and BUILD_TIME are injected as Docker build args in the deploy workflow.
  logger.log(
    `[BearlyMail] Server version: ${process.env.COMMIT_HASH ?? "dev"} built: ${process.env.BUILD_TIME ?? "unknown"}`,
  );
  try {
    await encryptionKeyProvider.initializeFromManagedKey();
    verifyEncryptionRoundTrip();
    logger.log(
      `Encryption self-test passed. Key source: ${encryptionKeyProvider.getKeySource()}, fingerprint: ${encryptionKeyProvider.getFingerprint()}`,
    );

    const dataSource = await bootstrapDataSource.initialize();
    await verifyExistingDataDecryption(dataSource);
    await dataSource.destroy();

    // Check if running in worker mode
    if (process.env.WORKER_MODE === BOOLEAN_STRING_VALUES.TRUE) {
      logger.log("Starting application in WORKER mode...");
      await NestFactory.createApplicationContext(AppModule, {
        logger: LOG_LEVELS,
      });
      // Keep the process alive
      // The pg-boss workers inside onModuleInit will handle the jobs
      return;
    }

    // `rawBody: true` buffers the unparsed request body (alongside the parsed
    // JSON) so the Stripe webhook route can verify the `Stripe-Signature` HMAC,
    // which is computed over the exact raw bytes.
    const app = await NestFactory.create(AppModule, {
      logger: LOG_LEVELS,
      rawBody: true,
    });

    applyTrustProxy(app);

    applyEarlyMiddleware(app);

    // Enable CORS for frontend (allow dev + production origins)
    const allowedOrigins = [
      process.env.FRONTEND_URL,
      "http://localhost:3000",
      "https://app.bearlymail.com",
    ].filter((origin): origin is string => Boolean(origin));
    const uniqueOrigins = [...new Set(allowedOrigins)];
    app.enableCors({
      origin:
        uniqueOrigins.length > 0 ? uniqueOrigins : "http://localhost:3000",
      credentials: true,
      // Cross-origin JS can only read the download filename (e.g. .eml
      // downloads) when the header is explicitly exposed.
      exposedHeaders: [HTTP_HEADERS.CONTENT_DISPOSITION],
    });

    // Global validation pipe
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    // Global exception filter to log errors to file and PostHog
    // Get ErrorTrackingService from app context
    const errorTracking = app.get(ErrorTrackingService, { strict: false });
    app.useGlobalFilters(new AllExceptionsFilter(errorTracking));

    const DEFAULT_PORT = 3001;
    // Default port for development
    const port = process.env.PORT || DEFAULT_PORT;
    await app.listen(port);
    applyLoadBalancerKeepAlive(app.getHttpServer());
    logger.log(`Application is running on: http://localhost:${port}`);
  } catch (error: unknown) {
    logErrorToFile("Failed to start application", error, "Server");
    process.exit(1);
  }
}

bootstrap().catch((error) => {
  logErrorToFile("Bootstrap failed", error, "Server");
  process.exit(1);
});
