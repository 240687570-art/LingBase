import type { Pool } from "pg";
import type { TeamMember, TeamInvitation, TeamRole, TeamMemberStatus } from "@lingbase/shared";
import { createId } from "./helpers.js";

export class TeamStore {
  constructor(private readonly pool: Pool) {}

  async getProjectTeamMembers(projectId: string): Promise<TeamMember[]> {
    const result = await this.pool.query(
      `select id, project_id, account_id, email, role, status, invited_by, joined_at, invited_at, last_active_at from lingbase_control.team_members where project_id = $1 order by invited_at desc`,
      [projectId]
    );
    return result.rows.map(mapTeamMember);
  }

  async createTeamMember(member: Omit<TeamMember, "id">): Promise<TeamMember> {
    const result = await this.pool.query(
      `insert into lingbase_control.team_members (id, project_id, account_id, email, role, status, invited_by, joined_at, invited_at, last_active_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id, project_id, account_id, email, role, status, invited_by, joined_at, invited_at, last_active_at`,
      [createId("tm"), member.projectId, member.accountId, member.email, member.role, member.status, member.invitedBy ?? null, member.joinedAt ?? null, member.invitedAt, member.lastActiveAt ?? null]
    );
    return mapTeamMember(result.rows[0]!);
  }

  async getProjectTeamInvitations(projectId: string): Promise<TeamInvitation[]> {
    const result = await this.pool.query(
      `select id, project_id, email, role, status, invited_by, invited_at, expires_at, accepted_at, token from lingbase_control.team_invitations where project_id = $1 order by invited_at desc`,
      [projectId]
    );
    return result.rows.map(mapInvitation);
  }
}

function mapTeamMember(row: { id: string; project_id: string; account_id: string; email: string; role: string; status: string; invited_by: string | null; joined_at: Date | null; invited_at: Date; last_active_at: Date | null }): TeamMember {
  return {
    id: row.id, projectId: row.project_id, accountId: row.account_id, email: row.email,
    role: row.role as TeamRole, status: row.status as TeamMemberStatus,
    ...(row.invited_by ? { invitedBy: row.invited_by } : {}),
    ...(row.joined_at ? { joinedAt: row.joined_at.toISOString() } : {}),
    invitedAt: row.invited_at.toISOString(),
    ...(row.last_active_at ? { lastActiveAt: row.last_active_at.toISOString() } : {})
  };
}

function mapInvitation(row: { id: string; project_id: string; email: string; role: string; status: string; invited_by: string; invited_at: Date; expires_at: Date; accepted_at: Date | null; token: string }): TeamInvitation {
  return {
    id: row.id, projectId: row.project_id, email: row.email, role: row.role as TeamRole,
    status: row.status as "pending" | "accepted" | "expired" | "cancelled",
    invitedBy: row.invited_by, invitedAt: row.invited_at.toISOString(), expiresAt: row.expires_at.toISOString(),
    ...(row.accepted_at ? { acceptedAt: row.accepted_at.toISOString() } : {}), token: row.token
  };
}
