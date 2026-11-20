import { Bell, Briefcase, Calendar, Camera, ChevronRight, House, Map as MapIcon, ReceiptText, Search, SquareMenu, User } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { BRAND } from "../lib/brand";
import { contactName, setupProgress } from "../lib/derive";
import { useDB } from "../lib/store";
import { SaveStatus } from "./CloudGate";
import { Menu, MI, Modal, NewBadge, Popover, Toggle, usePopover, useToast, type MenuEntry } from "./ui";

interface NavChild {
  label: string;
  to: string;
  isNew?: boolean;
}
interface NavNode {
  label: string;
  icon: string;
  outlined?: boolean;
  to?: string;
  isNew?: boolean;
  children?: NavChild[];
  action?: "create";
  setupOnly?: boolean;
}

export const NAV: NavNode[] = [
  { label: "App Setup", icon: "domain", outlined: true, to: "/app-setup", setupOnly: true },
  { label: "Create", icon: "add", action: "create" },
  { label: "QuickPay", icon: "lock", outlined: true, to: "/quickpay", isNew: true },
  { label: "AI AutoPilot", icon: "auto_awesome", to: "/ai-autopilot", isNew: true },
  { label: "Dashboard", icon: "home", outlined: true, to: "/dashboard" },
  {
    label: "CRM",
    icon: "people",
    children: [
      { label: "Contacts", to: "/crm/contacts" },
      { label: "Jobs", to: "/crm/jobs" },
      { label: "Estimates", to: "/crm/estimates" },
      { label: "Invoices", to: "/crm/invoices" },
      { label: "Expenses", to: "/crm/expenses" },
      { label: "Price Book (Services)", to: "/crm/price-book" },
      { label: "Client Portal", to: "/crm/client-portal" },
    ],
  },
  {
    label: "Tools",
    icon: "work",
    isNew: true,
    children: [
      { label: "InstaQuote", to: "/tools/instaquote" },
      { label: "AI Estimates", to: "/tools/ai-estimates", isNew: true },
      { label: "MapMeasure Pro", to: "/tools/mapmeasure" },
      { label: "Pipelines", to: "/tools/pipelines" },
      { label: "Inventory", to: "/tools/inventory" },
      { label: "Chemical Tracking", to: "/tools/chemical-tracking", isNew: true },
      { label: "Reminders & Tasks", to: "/tools/reminders-and-tasks" },
      { label: "File Manager", to: "/tools/file-manager", isNew: true },
      { label: `${BRAND} Sign`, to: "/tools/sign", isNew: true },
    ],
  },
  {
    label: "Atlas",
    icon: "explore",
    outlined: true,
    children: [
      { label: "Customers (Map View)", to: "/atlas/customers" },
      { label: "Lead Generator", to: "/atlas/lead-generator" },
      { label: "Door Knocking", to: "/atlas/door-knocking" },
      { label: "Routing", to: "/atlas/routing" },
      { label: "Employees", to: "/atlas/employees" },
    ],
  },
  {
    label: "Inbox (0)",
    icon: "inbox",
    outlined: true,
    children: [
      { label: "Schedule Requests (0)", to: "/inbox/schedule-requests" },
      { label: "Contact Requests (0)", to: "/inbox/contact-requests" },
      { label: "Employee Messages (0)", to: "/inbox/employee-messages" },
    ],
  },
  {
    label: "Phone",
    icon: "call",
    children: [
      { label: "Virtual Call Team (0)", to: "/phone/virtual-call-team" },
      { label: "Client Hub (0)", to: "/phone/client-hub" },
      { label: "Voice Calls", to: "/phone/voice-calls" },
    ],
  },
  {
    label: "Employees",
    icon: "group",
    children: [
      { label: "Overview", to: "/employees/overview" },
      { label: "Messages", to: "/employees/messages" },
      { label: "Employees", to: "/employees/employees" },
      { label: "Live Tracker", to: "/employees/live-tracker" },
      { label: "Time Tracker", to: "/employees/time-tracker" },
      { label: "Sales Tracker", to: "/employees/sales-tracker" },
      { label: "Activity Log", to: "/employees/activity-log" },
    ],
  },
  {
    label: "Marketing",
    icon: "campaign",
    outlined: true,
    children: [
      { label: "Website Builder", to: "/marketing/website-builder" },
      { label: "Automation Campaigns", to: "/marketing/automation-campaigns" },
      { label: "Text & Email Blasts", to: "/marketing/text-and-email-blasts" },
      { label: "Review Multiplier", to: "/marketing/review-multiplier" },
      { label: "Lead Generator", to: "/marketing/lead-generator" },
      { label: "Get More Customers", to: "/marketing/get-more-customers" },
    ],
  },
  {
    label: "Resources",
    icon: "book",
    children: [
      { label: "Resources Page", to: "/resources/resources" },
      { label: "Settings", to: "/settings" },
      { label: "Subscription", to: "/resources/subscription" },
      { label: "QuickBooks Sync", to: "/resources/quickbooks-sync" },
      { label: "Suggest a Feature", to: "/resources/suggest-a-feature" },
    ],
  },
];

