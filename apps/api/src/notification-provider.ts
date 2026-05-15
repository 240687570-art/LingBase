import { createHmac, randomUUID } from "node:crypto";
import type { ApiConfig } from "./config.js";

export interface AuthDeliveryMessage {
  projectId: string;
  email: string;
  token: string;
  expiresAt?: string;
}

export interface AuthNotificationProvider {
  sendPasswordReset(input: AuthDeliveryMessage): Promise<void>;
  sendEmailVerification(input: AuthDeliveryMessage): Promise<void>;
}

interface AuthNotificationLogger {
  info(bindings: Record<string, unknown>, message: string): void;
  warn?(bindings: Record<string, unknown>, message: string): void;
}

type AuthDeliveryEventType = "password_reset" | "email_verification";

interface AuthDeliveryEvent extends AuthDeliveryMessage {
  eventId: string;
  type: AuthDeliveryEventType;
  createdAt: string;
}

class DevLogAuthNotificationProvider implements AuthNotificationProvider {
  constructor(private readonly logger: AuthNotificationLogger) {}

  async sendPasswordReset(input: AuthDeliveryMessage): Promise<void> {
    this.logger.info(
      {
        projectId: input.projectId,
        email: input.email,
        resetToken: input.token,
        expiresAt: input.expiresAt
      },
      "Auth password reset token generated for development delivery."
    );
  }

  async sendEmailVerification(input: AuthDeliveryMessage): Promise<void> {
    this.logger.info(
      {
        projectId: input.projectId,
        email: input.email,
        verificationToken: input.token,
        expiresAt: input.expiresAt
      },
      "Auth email verification token generated for development delivery."
    );
  }
}

class NoopAuthNotificationProvider implements AuthNotificationProvider {
  async sendPasswordReset(): Promise<void> {}

  async sendEmailVerification(): Promise<void> {}
}

class WebhookAuthNotificationProvider implements AuthNotificationProvider {
  constructor(
    private readonly webhookUrl: string | undefined,
    private readonly webhookSecret: string | undefined,
    private readonly maxAttempts: number,
    private readonly retryDelayMs: number,
    private readonly logger: AuthNotificationLogger
  ) {}

  async sendPasswordReset(input: AuthDeliveryMessage): Promise<void> {
    await this.sendWebhook({
      eventId: randomUUID(),
      type: "password_reset",
      createdAt: new Date().toISOString(),
      ...input
    });
  }

  async sendEmailVerification(input: AuthDeliveryMessage): Promise<void> {
    await this.sendWebhook({
      eventId: randomUUID(),
      type: "email_verification",
      createdAt: new Date().toISOString(),
      ...input
    });
  }

  private async sendWebhook(event: AuthDeliveryEvent): Promise<void> {
    if (!this.webhookUrl) {
      this.logger.warn?.(
        { projectId: event.projectId, email: event.email, type: event.type },
        "Auth delivery webhook URL is not configured."
      );
      return;
    }

    const body = JSON.stringify(event);
    const headers: Record<string, string> = {
      "content-type": "application/json",
      "user-agent": "LingBase-Auth-Delivery/0.1"
    };

    if (this.webhookSecret) {
      headers["x-lingbase-signature"] = `sha256=${createHmac("sha256", this.webhookSecret)
        .update(body)
        .digest("hex")}`;
    }

    let lastStatus: number | undefined;
    let lastError: unknown;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      try {
        const response = await fetch(this.webhookUrl, {
          method: "POST",
          headers,
          body
        });

        if (response.ok) {
          return;
        }

        lastStatus = response.status;
        lastError = undefined;
      } catch (error) {
        lastError = error;
        lastStatus = undefined;
      }

      if (attempt < this.maxAttempts) {
        await delay(this.retryDelayMs);
      }
    }

    this.logger.warn?.(
      {
        projectId: event.projectId,
        email: event.email,
        type: event.type,
        attempts: this.maxAttempts,
        status: lastStatus,
        error: lastError
      },
      lastError
        ? "Auth delivery webhook request failed after retries."
        : "Auth delivery webhook returned non-success responses after retries."
    );
  }
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }

  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createAuthNotificationProvider(
  config: ApiConfig,
  logger: AuthNotificationLogger
): AuthNotificationProvider {
  if (config.authDeliveryProvider === "none") {
    return new NoopAuthNotificationProvider();
  }

  if (config.authDeliveryProvider === "webhook") {
    return new WebhookAuthNotificationProvider(
      config.authDeliveryWebhookUrl,
      config.authDeliveryWebhookSecret,
      config.authDeliveryWebhookMaxAttempts,
      config.authDeliveryWebhookRetryDelayMs,
      logger
    );
  }

  return new DevLogAuthNotificationProvider(logger);
}
