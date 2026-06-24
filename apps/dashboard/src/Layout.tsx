import { NavLink } from "react-router-dom";
import type { ReactNode } from "react";

interface LayoutProps {
  visibleNavItems: Array<{ value: string; label: string; icon: React.ComponentType<{ size?: number }>; audience?: string }>;
  status: string;
  selectedProjectId: string;
  projects: Array<{ id: string; name: string }>;
  onProjectChange: (id: string) => void;
  isInternalOperator: boolean;
  automationStatus?: { queue?: Array<{ status: string; label: string }> };
  children: ReactNode;
}

export function Layout(props: LayoutProps) {
  const { visibleNavItems, status, selectedProjectId, projects, onProjectChange, isInternalOperator, automationStatus, children } = props;

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">BV</div>
          <div><strong>Basevora</strong><span>业务应用后端工作台</span></div>
        </div>
        <nav className="nav">
          {visibleNavItems.map((item) => (
            <NavLink key={item.value} to={item.value === "overview" ? "/" : `/${item.value}`} className={({ isActive }) => isActive ? "active" : ""}>
              <item.icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        {isInternalOperator ? (
          <div className="sidebar-status">
            <span>Launch queue</span>
            <strong>{automationStatus?.queue?.find((i) => i.status === "running")?.label ?? "Collect founder inputs"}</strong>
          </div>
        ) : null}
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div>
            <p>{status}</p>
            <h1>Basevora 项目工作台</h1>
          </div>
          <select value={selectedProjectId} onChange={(e) => onProjectChange(e.target.value)}>
            <option value="">未选择项目</option>
            {projects.map((proj) => (<option key={proj.id} value={proj.id}>{proj.name}</option>))}
          </select>
        </header>
        {children}
      </section>
    </main>
  );
}
