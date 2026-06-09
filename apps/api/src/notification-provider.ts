import { createHmac, randomUUID } from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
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
  sendTeamInvitation?(input: AuthDeliveryMessage): Promise<void>;
}

interface AuthNotificationLogger {
  info(bindings: Record<string, unknown>, message: string): void;
  warn?(bindings: Record<string, unknown>, message: string): void;
}

type AuthDeliveryEventType = "password_reset" | "email_verification" | "team_invitation";

interface AuthDeliveryEvent extends AuthDeliveryMessage {
  eventId: string;
  type: AuthDeliveryEventType;
  createdAt: string;
}

class DevLogAuthNotificationProvider implements AuthNotificationProvider {
  constructor(private readonly logger: AuthNotificationLogger) { }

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

  async sendTeamInvitation(input: AuthDeliveryMessage): Promise<void> {
    this.logger.info(
      {
        projectId: input.projectId,
        email: input.email,
        invitationToken: input.token,
        expiresAt: input.expiresAt
      },
      "Team invitation token generated for development delivery."
    );
  }
}

class NoopAuthNotificationProvider implements AuthNotificationProvider {
  async sendPasswordReset(): Promise<void> { }

  async sendEmailVerification(): Promise<void> { }

  async sendTeamInvitation(): Promise<void> { }
}

class WebhookAuthNotificationProvider implements AuthNotificationProvider {
  constructor(
    private readonly webhookUrl: string | undefined,
    private readonly webhookSecret: string | undefined,
    private readonly maxAttempts: number,
    private readonly retryDelayMs: number,
    private readonly logger: AuthNotificationLogger
  ) { }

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

  async sendTeamInvitation(input: AuthDeliveryMessage): Promise<void> {
    await this.sendWebhook({
      eventId: randomUUID(),
      type: "team_invitation",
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

class SmtpAuthNotificationProvider implements AuthNotificationProvider {
  private readonly transporter: Transporter;

  constructor(
    private readonly config: ApiConfig,
    private readonly logger: AuthNotificationLogger
  ) {
    this.transporter = nodemailer.createTransport({
      host: config.authSmtpHost,
      port: config.authSmtpPort,
      secure: config.authSmtpSecure,
      auth:
        config.authSmtpUser && config.authSmtpPassword
          ? {
            user: config.authSmtpUser,
            pass: config.authSmtpPassword
          }
          : undefined
    });
  }

  async sendPasswordReset(input: AuthDeliveryMessage): Promise<void> {
    await this.sendMail(input, {
      subject: "Basevora password reset",
      title: "Reset your Basevora password",
      body: [
        "Use this code to reset your password:",
        input.token,
        input.expiresAt ? `This code expires at ${input.expiresAt}.` : undefined
      ].filter(Boolean) as string[]
    });
  }

  async sendEmailVerification(input: AuthDeliveryMessage): Promise<void> {
    await this.sendMail(input, {
      subject: "Verify your Basevora email",
      title: "Verify your Basevora email",
      body: [
        "Use this code to verify your email address:",
        input.token,
        input.expiresAt ? `This code expires at ${input.expiresAt}.` : undefined
      ].filter(Boolean) as string[]
    });
  }

  async sendTeamInvitation(input: AuthDeliveryMessage): Promise<void> {
    await this.sendMail(input, {
      subject: "You have been invited to join a Basevora project",
      title: "Project Team Invitation",
      body: [
        "You have been invited to join a project on Basevora.",
        `Use this invitation token: ${input.token}`,
        input.expiresAt ? `This invitation expires at ${input.expiresAt}.` : undefined
      ].filter(Boolean) as string[]
    });
  }

  private async sendMail(
    input: AuthDeliveryMessage,
    message: { subject: string; title: string; body: string[] }
  ): Promise<void> {
    if (!this.config.authSmtpHost || !this.config.authEmailFrom) {
      this.logger.warn?.(
        { projectId: input.projectId, email: input.email },
        "Auth SMTP delivery is not configured."
      );
      return;
    }

    try {
      await this.transporter.sendMail({
        from: this.config.authEmailFrom,
        replyTo: this.config.authEmailReplyTo,
        to: input.email,
        subject: message.subject,
        text: [message.title, "", ...message.body].join("\n"),
        html: renderAuthEmail(message.title, message.body)
      });
    } catch (error) {
      this.logger.warn?.(
        { projectId: input.projectId, email: input.email, error },
        "Auth SMTP delivery failed."
      );
    }
  }
}

function renderAuthEmail(title: string, body: string[]): string {
  const escapeHtml = (value: string) =>
    value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");

  return [
    "<!doctype html>",
    "<html>",
    "<body style=\"font-family: Arial, sans-serif; color: #102427; line-height: 1.6;\">",
    `<h1 style=\"font-size: 22px;\">${escapeHtml(title)}</h1>`,
    ...body.map((line) =>
      line.startsWith("lb_")
        ? `<p style=\"font-size: 24px; font-weight: 700; letter-spacing: 1px;\">${escapeHtml(line)}</p>`
        : `<p>${escapeHtml(line)}</p>`
    ),
    "</body>",
    "</html>"
  ].join("");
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

  if (config.authDeliveryProvider === "smtp") {
    return new SmtpAuthNotificationProvider(config, logger);
  }

  return new DevLogAuthNotificationProvider(logger);
}
