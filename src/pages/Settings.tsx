import { Check, ChevronLeft, Lock, Plus, Search, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CompanyLogo } from "../components/Shell";
import { Empty, MI, Modal, ModalClose, Toggle, useToast } from "../components/ui";
import { BRAND } from "../lib/brand";
import { mdy } from "../lib/format";
import { hasFeature, minPlanFor, PLANS, type Feature } from "../lib/plans";
import { getDB, resetDB, update, useDB } from "../lib/store";
import type { DB } from "../lib/types";

interface Card {
  key: string;
  title: string;
  desc: string;
  icon: string;
  feature?: Feature;
}
interface Group {
  name: string;
  icon: string;
  tint: [string, string];
  cards: Card[];
}

const GROUPS: Group[] = [
  {
    name: "Account",
    icon: "person_outline",
    tint: ["#e8f1fe", "#3a82fa"],
    cards: [
      { key: "account-profile", title: "Account Profile", desc: "Your name, email, phone, password.", icon: "person_outline" },
      { key: "usage", title: "Usage", desc: "Your plan's included usage and when it renews.", icon: "monitor_heart" },
      { key: "notifications", title: "Notifications", desc: "Email and in-app alerts for company events.", icon: "notifications_none" },
      { key: "theme", title: "Theme", desc: "Light, dark, or system appearance.", icon: "light_mode" },
      { key: "calling-texting", title: "Calling & Texting", desc: "Client Hub or your phone for Call and Text.", icon: "phone_in_talk" },
      { key: "whats-new", title: "What's New", desc: `Release notes for the latest ${BRAND} update.`, icon: "auto_awesome" },
      { key: "payments", title: "Payments", desc: `${BRAND} Payments balance, payouts, and Stripe.`, icon: "attach_money" },
    ],
  },
  {
    name: "Company",
    icon: "home",
    tint: ["#fdf0dc", "#e08a1e"],
    cards: [
      { key: "company-profile", title: "Company Profile", desc: "Business name, logo, address, and contact info.", icon: "corporate_fare" },
      { key: "business-hours", title: "Business Hours", desc: "When you're open for scheduling and online booking.", icon: "schedule" },
      { key: "users-permissions", title: "Users & Permissions", desc: "Team members, roles, and what each can access.", icon: "group", feature: "usersPermissions" },
      { key: "auto-job-timer", title: "Auto job timer", desc: "Automatically start and stop each person's job timer when they arrive at and leave the job address.", icon: "timer" },
    ],
  },
  {
    name: "Catalog",
    icon: "menu_book",
    tint: ["#f4e8fb", "#9d26b3"],
    cards: [
      { key: "services", title: "Services", desc: "What you offer, default pricing, and units.", icon: "design_services" },
      { key: "chemical-tracking", title: "Chemical Tracking", desc: "Pesticide application records for EPA and state compliance.", icon: "science", feature: "chemicalTracking" },
      { key: "service-categories", title: "Service Categories", desc: "Group services for filtering and reporting.", icon: "format_list_bulleted" },
      { key: "packages", title: "Packages", desc: "Bundle multiple services into one quotable item.", icon: "inventory_2" },
      { key: "hourly-rate-calculator", title: "Hourly Rate Calculator", desc: "Figure your true hourly cost from overhead and labor.", icon: "attach_money", feature: "hourlyRateCalculator" },
    ],
  },
  {
    name: "Templates",
    icon: "description",
    tint: ["#e3f5e8", "#2e9d57"],
    cards: [
      { key: "estimate-settings", title: "Estimate Settings", desc: "Estimate defaults and job numbering. Set the next job number.", icon: "description" },
      { key: "invoice-settings", title: "Invoice Settings", desc: "Defaults that apply to every invoice.", icon: "credit_card" },
      { key: "proposal", title: "Proposal+", desc: "Company sections wrapped around your estimates: about, work, reviews, services.", icon: "auto_stories" },
      { key: "terms-conditions", title: "Terms & Conditions", desc: "Default terms attached to your estimates.", icon: "fact_check" },
      { key: "pdf-footer", title: "PDF Custom Footer", desc: "Footer text for estimate, invoice, and inspection PDFs.", icon: "laptop" },
      { key: "message-templates", title: "Message Templates", desc: "Email and SMS templates: estimates, reminders, on-the-way.", icon: "chat_bubble_outline" },
      { key: "client-portal-template", title: "Client Portal Template", desc: "Email and SMS copy sent with a customer portal link.", icon: "link" },
      { key: "calendar-templates", title: "Calendar Templates", desc: "Reusable event templates for the calendar.", icon: "edit_calendar" },
    ],
  },
  {
    name: "CRM",
    icon: "people_outline",
    tint: ["#fdf3d6", "#d79a00"],
    cards: [
      { key: "lead-sources", title: "Lead Sources", desc: "Where new contacts came from (Google, referral, etc).", icon: "bolt" },
      { key: "contacts", title: "Contacts", desc: "Notes templates for new contacts.", icon: "person_outline" },
      { key: "contact-tags", title: "Contact Tags", desc: "Tag contacts for filtering and segmentation.", icon: "sell" },
      { key: "expense-types", title: "Expense Types", desc: "Categories for tracking job costs and overhead.", icon: "account_balance_wallet" },
      { key: "review-multiplier", title: "Review Multiplier", desc: "Review request campaigns and review analytics.", icon: "star_outline" },
    ],
  },
  {
    name: "Self-Service",
    icon: "language",
    tint: ["#e8f1fe", "#3a82fa"],
    cards: [
      { key: "instaquote-setup", title: "InstaQuote Setup", desc: "Customer self-quoting widget for your website.", icon: "language", feature: "selfService" },
      { key: "instaschedule", title: "InstaSchedule", desc: "Let customers pick their own appointment times.", icon: "calendar_today", feature: "selfService" },
      { key: "route-density", title: "Route Density Zones", desc: "Draw service zones with day-of-week availability.", icon: "place", feature: "selfService" },
      { key: "contact-forms", title: "Contact Forms", desc: "Lead capture forms and submission inbox.", icon: "description", feature: "selfService" },
    ],
  },
  {
    name: "Automation",
    icon: "bolt",
    tint: ["#f6e6fb", "#a23cc8"],
    cards: [
      { key: "automations", title: "Automations", desc: "Sequences that fire on customer events.", icon: "mail_outline", feature: "automations" },
      { key: "reminder-notifications", title: "Reminder Notifications", desc: "Email and text destinations for due tasks and reminders.", icon: "alarm" },
      { key: "blast-gateways", title: "Blast Gateways", desc: "Email and text blast sending gateways.", icon: "cell_tower" },
      { key: "outbound-api", title: "Outbound API (Webhooks)", desc: `Push ${BRAND} events to your own systems.`, icon: "webhook" },
      { key: "ai-assistant", title: "AI Assistant (MCP)", desc: "Connect ChatGPT or Claude to prepare work, with your approval.", icon: "hub" },
    ],
  },
  {
    name: "Data",
    icon: "storage",
    tint: ["#eef0f3", "#4b5058"],
    cards: [
      { key: "imports", title: "Imports", desc: "Bring in contacts, services, estimates, invoices.", icon: "upload" },
      { key: "exports", title: "Exports", desc: "Download your data as CSV or email it.", icon: "download" },
    ],
  },
  {
    name: "Affiliate",
    icon: "handshake",
    tint: ["#fdf0dc", "#e08a1e"],
    cards: [{ key: "affiliate", title: "Affiliate Program", desc: "Earn rewards for referring other contractors.", icon: "shopping_cart" }],
  },
];

