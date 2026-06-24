/**
 * Log redaction utilities for sensitive data.
 * Prevents accidental logging of secrets, tokens, and PII.
 */

const SENSITIVE_KEYS = new Set([
  // Auth tokens and secrets
  "password",
  "passwordHash",
  "password_hash",
  "refreshToken",
  "refresh_token",
  "accessToken",
  "access_token",
  "token",
  "secret",
  "apiKey",
  "api_key",
  "key_hash",
  "keyHash",
  "rawKey",
  "jwt",
  "jwtSecret",

  // Payment secrets
  "merchantPrivateKey",
  "alipayPrivateKey",
  "wechatPayKey",
  "stripeKey",

  // Cloud credentials
  "accessKey",
  "secretKey",
  "secretAccessKey",
  "accessKeyId",

  // Database
  "databaseUrl",
  "DATABASE_URL",
  "connectionString",

  // SMTP
  "smtpPassword",
  "authSmtpPassword",

  // SMS/Cloud
  "tencentCloudSecretKey",
  "tencentCloudSecretId",

  // Control plane
  "controlPlaneToken",
  "webhookSecret",

  // PII
  "phone",
  "phoneNumber",
  "phone_number"
]);

const SENSITIVE_PATTERNS = [
  /^lb_secret_/i,
  /^lb_refresh_/i,
  /^lb_apikey_/i,
  /^sk-/i,
  /^pk-/i,
  /^Bearer\s+/i,
  /^postgres:\/\//i,
  /^mysql:\/\//i,
  /^redis:\/\//i
];

/**
 * Redacts sensitive values from an object for safe logging.
 */
export function redactLogObject<T extends Record<string, unknown>>(obj: T): T {
  const result = {} as T;

  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key)) {
      (result as any)[key] = "[REDACTED]";
    } else if (typeof value === "string" && isSensitiveValue(value)) {
      (result as any)[key] = "[REDACTED]";
    } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      (result as any)[key] = redactLogObject(value as Record<string, unknown>);
    } else {
      (result as any)[key] = value;
    }
  }

  return result;
}

/**
 * Checks if a string value looks like a secret.
 */
function isSensitiveValue(value: string): boolean {
  return SENSITIVE_PATTERNS.some((pattern) => pattern.test(value));
}

/**
 * Redacts a URL's credentials (user:pass@host).
 */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) {
      parsed.username = "[REDACTED]";
      parsed.password = "[REDACTED]";
    }
    return parsed.toString();
  } catch {
    return "[INVALID URL]";
  }
}

/**
 * Masks a token/key showing only prefix and suffix.
 */
export function maskToken(value: string, visibleChars = 4): string {
  if (value.length <= visibleChars * 2) {
    return "[REDACTED]";
  }
  const prefix = value.slice(0, visibleChars);
  const suffix = value.slice(-visibleChars);
  const masked = "*".repeat(Math.min(value.length - visibleChars * 2, 32));
  return `${prefix}${masked}${suffix}`;
}

/**
 * Creates a redacting logger wrapper.
 */
export function createRedactingLogger(logger: {
  info: (bindings: Record<string, unknown>, message: string) => void;
  warn?: (bindings: Record<string, unknown>, message: string) => void;
  error?: (bindings: Record<string, unknown>, message: string) => void;
  debug?: (bindings: Record<string, unknown>, message: string) => void;
}) {
  const redact = (bindings: Record<string, unknown>) => redactLogObject(bindings);

  return {
    info(bindings: Record<string, unknown>, message: string) {
      logger.info(redact(bindings), message);
    },
    warn(bindings: Record<string, unknown>, message: string) {
      logger.warn?.(redact(bindings), message);
    },
    error(bindings: Record<string, unknown>, message: string) {
      logger.error?.(redact(bindings), message);
    },
    debug(bindings: Record<string, unknown>, message: string) {
      logger.debug?.(redact(bindings), message);
    }
  };
}
