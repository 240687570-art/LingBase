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

    try {
      const response = await fetch(this.webhookUrl, {
        method: "POST",
        headers,
        body
      });

      if (!response.ok) {
        this.logger.warn?.(
          {
            projectId: event.projectId,
            email: event.email,
            type: event.type,
            status: response.status
          },
          "Auth delivery webhook returned a non-success response."
        );
      }
    } catch (error) {
      this.logger.warn?.(
        {
          projectId: event.projectId,
          email: event.email,
          type: event.type,
          error
        },
        "Auth delivery webhook request failed."
      );
    }
  }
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
      logger
    );
  }

  return new DevLogAuthNotificationProvider(logger);
}
