/**
 * LingBaseStore — Composed data access layer.
 *
 * Each domain module owns its row types, mapper functions and SQL queries.
 * The LingBaseStore class composes these modules and exposes a unified API
 * for backward compatibility via delegation methods.
 *
 * Domain modules:
 *   platform    — account creation, sign-in, session verification
 *   projects    — project & API key CRUD
 *   billing     — billing orders (WeChat Pay / Alipay)
 *   pilotLeads  — pilot lead intake and scoring
 *   apiKeys     — API key verification
 *   aiRelay     — AI relay usage tracking & quotas
 *   forge       — Forge/Codex run persistence
 *   auth        — user auth, sessions, password reset, verification
 *   storage     — bucket & object metadata
 *   database    — app-defined table & row CRUD
 *   team        — team members & invitations
 */
import type { Pool } from "pg";
import { createId } from "./helpers.js";
import { PlatformStore } from "./platform.js";
import { ProjectStore } from "./projects.js";
import { BillingStore } from "./billing.js";
import { PilotLeadsStore } from "./pilot-leads.js";
import { ApiKeyStore } from "./api-keys.js";
import { AiRelayStore } from "./ai-relay.js";
import { ForgeStore } from "./forge.js";
import { AuthStore } from "./auth.js";
import { StorageStore } from "./storage.js";
import { DatabaseStore } from "./database.js";
import { TeamStore } from "./team.js";

export class LingBaseStore {
  readonly platform: PlatformStore;
  readonly projects: ProjectStore;
  readonly billing: BillingStore;
  readonly pilotLeads: PilotLeadsStore;
  readonly apiKeys: ApiKeyStore;
  readonly aiRelay: AiRelayStore;
  readonly forge: ForgeStore;
  readonly auth: AuthStore;
  readonly storage: StorageStore;
  readonly database: DatabaseStore;
  readonly team: TeamStore;

  readonly pool: Pool;
  readonly apiKeyPepper: string;
  readonly jwtSecret: string;
  readonly sessionTtlSeconds: number;

  constructor(pool: Pool, apiKeyPepper: string, jwtSecret: string, sessionTtlSeconds: number) {
    this.pool = pool;
    this.apiKeyPepper = apiKeyPepper;
    this.jwtSecret = jwtSecret;
    this.sessionTtlSeconds = sessionTtlSeconds;
    this.platform = new PlatformStore(pool, apiKeyPepper, sessionTtlSeconds);
    this.projects = new ProjectStore(pool, apiKeyPepper);
    this.billing = new BillingStore(pool);
    this.pilotLeads = new PilotLeadsStore(pool);
    this.apiKeys = new ApiKeyStore(pool, apiKeyPepper);
    this.aiRelay = new AiRelayStore(pool);
    this.forge = new ForgeStore(pool);
    this.auth = new AuthStore(pool, jwtSecret, sessionTtlSeconds);
    this.storage = new StorageStore(pool);
    this.database = new DatabaseStore(pool);
    this.team = new TeamStore(pool);
  }
}
