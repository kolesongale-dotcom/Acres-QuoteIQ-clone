import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { RatesEditor } from "../components/PaintCalculator";
import { MI, Toggle, useToast } from "../components/ui";
import { DEFAULT_PAINT_RATES, withDefaults } from "../lib/paintcalc";
import { BRAND } from "../lib/brand";
import { fillTemplate } from "../lib/derive";
import { money, uid } from "../lib/format";
import { update, useDB } from "../lib/store";
import type { Package, Settings, TemplateKey } from "../lib/types";

const Card = ({ children }: { children: React.ReactNode }) => (
  <div className="card" style={{ padding: 20 }}>
    {children}
  </div>
);

function SaveBtn({ onClick, label = "Save" }: { onClick: () => void; label?: string }) {
  return (
    <button className="btn btn-navy" style={{ marginTop: 14 }} onClick={onClick}>
      {label}
    </button>
  );
}

function useSettingsDraft<K extends keyof Settings>(key: K) {
  const db = useDB();
  const toast = useToast();
  const [draft, setDraft] = useState<Settings[K]>(() => structuredClone(db.settings[key]));
  const save = (msg = "Saved") => {
    update((d) => void (d.settings[key] = draft));
    toast(msg);
  };
  return [draft, setDraft, save] as const;
}

export function TextSetting({ k, rows = 8, help, onSaved }: { k: "terms" | "pdfFooter" | "contactNotesTemplate"; rows?: number; help?: string; onSaved?: () => void }) {
  const [v, setV, save] = useSettingsDraft(k);
  return (
    <Card>
      {help && <div className="small muted" style={{ marginBottom: 10 }}>{help}</div>}
      <textarea className="textarea" style={{ minHeight: rows * 22 }} value={v} onChange={(e) => setV(e.target.value)} />
      <SaveBtn
        onClick={() => {
          save();
          onSaved?.();
        }}
      />
    </Card>
  );
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function BusinessHours() {
  const [hours, setHours, save] = useSettingsDraft("businessHours");
  return (
    <Card>
      <div className="small muted" style={{ marginBottom: 12 }}>
        Used for the calendar's working hours and when customers can book online.
      </div>
      {hours.map((h, i) => (
        <div key={i} className="row gap12" style={{ height: 46, borderBottom: "1px solid #eceef2" }}>
          <span style={{ width: 110, fontWeight: 600, fontSize: 14 }}>{DAYS[i]}</span>
          <Toggle on={h.open} onChange={(v) => setHours(hours.map((x, k) => (k === i ? { ...x, open: v } : x)))} navy />
          <span className="small" style={{ width: 50, color: h.open ? "#2c3036" : "#9aa0a8" }}>
            {h.open ? "Open" : "Closed"}
          </span>
          {h.open && (
            <>
              <input type="time" className="input" style={{ width: 130, height: 34 }} value={h.from} onChange={(e) => setHours(hours.map((x, k) => (k === i ? { ...x, from: e.target.value } : x)))} />
              <span className="small muted">to</span>
              <input type="time" className="input" style={{ width: 130, height: 34 }} value={h.to} onChange={(e) => setHours(hours.map((x, k) => (k === i ? { ...x, to: e.target.value } : x)))} />
            </>
          )}
        </div>
      ))}
      <SaveBtn onClick={() => save("Business hours saved")} />
    </Card>
  );
}

const TEMPLATE_INFO: [TemplateKey, string, string][] = [
  ["estimate", "Estimate", "Sent with a new estimate"],
  ["invoice", "Invoice", "Sent with a new invoice"],
  ["reminder", "Payment reminder", "Sent for unpaid invoices"],
  ["onTheWay", "On the way", "Sent when the crew heads to the job"],
  ["confirmation", "Appointment confirmation", "Confirms a scheduled job"],
  ["portal", "Client portal link", "Sends the customer their portal"],
];

export function MessageTemplates({ only }: { only?: TemplateKey }) {
  const db = useDB();
  const [tpl, setTpl, save] = useSettingsDraft("templates");
  const [sel, setSel] = useState<TemplateKey>(only ?? "estimate");
  const t = tpl[sel];
  const sample = { name: "Sarah", company: db.company.name, number: "103", total: money(5040), link: "https://example.com/e/103", date: "Thu, Nov 19", time: "8:00 AM" };
  const set = (p: Partial<typeof t>) => setTpl({ ...tpl, [sel]: { ...t, ...p } });
  return (
    <Card>
      {!only && (
        <div className="row gap6" style={{ flexWrap: "wrap", marginBottom: 14 }}>
          {TEMPLATE_INFO.map(([k, l]) => (
            <button key={k} className={`pill-chip ${sel === k ? "on" : ""}`} onClick={() => setSel(k)}>
              {l}
            </button>
          ))}
        </div>
      )}
      <div className="small muted" style={{ marginBottom: 12 }}>
        {TEMPLATE_INFO.find((x) => x[0] === sel)![2]}. Placeholders: <code>{"{{name}} {{company}} {{number}} {{total}} {{link}} {{date}} {{time}}"}</code>
      </div>
      <label className="small bold">
        Email subject
        <input className="input" style={{ margin: "6px 0 10px" }} value={t.subject} onChange={(e) => set({ subject: e.target.value })} />
      </label>
      <label className="small bold">
        Email body
        <textarea className="textarea" style={{ marginTop: 6, minHeight: 130 }} value={t.body} onChange={(e) => set({ body: e.target.value })} />
      </label>
      <label className="small bold" style={{ display: "block", marginTop: 10 }}>
        Text message
        <textarea className="textarea" style={{ marginTop: 6, minHeight: 70 }} value={t.sms} onChange={(e) => set({ sms: e.target.value })} />
      </label>
      <div style={{ background: "#f6f7f9", borderRadius: 8, padding: 12, marginTop: 12, fontSize: 13, whiteSpace: "pre-wrap" }}>
        <div className="caps" style={{ marginBottom: 6 }}>
          PREVIEW
        </div>
        <b>{fillTemplate(t.subject, sample)}</b>
        {"\n\n"}
        {fillTemplate(t.body, sample)}
      </div>
      <SaveBtn onClick={() => save("Templates saved")} />
    </Card>
  );
}

export function ProposalPlus() {
  const [p, setP, save] = useSettingsDraft("proposal");
  const fields: [keyof typeof p, string, string][] = [
    ["about", "About Us", "Who you are and where you work"],
    ["whyUs", "Why Choose Us", "Bullet points work well"],
    ["warranty", "Warranty", "What you guarantee"],
    ["testimonials", "What Customers Say", "One review per line"],
  ];
  return (
    <Card>
      <div className="small muted" style={{ marginBottom: 12 }}>
        These sections wrap any estimate you turn into a proposal (Edit step → Convert to Proposal).
      </div>
      {fields.map(([k, l, h]) => (
        <label key={k} className="small bold" style={{ display: "block", marginBottom: 12 }}>
          {l} <span className="muted" style={{ fontWeight: 400 }}>· {h}</span>
          <textarea className="textarea" style={{ marginTop: 6 }} value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} />
        </label>
      ))}
      <SaveBtn onClick={() => save("Proposal+ saved")} />
    </Card>
  );
}

