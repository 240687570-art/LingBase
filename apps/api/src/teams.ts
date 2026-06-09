import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import type {
  TeamMember,
  TeamInvitation,
  CreateTeamInvitationInput,
  UpdateTeamMemberInput,
  TeamRole,
  ROLE_PERMISSIONS
} from "@lingbase/shared";
import type { LingBaseStore } from "./store.js";
import { requirePlatformAccount } from "./authz.js";
import type { AuthNotificationProvider } from "./notification-provider.js";

export async function registerTeamsRoutes(
  app: FastifyInstance,
  store: LingBaseStore,
  authNotifications?: AuthNotificationProvider
): Promise<void> {
  // ==================== Team Members ====================

  // Get team members for a project
  app.get("/v0/projects/:projectId/team/members", async (request, reply) => {
    const auth = await requirePlatformAccount(request, reply, store);
    const { projectId } = request.params as { projectId: string };

    const members = await store.getProjectTeamMembers(projectId);

    return {
      data: members.map((member: TeamMember) => ({
        id: member.id,
        email: member.email,
        role: member.role,
        status: member.status,
        joinedAt: member.joinedAt,
        invitedAt: member.invitedAt,
        lastActiveAt: member.lastActiveAt,
      }))
    };
  });

  // Invite a team member
  app.post<{ Body: CreateTeamInvitationInput }>(
    "/v0/projects/:projectId/team/invitations",
    {
      schema: {
        body: {
          type: "object",
          required: ["email", "role"],
          properties: {
            email: { type: "string", format: "email" },
            role: { type: "string", enum: ["admin", "developer", "viewer"] }
          }
        }
      }
    },
    async (request, reply) => {
      const auth = await requirePlatformAccount(request, reply, store);
      const { projectId } = request.params as { projectId: string };
      const { email, role } = request.body;

      if (!auth) {
        return;
      }

      // Get project to check ownership
      const project = await store.getProject(projectId);
      if (!project) {
        return reply.code(404).send({
          error: "Not Found",
          message: "Project not found"
        });
      }

      // Check if user is project owner or team owner/admin
      const isProjectOwner = project.ownerAccountId === auth.id;
      const currentMember = await store.getProjectTeamMember(projectId, auth.id);
      const isTeamOwnerOrAdmin = currentMember && (currentMember.role === "owner" || currentMember.role === "admin");

      if (!isProjectOwner && !isTeamOwnerOrAdmin) {
        return reply.code(403).send({
          error: "Forbidden",
          message: "Only owners and admins can invite team members"
        });
      }

      // Check if member already exists
      const existingMember = await store.getAccountProjectTeamMember(auth.id, projectId);
      if (existingMember) {
        return reply.code(409).send({
          error: "Conflict",
          message: "User is already a member of this project"
        });
      }

      // Create invitation
      const invitation: TeamInvitation = {
        id: randomUUID(),
        projectId,
        email,
        role: role as TeamRole,
        status: "pending",
        invitedBy: auth.id,
        invitedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
        token: randomUUID()
      };

      await store.createTeamInvitation(invitation);

      // Send invitation notification if provider supports it
      if (authNotifications?.sendTeamInvitation) {
        await authNotifications.sendTeamInvitation({
          projectId,
          email,
          token: invitation.token,
          expiresAt: invitation.expiresAt
        });
      }

      console.log(`[Teams] Invitation sent to ${email} for project ${projectId}`);

      return {
        data: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          status: invitation.status,
          expiresAt: invitation.expiresAt
        }
      };
    }
  );

  // Update team member role or status
  app.patch<{ Body: UpdateTeamMemberInput }>(
    "/v0/projects/:projectId/team/members/:memberId",
    {
      schema: {
        body: {
          type: "object",
          properties: {
            role: { type: "string", enum: ["admin", "developer", "viewer"] },
            status: { type: "string", enum: ["active", "inactive"] }
          }
        }
      }
    },
    async (request, reply) => {
      const auth = await requirePlatformAccount(request, reply, store);
      const { projectId, memberId } = request.params as { projectId: string; memberId: string };
      const { role, status } = request.body;

      if (!auth) {
        return;
      }

      // Get project to check ownership
      const project = await store.getProject(projectId);
      if (!project) {
        return reply.code(404).send({
          error: "Not Found",
          message: "Project not found"
        });
      }

      // Check if user is project owner or team owner
      const isProjectOwner = project.ownerAccountId === auth.id;
      const currentMember = await store.getProjectTeamMember(projectId, auth.id);
      const isTeamOwner = currentMember && currentMember.role === "owner";

      if (!isProjectOwner && !isTeamOwner) {
        return reply.code(403).send({
          error: "Forbidden",
          message: "Only owners can update team members"
        });
      }

      // Cannot modify owner
      const targetMember = await store.getTeamMember(memberId);
      if (!targetMember) {
        return reply.code(404).send({
          error: "Not Found",
          message: "Team member not found"
        });
      }

      if (targetMember.role === "owner") {
        return reply.code(403).send({
          error: "Forbidden",
          message: "Cannot modify owner role"
        });
      }

      await store.updateTeamMember(memberId, { role, status });

      return {
        data: {
          id: memberId,
          role: role || targetMember.role,
          status: status || targetMember.status
        }
      };
    }
  );

  // Remove team member
  app.delete("/v0/projects/:projectId/team/members/:memberId", async (request, reply) => {
    const auth = await requirePlatformAccount(request, reply, store);
    const { projectId, memberId } = request.params as { projectId: string; memberId: string };

    if (!auth) {
      return;
    }

    // Get project to check ownership
    const project = await store.getProject(projectId);
    if (!project) {
      return reply.code(404).send({
        error: "Not Found",
        message: "Project not found"
      });
    }

    // Check if user is project owner or team owner/admin
    const isProjectOwner = project.ownerAccountId === auth.id;
    const currentMember = await store.getProjectTeamMember(projectId, auth.id);
    const isTeamOwnerOrAdmin = currentMember && (currentMember.role === "owner" || currentMember.role === "admin");

    if (!isProjectOwner && !isTeamOwnerOrAdmin) {
      return reply.code(403).send({
        error: "Forbidden",
        message: "Only owners and admins can remove team members"
      });
    }

    // Cannot remove owner
    const targetMember = await store.getTeamMember(memberId);
    if (!targetMember) {
      return reply.code(404).send({
        error: "Not Found",
        message: "Team member not found"
      });
    }

    if (targetMember.role === "owner") {
      return reply.code(403).send({
        error: "Forbidden",
        message: "Cannot remove owner"
      });
    }

    await store.removeTeamMember(memberId);

    return { success: true };
  });

  // ==================== Invitations ====================

  // Get pending invitations
  app.get("/v0/projects/:projectId/team/invitations", async (request, reply) => {
    const auth = await requirePlatformAccount(request, reply, store);
    const { projectId } = request.params as { projectId: string };

    if (!auth) {
      return;
    }

    // Check permissions
    const currentMember = await store.getProjectTeamMember(projectId, auth.id);
    if (!currentMember || (currentMember.role !== "owner" && currentMember.role !== "admin")) {
      return reply.code(403).send({
        error: "Forbidden",
        message: "Only owners and admins can view invitations"
      });
    }

    const invitations = await store.getProjectTeamInvitations(projectId);

    return {
      data: invitations.map((invitation: TeamInvitation) => ({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        invitedAt: invitation.invitedAt,
        expiresAt: invitation.expiresAt
      }))
    };
  });

  // Cancel invitation
  app.delete("/v0/projects/:projectId/team/invitations/:invitationId", async (request, reply) => {
    const auth = await requirePlatformAccount(request, reply, store);
    const { projectId, invitationId } = request.params as { projectId: string; invitationId: string };

    if (!auth) {
      return;
    }

    // Check permissions
    const currentMember = await store.getProjectTeamMember(projectId, auth.id);
    if (!currentMember || (currentMember.role !== "owner" && currentMember.role !== "admin")) {
      return reply.code(403).send({
        error: "Forbidden",
        message: "Only owners and admins can cancel invitations"
      });
    }

    await store.cancelTeamInvitation(invitationId);

    return { success: true };
  });

  // Accept invitation (public endpoint with token)
  app.post("/v0/team/invitations/:token/accept", async (request, reply) => {
    const { token } = request.params as { token: string };

    const invitation = await store.getTeamInvitationByToken(token);
    if (!invitation) {
      return reply.code(404).send({
        error: "Not Found",
        message: "Invitation not found"
      });
    }

    if (invitation.status !== "pending") {
      return reply.code(400).send({
        error: "Bad Request",
        message: `Invitation is already ${invitation.status}`
      });
    }

    if (new Date(invitation.expiresAt) < new Date()) {
      await store.expireTeamInvitation(invitation.id);
      return reply.code(410).send({
        error: "Gone",
        message: "Invitation has expired"
      });
    }

    // Note: Invitation acceptance currently does not enforce authentication.
    // The invitation token itself serves as a one-time access credential.
    // Future enhancement: require platform account authentication and link the
    // invitation to the authenticated user's account before marking as accepted.
    await store.acceptTeamInvitation(invitation.id);

    return {
      success: true,
      message: "Invitation accepted. Please sign in to access the project."
    };
  });
}
