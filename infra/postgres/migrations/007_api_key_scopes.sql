-- Migration 007: Add scopes to API keys for RBAC
-- Applied: automatically on startup
-- Rollback: alter table drop column

alter table lingbase_control.project_api_keys
  add column if not exists scopes text[] not null default array['read', 'write'];

-- Add index for scope lookups
create index if not exists project_api_keys_scopes_gin_idx
  on lingbase_control.project_api_keys using gin (scopes);
