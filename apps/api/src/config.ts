export interface ApiConfig {
  port: number;
  host: string;
  databaseUrl: string;
  apiKeyPepper: string;
  jwtSecret: string;
  sessionTtlSeconds: number;
}

export function loadConfig(): ApiConfig {
  return {
    port: Number(process.env.LINGBASE_API_PORT ?? 4300),
    host: process.env.LINGBASE_API_HOST ?? "0.0.0.0",
    databaseUrl:
      process.env.DATABASE_URL ??
      "postgres://lingbase:lingbase@localhost:5432/lingbase",
    apiKeyPepper: process.env.API_KEY_PEPPER ?? "dev_change_me",
    jwtSecret: process.env.JWT_SECRET ?? "dev_change_me",
    sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS ?? 60 * 60 * 24 * 7)
  };
}