export function Packages() {
  const db = useDB();
  const toast = useToast();
  const [draft, setDraft] = useState<Package | null>(null);
  const totalOf = (p: Package) => p.items.reduce((s, i) => s + (i.flatRate || i.unitPrice * i.qty), 0);
  return (
    <Card>
      <div className="row" style={{ marginBottom: 12 }}>
        <span className="grow small muted">Packages appear above services in the estimate Service step and the job editor.</span>
        <button className="btn btn-navy btn-sm" onClick={() => setDraft({ id: "pk" + uid(), name: "", items: [] })}>
          <Plus size={14} /> New Package
        </button>
      </div>
      {db.packages.map((p) => (
        <div key={p.id} className="row gap10" style={{ minHeight: 48, borderBottom: "1px solid #eceef2" }}>
          <MI name="inventory_2" outlined size={18} />
          <span className="grow">
            <div className="bold">{p.name}</div>
            <div className="tiny muted">{p.items.map((i) => i.name).join(" + ")}</div>
          </span>
          <b>{money(totalOf(p))}</b>
          <button onClick={() => setDraft(structuredClone(p))} aria-label="Edit">
            <MI name="edit" size={15} />
          </button>
          <button onClick={() => update((d) => void (d.packages = d.packages.filter((x) => x.id !== p.id)))} aria-label="Delete">
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      {draft && (
        <div style={{ background: "#f8f9fb", borderRadius: 8, padding: 12, marginTop: 12 }}>
          <input className="input" autoFocus placeholder="Package name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          {draft.items.map((it, k) => (
            <div key={k} className="row gap8" style={{ marginTop: 8 }}>
              <select className="input grow" value={it.name} onChange={(e) => setDraft({ ...draft, items: draft.items.map((x, n) => (n === k ? { ...x, name: e.target.value } : x)) })}>
                {db.services.map((s) => (
                  <option key={s.id}>{s.name}</option>
                ))}
              </select>
              <input className="input" type="number" style={{ width: 120 }} value={it.flatRate} onChange={(e) => setDraft({ ...draft, items: draft.items.map((x, n) => (n === k ? { ...x, flatRate: Number(e.target.value) } : x)) })} />
              <button onClick={() => setDraft({ ...draft, items: draft.items.filter((_, n) => n !== k) })} aria-label="Remove">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <div className="row gap8" style={{ marginTop: 10 }}>
            <button className="btn btn-outline btn-sm" onClick={() => setDraft({ ...draft, items: [...draft.items, { name: db.services[0]?.name ?? "Service", unitPrice: 0, qty: 1, flatRate: 0 }] })}>
              <Plus size={13} /> Add service
            </button>
            <span className="grow" />
            <span className="small bold">{money(totalOf(draft))}</span>
            <button className="btn btn-outline btn-sm" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button
              className="btn btn-navy btn-sm"
              disabled={!draft.name.trim() || !draft.items.length}
              onClick={() => {
                update((d) => {
                  const i = d.packages.findIndex((x) => x.id === draft.id);
                  if (i >= 0) d.packages[i] = draft;
                  else d.packages.push(draft);
                });
                toast("Package saved");
                setDraft(null);
              }}
            >
              Save Package
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}

export function ServiceCategories() {
  const db = useDB();
  const [v, setV] = useState("");
  return (
    <Card>
      <div className="small muted" style={{ marginBottom: 10 }}>
        Categories filter the price book and the estimate Service step. Removing one moves its services to “Uncategorized”.
      </div>
      {db.categories.map((c) => (
        <div key={c} className="row" style={{ height: 42, borderBottom: "1px solid #eceef2" }}>
          <MI name="label" outlined size={16} />
          <span className="grow" style={{ marginLeft: 8 }}>
            {c}
          </span>
          <span className="small muted" style={{ marginRight: 12 }}>
            {db.services.filter((s) => s.category === c).length} services
          </span>
          <button
            onClick={() =>
              update((d) => {
                d.categories = d.categories.filter((x) => x !== c);
                d.services.forEach((s) => s.category === c && (s.category = "Uncategorized"));
                if (d.services.some((s) => s.category === "Uncategorized") && !d.categories.includes("Uncategorized")) d.categories.push("Uncategorized");
              })
            }
            aria-label="Remove category"
          >
            <Trash2 size={14} color="#e0362c" />
          </button>
        </div>
      ))}
      <div className="row gap8" style={{ marginTop: 10 }}>
        <input className="input" value={v} placeholder="New category" onChange={(e) => setV(e.target.value)} />
        <button
          className="btn btn-navy"
          style={{ height: 40 }}
          onClick={() => {
            if (v.trim()) update((d) => void (d.categories = [...new Set([...d.categories, v.trim()])]));
            setV("");
          }}
        >
          <Plus size={15} /> Add
        </button>
      </div>
    </Card>
  );
}

export function NotificationPrefs() {
  const db = useDB();
  const rows: [string, string][] = [
    ["estimateViewed", "A customer opens an estimate"],
    ["estimateAccepted", "A customer accepts or declines an estimate"],
    ["invoicePaid", "An invoice is paid"],
    ["newLead", "A new lead or contact request arrives"],
    ["jobCompleted", "A crew member completes a job"],
    ["dailySummary", "Daily summary email at 7:00 AM"],
  ];
  return (
    <Card>
      {rows.map(([k, l]) => (
        <div key={k} className="row" style={{ height: 46, borderBottom: "1px solid #eceef2" }}>
          <span className="grow" style={{ fontSize: 14 }}>
            {l}
          </span>
          <Toggle on={!!db.settings.notifications[k]} onChange={(v) => update((d) => void (d.settings.notifications[k] = v))} navy />
        </div>
      ))}
    </Card>
  );
}

export function AutoJobTimer() {
  const db = useDB();
  return (
    <Card>
      <div className="row">
        <span className="grow">
          <div className="bold">Start and stop job timers automatically</div>
          <div className="small muted">Uses each crew member's phone location (mobile app) to clock time on the job address. Until the mobile app exists, timers are started from the job.</div>
        </span>
        <Toggle on={db.settings.autoJobTimer} onChange={(v) => update((d) => void (d.settings.autoJobTimer = v))} navy />
      </div>
    </Card>
  );
}

export function CallingTexting() {
  const db = useDB();
  const opt = (k: "phone" | "clientHub", t: string, d: string) => (
    <button onClick={() => update((x) => void (x.settings.callingMode = k))} className="row gap12" style={{ width: "100%", textAlign: "left", border: `1.5px solid ${db.settings.callingMode === k ? "#1a2c55" : "#e3e5ea"}`, borderRadius: 8, padding: 14, marginBottom: 10 }}>
      <MI name={db.settings.callingMode === k ? "radio_button_checked" : "radio_button_unchecked"} size={20} />
      <span>
        <div className="bold">{t}</div>
        <div className="small muted">{d}</div>
      </span>
    </button>
  );
  return (
    <Card>
      {opt("phone", "Use my phone", "Call and Text buttons open your device's phone and messages apps.")}
      {opt("clientHub", "Use Client Hub", "Call and text customers from your business number inside the app (needs a Client Hub number).")}
    </Card>
  );
}

export function CalendarTemplates() {
  const [list, setList, save] = useSettingsDraft("calendarTemplates");
  return (
    <Card>
      <div className="small muted" style={{ marginBottom: 10 }}>
        Templates appear at the top of Create Event and fill in the title, length and notes.
      </div>
      {list.map((t, k) => (
        <div key={t.id} className="row gap8" style={{ marginBottom: 8 }}>
          <input className="input grow" value={t.title} onChange={(e) => setList(list.map((x, n) => (n === k ? { ...x, title: e.target.value } : x)))} />
          <input className="input" type="number" style={{ width: 90 }} value={t.minutes} onChange={(e) => setList(list.map((x, n) => (n === k ? { ...x, minutes: Number(e.target.value) } : x)))} />
          <span className="small muted">min</span>
          <input className="input" style={{ width: 240 }} placeholder="Notes" value={t.notes} onChange={(e) => setList(list.map((x, n) => (n === k ? { ...x, notes: e.target.value } : x)))} />
          <button onClick={() => setList(list.filter((_, n) => n !== k))} aria-label="Remove">
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      <button className="btn btn-outline btn-sm" onClick={() => setList([...list, { id: "ct" + uid(), title: "New template", minutes: 60, notes: "" }])}>
        <Plus size={13} /> Add template
      </button>
      <div>
        <SaveBtn onClick={() => save("Calendar templates saved")} />
      </div>
    </Card>
  );
}

export function PaintCalcDefaults() {
  const db = useDB();
  const toast = useToast();
  const [rates, setRates] = useState(() => withDefaults(db.settings.paintCalc));
  return (
    <Card>
      <div className="small muted" style={{ marginBottom: 14 }}>
        New estimates copy these rates when you open the Painting Calculator. Estimates you've already started keep their own rates; open “Rates for this estimate” in the calculator and choose “Use company defaults” to refresh one.
      </div>
      <RatesEditor rates={rates} onChange={setRates} />
      <div className="row gap8">
        <SaveBtn
          onClick={() => {
            update((d) => void (d.settings.paintCalc = rates));
            toast("Painting calculator rates saved");
          }}
        />
        <button className="btn btn-gray" style={{ marginTop: 14 }} onClick={() => setRates(structuredClone(DEFAULT_PAINT_RATES))}>
          Reset to starting values
        </button>
      </div>
    </Card>
  );
}

export function EstimateDefaults() {
  const db = useDB();
  const [v, setV, save] = useSettingsDraft("estimateDefaults");
  return (
    <Card>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label className="small bold">
          Next estimate number
          <input className="input" type="number" style={{ marginTop: 6 }} value={db.counters.estimate} onChange={(e) => update((d) => void (d.counters.estimate = Number(e.target.value)))} />
        </label>
        <label className="small bold">
          Next job number
          <input className="input" type="number" style={{ marginTop: 6 }} value={db.counters.job} onChange={(e) => update((d) => void (d.counters.job = Number(e.target.value)))} />
        </label>
        <label className="small bold">
          Estimates expire after (days, 0 = never)
          <input className="input" type="number" style={{ marginTop: 6 }} value={v.expirationDays} onChange={(e) => setV({ ...v, expirationDays: Number(e.target.value) })} />
        </label>
        <label className="small bold">
          Default deposit %
          <input className="input" type="number" style={{ marginTop: 6 }} value={v.depositPct} onChange={(e) => setV({ ...v, depositPct: Number(e.target.value) })} />
        </label>
        <label className="small bold" style={{ gridColumn: "span 2" }}>
          Default client message
          <textarea className="textarea" style={{ marginTop: 6 }} value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} />
        </label>
      </div>
      <SaveBtn onClick={() => save("Estimate defaults saved")} />
    </Card>
  );
}

export function InvoiceDefaults() {
  const db = useDB();
  const [v, setV, save] = useSettingsDraft("invoiceDefaults");
  return (
    <Card>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label className="small bold">
          Next invoice number
          <input className="input" type="number" style={{ marginTop: 6 }} value={db.counters.invoice} onChange={(e) => update((d) => void (d.counters.invoice = Number(e.target.value)))} />
        </label>
        <label className="small bold">
          Default terms
          <select className="input" style={{ marginTop: 6 }} value={v.terms} onChange={(e) => setV({ ...v, terms: e.target.value })}>
            {["Due Upon Receipt", "Net 7", "Net 15", "Net 21", "Net 30", "Net 60"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="small bold" style={{ gridColumn: "span 2" }}>
          Default message on invoices
          <textarea className="textarea" style={{ marginTop: 6 }} value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} />
        </label>
      </div>
      <SaveBtn onClick={() => save("Invoice defaults saved")} />
    </Card>
  );
}

const PERMS: [string, string][] = [
  ["jobs", "View and complete assigned jobs"],
  ["calendar", "See the team calendar"],
  ["time", "Clock in and out"],
  ["estimates", "Create and send estimates"],
  ["invoices", "Create invoices and take payments"],
  ["contacts", "View and edit all contacts"],
  ["reports", "See dashboard numbers and reports"],
];

export function UsersPermissions() {
  const db = useDB();
  const nav = useNavigate();
  return (
    <Card>
      <div className="row" style={{ marginBottom: 10 }}>
        <span className="grow small muted">Choose what each person can do. Owners always have full access.</span>
        <button className="btn btn-outline btn-sm" onClick={() => nav("/employees/employees")}>
          Manage team
        </button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="qt" style={{ minWidth: 640 }}>
          <thead>
            <tr>
              <th>Permission</th>
              {db.team.map((m) => (
                <th key={m.id} style={{ textAlign: "center" }}>
                  {m.name.split(" ")[0]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMS.map(([k, l]) => (
              <tr key={k}>
                <td>{l}</td>
                {db.team.map((m) => {
                  const on = m.permissions.includes("all") || m.permissions.includes(k);
                  return (
                    <td key={m.id} style={{ textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={m.role === "Owner"}
                        onChange={() =>
                          update((d) => {
                            const x = d.team.find((t) => t.id === m.id)!;
                            x.permissions = on ? x.permissions.filter((p) => p !== k) : [...x.permissions, k];
                          })
                        }
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function ThemeSetting() {
  return (
    <Card>
      <div className="row gap12">
        {["Light", "Dark", "System"].map((t) => (
          <div key={t} style={{ flex: 1, border: `1.5px solid ${t === "Light" ? "#1a2c55" : "#e3e5ea"}`, borderRadius: 8, padding: 12, opacity: t === "Light" ? 1 : 0.5 }}>
            <div style={{ height: 60, borderRadius: 6, background: t === "Dark" ? "#1f2329" : t === "System" ? "linear-gradient(90deg,#fff 50%,#1f2329 50%)" : "#f2f5fa", marginBottom: 8, border: "1px solid #e3e5ea" }} />
            <div className="bold">{t}</div>
            <div className="tiny muted">{t === "Light" ? "Current" : "Not available yet"}</div>
          </div>
        ))}
      </div>
      <div className="small muted" style={{ marginTop: 12 }}>
        Dark mode needs the app's colors moved into theme tokens first, so only Light is available for now.
      </div>
    </Card>
  );
}

export function WhatsNew() {
  const items = [
    ["Change orders", "Add work to an accepted estimate; once accepted it's added to the job automatically."],
    ["Proposals", "Turn any estimate into a proposal with your About, Why Us, Warranty and Reviews sections."],
    ["Deposits & payment plans", "Invoice just the deposit, or split a balance into monthly installments."],
    ["Recurring invoices & expenses", "Subscriptions and recurring expenses create their next copy automatically."],
    ["Crews & conflicts", "Assign people or whole crews to jobs; double-bookings are flagged on the calendar."],
    ["Drag to reschedule", "Drag jobs and events between days, times and people on the calendar."],
    ["Job time tracking", "Start the timer on a job; entries appear in the Job Times tab."],
    ["Contacts", "Multiple addresses, additional contacts, photos and file attachments."],
  ];
  return (
    <Card>
      <div className="caps" style={{ marginBottom: 10 }}>
        {BRAND} · LATEST UPDATE
      </div>
      {items.map(([t, d]) => (
        <div key={t} className="row gap10" style={{ alignItems: "flex-start", padding: "8px 0", borderBottom: "1px solid #eceef2" }}>
          <MI name="auto_awesome" size={16} style={{ color: "#f5a524", marginTop: 2 }} />
          <span>
            <div className="bold">{t}</div>
            <div className="small muted">{d}</div>
          </span>
        </div>
      ))}
    </Card>
  );
}
