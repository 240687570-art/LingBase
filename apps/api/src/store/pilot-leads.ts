import type { Pool } from "pg";
import type { PilotLead, PilotLeadStatus, CreatePilotLeadInput, UpdatePilotLeadInput } from "@lingbase/shared";
import { createId } from "./helpers.js";

export class PilotLeadsStore {
  constructor(private readonly pool: Pool) {}

  async createPilotLead(input: CreatePilotLeadInput): Promise<PilotLead> {
    const result = await this.pool.query(
      `insert into lingbase_control.pilot_leads (id, name, company, contact, project_type, current_stage, main_pain, source_path) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id, name, company, contact, project_type, current_stage, main_pain, source_path, status, score, notes, created_at, updated_at`,
      [createId("pl"), input.name ?? null, input.company ?? null, input.contact, input.projectType, input.currentStage, input.mainPain, input.sourcePath ?? null]
    );
    return mapPilotLead(result.rows[0]!);
  }

  async listPilotLeads(limit = 50): Promise<PilotLead[]> {
    const result = await this.pool.query(
      `select id, name, company, contact, project_type, current_stage, main_pain, source_path, status, score, notes, created_at, updated_at from lingbase_control.pilot_leads order by created_at desc limit $1`,
      [limit]
    );
    return result.rows.map(mapPilotLead);
  }

  async updatePilotLead(leadId: string, input: UpdatePilotLeadInput): Promise<PilotLead | undefined> {
    const result = await this.pool.query(
      `update lingbase_control.pilot_leads set status = coalesce($2, status), score = coalesce($3, score), notes = coalesce($4, notes), updated_at = now() where id = $1 returning id, name, company, contact, project_type, current_stage, main_pain, source_path, status, score, notes, created_at, updated_at`,
      [leadId, input.status ?? null, input.score ?? null, input.notes ?? null]
    );
    const row = result.rows[0];
    return row ? mapPilotLead(row) : undefined;
  }
}

function mapPilotLead(row: { id: string; name: string | null; company: string | null; contact: string; project_type: string; current_stage: string; main_pain: string; source_path: string | null; status: string; score: number | null; notes: string | null; created_at: Date; updated_at: Date }): PilotLead {
  return {
    id: row.id, ...(row.name ? { name: row.name } : {}), ...(row.company ? { company: row.company } : {}),
    contact: row.contact, projectType: row.project_type, currentStage: row.current_stage,
    mainPain: row.main_pain, ...(row.source_path ? { sourcePath: row.source_path } : {}),
    status: row.status as PilotLeadStatus, ...(row.score != null ? { score: row.score } : {}),
    ...(row.notes ? { notes: row.notes } : {}), createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString()
  };
}
