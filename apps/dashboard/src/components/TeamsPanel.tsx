import { useState, useEffect } from "react";
import { Users, Mail, Shield, Trash2, Edit2, CheckCircle, XCircle, Clock } from "lucide-react";
import type { TeamMember, TeamInvitation, TeamRole } from "@lingbase/shared";

interface TeamsPanelProps {
  projectId: string;
  currentUserId: string;
  currentUserRole?: TeamRole;
  accessToken?: string;
}

export function TeamsPanel(props: TeamsPanelProps) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<TeamRole>("developer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const canManageTeam = props.currentUserRole === "owner" || props.currentUserRole === "admin";
  const canUpdateRoles = props.currentUserRole === "owner";

  // Helper function to make authenticated requests
  async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const headers: Record<string, string> = {
      ...options.headers as Record<string, string>
    };
    if (props.accessToken) {
      headers["Authorization"] = `Bearer ${props.accessToken}`;
    }
    return fetch(url, { ...options, headers });
  }

  // Load team members and invitations
  useEffect(() => {
    loadTeamData();
  }, [props.projectId]);

  async function loadTeamData() {
    try {
      setLoading(true);
      setError(null);

      const [membersRes, invitationsRes] = await Promise.all([
        authFetch(`/api/v0/projects/${props.projectId}/team/members`),
        authFetch(`/api/v0/projects/${props.projectId}/team/invitations`)
      ]);

      if (membersRes.ok) {
        const membersData = await membersRes.json();
        setMembers(membersData.data || []);
      }

      if (invitationsRes.ok) {
        const invitationsData = await invitationsRes.json();
        setInvitations(invitationsData.data || []);
      }
    } catch (err) {
      setError("加载团队数据失败");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    
    if (!inviteEmail.trim()) {
      setError("请输入邮箱地址");
      return;
    }

    try {
      setBusy(true);
      setError(null);
      setSuccess(null);

      const response = await authFetch(`/api/v0/projects/${props.projectId}/team/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole
        })
      });

      if (response.ok) {
        setSuccess("邀请已发送");
        setInviteEmail("");
        await loadTeamData();
      } else {
        const errorData = await response.json();
        setError(errorData.message || "邀请失败");
      }
    } catch (err) {
      setError("网络错误，请重试");
      console.error(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateRole(memberId: string, newRole: TeamRole) {
    try {
      setBusy(true);
      
      const response = await authFetch(`/api/v0/projects/${props.projectId}/team/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole })
      });

      if (response.ok) {
        await loadTeamData();
      } else {
        const errorData = await response.json();
        setError(errorData.message || "更新角色失败");
      }
    } catch (err) {
      setError("网络错误，请重试");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(memberId: string) {
    if (!confirm("确定要移除该成员吗？")) {
      return;
    }

    try {
      setBusy(true);
      
      const response = await authFetch(`/api/v0/projects/${props.projectId}/team/members/${memberId}`, {
        method: "DELETE"
      });

      if (response.ok) {
        await loadTeamData();
      } else {
        const errorData = await response.json();
        setError(errorData.message || "移除成员失败");
      }
    } catch (err) {
      setError("网络错误，请重试");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelInvitation(invitationId: string) {
    try {
      setBusy(true);
      
      const response = await authFetch(`/api/v0/projects/${props.projectId}/team/invitations/${invitationId}`, {
        method: "DELETE"
      });

      if (response.ok) {
        await loadTeamData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setBusy(false);
    }
  }

  function getRoleBadgeColor(role: TeamRole): string {
    switch (role) {
      case "owner":
        return "var(--accent)";
      case "admin":
        return "var(--info)";
      case "developer":
        return "var(--warning)";
      case "viewer":
        return "var(--subtle)";
      default:
        return "var(--muted)";
    }
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case "active":
        return <CheckCircle size={16} color="var(--accent)" />;
      case "inactive":
        return <XCircle size={16} color="var(--subtle)" />;
      case "invited":
        return <Clock size={16} color="var(--warning)" />;
      default:
        return null;
    }
  }

  if (loading) {
    return (
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>团队协作</p>
            <h2>团队成员</h2>
          </div>
          <Users size={20} />
        </div>
        <div className="empty-state">
          <span>加载中...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="panel-heading">
        <div>
          <p>团队协作</p>
          <h2>团队成员 ({members.length})</h2>
        </div>
        <Users size={20} />
      </div>

      {/* Error/Success Messages */}
      {error && (
        <div style={{ padding: '12px', background: 'var(--danger-soft)', borderRadius: '8px', marginBottom: '12px' }}>
          <span style={{ color: 'var(--danger)' }}>{error}</span>
        </div>
      )}
      {success && (
        <div style={{ padding: '12px', background: 'var(--accent-soft)', borderRadius: '8px', marginBottom: '12px' }}>
          <span style={{ color: 'var(--accent-strong)' }}>{success}</span>
        </div>
      )}

      {/* Invite Form */}
      {canManageTeam && (
        <form onSubmit={handleInvite} className="form-row" style={{ marginBottom: '16px' }}>
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="输入邮箱地址邀请成员"
            disabled={busy}
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as TeamRole)}
            disabled={busy}
            style={{ minWidth: '120px' }}
          >
            <option value="admin">管理员</option>
            <option value="developer">开发者</option>
            <option value="viewer">观察者</option>
          </select>
          <button type="submit" disabled={busy || !inviteEmail.trim()}>
            <Mail size={16} />
            邀请
          </button>
        </form>
      )}

      {/* Members List */}
      <div className="stack" style={{ gap: '8px' }}>
        {members.map((member) => (
          <div
            key={member.id}
            className="project-item"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto auto auto',
              gap: '12px',
              alignItems: 'center'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <strong>{member.email}</strong>
                {getStatusIcon(member.status)}
              </div>
              <span className="muted" style={{ fontSize: '12px' }}>
                {member.joinedAt ? `加入于 ${new Date(member.joinedAt).toLocaleDateString('zh-CN')}` : '已邀请'}
              </span>
            </div>

            {/* Role Badge */}
            <div
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                background: getRoleBadgeColor(member.role) + '20',
                color: getRoleBadgeColor(member.role),
                fontSize: '12px',
                fontWeight: 700,
                textTransform: 'uppercase'
              }}
            >
              {member.role}
            </div>

            {/* Role Selector (Owner only) */}
            {canUpdateRoles && member.role !== "owner" && (
              <select
                value={member.role}
                onChange={(e) => handleUpdateRole(member.id, e.target.value as TeamRole)}
                disabled={busy}
                style={{ minWidth: '100px' }}
              >
                <option value="admin">管理员</option>
                <option value="developer">开发者</option>
                <option value="viewer">观察者</option>
              </select>
            )}

            {/* Remove Button */}
            {canManageTeam && member.role !== "owner" && (
              <button
                type="button"
                className="secondary"
                onClick={() => handleRemoveMember(member.id)}
                disabled={busy}
                title="移除成员"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Pending Invitations */}
      {invitations.length > 0 && canManageTeam && (
        <div style={{ marginTop: '24px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px' }}>
            待处理邀请 ({invitations.length})
          </h3>
          <div className="stack" style={{ gap: '8px' }}>
            {invitations.map((invitation) => (
              <div
                key={invitation.id}
                className="project-item"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto auto',
                  gap: '12px',
                  alignItems: 'center',
                  opacity: 0.7
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong>{invitation.email}</strong>
                    <Clock size={16} color="var(--warning)" />
                  </div>
                  <span className="muted" style={{ fontSize: '12px' }}>
                    邀请于 {new Date(invitation.invitedAt).toLocaleDateString('zh-CN')} · 
                    过期 {new Date(invitation.expiresAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>

                <div
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    background: getRoleBadgeColor(invitation.role) + '20',
                    color: getRoleBadgeColor(invitation.role),
                    fontSize: '12px',
                    fontWeight: 700
                  }}
                >
                  {invitation.role}
                </div>

                <button
                  type="button"
                  className="secondary"
                  onClick={() => handleCancelInvitation(invitation.id)}
                  disabled={busy}
                  title="取消邀请"
                >
                  <XCircle size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {members.length === 0 && !loading && (
        <div className="empty-state" style={{ marginTop: '16px' }}>
          <Users size={17} />
          <span>还没有团队成员</span>
          {canManageTeam && (
            <em className="muted">使用上面的表单邀请第一个成员</em>
          )}
        </div>
      )}
    </div>
  );
}
