import type { UpdateProjectAuthConfigInput } from "@lingbase/shared";

export const defaultAuthConfig = {
  emailPasswordEnabled: true,
  signUpEnabled: true,
  sessionTtlSeconds: 60 * 60 * 24 * 7,
  maxActiveSessionsPerUser: 5
};

export function normalizeSessionTtlSeconds(value: unknown): number {
  if (value === undefined) {
    return defaultAuthConfig.sessionTtlSeconds;
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("sessionTtlSeconds must be a number.");
  }

  return Math.min(Math.max(Math.floor(value), 300), 60 * 60 * 24 * 30);
}

export function normalizeMaxActiveSessionsPerUser(value: unknown): number {
  if (value === undefined) {
    return defaultAuthConfig.maxActiveSessionsPerUser;
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("maxActiveSessionsPerUser must be a number.");
  }

  return Math.min(Math.max(Math.floor(value), 1), 20);
}

export function normalizeAuthConfigUpdate(input: UpdateProjectAuthConfigInput): Required<UpdateProjectAuthConfigInput> {
  return {
    emailPasswordEnabled: input.emailPasswordEnabled ?? defaultAuthConfig.emailPasswordEnabled,
    signUpEnabled: input.signUpEnabled ?? defaultAuthConfig.signUpEnabled,
    sessionTtlSeconds: normalizeSessionTtlSeconds(input.sessionTtlSeconds),
    maxActiveSessionsPerUser: normalizeMaxActiveSessionsPerUser(input.maxActiveSessionsPerUser)
  };
}