const TOP = [
  { label: "Home", to: "/dashboard", icon: House, match: ["/dashboard", "/app-setup"] },
  { label: "Calendar", to: "/calendar", icon: Calendar, match: ["/calendar"] },
  { label: "Jobs", to: "/crm/jobs", icon: Briefcase, match: ["/crm/jobs"] },
  { label: "Estimates", to: "/crm/estimates", icon: SquareMenu, match: ["/crm/estimates"] },
  { label: "Invoices", to: "/crm/invoices", icon: ReceiptText, match: ["/crm/invoices"] },
  { label: "Map", to: "/map", icon: MapIcon, match: ["/map"] },
  { label: "Cam", to: "/cam", icon: Camera, match: ["/cam"] },
];

export function CompanyLogo({ size = 44, radius = 6 }: { size?: number; radius?: number }) {
  return (
    <div className="sb-logo" style={{ width: size, height: size, borderRadius: radius }}>
      <svg viewBox="0 0 44 44" width={size * 0.78} height={size * 0.78} aria-hidden>
        <rect x="6" y="7" width="7" height="7" rx="1.5" fill="#f5a524" />
        <rect x="6" y="17" width="7" height="20" rx="1.5" fill="#f5a524" />
        <path d="M17 7h13a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8h-2l5 5h-7l-5-5h-4z M24 14v14h6a1 1 0 0 0 1-1V15a1 1 0 0 0-1-1z" fill="#f5a524" fillRule="evenodd" />
      </svg>
    </div>
  );
}

function useCreateMenu(): MenuEntry[] {
  const nav = useNavigate();
  return [
    { header: "CREATE" },
    { label: "Estimate", icon: <MI name="request_quote" outlined size={19} />, onClick: () => nav("/crm/estimates/new") },
    { label: "Invoice", icon: <MI name="receipt_long" outlined size={19} />, onClick: () => nav("/crm/invoices/new") },
    { label: "Job", icon: <MI name="work_outline" size={19} />, onClick: () => nav("/crm/jobs/new") },
    { label: "Event", icon: <MI name="event" outlined size={19} />, onClick: () => nav("/crm/jobs/new?event=1") },
    { label: "Contact", icon: <MI name="person_add_alt" outlined size={19} />, onClick: () => nav("/crm/contacts/new") },
    { label: "Expense", icon: <MI name="payments" outlined size={19} />, onClick: () => nav("/crm/expenses?new=1") },
  ];
}