const findCard = (key: string) => {
  for (const g of GROUPS) {
    const c = g.cards.find((x) => x.key === key);
    if (c) return { g, c };
  }
  return null;
};

function SettingsCard({ g, c, onOpen, plan }: { g: Group; c: Card; onOpen: () => void; plan: string }) {
  const locked = c.feature && !hasFeature(plan, c.feature);
  return (
    <button onClick={onOpen} style={{ textAlign: "left", background: "#fff", border: "1px solid #e3e5ea", borderRadius: 8, padding: "16px 16px 18px", minHeight: 102, display: "flex", flexDirection: "column", gap: 10 }}>
      <span className="row gap10">
        <span style={{ width: 33, height: 33, borderRadius: 8, background: g.tint[0], color: g.tint[1], display: "grid", placeItems: "center" }}>
          <MI name={c.icon} outlined size={19} />
        </span>
        <span className="grow" style={{ fontSize: 14.5, fontWeight: 600, color: "#1f2329" }}>
          {c.title}
        </span>
        {locked && <Lock size={13} color="#5b6270" />}
      </span>
      <span style={{ fontSize: 12.5, color: "#4b5058", lineHeight: 1.4 }}>{c.desc}</span>
    </button>
  );
}

export function Settings() {
  const { key } = useParams();
  const db = useDB();
  const nav = useNavigate();
  const [section, setSection] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const groups = GROUPS.filter((g) => !section || g.name === section)
    .map((g) => ({ ...g, cards: g.cards.filter((c) => `${c.title} ${c.desc}`.toLowerCase().includes(q.toLowerCase())) }))
    .filter((g) => g.cards.length);
  const found = key ? findCard(key) : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="row" style={{ padding: "16px 24px 14px 30px", borderBottom: "1px solid #eceef2", background: "#fff" }}>
        <div className="grow">
          <div style={{ fontSize: 22, fontWeight: 700 }}>Settings</div>
          <div style={{ fontSize: 13, color: "#4b5058", marginTop: 3 }}>Configure your account, business, catalog, documents, and integrations</div>
        </div>
        <label className="search" style={{ width: 340, height: 36, background: "#fff" }}>
          <Search size={13} color="#4b5058" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings..." onFocus={() => key && nav("/settings")} />
          <span className="kbd">⌘K</span>
        </label>
      </div>
      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        <nav style={{ width: 210, flex: "none", borderRight: "1px solid #eceef2", padding: "16px 10px", overflowY: "auto", background: "#fff" }}>
          <div className="caps" style={{ fontSize: 10, padding: "0 12px 10px" }}>
            SETTINGS
          </div>
          {[{ name: "All Settings", icon: "grid_view", n: 0 }, ...GROUPS.map((g) => ({ name: g.name, icon: g.icon, n: g.cards.length }))].map((g, k) => {
            const active = g.name === "All Settings" ? !section && !key : section === g.name || found?.g.name === g.name;
            return (
              <div key={g.name}>
                {(k === 1 || g.name === "Affiliate") && <div style={{ height: 1, background: "#eceef2", margin: "10px 2px 12px" }} />}
                <button
                  className="row gap10"
                  onClick={() => {
                    setSection(g.name === "All Settings" ? null : g.name);
                    if (key) nav("/settings");
                  }}
                  style={{ width: "100%", height: g.name === "All Settings" ? 40 : 42, padding: "0 10px", borderRadius: 8, background: active ? "#eef1f6" : undefined, position: "relative", fontSize: 14, fontWeight: 600, color: "#2c3036" }}
                >
                  {active && <span style={{ position: "absolute", left: -10, top: 6, bottom: 6, width: 3, background: "#1f2a44", borderRadius: 2 }} />}
                  <span style={{ width: 26, height: 26, borderRadius: 6, background: g.name === "All Settings" ? "#1f2a44" : "#f1f3f6", color: g.name === "All Settings" ? "#fff" : "#4b5058", display: "grid", placeItems: "center" }}>
                    <MI name={g.icon} outlined size={15} />
                  </span>
                  <span className="grow" style={{ textAlign: "left" }}>
                    {g.name}
                  </span>
                  {g.n > 0 && g.name !== "Affiliate" && <span style={{ fontSize: 11, color: "#6b7076", fontWeight: 500 }}>{g.n}</span>}
                </button>
              </div>
            );
          })}
        </nav>
        <main style={{ flex: 1, overflowY: "auto", padding: "26px 30px 40px", background: "#fafbfc" }}>
          {found ? (
            <SettingDetail g={found.g} c={found.c} />
          ) : (
            <div style={{ maxWidth: 806 }}>
              <div style={{ fontSize: 23, fontWeight: 700 }}>{section ?? "All Settings"}</div>
              <div style={{ fontSize: 14, color: "#4b5058", margin: "6px 0 22px" }}>{section ? `${section} settings.` : `Every setting in ${BRAND}, grouped by section. Click any card to open it.`}</div>
              {groups.map((g) => (
                <div key={g.name} style={{ marginBottom: 22 }}>
                  <div className="caps" style={{ fontSize: 11.5, paddingBottom: 8, borderBottom: "1px solid #e4e6ea", marginBottom: 10, color: "#4b5058" }}>
                    {g.name.toUpperCase()}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: 12 }}>
                    {g.cards.map((c) => (
                      <SettingsCard key={c.key} g={g} c={c} plan={db.plan.name} onOpen={() => nav(`/settings/${c.key}`)} />
                    ))}
                  </div>
                </div>
              ))}
              {groups.length === 0 && <Empty title="No settings match" desc="Try another search." />}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function ListEditor({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [v, setV] = useState("");
  return (
    <div style={{ background: "#fff", border: "1px solid #e3e5ea", borderRadius: 8, padding: 12 }}>
      {items.map((it, k) => (
        <div key={it + k} className="row" style={{ height: 40, borderBottom: "1px solid #eceef2" }}>
          <MI name="drag_indicator" size={16} style={{ color: "#9aa0a8" }} />
          <span className="grow" style={{ marginLeft: 8 }}>
            {it}
          </span>
          <button onClick={() => onChange(items.filter((_, n) => n !== k))} aria-label="Remove">
            <Trash2 size={14} color="#e0362c" />
          </button>
        </div>
      ))}
      <div className="row gap8" style={{ marginTop: 10 }}>
        <input className="input" value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && v.trim() && (onChange([...items, v.trim()]), setV(""))} />
        <button
          className="btn btn-navy"
          style={{ height: 40 }}
          onClick={() => {
            if (v.trim()) onChange([...items, v.trim()]);
            setV("");
          }}
        >
          <Plus size={15} /> Add
        </button>
      </div>
    </div>
  );
}

function SettingDetail({ g, c }: { g: Group; c: Card }) {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [co, setCo] = useState(db.company);
  const [user, setUser] = useState(db.user);
  const [terms, setTerms] = useState(() => localStorage.getItem("acres-terms") ?? "1. A 30% deposit is due when the estimate is accepted. The balance is due upon completion.\n2. Customer will remove small items and wall hangings before work begins.\n3. Color changes after paint is purchased may incur additional charges.\n4. Workmanship is warrantied for 2 years from the completion date.");
  const [footer, setFooter] = useState(() => localStorage.getItem("acres-footer") ?? `Thank you for choosing ${db.company.name}! Fully insured.`);
  const [confirmReset, setConfirmReset] = useState(false);
  const locked = c.feature && !hasFeature(db.plan.name, c.feature);
  const field = (label: string, value: string, onChange: (v: string) => void, span = 1) => (
    <label className="small bold" style={{ gridColumn: `span ${span}` }}>
      {label}
      <input className="input" style={{ marginTop: 6 }} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
  const body = (() => {
    if (locked)
      return (
        <div style={{ background: "#fff8ea", border: "1px solid #f3dfb4", borderRadius: 10, padding: 20 }}>
          <div className="row gap8" style={{ fontWeight: 700, color: "#8a5a00", marginBottom: 6 }}>
            <Lock size={15} /> {c.title} is locked on your plan
          </div>
          <div className="small" style={{ color: "#6b5a3a", marginBottom: 14 }}>
            It is on {minPlanFor(c.feature!)} and above. Upgrade to unlock it for your whole team.
          </div>
          <button className="btn btn-navy" onClick={() => nav("/resources/subscription")}>
            Switch plan
          </button>
        </div>
      );
    switch (c.key) {
      case "company-profile":
        return (
          <div className="card" style={{ padding: 20 }}>
            <div className="row gap16" style={{ marginBottom: 18 }}>
              <CompanyLogo size={72} />
              <div>
                <div className="bold">Company logo</div>
                <div className="small muted">Shown on estimates, invoices and the sidebar.</div>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {field("Company name", co.name, (v) => setCo({ ...co, name: v }), 2)}
              {field("Email", co.email, (v) => setCo({ ...co, email: v }))}
              {field("Phone", co.phone, (v) => setCo({ ...co, phone: v }))}
              {field("Street", co.street, (v) => setCo({ ...co, street: v }), 2)}
              {field("City", co.city, (v) => setCo({ ...co, city: v }))}
              <div className="row gap10">
                {field("State", co.state, (v) => setCo({ ...co, state: v }))}
                {field("Zip", co.zip, (v) => setCo({ ...co, zip: v }))}
              </div>
              {field("Website", co.website, (v) => setCo({ ...co, website: v }))}
              {field("Default tax rate %", String(co.taxRate), (v) => setCo({ ...co, taxRate: Number(v) || 0 }))}
            </div>
            <button
              className="btn btn-navy"
              style={{ marginTop: 18 }}
              onClick={() => {
                update((d) => {
                  d.company = co;
                  d.setup.companySetup = true;
                });
                toast("Company profile saved");
              }}
            >
              Save Company Profile
            </button>
          </div>
        );
      case "account-profile":
        return (
          <div className="card" style={{ padding: 20, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {field("First name", user.firstName, (v) => setUser({ ...user, firstName: v }))}
            {field("Last name", user.lastName, (v) => setUser({ ...user, lastName: v }))}
            {field("Email", user.email, (v) => setUser({ ...user, email: v }), 2)}
            <div style={{ gridColumn: "span 2" }}>
              <button
                className="btn btn-navy"
                onClick={() => {
                  update((d) => void (d.user = user));
                  toast("Account saved");
                }}
              >
                Save
              </button>
            </div>
          </div>
        );
      case "usage":
        return (
          <div className="card" style={{ padding: 20 }}>
            <div className="row" style={{ marginBottom: 10 }}>
              <span className="grow bold">{db.plan.name} plan</span>
              <span className="chip chip-green">{db.plan.trial ? "Free trial" : "Active"}</span>
            </div>
            <div style={{ height: 8, background: "#eef0f4", borderRadius: 4 }} />
            <div className="small muted" style={{ marginTop: 8 }}>
              0% of included AI and messaging usage used · Renews {mdy(db.plan.renews)}
            </div>
          </div>
        );
      case "payments":
        return (
          <div className="card" style={{ padding: 20 }}>
            <div className="bold" style={{ fontSize: 16, marginBottom: 6 }}>
              {BRAND} Payments
            </div>
            <div className="small muted" style={{ marginBottom: 16 }}>
              Accept cards, ACH, Apple Pay and Google Pay on estimates and invoices. Payouts land in your bank in 2 business days.
            </div>
            <div className="row gap12" style={{ background: "#f2f5fa", borderRadius: 8, padding: 14 }}>
              <span className="grow">
                <div className="bold">{db.setup.payments ? "Connected" : "Not connected"}</div>
                <div className="tiny muted">{db.setup.payments ? "Online payments are on for new invoices." : "Finish setup to accept online payments."}</div>
              </span>
              <Toggle on={db.setup.payments} onChange={(v) => update((d) => void (d.setup.payments = v))} navy />
            </div>
          </div>
        );
      case "terms-conditions":
        return (
          <div className="card" style={{ padding: 20 }}>
            <textarea className="textarea" style={{ minHeight: 200 }} value={terms} onChange={(e) => setTerms(e.target.value)} />
            <button
              className="btn btn-navy"
              style={{ marginTop: 12 }}
              onClick={() => {
                localStorage.setItem("acres-terms", terms);
                update((d) => void (d.setup.contract = true));
                toast("Terms saved");
              }}
            >
              Save Terms
            </button>
          </div>
        );
      case "pdf-footer":
        return (
          <div className="card" style={{ padding: 20 }}>
            <textarea className="textarea" value={footer} onChange={(e) => setFooter(e.target.value)} />
            <button
              className="btn btn-navy"
              style={{ marginTop: 12 }}
              onClick={() => {
                localStorage.setItem("acres-footer", footer);
                toast("Footer saved");
              }}
            >
              Save Footer
            </button>
          </div>
        );
      case "lead-sources":
        return <ListEditor items={db.leadSources} onChange={(v) => update((d) => void (d.leadSources = v))} placeholder="New lead source" />;
      case "expense-types":
        return <ListEditor items={db.expenseTypes} onChange={(v) => update((d) => void (d.expenseTypes = v))} placeholder="New expense type" />;
      case "contact-tags": {
        const tags = [...new Set(db.contacts.flatMap((x) => x.tags))];
        return tags.length ? (
          <div className="card" style={{ padding: 14 }}>
            {tags.map((t) => (
              <div key={t} className="row" style={{ height: 40, borderBottom: "1px solid #eceef2" }}>
                <MI name="sell" outlined size={16} />
                <span className="grow" style={{ marginLeft: 8 }}>
                  {t}
                </span>
                <span className="small muted">{db.contacts.filter((x) => x.tags.includes(t)).length} contacts</span>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="No tags yet" desc="Add tags from a contact's page." />
        );
      }
      case "services":
      case "service-categories":
        return (
          <button className="btn btn-navy" onClick={() => nav("/crm/price-book")}>
            Open Price Book
          </button>
        );
      case "review-multiplier":
        return (
          <button className="btn btn-navy" onClick={() => nav("/marketing/review-multiplier")}>
            Open Review Multiplier
          </button>
        );
      case "estimate-settings":
      case "invoice-settings": {
        const k = c.key === "estimate-settings" ? "estimate" : "invoice";
        return (
          <div className="card" style={{ padding: 20 }}>
            <label className="small bold">
              Next {k} number
              <input
                className="input"
                type="number"
                style={{ marginTop: 6, width: 200, display: "block" }}
                value={db.counters[k]}
                onChange={(e) => update((d) => void (d.counters[k] = Number(e.target.value)))}
              />
            </label>
            <label className="small bold" style={{ display: "block", marginTop: 14 }}>
              Next job number
              <input className="input" type="number" style={{ marginTop: 6, width: 200, display: "block" }} value={db.counters.job} onChange={(e) => update((d) => void (d.counters.job = Number(e.target.value)))} />
            </label>
          </div>
        );
      }
      case "exports":
        return (
          <div className="card" style={{ padding: 20 }}>
            <div className="row gap10" style={{ flexWrap: "wrap" }}>
              <button
                className="btn btn-navy"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(getDB(), null, 2)], { type: "application/json" });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = "acres-iq-data.json";
                  a.click();
                }}
              >
                <MI name="download" size={17} /> Export everything (JSON)
              </button>
              <button className="btn btn-outline" onClick={() => setConfirmReset(true)}>
                <MI name="restart_alt" size={17} /> Restore sample data
              </button>
            </div>
            <div className="small muted" style={{ marginTop: 12 }}>
              Contacts, jobs and invoices can also be exported as CSV from their own pages.
            </div>
          </div>
        );
      case "imports":
        return (
          <div className="card" style={{ padding: 20 }}>
            <div className="small" style={{ marginBottom: 12 }}>
              Import contacts from a CSV on the Contacts page, or restore a full JSON export here.
            </div>
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const data = JSON.parse(await f.text()) as DB;
                update((d) => Object.assign(d, data));
                toast("Data imported");
              }}
            />
          </div>
        );
      default:
        return (
          <div className="card" style={{ padding: 28, textAlign: "center" }}>
            <div style={{ width: 54, height: 54, borderRadius: 12, background: g.tint[0], color: g.tint[1], display: "grid", placeItems: "center", margin: "0 auto 12px" }}>
              <MI name={c.icon} outlined size={26} />
            </div>
            <div className="bold" style={{ fontSize: 16 }}>
              {c.title}
            </div>
            <div className="small muted" style={{ marginTop: 6 }}>
              {c.desc}
            </div>
            <div className="small" style={{ marginTop: 14, color: "#8a9098" }}>
              This setting is a placeholder in the clone.
            </div>
          </div>
        );
    }
  })();
  return (
    <div style={{ maxWidth: 720 }}>
      <button className="row gap4 small" style={{ color: "#4b5058", marginBottom: 12 }} onClick={() => nav("/settings")}>
        <ChevronLeft size={15} /> All Settings
      </button>
      <div className="row gap12" style={{ marginBottom: 18 }}>
        <span style={{ width: 40, height: 40, borderRadius: 9, background: g.tint[0], color: g.tint[1], display: "grid", placeItems: "center" }}>
          <MI name={c.icon} outlined size={22} />
        </span>
        <div>
          <div style={{ fontSize: 21, fontWeight: 700 }}>{c.title}</div>
          <div className="small muted">{c.desc}</div>
        </div>
      </div>
      {body}
      {confirmReset && (
        <Modal onClose={() => setConfirmReset(false)} width={400}>
          <div style={{ padding: 22 }}>
            <ModalClose onClose={() => setConfirmReset(false)} />
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>Restore sample data?</div>
            <div className="small muted" style={{ marginBottom: 18 }}>
              Everything you've changed in this browser is replaced with the original demo data.
            </div>
            <div className="row gap10">
              <button className="btn btn-outline grow" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
              <button
                className="btn btn-danger grow"
                onClick={() => {
                  resetDB();
                  setConfirmReset(false);
                  toast("Sample data restored");
                }}
              >
                Restore
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ===================== Subscription ===================== */

export function Subscription() {
  const db = useDB();
  const toast = useToast();
  const [yearly, setYearly] = useState(false);
  const current = db.plan.name;
  return (
    <div style={{ maxWidth: 940, margin: "0 auto", padding: "26px 20px 50px" }}>
      <div style={{ fontSize: 30, fontWeight: 700 }}>Subscription Plans</div>
      <div style={{ fontSize: 14, color: "#4b5058", margin: "4px 0 18px" }}>Compare every plan and everything included.</div>
      <div className="card row" style={{ padding: "16px 18px", gap: 20, marginBottom: 12, flexWrap: "wrap" }}>
        <div>
          <div className="tiny muted">Your plan</div>
          <div className="row gap8">
            <span style={{ fontSize: 18, fontWeight: 700 }}>{current}</span>
            {db.plan.trial && <span className="chip chip-green">● Free trial</span>}
          </div>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => toast("Billing portal opens here")}>
          Manage
        </button>
        <div style={{ width: 1, alignSelf: "stretch", background: "#eceef2" }} />
        <div className="grow" style={{ minWidth: 200 }}>
          <div className="tiny muted">Usage</div>
          <div className="row gap8">
            <b style={{ fontSize: 18 }}>0%</b>
            <span className="tiny muted">used</span>
            <span className="chip chip-green" style={{ height: 18, fontSize: 10.5 }}>
              ● Auto-Reload
            </span>
          </div>
          <div style={{ height: 6, background: "#eef0f4", borderRadius: 3, margin: "6px 0" }} />
          <div className="tiny muted">Renews {mdy(db.plan.renews)}</div>
        </div>
        <button className="btn btn-navy" onClick={() => toast("Usage add-ons coming soon")}>
          Get More Usage
        </button>
      </div>
      <div className="card row" style={{ padding: "12px 16px", gap: 12, marginBottom: 26 }}>
        <span style={{ width: 34, height: 34, borderRadius: "50%", background: "#f1f3f6", display: "grid", placeItems: "center" }}>
          <Users size={16} />
        </span>
        <span className="grow">
          <div style={{ fontSize: 14.5, fontWeight: 500 }}>Employee Seats</div>
          <div className="tiny muted">$25 / extra seat / month</div>
        </span>
        <button className="btn btn-black btn-sm" onClick={() => toast("Seat management opens here")}>
          Manage Seats
        </button>
      </div>
      <div className="row gap10" style={{ justifyContent: "center", marginBottom: 26 }}>
        <div className="seg-soft" style={{ background: "#eef0f4" }}>
          <button className={!yearly ? "on" : ""} onClick={() => setYearly(false)}>
            Monthly
          </button>
          <button className={yearly ? "on" : ""} onClick={() => setYearly(true)}>
            Yearly
          </button>
        </div>
        <span className="chip" style={{ background: "#fdf0dc", color: "#b56a00", height: 24 }}>
          2 months free with annual billing
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
        {PLANS.map((p) => {
          const isCur = p.name === current;
          const popular = "popular" in p && p.popular;
          const price = yearly ? (p.price * 10) / 12 : p.price;
          return (
            <div key={p.name} style={{ position: "relative", border: `1.5px solid ${isCur ? "#1a2c55" : popular ? "#f5b04a" : "#e3e5ea"}`, background: popular ? "#fffaf1" : "#fff", borderRadius: 10, padding: "20px 14px 16px", display: "flex", flexDirection: "column" }}>
              {(isCur || popular) && (
                <span style={{ position: "absolute", top: -10, left: "50%", transform: "translateX(-50%)", height: 20, padding: "0 10px", borderRadius: 10, background: isCur ? "#1a2c55" : "#f5b04a", color: isCur ? "#fff" : "#1d2025", fontSize: 10.5, fontWeight: 700, display: "grid", placeItems: "center", whiteSpace: "nowrap" }}>
                  {isCur ? "Current plan" : "Most popular"}
                </span>
              )}
              <div style={{ fontSize: 18, fontWeight: 700 }}>{p.name}</div>
              <div className="small muted" style={{ minHeight: 34, marginTop: 4 }}>
                {p.blurb}
              </div>
              <div style={{ marginTop: 10 }}>
                <span style={{ fontSize: 24, fontWeight: 700 }}>${price.toFixed(2)}</span>
                <span className="small muted"> /mo</span>
              </div>
              <div className="tiny muted" style={{ marginBottom: 12 }}>
                Billed {yearly ? "yearly" : "monthly"}
              </div>
              {[
                ["person_outline", `${p.users} user${p.users > 1 ? "s" : ""}`],
                ["bolt", `${p.usage} Usage`],
                ["cloud_queue", `${p.storage} storage`],
              ].map(([ic, t]) => (
                <div key={t} className="row gap6 small" style={{ height: 24 }}>
                  <MI name={ic} outlined size={15} style={{ color: "#f5a524" }} /> {t}
                </div>
              ))}
              <div className="grow" />
              <button
                className={`btn btn-block ${isCur ? "btn-gray" : popular ? "btn-orange" : "btn-navy"}`}
                style={{ marginTop: 14, height: 36 }}
                disabled={isCur}
                onClick={() => {
                  if (!confirm(`Switch to the ${p.name} plan? (Simulated, no billing.)`)) return;
                  update((d) => {
                    d.plan.name = p.name;
                    d.plan.trial = false;
                  });
                  toast(`You're on ${p.name}`);
                }}
              >
                {isCur ? "Current plan" : PLANS.findIndex((x) => x.name === p.name) > PLANS.findIndex((x) => x.name === current) ? "Upgrade" : "Downgrade"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ===================== Notifications ===================== */

export function Notifications() {
  const db = useDB();
  const nav = useNavigate();
  const [scope, setScope] = useState<"you" | "team">("you");
  const [q, setQ] = useState("");
  const [selecting, setSelecting] = useState(false);
  const list = db.notifications.filter((n) => n.scope === scope && `${n.title} ${n.body}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div style={{ minHeight: "100%", background: "#fafbfc" }}>
      <div className="row" style={{ height: 48, padding: "0 14px", position: "relative", justifyContent: "center" }}>
        <button style={{ position: "absolute", left: 14 }} onClick={() => nav(-1)} aria-label="Back">
          <ChevronLeft size={22} />
        </button>
        <span style={{ fontSize: 17, fontWeight: 600 }}>Notifications</span>
        <button style={{ position: "absolute", right: 14 }} onClick={() => nav("/settings/notifications")} aria-label="Notification settings">
          <MI name="settings" outlined size={20} />
        </button>
      </div>
      <div style={{ padding: "0 56px" }}>
        <div className="row" style={{ background: "#f0f2f5", borderRadius: 9, padding: 3, marginBottom: 12 }}>
          {(["you", "team"] as const).map((s) => (
            <button key={s} onClick={() => setScope(s)} style={{ flex: 1, height: 28, borderRadius: 7, background: scope === s ? "var(--navy)" : undefined, color: scope === s ? "#fff" : "#6b7076", fontSize: 13, fontWeight: 600 }}>
              {s === "you" ? "You" : "Team"}
            </button>
          ))}
        </div>
        <div className="row gap10" style={{ marginBottom: 16 }}>
          <label className="row gap8 grow" style={{ height: 30, background: "#f0f2f5", borderRadius: 6, padding: "0 10px", color: "#8a9098", fontSize: 13 }}>
            <MI name="tune" size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" style={{ border: 0, background: "transparent", flex: 1 }} />
          </label>
          <button className="btn btn-navy btn-xs" style={{ height: 30 }} onClick={() => setSelecting(!selecting)}>
            <MI name="checklist" size={15} /> {selecting ? "Done" : "Select"}
          </button>
          {selecting && (
            <button className="btn btn-outline btn-xs" style={{ height: 30 }} onClick={() => update((d) => d.notifications.forEach((n) => n.scope === scope && (n.read = true)))}>
              <Check size={13} /> Mark all read
            </button>
          )}
        </div>
        {list.length === 0 ? (
          <Empty icon={<MI name="notifications_none" size={26} />} title="" desc={`No notifications for ${scope === "you" ? "you" : "your team"} yet.`} style={{ paddingTop: 120 }} />
        ) : (
          list.map((n) => (
            <button
              key={n.id}
              className="row gap12"
              onClick={() => update((d) => void (d.notifications.find((x) => x.id === n.id)!.read = true))}
              style={{ width: "100%", textAlign: "left", background: "#fff", border: "1px solid #e6e9ef", borderRadius: 8, padding: "12px 14px", marginBottom: 8 }}
            >
              <span className="status-dot" style={{ background: n.read ? "transparent" : "#3a82fa" }} />
              <span style={{ width: 34, height: 34, borderRadius: 8, background: "#f1f3f6", display: "grid", placeItems: "center" }}>
                <MI name={n.title.includes("Payment") ? "paid" : n.title.includes("Estimate") ? "request_quote" : n.title.includes("Invoice") ? "receipt_long" : "notifications"} outlined size={18} />
              </span>
              <span className="grow">
                <div style={{ fontSize: 14, fontWeight: n.read ? 500 : 700 }}>{n.title}</div>
                <div className="small muted">{n.body}</div>
              </span>
              <span className="tiny muted">{mdy(n.at)}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
