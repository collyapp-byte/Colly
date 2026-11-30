"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  Bot,
  Cable,
  Calendar,
  ChevronDown,
  CreditCard,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from "lucide-react";
import { logout } from "@/lib/auth-actions";
import {
  BUSINESS_SEARCH_PAGES,
  filterSearchPages,
  isActiveNavPath,
} from "@/lib/nav";
import { useTheme } from "@/components/theme/theme-circle-transition";
import { WorkspacesModal } from "@/components/dashboard/workspaces-modal";
import { WorkspaceDrawer } from "@/components/dashboard/workspace-drawer";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutGrid },
  { label: "Inbox", href: "/conversations", icon: MessageSquare },
  { label: "Contacts", href: "/customers", icon: Users },
];

const TOOL_ITEMS: NavItem[] = [
  { label: "Channels", href: "/channels", icon: Cable },
  { label: "Sales & invoices", href: "/sales", icon: ShoppingCart },
  { label: "Products", href: "/products", icon: Package },
  { label: "Bookings", href: "/bookings", icon: Calendar },
  { label: "Find an agent", href: "/find-an-agent", icon: Users },
];

const SEARCH_ICONS: Record<string, LucideIcon> = {
  Bell,
  BookOpen,
  Bot,
  Cable,
  Calendar,
  CreditCard,
  LayoutGrid,
  MessageSquare,
  Package,
  QrCode,
  Search,
  Settings,
  ShoppingCart,
  User,
  Users,
};

type SidebarProps = {
  ownerName?: string;
  ownerEmail?: string;
  businessName?: string;
  onClose?: () => void;
  hasNoProducts?: boolean;
  hasNoFaqs?: boolean;
  hasNoChannels?: boolean;
  hasAgent?: boolean;
  isOwner?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
};

