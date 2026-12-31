import { Link, NavLink } from "react-router-dom";
import {
  BookOpen, FileText, GitBranch, Home, LayoutDashboard, ListChecks, LogOut,
  MessageSquare, PanelLeftClose, PanelLeftOpen, type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Tooltip } from "@/components/ui/tooltip";
import { BRAND_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

type RailLink = {
  to: string;
  label: string;
  shortLabel: string;
  desktopLabel?: string;
  icon: LucideIcon;
};

const workspaceLinks: RailLink[] = [
  { to: "/", label: "Accueil", shortLabel: "Accueil", icon: Home },
  { to: "/chat", label: "Assistant", shortLabel: "Assistant", icon: MessageSquare },
  { to: "/quiz", label: "Quiz concours", shortLabel: "Quiz", icon: ListChecks },
  { to: "/summary", label: "Résumé de documents", shortLabel: "Résumé", desktopLabel: "Résumé de docs", icon: BookOpen },
];

const adminLinks: RailLink[] = [
  { to: "/documents", label: "Documents", shortLabel: "Documents", icon: FileText },
  { to: "/workflow", label: "Workflow agents", shortLabel: "Workflow", icon: GitBranch },
  { to: "/dashboard", label: "Tableau de bord", shortLabel: "Tableau", icon: LayoutDashboard },
];

export function Sidebar({ collapsed, onToggle, role, onLogout }: { collapsed: boolean; onToggle: () => void; role: "admin" | "student"; onLogout: () => void }) {
  const toggleLabel = collapsed ? "Développer le menu" : "Réduire le menu";
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const groups = [
    { title: "Espace académique", links: workspaceLinks },
    ...(role === "admin" ? [{ title: "Administration", links: adminLinks }] : []),
  ];

  return (
    <aside
      className="sidebar-panel flex min-h-0 min-w-0 items-center gap-1 p-1 md:flex-col md:items-stretch md:gap-3 md:p-2"
      data-collapsed={collapsed}
    >
      <div className="flex shrink-0 items-center gap-0.5 md:h-12 md:justify-between">
        <Link to="/" aria-label={`${BRAND_NAME} — accueil`} className="sidebar-brand flex min-w-0 items-center gap-2 rounded-lg">
          <BrandLogo variant="icon" to={null} className="sidebar-logo shrink-0" />
          <span className="rail-label min-w-0 overflow-hidden whitespace-nowrap max-md:hidden">
            <span className="block text-base font-bold leading-tight tracking-tight text-foreground">{BRAND_NAME}</span>
            <span className="block text-xs text-muted">ENSET Mohammedia</span>
          </span>
        </Link>
        <Tooltip label={toggleLabel} className={cn("hidden shrink-0 md:block", collapsed ? "md:mx-auto" : "md:ml-auto")}>
          <button
            type="button"
            onClick={onToggle}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            aria-controls="main-navigation"
            className="rail-toggle grid place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-primary"
          >
            <ToggleIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </Tooltip>
      </div>

      <nav
        id="main-navigation"
        aria-label="Navigation principale"
        className="flex min-h-0 min-w-0 flex-1 items-center gap-2 overflow-x-auto p-1 md:flex-col md:items-stretch md:gap-3 md:overflow-y-auto"
      >
        {groups.map((group, index) => (
          <div key={group.title} className={cn(
            "flex shrink-0 items-stretch gap-1 md:flex-col",
            index > 0 && "border-l pl-1 md:border-l-0 md:border-t md:pl-0 md:pt-3",
            role === "student" && "min-w-full justify-between md:min-w-0 md:justify-start",
          )}>
            <p className="rail-label hidden truncate px-2 pb-0.5 text-xs font-semibold text-muted md:block">{group.title}</p>
            {group.links.map(({ to, label, shortLabel, desktopLabel = label, icon: Icon }) => (
              <Tooltip key={to} label={collapsed ? label : undefined} className="block shrink-0">
                <NavLink
                  end
                  to={to}
                  aria-label={label}
                  className={({ isActive }) => cn(
                    "rail-link flex min-h-10 min-w-11 items-center justify-center gap-0.5 whitespace-nowrap rounded-xl px-0.5 sm:px-1.5 text-xs font-semibold transition-colors md:justify-start md:gap-2.5 md:px-2.5 md:text-sm",
                    "max-md:flex-col",
                    isActive ? "bg-gradient-brand text-white shadow-action" : "text-muted hover:bg-accent-soft hover:text-primary",
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="md:hidden">{shortLabel}</span>
                  <span className="rail-label hidden overflow-hidden md:inline">{desktopLabel}</span>
                </NavLink>
              </Tooltip>
            ))}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-l pl-1 md:border-l-0 md:border-t md:pl-0 md:pt-2">
        <Tooltip label={collapsed ? "Déconnexion" : undefined} className="block">
          <button
            type="button"
            onClick={onLogout}
            aria-label="Déconnexion"
            className="rail-link flex h-10 w-9 items-center justify-center gap-2.5 rounded-xl text-sm font-semibold text-muted transition-colors hover:bg-danger/10 hover:text-danger md:w-full md:justify-start md:px-2.5"
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="rail-label hidden overflow-hidden whitespace-nowrap md:inline">Déconnexion</span>
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}
