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

export function createAuthNotificationProvider(
  config: ApiConfig,
  logger: AuthNotificationLogger
): AuthNotificationProvider {
  if (config.authDeliveryProvider === "none") {
    return new NoopAuthNotificationProvider();
  }

  return new DevLogAuthNotificationProvider(logger);
}