export function Sidebar({
  ownerName,
  ownerEmail,
  businessName,
  onClose,
  hasAgent,
  isOwner = true,
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [muted, setMuted] = useState(false);
  const [accountName, setAccountName] = useState(ownerName ?? "");
  const [accountEmail, setAccountEmail] = useState(ownerEmail ?? "");
  const [agentProfileAvailable, setAgentProfileAvailable] = useState(hasAgent ?? false);
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    if (ownerName && ownerEmail && hasAgent !== undefined) return;
    let active = true;
    fetch("/api/business")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (data: {
          ownerEmail?: string;
          ownerName?: string;
          hasAgent?: boolean;
        } | null) => {
          if (!active || !data) return;
          if (data.ownerEmail) setAccountEmail(data.ownerEmail);
          if (data.ownerName) setAccountName(data.ownerName);
          if (typeof data.hasAgent === "boolean") {
            setAgentProfileAvailable(data.hasAgent);
          }
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hasAgent, ownerEmail, ownerName]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setMuted(localStorage.getItem("colly-muted") === "1");
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  function toggleMuted() {
    setMuted((value) => {
      const next = !value;
      try {
        localStorage.setItem("colly-muted", next ? "1" : "0");
      } catch {
        /* ignore */
      }
      window.dispatchEvent(new CustomEvent("colly:muted", { detail: next }));
      return next;
    });
  }

  function handleNavigate() {
    setSwitcherOpen(false);
    setWorkspaceOpen(false);
    onClose?.();
  }

  const displayName = accountName || businessName || "Colly";
  const initial = displayName.trim().charAt(0).toUpperCase() || "C";

  const searchResults = useMemo(
    () => filterSearchPages(BUSINESS_SEARCH_PAGES, search),
    [search],
  );

  return (
    <div
      className={`flex h-full flex-col border-r border-card-border bg-card-surface transition-[width] duration-250 ${
        collapsed ? "w-full md:w-[76px]" : "w-full"
      }`}
    >
      {/* Workspace / account switcher */}
      <div className="shrink-0 px-2.5 pt-3">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={switcherOpen}
          onClick={() => setSwitcherOpen(true)}
          className={`flex w-full items-center gap-2.5 rounded-2xl px-2 py-2 text-left transition-all duration-250 hover:bg-surface-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-colly/40 ${
            collapsed ? "md:justify-center" : ""
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-avatar text-[12px] font-semibold text-white">
            {initial}
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-main">
                  {displayName}
                </span>
                <span className="block text-[11px] text-muted">
                  {isOwner ? "Owner" : "Agent Account"}
                </span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
            </>
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-2.5 py-3">
        <nav aria-label="Main navigation" className="flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active = isActiveNavPath(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={handleNavigate}
                title={collapsed ? item.label : undefined}
                className={`flex min-h-[40px] items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-all duration-250 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-colly/40 ${
                  collapsed ? "md:justify-center md:px-0" : ""
                } ${
                  active
                    ? "bg-pill-active text-main"
                    : "text-muted hover:bg-surface-muted hover:text-main"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setWorkspaceOpen(true)}
            title={collapsed ? "Workspace" : undefined}
            className={`flex min-h-[40px] items-center gap-3 rounded-xl px-3 text-[13px] font-medium text-muted transition-all duration-250 hover:bg-surface-muted hover:text-main active:scale-[0.98] ${
              collapsed ? "md:justify-center md:px-0" : ""
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && <span>Workspace</span>}
          </button>
        </nav>

        {!collapsed && (
          <div className="mt-5">
            <p className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-hint">
              Tools
            </p>
            <nav aria-label="Tools navigation" className="flex flex-col gap-0.5">
              {TOOL_ITEMS.map((item) => {
                const active = isActiveNavPath(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={handleNavigate}
                    className={`flex min-h-[36px] items-center gap-3 rounded-xl px-3 text-[12.5px] font-medium transition-all duration-250 active:scale-[0.98] ${
                      active
                        ? "bg-pill-active text-main"
                        : "text-muted hover:bg-surface-muted hover:text-main"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Bottom utility stack */}
      <div className="shrink-0 border-t border-card-border px-2 py-2">
        <div className="flex flex-col gap-0.5">
          <UtilityButton
            collapsed={collapsed}
            label="Dark appearance"
            icon={isDark ? Sun : Moon}
            onClick={(event) => {
              toggleTheme(event.currentTarget.getBoundingClientRect());
            }}
            active={isDark}
          />
          <UtilityButton
            collapsed={collapsed}
            label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            icon={collapsed ? PanelLeftOpen : PanelLeftClose}
            onClick={() => onToggleCollapse?.()}
          />
          <UtilityButton
            collapsed={collapsed}
            label={muted ? "Unmute sounds" : "Mute sounds"}
            icon={muted ? VolumeX : Volume2}
            onClick={toggleMuted}
            active={muted}
          />
          <UtilityButton
            collapsed={collapsed}
            label="Search tools"
            icon={Search}
            onClick={() => setSearchOpen(true)}
          />
          <Link
            href="/settings"
            onClick={handleNavigate}
            title={collapsed ? "Your account" : undefined}
            className={`flex min-h-[38px] items-center gap-3 rounded-xl px-3 text-[12.5px] font-medium text-muted transition-all duration-250 hover:bg-surface-muted hover:text-main active:scale-[0.98] ${
              collapsed ? "md:justify-center md:px-0" : ""
            }`}
          >
            <User className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && <span>Your account</span>}
          </Link>
          <form action={logout}>
            <button
              type="submit"
              title={collapsed ? "Log out" : undefined}
              className={`flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 text-[12.5px] font-medium text-muted transition-all duration-250 hover:bg-surface-muted hover:text-red-600 active:scale-[0.98] ${
                collapsed ? "md:justify-center md:px-0" : ""
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && <span>Log out</span>}
            </button>
          </form>
        </div>
      </div>

      <WorkspacesModal
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        name={accountName || displayName}
        email={accountEmail}
        role="BUSINESS"
        businessName={businessName || displayName}
        hasAgent={agentProfileAvailable}
      />
      <WorkspaceDrawer open={workspaceOpen} onClose={() => setWorkspaceOpen(false)} />

      {searchOpen && (
        <div
          data-print-hide
          className="fixed inset-0 z-[75] flex items-start justify-center p-4 pt-[12vh]"
        >
          <button
            type="button"
            aria-label="Close search"
            tabIndex={-1}
            onClick={() => setSearchOpen(false)}
            className="absolute inset-0 cursor-default bg-black/35 backdrop-blur-[2px]"
          />
          <div className="animate-in relative w-full max-w-[460px] rounded-[20px] border border-card-border bg-card-surface p-3 shadow-card-hover">
            <div className="flex items-center gap-2 border-b border-card-border px-2 pb-2">
              <Search className="h-4 w-4 text-muted" aria-hidden />
              <input
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search tools and pages"
                className="w-full bg-transparent text-[13.5px] text-main outline-none placeholder:text-hint"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close"
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-muted hover:text-main"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto pt-1">
              {searchResults.length === 0 && (
                <p className="px-3 py-6 text-center text-[12.5px] text-muted">
                  No tools match “{search}”.
                </p>
              )}
              {searchResults.map((item) => {
                const Icon = SEARCH_ICONS[item.icon] ?? Search;
                return (
                  <Link
                    key={`${item.href}:${item.label}`}
                    href={item.href}
                    onClick={() => {
                      setSearchOpen(false);
                      handleNavigate();
                    }}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-main transition-colors hover:bg-surface-muted"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate">{item.label}</span>
                      <span className="block truncate text-[11.5px] text-muted">
                        {item.description}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function UtilityButton({
  label,
  icon: Icon,
  onClick,
  collapsed,
  active = false,
}: {
  label: string;
  icon: LucideIcon;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  collapsed: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 text-[12.5px] font-medium transition-all duration-250 active:scale-[0.98] ${
        active
          ? "bg-pill-active text-main"
          : "text-muted hover:bg-surface-muted hover:text-main"
      } ${collapsed ? "md:justify-center md:px-0" : ""}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {!collapsed && <span>{label}</span>}
    </button>
  );
}