export function Sidebar({ onNavigate, onCollapse }: { onNavigate?: () => void; onCollapse?: () => void }) {
  const db = useDB();
  const loc = useLocation();
  const nav = useNavigate();
  const progress = setupProgress(db);
  const showSetup = progress.done < progress.total && !db.setup.dismissed;
  const createPop = usePopover();
  const createItems = useCreateMenu();
  const initialOpen = useMemo(() => {
    const g = NAV.find((n) => n.children?.some((c) => loc.pathname.startsWith(c.to)));
    return g ? [g.label] : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [open, setOpen] = useState<string[]>(initialOpen);
  useEffect(() => {
    const g = NAV.find((n) => n.children?.some((c) => loc.pathname.startsWith(c.to)));
    if (g) setOpen((o) => (o.includes(g.label) ? o : [...o, g.label]));
  }, [loc.pathname]);

  const go = (to: string) => {
    nav(to);
    onNavigate?.();
  };

  return (
    <aside className="sidebar">
      <div className="sb-top">
        <button className="plan-badge" onClick={() => go("/resources/subscription")} title="Plan tier">
          <MI name="shield" outlined size={13} />
          {db.plan.trial ? "Free Trial · " : ""}
          {db.plan.name.toUpperCase()}
        </button>
        <button className="sb-icon-btn" onClick={onCollapse} aria-label="Collapse menu">
          <MI name="menu" size={24} />
        </button>
      </div>
      <div className="sb-company">
        <CompanyLogo />
        <div style={{ minWidth: 0 }}>
          <div className="sb-company-name ellipsis">{db.company.name}</div>
          <div className="sb-company-email">{db.company.email}</div>
        </div>
        <button className="sb-gear" onClick={() => go("/settings")} aria-label="Settings">
          <MI name="settings" outlined size={24} />
        </button>
      </div>
      <button className="switch-company" onClick={() => go("/settings/company-profile")}>
        <MI name="unfold_more" size={14} style={{ transform: "rotate(90deg)" }} /> Switch Company
      </button>

      <nav className="sb-scroll">
        {NAV.map((n) => {
          if (n.setupOnly && !showSetup) return null;
          if (n.children) {
            const isOpen = open.includes(n.label);
            return (
              <div key={n.label}>
                <button
                  className={`sb-item sb-group ${isOpen ? "open" : ""}`}
                  onClick={() => setOpen((o) => (o.includes(n.label) ? o.filter((x) => x !== n.label) : [...o, n.label]))}
                >
                  <MI name={n.icon} outlined={n.outlined} />
                  <span>{n.label}</span>
                  {n.isNew && <NewBadge />}
                  <MI name={isOpen ? "expand_more" : "chevron_right"} className="chev" size={22} />
                </button>
                {isOpen && (
                  <div className="sb-children">
                    {n.children.map((c) => (
                      <button key={c.to} className={`sb-child ${loc.pathname.startsWith(c.to) ? "active" : ""}`} onClick={() => go(c.to)}>
                        {c.label}
                        {c.isNew && <NewBadge />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          }
          const label = n.setupOnly ? `${n.label} (${progress.done}/${progress.total})` : n.label;
          const active = n.to ? loc.pathname === n.to || (n.to === "/dashboard" && loc.pathname === "/") : false;
          return (
            <button key={n.label} className={`sb-item ${active ? "active" : ""}`} onClick={(e) => (n.action === "create" ? createPop.open(e) : go(n.to!))}>
              <MI name={n.icon} outlined={n.outlined} />
              <span>{label}</span>
              {n.isNew && <NewBadge />}
            </button>
          );
        })}
        <div className="sb-divider" style={{ margin: "8px 0 4px" }} />
        <button className="sb-item" onClick={() => go("/logout")}>
          <MI name="logout" />
          <span>Logout</span>
        </button>
      </nav>
      <div className="sb-bottom">
        <button onClick={() => go("/support/report-a-bug")}>
          <MI name="bug_report" outlined size={15} /> Report a Bug
        </button>
        <button onClick={() => go("/support/contact-support")}>
          <MI name="help_outline" size={15} /> Contact Support
        </button>
      </div>
      <Menu anchor={createPop.anchor} onClose={createPop.close} items={createItems} width={220} />
    </aside>
  );
}

function ProfileMenu({ anchor, onClose }: { anchor: DOMRect | null; onClose: () => void }) {
  const nav = useNavigate();
  const toast = useToast();
  const [light, setLight] = useState(true);
  const row = (icon: string, label: string, to: string, right?: ReactNode, danger?: boolean) => (
    <button
      className={`menu-item ${danger ? "danger" : ""}`}
      style={{ height: 38, fontSize: 13 }}
      onClick={() => {
        onClose();
        if (to === "signout") toast("Signed out (demo only)");
        else nav(to);
      }}
    >
      <MI name={icon} outlined size={17} style={{ color: danger ? "#e0362c" : "#2c3036" }} />
      <span className="grow">{label}</span>
      {right}
    </button>
  );
  return (
    <Popover anchor={anchor} onClose={onClose} align="right" width={205}>
      <div className="row" style={{ height: 40, padding: "0 14px", fontSize: 13 }}>
        <span className="grow">Light Theme</span>
        <Toggle on={light} onChange={setLight} navy />
      </div>
      <div className="menu-sep" style={{ margin: "2px 0" }} />
      {row("corporate_fare", "Company Profile", "/settings/company-profile")}
      {row("manage_accounts", "Account Settings", "/settings/account-profile")}
      {row("radio_button_unchecked", "Usage", "/settings/usage", <span className="small muted">0%</span>)}
      {row("notifications_none", "Notifications", "/notifications")}
      <div className="menu-sep" style={{ margin: "2px 0" }} />
      {row("tune", "All Settings", "/settings", <ChevronRight size={14} color="#8a9098" />)}
      <div className="menu-sep" style={{ margin: "2px 0" }} />
      {row("logout", "Sign Out", "signout", undefined, true)}
    </Popover>
  );
}

const PALETTE_ACTIONS = [
  { label: "Create estimate", sub: "Quick Action", color: "#2e9d57", icon: "request_quote", to: "/crm/estimates/new", tag: "Action" },
  { label: "Create Invoice", sub: "Quick Action", color: "#2f7fd8", icon: "receipt_long", to: "/crm/invoices/new", tag: "Action" },
  { label: "Add customer", sub: "Quick Action", color: "#9c3fc1", icon: "person_add", to: "/crm/contacts/new", tag: "Action" },
  { label: "Schedule job", sub: "Quick Action", color: "#119b8a", icon: "event", to: "/crm/jobs/new", tag: "Action" },
  { label: `Open ${BRAND} Cam`, sub: "Quick Action", color: "#f29b1d", icon: "photo_camera", to: "/cam", tag: "Action" },
  { label: "Ask AI", sub: "AI Assistant", color: "#6e47d6", icon: "auto_awesome", to: "/ai-autopilot", tag: "Action" },
];
const PALETTE_NAV = [
  { label: "Go to Dashboard", color: "#4c5bd4", icon: "dashboard", to: "/dashboard" },
  { label: "Go to Estimates", color: "#2e9d57", icon: "request_quote", to: "/crm/estimates" },
  { label: "Go to Invoices", color: "#2f7fd8", icon: "receipt_long", to: "/crm/invoices" },
  { label: "Go to Jobs", color: "#119b8a", icon: "work", to: "/crm/jobs" },
  { label: "Go to Contacts", color: "#9c3fc1", icon: "people", to: "/crm/contacts" },
  { label: "Go to Calendar", color: "#f29b1d", icon: "calendar_month", to: "/calendar" },
  { label: "Go to Settings", color: "#5b6270", icon: "settings", to: "/settings" },
];

function CommandPalette({ onClose }: { onClose: () => void }) {
  const db = useDB();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase().replace(/^#/, "");
  const go = (to: string) => {
    onClose();
    nav(to);
  };
  const records = query
    ? [
        ...db.jobs
          .filter((j) => String(j.number).includes(query) || j.title.toLowerCase().includes(query) || contactName(db.contacts.find((c) => c.id === j.contactId)).toLowerCase().includes(query))
          .slice(0, 5)
          .map((j) => ({ label: `Job #${j.number} · ${contactName(db.contacts.find((c) => c.id === j.contactId))}`, sub: j.title, color: "#119b8a", icon: "work", to: `/crm/jobs?view=${j.id}`, tag: "Job" })),
        ...db.contacts
          .filter((c) => `${c.firstName} ${c.lastName} ${c.company ?? ""}`.toLowerCase().includes(query))
          .slice(0, 5)
          .map((c) => ({ label: contactName(c), sub: c.email, color: "#9c3fc1", icon: "person", to: `/crm/contacts/${c.id}`, tag: "Contact" })),
      ]
    : [];
  const actions = PALETTE_ACTIONS.filter((a) => !query || a.label.toLowerCase().includes(query));
  const navs = PALETTE_NAV.filter((a) => !query || a.label.toLowerCase().includes(query));
  const Row = ({ r }: { r: { label: string; sub?: string; color: string; icon: string; to: string; tag?: string } }) => (
    <button className="menu-item" style={{ height: 45, padding: "0 14px", gap: 10 }} onClick={() => go(r.to)}>
      <span style={{ width: 26, height: 26, borderRadius: 6, background: r.color, display: "grid", placeItems: "center", color: "#fff" }}>
        <MI name={r.icon} size={15} />
      </span>
      <span className="grow" style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, lineHeight: 1.2 }}>{r.label}</div>
        <div style={{ fontSize: 11, color: "#8f949b" }}>{r.sub ?? "Navigate"}</div>
      </span>
      <span className="kbd" style={{ fontSize: 10 }}>
        {r.tag ?? "Navigation"}
      </span>
    </button>
  );
  return (
    <Modal onClose={onClose} width={560} style={{ alignSelf: "start", marginTop: 14, borderRadius: 12 }}>
      <div className="row gap10" style={{ height: 48, padding: "0 14px", borderBottom: "1px solid #eceef2" }}>
        <Search size={17} color="#3b3f45" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Job #105 or name" style={{ border: 0, flex: 1, fontSize: 15 }} />
        <span className="kbd">Tab</span>
      </div>
      <div style={{ maxHeight: 440, overflow: "auto", paddingBottom: 6 }}>
        {records.length > 0 && (
          <>
            <div className="menu-label">RESULTS</div>
            {records.map((r) => (
              <Row key={r.to + r.label} r={r} />
            ))}
          </>
        )}
        {actions.length > 0 && <div className="menu-label">QUICK ACTIONS</div>}
        {actions.map((r) => (
          <Row key={r.label} r={r} />
        ))}
        {navs.length > 0 && <div className="menu-label">NAVIGATION</div>}
        {navs.map((r) => (
          <Row key={r.label} r={r} />
        ))}
      </div>
      <div className="row" style={{ height: 38, padding: "0 14px", borderTop: "1px solid #eceef2", fontSize: 11, color: "#8a9098", justifyContent: "space-between" }}>
        <span className="row gap6">
          Run Shortcut <span className="kbd">↵</span>
        </span>
        <span className="row gap6">
          Actions <span className="kbd">⌘</span>
          <span className="kbd">K</span>
        </span>
      </div>
    </Modal>
  );
}

export function TopBar({ onMenu, showMenuBtn }: { onMenu: () => void; showMenuBtn: boolean }) {
  const loc = useLocation();
  const navigate = useNavigate();
  const prof = usePopover();
  const [palette, setPalette] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <header className="topbar">
      <button className="hamburger" onClick={onMenu} aria-label="Open navigation menu" style={showMenuBtn ? { display: "grid" } : undefined}>
        <MI name="menu" size={24} />
      </button>
      <div className="navpill">
        {TOP.map((t) => {
          const active = t.match.some((m) => loc.pathname.startsWith(m)) || (t.to === "/dashboard" && loc.pathname === "/");
          const Icon = t.icon;
          return (
            <NavLink key={t.to} to={t.to} className={active ? "active" : ""}>
              <Icon size={16} strokeWidth={1.8} />
              <span>{t.label}</span>
            </NavLink>
          );
        })}
      </div>
      <div className="top-actions">
        <SaveStatus />
        <button aria-label="Notifications" onClick={() => navigate("/notifications")}>
          <Bell size={19} strokeWidth={1.9} />
        </button>
        <button aria-label="Account" onClick={prof.open}>
          <User size={19} strokeWidth={1.9} />
        </button>
        <button aria-label="Search" onClick={() => setPalette(true)}>
          <Search size={19} strokeWidth={2} />
        </button>
      </div>
      <ProfileMenu anchor={prof.anchor} onClose={prof.close} />
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
    </header>
  );
}

export function Shell() {
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const loc = useLocation();
  useEffect(() => setDrawer(false), [loc.pathname]);
  return (
    <div className="app">
      {!collapsed && <Sidebar onCollapse={() => setCollapsed(true)} />}
      <div className="main">
        <TopBar onMenu={() => (collapsed ? setCollapsed(false) : setDrawer(true))} showMenuBtn={collapsed} />
        <div className="content" id="content">
          <Outlet />
        </div>
      </div>
      {drawer && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
          <div className="drawer">
            <Sidebar onNavigate={() => setDrawer(false)} onCollapse={() => setDrawer(false)} />
          </div>
        </>
      )}
    </div>
  );
}
