import { Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleDollarSign, Clock, Copy, Download, ExternalLink, Filter, Link2, MoreVertical, Navigation, Paperclip, Pencil, Phone, Plus, ReceiptText, Send, Timer, Trash2, TriangleAlert, Truck, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { SendDialog } from "../components/SendDialog";
import { Empty, Menu, MI, Modal, PagerNumbered, Popover, SearchBox, SelectBox, SortIcon, Toggle, usePopover, useToast } from "../components/ui";
import { conflictIds, contactName, contactPerson, invoiceBalance, isScheduled, jobStatus, jobTotal, lineTotal, memberName, siteAddress, todayISO, type JobStatus } from "../lib/derive";
import { deleteFile, fileSize, openFile, saveFile } from "../lib/files";
import { DOW, fullAddress, initials, MON, mdy, money, moneyPlain, parseLocal, pad2, time12, uid, ymd } from "../lib/format";
import { getDB, nextNumber, update, useDB } from "../lib/store";
import type { Address, DB, Invoice, Job, LineItem } from "../lib/types";
import { AerialCard, download } from "./Contacts";

export function StatusChip({ s }: { s: JobStatus | string }) {
  const map: Record<string, [string, React.ReactNode]> = {
    Upcoming: ["chip-up", <Clock size={12} key="i" />],
    Today: ["chip-today", <MI name="event" size={13} key="i" />],
    Done: ["chip-done", <CircleCheck size={12} key="i" />],
    Paid: ["chip-paid", <CircleCheck size={12} key="i" />],
    "Schedule Later": ["chip-sl", <MI name="schedule_send" size={13} key="i" />],
    Overdue: ["chip-over", <TriangleAlert size={12} key="i" />],
    Unscheduled: ["chip-gray", <MI name="event_busy" size={13} key="i" />],
    Conflict: ["chip-over", <TriangleAlert size={12} key="i" />],
  };
  const [cls, ic] = map[s] ?? ["chip-gray", null];
  return (
    <span className={`chip ${cls}`} style={{ maxWidth: 104 }}>
      {ic}
      <span className="ellipsis">{s}</span>
    </span>
  );
}

export function CrewAvatars({ ids, size = 22 }: { ids: string[]; size?: number }) {
  const db = useDB();
  return (
    <span className="row" style={{ gap: 0 }}>
      {ids.map((id, k) => {
        const m = db.team.find((t) => t.id === id);
        if (!m) return null;
        return (
          <span key={id} title={m.name} style={{ width: size, height: size, borderRadius: "50%", background: m.color, color: "#fff", fontSize: size * 0.4, fontWeight: 700, display: "grid", placeItems: "center", border: "2px solid #fff", marginLeft: k ? -6 : 0 }}>
            {initials(m.name)}
          </span>
        );
      })}
    </span>
  );
}

/** Team member / crew picker used by the job popup and the calendar's Assign chip. */
export function AssignPopover({ anchor, onClose, value, onChange }: { anchor: DOMRect | null; onClose: () => void; value: string[]; onChange: (ids: string[]) => void }) {
  const db = useDB();
  return (
    <Popover anchor={anchor} onClose={onClose} width={250}>
      <div className="menu-label">TEAM MEMBERS</div>
      {db.team.map((m) => {
        const on = value.includes(m.id);
        return (
          <button key={m.id} className="menu-item" style={{ height: 40 }} onClick={() => onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id])}>
            <span className={`check ${on ? "on" : ""}`}>{on && <Check size={11} strokeWidth={3} />}</span>
            <span style={{ width: 22, height: 22, borderRadius: "50%", background: m.color, color: "#fff", fontSize: 9, fontWeight: 700, display: "grid", placeItems: "center" }}>{initials(m.name)}</span>
            <span className="grow">{m.name}</span>
            <span className="tiny muted">{m.role}</span>
          </button>
        );
      })}
      {db.crews.length > 0 && <div className="menu-label">CREWS</div>}
      {db.crews.map((cr) => (
        <button key={cr.id} className="menu-item" style={{ height: 40 }} onClick={() => onChange([...new Set([...value, ...cr.memberIds])])}>
          <MI name="groups" size={18} />
          <span className="grow">{cr.name}</span>
          <span className="tiny muted">{cr.memberIds.length} people</span>
        </button>
      ))}
      <div className="menu-sep" />
      <button className="menu-item" style={{ height: 38 }} onClick={() => onChange([])}>
        <X size={14} /> <span className="grow">Unassign everyone</span>
      </button>
    </Popover>
  );
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function rangeFor(key: string): [Date, Date] {
  const t = startOfDay(new Date());
  const dow = t.getDay();
  switch (key) {
    case "Today":
      return [t, t];
    case "This Week":
      return [addDays(t, -dow), addDays(t, 6 - dow)];
    case "Next Week":
      return [addDays(t, 7 - dow), addDays(t, 13 - dow)];
    case "This Month":
      return [new Date(t.getFullYear(), t.getMonth(), 1), new Date(t.getFullYear(), t.getMonth() + 1, 0)];
    case "Next Month":
      return [new Date(t.getFullYear(), t.getMonth() + 1, 1), new Date(t.getFullYear(), t.getMonth() + 2, 0)];
    case "All Time":
      return [new Date(2000, 0, 1), new Date(2100, 0, 1)];
    default:
      return [new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth() + 1, 0)];
  }
}
const rangeLabel = ([a, b]: [Date, Date]) => (a.getFullYear() < 2001 ? "All Time" : `${MON[a.getMonth()]} ${a.getDate()} - ${MON[b.getMonth()]} ${b.getDate()}`);

export const scheduleText = (j: Job) => (j.scheduleLater || !j.start ? "Schedule Later" : `${mdy(j.start)} ${time12(j.start)} - ${time12(j.end ?? j.start)}`);

const hoursOf = (j: Job) => (j.timeEntries ?? []).reduce((s, t) => s + (parseLocal(t.end).getTime() - parseLocal(t.start).getTime()) / 3600000, 0);
const hm = (h: number) => `${Math.floor(h)}h ${pad2(Math.round((h % 1) * 60))}m`;

export function createInvoiceFromJob(jobId: string): string {
  const db = getDB();
  const j = db.jobs.find((x) => x.id === jobId)!;
  const existing = db.invoices.find((i) => i.jobId === jobId && !i.subscription && !i.items[0]?.name.startsWith("Deposit") && !i.items[0]?.name.startsWith("Installment"));
  if (existing) return existing.id;
  const number = nextNumber("invoice");
  const c = db.contacts.find((x) => x.id === j.contactId);
  const inv: Invoice = {
    id: "i" + uid(),
    number,
    jobId,
    contactId: j.contactId,
    date: todayISO(),
    created: todayISO(),
    dueDate: todayISO(),
    terms: db.settings.invoiceDefaults.terms,
    po: "",
    items: j.items.map((i) => ({ ...i, id: uid() })),
    discount: { mode: "$", value: 0 },
    tax: { mode: "%", value: c?.overrideTax && c.taxRate != null ? c.taxRate : db.company.taxRate },
    convenienceFee: 0,
    payments: [],
    tip: 0,
    serviceAddress: j.serviceAddress,
    sent: {},
    clientMessage: db.settings.invoiceDefaults.message,
    footer: "",
    createdBy: `${db.user.firstName} ${db.user.lastName}`,
    comments: [],
    log: [{ at: new Date().toISOString(), text: `Invoice created from Job #${j.number}` }],
  };
  update((d) => {
    d.invoices.unshift(inv);
  });
  return inv.id;
}

export function Jobs() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [tab, setTab] = useState<string>("All");
  const [q, setQ] = useState("");
  const [rangeKey, setRangeKey] = useState("Default");
  const [crew, setCrew] = useState("All");
  const [massOpen, setMassOpen] = useState(false);
  const [onWay, setOnWay] = useState<Job | null>(null);
  const [openTimes, setOpenTimes] = useState<string | null>(null);
  const createPop = usePopover();
  const rowPop = usePopover();
  const [rowJob, setRowJob] = useState<string | null>(null);
  const contactFilter = sp.get("contact");
  const viewId = sp.get("view");
  const range = rangeFor(rangeKey);
  const conflicts = useMemo(() => conflictIds(db), [db]);
  const crewOptions = ["All", "Unassigned", ...db.team.map((t) => t.name)];

  const base = useMemo(
    () =>
      db.jobs.filter((j) => {
        if (!isScheduled(j)) return false;
        if (contactFilter && j.contactId !== contactFilter) return false;
        if (crew === "Unassigned" && j.crew.length) return false;
        if (crew !== "All" && crew !== "Unassigned" && !j.crew.some((id) => memberName(db, id) === crew)) return false;
        if (j.start && !j.scheduleLater) {
          const s = parseLocal(j.start);
          if (s < range[0] || s > addDays(range[1], 1)) return false;
        }
        if (q) {
          const c = db.contacts.find((x) => x.id === j.contactId);
          const a = siteAddress(j, c);
          const hay = `${contactName(c)} ${j.title} ${a ? fullAddress(a) : ""} ${j.number}`.toLowerCase();
          if (!hay.includes(q.toLowerCase())) return false;
        }
        return true;
      }),
    [db, contactFilter, crew, range, q],
  );
  const withStatus = base.map((j) => ({ j, s: jobStatus(j, db) }));
  const count = (s: string) => withStatus.filter((x) => x.s === s).length;
  const rows = withStatus
    .filter((x) => tab === "All" || x.s === tab)
    .sort((a, b) => {
      if (!a.j.start) return 1;
      if (!b.j.start) return -1;
      return b.j.start.localeCompare(a.j.start);
    });
  const timed = withStatus.filter((x) => (x.j.timeEntries?.length ?? 0) > 0 || x.j.timerStart);

  const tabs: [string, React.ReactNode, number | null][] = [
    ["All", <MI name="list_alt" outlined size={16} key="a" />, withStatus.length],
    ["Overdue", <TriangleAlert size={15} key="o" />, count("Overdue")],
    ["Upcoming", <Clock size={15} key="u" />, count("Upcoming") + count("Today")],
    ["Done", <CircleCheck size={15} key="d" />, count("Done")],
    ["Paid", <CircleDollarSign size={15} key="p" />, count("Paid")],
    ["Schedule Later", <MI name="schedule_send" outlined size={16} key="s" />, count("Schedule Later")],
    ["Job Times", <MI name="pending_actions" outlined size={16} key="t" />, timed.length],
  ];
  const visibleRows = tab === "Upcoming" ? withStatus.filter((x) => x.s === "Upcoming" || x.s === "Today") : rows;
  const rj = db.jobs.find((j) => j.id === rowJob);

  const exportCSV = () =>
    download(
      "jobs.csv",
      [["Job #", "Client", "Title", "Property", "Schedule", "Status", "Crew", "Hours", "Total"], ...visibleRows.map(({ j, s }) => {
        const c = db.contacts.find((x) => x.id === j.contactId);
        const a = siteAddress(j, c);
        return [String(j.number), contactName(c), j.title, a ? fullAddress(a) : "", scheduleText(j), s, j.crew.map((id) => memberName(db, id)).join("; "), hoursOf(j).toFixed(2), jobTotal(j).toFixed(2)];
      })]
        .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(","))
        .join("\n"),
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
      <div className="page-head" style={{ paddingTop: 16, paddingBottom: 22 }}>
        <div>
          <h1 className="page-title">Jobs</h1>
          <div className="page-sub">Manage your jobs, events, and schedules</div>
        </div>
        <div className="row gap12">
          <button className="btn btn-outline" style={{ height: 37, fontWeight: 500 }} onClick={() => setMassOpen(true)}>
            <ReceiptText size={16} /> Mass Invoice
          </button>
          <button className="btn btn-navy" style={{ height: 37 }} onClick={createPop.open}>
            <Plus size={16} /> Create <ChevronDown size={15} />
          </button>
        </div>
      </div>
      <div className="row" style={{ justifyContent: "center" }}>
        <div className="tabs" style={{ borderBottomColor: "#e7e9ed", gap: 0, flexWrap: "wrap" }}>
          {tabs.map(([t, ic, n]) => (
            <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)} style={{ padding: "8px 14px 9px" }}>
              {ic}
              {t}
              {n !== null && (t !== "Job Times" || n > 0) && <span className="count">{n}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="row gap8" style={{ padding: "14px 24px 10px", flexWrap: "wrap" }}>
        {["Today", "This Week", "Next Week", "This Month", "Next Month"].map((r) => (
          <button key={r} className={`pill-chip ${rangeKey === r ? "on" : ""}`} style={{ height: 34, padding: "0 13px", borderRadius: 17, background: rangeKey === r ? undefined : "#f1f3f6" }} onClick={() => setRangeKey(rangeKey === r ? "Default" : r)}>
            {r}
          </button>
        ))}
        <span className="grow" />
        <button className="icon-btn" title="Route Optimization" onClick={() => nav("/map")}>
          <MI name="alt_route" size={20} />
        </button>
        <button className="icon-btn" title="Show unassigned jobs" onClick={() => setCrew(crew === "Unassigned" ? "All" : "Unassigned")} style={crew === "Unassigned" ? { background: "#eef2fb" } : undefined}>
          <Filter size={17} fill="#2c3036" />
        </button>
      </div>
      <div className="row gap12" style={{ padding: "0 24px 12px", flexWrap: "wrap" }}>
        <SearchBox value={q} onChange={setQ} placeholder="Search by client, title, or address..." style={{ flex: "3 1 300px" }} />
        <SelectBox value={crew} options={crewOptions} onChange={setCrew} style={{ flex: "2 1 200px" }} />
        <SelectBox value={rangeLabel(range)} options={["Default", "Today", "This Week", "Next Week", "This Month", "Next Month", "All Time"].map((k) => rangeLabel(rangeFor(k)))} onChange={(v) => setRangeKey(["Default", "Today", "This Week", "Next Week", "This Month", "Next Month", "All Time"].find((k) => rangeLabel(rangeFor(k)) === v) ?? "Default")} style={{ width: 160 }} />
        <button className="btn btn-outline" style={{ height: 40, marginLeft: 4 }} onClick={exportCSV}>
          <Download size={15} /> Export
        </button>
      </div>
      {contactFilter && (
        <div className="row gap8" style={{ padding: "0 24px 10px" }}>
          <span className="chip chip-blue" style={{ height: 26 }}>
            Client: {contactName(db.contacts.find((c) => c.id === contactFilter))}
            <button onClick={() => setSp({})}>
              <X size={12} />
            </button>
          </span>
        </div>
      )}
      <div className="tcard" style={{ margin: "0 24px", background: "#f2f5fa", flex: 1, minHeight: 360 }}>
        <div className="tscroll">
          {tab === "Job Times" ? (
            <table className="qt">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Client</th>
                  <th>Crew</th>
                  <th>Entries</th>
                  <th>Time tracked</th>
                  <th>Labor $/hr earned</th>
                </tr>
              </thead>
              <tbody>
                {timed.map(({ j }) => {
                  const h = hoursOf(j);
                  return [
                    <tr key={j.id} style={{ cursor: "pointer" }} onClick={() => setOpenTimes(openTimes === j.id ? null : j.id)}>
                      <td>
                        <div className="t-name">Job #{j.number}</div>
                        <div className="t-sub">{j.title}</div>
                      </td>
                      <td>{contactName(db.contacts.find((c) => c.id === j.contactId))}</td>
                      <td>{j.crew.length ? <CrewAvatars ids={j.crew} /> : <span className="muted">Unassigned</span>}</td>
                      <td>
                        {j.timeEntries?.length ?? 0}
                        {j.timerStart && <span className="chip chip-green" style={{ marginLeft: 8 }}>● Running</span>}
                      </td>
                      <td style={{ fontWeight: 600 }}>{hm(h)}</td>
                      <td>{h > 0 ? money(jobTotal(j) / h) : "-"}</td>
                    </tr>,
                    openTimes === j.id && (
                      <tr key={j.id + "-x"}>
                        <td colSpan={6} style={{ background: "#fff", height: "auto", padding: "6px 16px" }}>
                          {(j.timeEntries ?? []).map((t) => (
                            <div key={t.id} className="row small" style={{ height: 28 }}>
                              <span style={{ width: 140 }}>{memberName(db, t.who)}</span>
                              <span className="grow">
                                {mdy(t.start)} · {time12(t.start)} – {time12(t.end)}
                              </span>
                              <b>{hm((parseLocal(t.end).getTime() - parseLocal(t.start).getTime()) / 3600000)}</b>
                            </div>
                          ))}
                        </td>
                      </tr>
                    ),
                  ];
                })}
              </tbody>
            </table>
          ) : (
            <table className="qt">
              <thead>
                <tr>
                  <th>Actions</th>
                  <th>
                    Client <SortIcon />
                  </th>
                  <th>
                    Job Title <SortIcon />
                  </th>
                  <th>
                    Property <SortIcon />
                  </th>
                  <th>
                    Schedule <SortIcon />
                  </th>
                  <th>
                    Status <SortIcon />
                  </th>
                  <th>
                    Total <SortIcon />
                  </th>
                  <th>
                    Chemicals <SortIcon />
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(({ j, s }) => {
                  const c = db.contacts.find((x) => x.id === j.contactId);
                  const a = siteAddress(j, c);
                  return (
                    <tr key={j.id} style={{ height: 56, cursor: "pointer" }} onClick={() => setSp({ view: j.id })}>
                      <td style={{ height: 56 }}>
                        <button
                          className="actions-btn"
                          onClick={(e) => {
                            setRowJob(j.id);
                            rowPop.open(e);
                          }}
                        >
                          Actions <ChevronDown size={13} />
                        </button>
                      </td>
                      <td style={{ maxWidth: 200 }}>
                        <div className="t-name ellipsis">{c?.company ? `${c.company} — ${contactPerson(c)}` : contactName(c)}</div>
                        <div className="t-sub row gap4">
                          <Copy size={10} /> Job #{j.number}
                          {j.crew.length > 0 && <span style={{ marginLeft: 6 }}><CrewAvatars ids={j.crew} size={16} /></span>}
                        </div>
                      </td>
                      <td className="ellipsis" style={{ maxWidth: 180 }}>
                        Job: {j.title}
                      </td>
                      <td style={{ maxWidth: 200 }}>
                        <div className="ellipsis" style={{ fontSize: 13.5 }}>
                          {a?.street}
                        </div>
                        <div className="t-sub ellipsis">{a ? `${a.city}, ${a.state} ${a.zip}, ${a.country}` : ""}</div>
                      </td>
                      <td style={{ whiteSpace: "normal", maxWidth: 190, lineHeight: 1.3 }}>{scheduleText(j)}</td>
                      <td>
                        <div className="row gap4" style={{ flexDirection: "column", alignItems: "flex-start" }}>
                          <StatusChip s={s} />
                          {conflicts.has(j.id) && <StatusChip s="Conflict" />}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{moneyPlain(jobTotal(j))}</td>
                      <td className="muted">{j.chemicals}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {(tab === "Job Times" ? timed.length === 0 : visibleRows.length === 0) && <Empty icon={<MI name={tab === "Job Times" ? "timer" : "work_outline"} size={24} />} title={tab === "Job Times" ? "No time tracked yet" : "No jobs found"} desc={tab === "Job Times" ? "Start the timer on a job to track crew hours." : "Try a different tab or date range."} />}
        </div>
      </div>
      <PagerNumbered from={visibleRows.length ? 1 : 0} to={tab === "Job Times" ? timed.length : visibleRows.length} total={tab === "Job Times" ? timed.length : visibleRows.length} />

      <Menu
        anchor={createPop.anchor}
        onClose={createPop.close}
        align="right"
        width={265}
        items={[
          { header: "CREATE" },
          { label: "Create Job", sub: "Scheduled work for a customer", icon: <IconTile name="work_outline" />, onClick: () => nav("/crm/jobs/new") },
          { label: "Create Event", sub: "A calendar entry on your schedule", icon: <IconTile name="event" />, onClick: () => nav("/crm/jobs/new?event=1") },
        ]}
      />
      <Menu anchor={rowPop.anchor} onClose={rowPop.close} items={rj ? jobMenu(rj, db, nav, toast, () => setSp({ view: rj.id }), setOnWay) : []} width={205} />
      {viewId && <JobModal id={viewId} onClose={() => setSp({})} />}
      {massOpen && <MassInvoice onClose={() => setMassOpen(false)} />}
      {onWay && <OnWayDialog job={onWay} onClose={() => setOnWay(null)} />}
    </div>
  );
}

const IconTile = ({ name }: { name: string }) => (
  <span style={{ width: 30, height: 30, borderRadius: 7, background: "#f1f3f6", display: "grid", placeItems: "center", marginLeft: -4 }}>
    <MI name={name} outlined size={17} />
  </span>
);

function OnWayDialog({ job, onClose }: { job: Job; onClose: () => void }) {
  return (
    <SendDialog
      template="onTheWay"
      contactId={job.contactId}
      channel="Text"
      vars={{}}
      onSent={() => update((d) => void (d.jobs.find((y) => y.id === job.id)!.workflow = "On the way"))}
      onClose={onClose}
    />
  );
}

function jobMenu(j: Job, db: DB, nav: (to: string) => void, toast: (m: string) => void, view: () => void, onWay: (j: Job) => void) {
  const c = db.contacts.find((x) => x.id === j.contactId);
  return [
    { label: "View", icon: <MI name="visibility" outlined size={17} />, onClick: view },
    { label: "Edit", icon: <Pencil size={15} />, onClick: () => nav(`/crm/jobs/${j.id}/edit`) },
    { sep: true },
    { label: "Create Invoice", icon: <MI name="receipt_long" outlined size={17} />, onClick: () => nav(`/crm/invoices/${createInvoiceFromJob(j.id)}/edit`) },
    { sep: true },
    { label: "Call", icon: <Phone size={15} />, onClick: () => c && (window.location.href = `tel:${c.phone.replace(/[^\d+]/g, "")}`) },
    { label: "Send on the way text", icon: <Send size={15} fill="currentColor" />, onClick: () => onWay(j) },
    {
      label: j.done ? "Mark as not done" : "Mark as done",
      icon: <CircleCheck size={15} />,
      onClick: () =>
        update((d) => {
          const x = d.jobs.find((y) => y.id === j.id)!;
          x.done = !x.done;
          x.workflow = x.done ? "Completed" : "Pending";
        }),
    },
    { sep: true },
    {
      label: "Duplicate",
      icon: <Copy size={15} />,
      onClick: () => {
        const number = nextNumber("job");
        update((d) => {
          d.jobs.push({ ...structuredClone(j), id: "j" + uid(), number, done: false, workflow: "Pending", scheduleLater: true, start: undefined, end: undefined, timeEntries: [], timerStart: undefined, seriesId: undefined, attachments: [] });
        });
        toast(`Duplicated as Job #${number} (Schedule Later)`);
      },
    },
    { sep: true },
    {
      label: "Delete",
      danger: true,
      icon: <Trash2 size={15} />,
      onClick: () => {
        if (confirm(`Delete Job #${j.number}?`)) update((d) => void (d.jobs = d.jobs.filter((x) => x.id !== j.id)));
      },
    },
  ];
}

function MassInvoice({ onClose }: { onClose: () => void }) {
  const db = useDB();
  const toast = useToast();
  const candidates = db.jobs.filter((j) => j.done && !db.invoices.some((i) => i.jobId === j.id && !i.items[0]?.name.startsWith("Deposit")));
  const [sel, setSel] = useState<string[]>(candidates.map((j) => j.id));
  return (
    <Modal onClose={onClose} width={520}>
      <div style={{ padding: 22 }}>
        <div className="row" style={{ marginBottom: 6 }}>
          <span className="grow" style={{ fontSize: 18, fontWeight: 700 }}>
            Mass Invoice
          </span>
          <button onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="small muted" style={{ marginBottom: 14 }}>
          Create invoices for completed jobs that have not been invoiced yet.
        </div>
        {candidates.length === 0 ? (
          <Empty title="All caught up" desc="Every completed job already has an invoice." />
        ) : (
          candidates.map((j) => {
            const on = sel.includes(j.id);
            return (
              <button key={j.id} className="row gap12" style={{ width: "100%", height: 52, borderBottom: "1px solid #eceef2", textAlign: "left" }} onClick={() => setSel(on ? sel.filter((x) => x !== j.id) : [...sel, j.id])}>
                <span className={`check ${on ? "on" : ""}`}>{on && <Check size={11} strokeWidth={3} />}</span>
                <span className="grow">
                  <div className="bold">{contactName(db.contacts.find((c) => c.id === j.contactId))}</div>
                  <div className="tiny muted">
                    Job #{j.number} · {j.title}
                  </div>
                </span>
                <b>{money(jobTotal(j))}</b>
              </button>
            );
          })
        )}
        <button
          className="btn btn-navy btn-block"
          style={{ marginTop: 16, height: 42 }}
          disabled={!sel.length}
          onClick={() => {
            sel.forEach((id) => createInvoiceFromJob(id));
            toast(`Created ${sel.length} invoice${sel.length === 1 ? "" : "s"}`);
            onClose();
          }}
        >
          Create {sel.length} Invoice{sel.length === 1 ? "" : "s"}
        </button>
      </div>
    </Modal>
  );
}

/* ===================== Job detail modal ===================== */

export function JobModal({ id, onClose }: { id: string; onClose: () => void }) {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const j = db.jobs.find((x) => x.id === id);
  const [tab, setTab] = useState("Details");
  const [itemsOpen, setItemsOpen] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [sendTpl, setSendTpl] = useState<"onTheWay" | "confirmation" | null>(null);
  const kebab = usePopover();
  const assign = usePopover();
  const fileRef = useRef<HTMLInputElement>(null);
  const running = !!j?.timerStart;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [running]);
  if (!j) return null;
  const c = db.contacts.find((x) => x.id === j.contactId)!;
  const total = jobTotal(j);
  const addr = fullAddress(siteAddress(j, c)!);
  const s = j.start ? parseLocal(j.start) : null;
  const e = j.end ? parseLocal(j.end) : s;
  const dateLine = s && e ? (ymd(s) === ymd(e) ? `${DOW[s.getDay()]} · ${MON[s.getMonth()]} ${s.getDate()}` : `${DOW[s.getDay()]} · ${MON[s.getMonth()]} ${s.getDate()} – ${DOW[e.getDay()]} · ${MON[e.getMonth()]} ${e.getDate()}`) : "Schedule Later";
  const status = jobStatus(j, db);
  const elapsed = j.timerStart ? Math.max(0, Math.floor((now - parseLocal(j.timerStart).getTime()) / 1000)) : 0;
  const series = j.seriesId ? db.jobs.filter((x) => x.seriesId === j.seriesId).sort((a, b) => (a.start ?? "").localeCompare(b.start ?? "")) : [];
  const conflict = conflictIds(db).has(j.id);
  const setField = (p: Partial<Job>) =>
    update((d) => {
      Object.assign(d.jobs.find((x) => x.id === id)!, p);
    });
  const stopTimer = () =>
    update((d) => {
      const x = d.jobs.find((y) => y.id === id)!;
      if (!x.timerStart) return;
      const who = d.team.find((t) => t.login)?.id ?? "t-kole";
      x.timeEntries = [...(x.timeEntries ?? []), { id: "te" + uid(), start: x.timerStart, end: new Date().toISOString(), who }];
      x.timerStart = undefined;
    });

  return (
    <Modal onClose={onClose} width={522} style={{ display: "flex", flexDirection: "column", maxHeight: "calc(100vh - 40px)", overflow: "hidden", borderRadius: 14 }}>
      <div style={{ height: 190, position: "relative", flex: "none" }}>
        <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg,#3b4a34,#56604f 40%,#2f3a2a 70%,#4c524d)" }} />
          <div style={{ position: "absolute", left: "50%", top: "48%", transform: "translate(-50%,-100%)", color: "#e53935" }}>
            <MI name="place" size={40} />
          </div>
        </div>
        <button onClick={onClose} style={{ position: "absolute", left: 12, top: 12, width: 34, height: 34, borderRadius: 7, background: "#fff", display: "grid", placeItems: "center", boxShadow: "var(--shadow)" }} aria-label="Close">
          <X size={18} />
        </button>
        <button
          onClick={() => {
            const order: Job["workflow"][] = ["Pending", "On the way", "In progress", "Completed"];
            setField({ workflow: order[(order.indexOf(j.workflow) + 1) % order.length] });
          }}
          className="row gap6"
          style={{ position: "absolute", left: 54, top: 12, height: 34, padding: "0 12px", borderRadius: 7, background: "#fff", fontSize: 13.5, fontWeight: 500, boxShadow: "var(--shadow)" }}
        >
          <MI name="flag" size={16} /> {j.workflow}
        </button>
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`} target="_blank" rel="noreferrer" className="btn" style={{ position: "absolute", right: 54, top: 12, height: 34, background: "#1e88e5", color: "#fff", borderRadius: 7 }}>
          <Navigation size={14} fill="#fff" /> Navigate
        </a>
        <button onClick={kebab.open} style={{ position: "absolute", right: 12, top: 12, width: 34, height: 34, borderRadius: 7, background: "#fff", display: "grid", placeItems: "center", boxShadow: "var(--shadow)" }} aria-label="More">
          <MoreVertical size={18} />
        </button>
        <span className="row gap6" style={{ position: "absolute", left: 12, bottom: 14, height: 28, padding: "0 10px", borderRadius: 6, background: "rgba(15,18,24,.78)", color: "#fff", fontSize: 12, fontWeight: 600 }}>
          <MI name="place" size={14} style={{ color: "#e53935" }} /> {addr}
        </span>
      </div>
      <div style={{ flex: 1, overflow: "auto", padding: "16px 16px 10px", marginTop: -8, background: "#fff", borderRadius: "14px 14px 0 0", position: "relative" }}>
        <div className="row gap8">
          <span style={{ fontSize: 21, fontWeight: 700, color: "#2e3a4c" }}>{contactName(c)}</span>
          <button onClick={() => nav(`/crm/contacts/${c.id}`)} aria-label="Open contact" style={{ color: "#2e3a4c" }}>
            <ExternalLink size={16} />
          </button>
          <span className="chip chip-gray" style={{ border: "1px solid #d6dae1" }}>
            <MI name="work_outline" size={12} /> Job #{j.number} <ChevronRight size={11} />
          </span>
          <span className="grow" />
          {conflict && <StatusChip s="Conflict" />}
          <StatusChip s={status} />
        </div>
        {c.blacklisted && (
          <div className="small" style={{ background: "#fde3e1", color: "#a8261d", borderRadius: 6, padding: "6px 10px", marginTop: 8 }}>
            <b>Blacklisted customer.</b>
          </div>
        )}
        <div className="row gap6 small" style={{ marginTop: 10, color: "#2e3a4c", fontWeight: 500 }}>
          <MI name="calendar_today" outlined size={15} /> {dateLine}
          {series.length > 1 && (
            <span className="chip chip-blue" style={{ marginLeft: 6 }}>
              <MI name="repeat" size={12} /> Visit {series.findIndex((x) => x.id === j.id) + 1} of {series.length}
            </span>
          )}
        </div>
        {s && (
          <div className="row gap6 small" style={{ marginTop: 4, color: "#2e3a4c", fontWeight: 500 }}>
            <Clock size={14} /> {time12(j.start!)} - {time12(j.end ?? j.start!)}
          </div>
        )}
        <div className="row gap8" style={{ marginTop: 10 }}>
          <span className="small bold" style={{ color: "#2e3a4c" }}>
            Crew
          </span>
          {j.crew.length ? <CrewAvatars ids={j.crew} /> : <span className="small muted">Unassigned</span>}
          <span className="small muted ellipsis" style={{ maxWidth: 200 }}>
            {j.crew.map((m) => memberName(db, m)).join(", ")}
          </span>
          <span className="grow" />
          <button className="btn btn-outline btn-xs" onClick={assign.open}>
            <UserPlus size={13} /> Assign
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, margin: "12px 0 6px" }}>
          {[
            ["Call", <Phone size={17} key="c" />, () => (window.location.href = `tel:${c.phone.replace(/[^\d+]/g, "")}`)],
            ["Text", <MI name="chat_bubble_outline" size={18} key="t" />, () => (window.location.href = `sms:${c.phone.replace(/[^\d+]/g, "")}`)],
            ["On way", <Truck size={18} key="o" />, () => setSendTpl("onTheWay")],
            ["Attachments", <Paperclip size={17} key="a" />, () => setTab("Attachments")],
          ].map(([l, ic, fn]) => (
            <button key={l as string} onClick={fn as () => void} style={{ height: 54, borderRadius: 8, background: "#f1f3f6", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 12, color: "#2e3a4c" }}>
              {ic as React.ReactNode}
              {l as string}
            </button>
          ))}
        </div>
        {[
          ["phone_iphone", "Phone", c.phone, `tel:${c.phone}`],
          ["mail_outline", "Email", c.email, `mailto:${c.email}`],
          ["place", "Address", addr, `https://maps.google.com/?q=${encodeURIComponent(addr)}`],
        ].map(([ic, l, v, href]) => (
          <div key={l} className="row" style={{ minHeight: 34, borderBottom: "1px solid #eceef2", gap: 10, padding: "4px 0", alignItems: "flex-start" }}>
            <MI name={ic} size={18} style={{ marginTop: 3, color: "#2e3a4c" }} />
            <span style={{ width: 66, fontSize: 14, fontWeight: 600, color: "#2e3a4c", marginTop: 3 }}>{l}</span>
            <a className="grow" href={href} target={l === "Address" ? "_blank" : undefined} rel="noreferrer" style={{ color: "#1e88e5", fontSize: 14, marginTop: 3 }}>
              {v}
            </a>
          </div>
        ))}
        <button className="btn btn-gray btn-block" style={{ height: 38, margin: "10px 0 6px", fontWeight: 500, background: "#f1f3f6", border: 0 }} disabled={!j.start} onClick={() => setSendTpl("confirmation")}>
          <Send size={14} /> Send Appointment Confirmation
        </button>
        <div className="row" style={{ borderBottom: "1px solid #eceef2", marginBottom: 10 }}>
          {["Details", "Report", "Notes", "Attachments"].map((t) => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, height: 40, fontSize: 14, color: tab === t ? "#2e3a4c" : "#5b6270", fontWeight: tab === t ? 600 : 400, borderBottom: tab === t ? "2px solid #2e3a4c" : "2px solid transparent" }}>
              {t}
              {t === "Attachments" && (j.attachments?.length ?? 0) > 0 ? ` (${j.attachments!.length})` : ""}
            </button>
          ))}
        </div>
        {tab === "Details" && (
          <>
            <div style={{ border: "1px solid #e6e9ef", borderRadius: 8, background: "#f8f9fb", marginBottom: 12 }}>
              <div className="row" style={{ height: 44, padding: "0 12px" }}>
                <span className="grow" style={{ fontSize: 15, fontWeight: 600 }}>
                  Line Items
                </span>
                <span className="chip" style={{ background: "#fff", border: "1px solid #d6dae1", height: 24, fontWeight: 600 }}>
                  {j.items.length} items · {money(total)}
                </span>
              </div>
              <div style={{ background: "#fff", borderTop: "1px solid #eceef2", padding: "6px 12px 10px", borderRadius: "0 0 8px 8px" }}>
                <button className="row gap6" style={{ height: 30, fontSize: 13.5, fontWeight: 600 }} onClick={() => setItemsOpen(!itemsOpen)}>
                  <ChevronDown size={14} style={{ transform: itemsOpen ? undefined : "rotate(-90deg)" }} /> Services <span className="muted" style={{ fontWeight: 400 }}>{j.items.length} items</span>
                </button>
                {itemsOpen &&
                  j.items.map((i) => (
                    <div key={i.id} className="row" style={{ height: 28, fontSize: 14, fontWeight: 600, color: "#2e3a4c" }}>
                      <span className="grow">{i.name}</span>
                      <span>{money(lineTotal(i))}</span>
                    </div>
                  ))}
              </div>
            </div>
            {(j.timeEntries?.length ?? 0) > 0 && (
              <div className="row small" style={{ border: "1px solid #e6e9ef", borderRadius: 8, padding: "8px 12px", marginBottom: 12 }}>
                <MI name="timer" outlined size={16} />
                <span className="grow" style={{ marginLeft: 8 }}>
                  Time tracked · {j.timeEntries!.length} entr{j.timeEntries!.length === 1 ? "y" : "ies"}
                </span>
                <b>{hm(hoursOf(j))}</b>
              </div>
            )}
            <div style={{ border: "1px solid #e6e9ef", borderRadius: 8, marginBottom: 12, overflow: "hidden" }}>
              <div className="row" style={{ height: 40, padding: "0 12px", background: "#f8f9fb", borderBottom: "1px solid #eceef2" }}>
                <span className="grow" style={{ fontSize: 14, fontWeight: 600 }}>
                  Contacts on this job
                </span>
                <span className="count">{1 + (c.additional?.length ?? 0)}</span>
              </div>
              <div className="row" style={{ padding: "8px 12px" }}>
                <span className="grow">
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{contactPerson(c)}</div>
                  <div className="tiny muted">
                    {c.phone} · {c.email}
                  </div>
                </span>
                <span className="chip chip-gray" style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5 }}>
                  PRIMARY
                </span>
              </div>
              {(c.additional ?? []).map((p) => (
                <div key={p.id} className="row" style={{ padding: "8px 12px", borderTop: "1px solid #eceef2" }}>
                  <span className="grow">
                    <div style={{ fontSize: 14, fontWeight: 500 }}>{p.name}</div>
                    <div className="tiny muted">{[p.phone, p.email].filter(Boolean).join(" · ")}</div>
                  </span>
                  {p.role && <span className="chip chip-gray" style={{ fontSize: 10 }}>{p.role.toUpperCase()}</span>}
                </div>
              ))}
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Inspection Forms</div>
            <div style={{ border: "1px solid #e6e9ef", borderRadius: 8, background: "#f8f9fb", height: 76, display: "grid", placeItems: "center", color: "#8a9098", fontSize: 13 }}>
              <div style={{ textAlign: "center" }}>
                <MI name="article" outlined size={20} />
                <div>No inspection forms linked yet</div>
              </div>
            </div>
            <div className="row gap8" style={{ margin: "12px 0" }}>
              <button className="btn btn-outline grow" style={{ height: 38, fontWeight: 500 }} onClick={() => nav("/cam")}>
                <Plus size={15} /> Create New
              </button>
              <button className="btn btn-outline grow" style={{ height: 38, fontWeight: 500 }} onClick={() => nav("/cam")}>
                <Link2 size={15} /> Attach Existing
              </button>
            </div>
          </>
        )}
        {tab === "Report" && <textarea className="textarea" style={{ minHeight: 160 }} placeholder="Write a job report for the customer..." value={j.report} onChange={(ev) => setField({ report: ev.target.value })} />}
        {tab === "Notes" && (
          <>
            {c.addNoteToEvents && c.notes && (
              <div style={{ background: "#fdf6e7", border: "1px solid #f3dfb4", borderRadius: 8, padding: 10, fontSize: 13, marginBottom: 10, whiteSpace: "pre-wrap" }}>
                <b>Customer note:</b> {c.notes}
              </div>
            )}
            <textarea className="textarea" style={{ minHeight: 140 }} placeholder="Internal job notes..." value={j.notes} onChange={(ev) => setField({ notes: ev.target.value })} />
          </>
        )}
        {tab === "Attachments" && (
          <>
            {(j.attachments?.length ?? 0) === 0 ? (
              <Empty icon={<Paperclip size={20} />} title="No attachments yet" desc="Photos and files added to this job will appear here." />
            ) : (
              j.attachments!.map((f) => (
                <div key={f.id} className="row gap10" style={{ height: 42, borderBottom: "1px solid #eceef2", fontSize: 13 }}>
                  <MI name={f.type.startsWith("image/") ? "image" : f.type === "application/pdf" ? "picture_as_pdf" : "description"} outlined size={18} />
                  <button className="grow ellipsis link" style={{ textAlign: "left" }} onClick={() => openFile(f.id)}>
                    {f.name}
                  </button>
                  <span className="tiny muted">{fileSize(f.size)}</span>
                  <button
                    onClick={() => {
                      deleteFile(f.id);
                      setField({ attachments: j.attachments!.filter((x) => x.id !== f.id) });
                    }}
                    aria-label="Remove file"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
            <button className="btn btn-outline btn-block" style={{ marginTop: 12, height: 38 }} onClick={() => fileRef.current?.click()}>
              <Plus size={15} /> Add photos or files
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              hidden
              onChange={async (ev) => {
                const metas = await Promise.all([...(ev.target.files ?? [])].map(saveFile));
                update((d) => {
                  const x = d.jobs.find((y) => y.id === id)!;
                  x.attachments = [...(x.attachments ?? []), ...metas];
                });
                ev.target.value = "";
              }}
            />
          </>
        )}
      </div>
      <div className="row gap8" style={{ padding: 10, borderTop: "1px solid #eceef2", flex: "none" }}>
        <button
          onClick={() => {
            if (running) {
              stopTimer();
              toast("Time entry saved");
            } else setField({ timerStart: new Date().toISOString(), workflow: "In progress" });
          }}
          style={{ minWidth: 50, padding: "0 6px", height: 44, borderRadius: 7, background: running ? "#309e46" : "#c5e1a6", color: running ? "#fff" : "#1f3a1d", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700 }}
          title={running ? "Stop job timer" : "Start job timer"}
        >
          {running ? `${pad2(Math.floor(elapsed / 3600))}:${pad2(Math.floor((elapsed % 3600) / 60))}:${pad2(elapsed % 60)}` : <Timer size={20} />}
        </button>
        {j.done ? (
          <button className="btn btn-navy grow" style={{ height: 44, fontSize: 15 }} onClick={() => nav(`/crm/invoices/${createInvoiceFromJob(j.id)}/edit`)}>
            <ReceiptText size={17} /> {db.invoices.some((i) => i.jobId === j.id && invoiceBalance(i) === 0) ? "View Invoice" : "Create Invoice"}
          </button>
        ) : (
          <button
            className="btn btn-navy grow"
            style={{ height: 44, fontSize: 15 }}
            onClick={() => {
              if (running) stopTimer();
              setField({ done: true, workflow: "Completed" });
              toast(`Job #${j.number} completed`);
            }}
          >
            <Check size={18} strokeWidth={2.6} /> Complete Job
          </button>
        )}
      </div>
      <Menu anchor={kebab.anchor} onClose={kebab.close} align="right" items={jobMenu(j, db, nav, toast, () => {}, () => setSendTpl("onTheWay")).filter((x) => x.label !== "View")} width={205} />
      <AssignPopover anchor={assign.anchor} onClose={assign.close} value={j.crew} onChange={(ids) => setField({ crew: ids })} />
      {sendTpl && (
        <SendDialog
          template={sendTpl}
          contactId={c.id}
          channel="Text"
          vars={{ date: s ? `${DOW[s.getDay()]}, ${MON[s.getMonth()]} ${s.getDate()}` : "", time: j.start ? time12(j.start) : "" }}
          onSent={() => sendTpl === "onTheWay" && setField({ workflow: "On the way" })}
          onClose={() => setSendTpl(null)}
        />
      )}
    </Modal>
  );
}

/* ===================== Job / Event editor ===================== */

const toLocalInput = (iso?: string) => (iso ? iso.slice(0, 16) : "");
type Repeat = "none" | "weekly" | "biweekly" | "monthly" | "quarterly";
const shift = (iso: string, repeat: Repeat, k: number) => {
  const d = new Date(iso);
  if (repeat === "weekly") d.setDate(d.getDate() + 7 * k);
  if (repeat === "biweekly") d.setDate(d.getDate() + 14 * k);
  if (repeat === "monthly") d.setMonth(d.getMonth() + k);
  if (repeat === "quarterly") d.setMonth(d.getMonth() + 3 * k);
  return `${ymd(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

export function JobEditor() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const isEvent = sp.get("event") === "1";
  const existing = db.jobs.find((j) => j.id === id);
  const dateParam = sp.get("date") ?? todayISO();
  const hourParam = sp.get("hour");
  const h0 = hourParam ? pad2(Number(hourParam)) : "08";
  const h1 = hourParam ? pad2(Math.min(23, Number(hourParam) + (isEvent ? 1 : 8))) : isEvent ? "09" : "16";
  const [contactId, setContactId] = useState(existing?.contactId ?? sp.get("contact") ?? "");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [start, setStart] = useState(toLocalInput(existing?.start) || `${dateParam}T${h0}:00`);
  const [end, setEnd] = useState(toLocalInput(existing?.end) || `${dateParam}T${h1}:00`);
  const [later, setLater] = useState(existing?.scheduleLater ?? false);
  const [items, setItems] = useState<LineItem[]>(existing?.items ?? []);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [crew, setCrew] = useState<string[]>(existing?.crew ?? []);
  const [address, setAddress] = useState<Address | undefined>(existing?.serviceAddress);
  const [repeat, setRepeat] = useState<Repeat>("none");
  const [times, setTimes] = useState(4);
  const [svc, setSvc] = useState("");
  const c = db.contacts.find((x) => x.id === contactId);
  const addrOptions = c ? [{ id: "primary", ...c.address }, ...(c.extraAddresses ?? [])] : [];

  const save = () => {
    if (isEvent) {
      if (!title.trim()) return toast("Give the event a title");
      update((d) => {
        d.events.push({ id: "ev" + uid(), title, start: `${start}:00`, end: `${end}:00`, notes, contactId: contactId || undefined });
      });
      toast("Event created");
      return nav("/calendar");
    }
    if (!contactId) return toast("Choose a customer");
    if (!title.trim()) return toast("Give the job a title");
    if (existing) {
      update((d) => {
        Object.assign(d.jobs.find((x) => x.id === existing.id)!, { contactId, title, start: later ? undefined : `${start}:00`, end: later ? undefined : `${end}:00`, scheduleLater: later, items, notes, crew, serviceAddress: address });
      });
      toast("Job updated");
      return nav(`/crm/jobs?view=${existing.id}`);
    }
    const count = repeat === "none" || later ? 1 : Math.max(1, Math.min(52, times));
    const seriesId = count > 1 ? "ser-" + uid() : undefined;
    let firstId = "";
    for (let k = 0; k < count; k++) {
      const number = nextNumber("job");
      const jid = "j" + uid();
      if (!firstId) firstId = jid;
      update((d) => {
        d.jobs.push({ id: jid, number, contactId, title, start: later ? undefined : `${shift(start, repeat, k)}:00`, end: later ? undefined : `${shift(end, repeat, k)}:00`, scheduleLater: later, done: false, workflow: "Pending", items: items.map((i) => ({ ...i, id: uid() })), crew, notes, report: "", chemicals: "", createdAt: todayISO(), serviceAddress: address, seriesId });
      });
    }
    toast(count > 1 ? `${count} recurring visits created` : "Job created");
    nav(`/crm/jobs?view=${firstId}`);
  };

  const card: React.CSSProperties = { marginBottom: 16 };
  return (
    <div className="fs">
      <div className="fs-head">
        <button className="back" onClick={() => nav(-1)} aria-label="Back">
          <ChevronLeft size={24} />
        </button>
        <div className="fs-title">{isEvent ? "Create Event" : existing ? "Update Job" : "Create Job"}</div>
      </div>
      <div className="fs-body">
        <div style={{ width: 918, maxWidth: "calc(100% - 32px)", margin: "16px auto 110px" }}>
          {isEvent && db.settings.calendarTemplates.length > 0 && (
            <div className="row gap8" style={{ marginBottom: 12, flexWrap: "wrap" }}>
              <span className="small bold">Templates:</span>
              {db.settings.calendarTemplates.map((t) => (
                <button
                  key={t.id}
                  className="pill-chip"
                  onClick={() => {
                    setTitle(t.title);
                    setNotes(t.notes);
                    const s = new Date(start);
                    s.setMinutes(s.getMinutes() + t.minutes);
                    setEnd(`${ymd(s)}T${pad2(s.getHours())}:${pad2(s.getMinutes())}`);
                  }}
                >
                  {t.title} · {t.minutes} min
                </button>
              ))}
            </div>
          )}
          <div className="hcard" style={card}>
            <div className="hcard-head">
              <MI name="person_outline" size={20} />
              <span className="grow">{isEvent ? "Event Details" : "Customer Details"}</span>
              {!isEvent && (
                <button className="btn btn-navy btn-xs" style={{ height: 28, fontWeight: 700, fontSize: 13 }} onClick={() => nav("/crm/contacts/new")}>
                  + New Customer
                </button>
              )}
            </div>
            <div className="hcard-body" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
              {isEvent && <input className="input" placeholder="Event title" value={title} onChange={(e) => setTitle(e.target.value)} />}
              <div className="row gap10">
                <MI name="person" size={20} />
                <select
                  className="input"
                  value={contactId}
                  onChange={(e) => {
                    setContactId(e.target.value);
                    setAddress(undefined);
                  }}
                  style={{ background: "#f2f5fa", fontStyle: contactId ? undefined : "italic" }}
                >
                  <option value="">{isEvent ? "Link a customer (optional)" : "Select a customer"}</option>
                  {db.contacts.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.blacklisted ? "⚠ " : ""}
                      {contactName(x)}
                      {x.blacklisted ? " (blacklisted)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              {c?.blacklisted && (
                <div className="small" style={{ background: "#fde3e1", color: "#a8261d", borderRadius: 6, padding: "8px 10px" }}>
                  <b>{contactName(c)} is blacklisted.</b> Double-check before scheduling work.
                </div>
              )}
              {c && (
                <div className="small muted" style={{ paddingLeft: 30 }}>
                  {c.phone} · {c.email}
                </div>
              )}
              {!isEvent && c && addrOptions.length > 1 && (
                <label className="small bold" style={{ paddingLeft: 30 }}>
                  Job address
                  <select
                    className="input"
                    style={{ marginTop: 6 }}
                    value={address ? fullAddress(address) : "primary"}
                    onChange={(e) => {
                      const o = addrOptions.find((x) => (x.id === "primary" ? "primary" : fullAddress(x)) === e.target.value);
                      setAddress(!o || o.id === "primary" ? undefined : { street: o.street, city: o.city, state: o.state, zip: o.zip, country: o.country });
                    }}
                  >
                    {addrOptions.map((o) => (
                      <option key={o.id} value={o.id === "primary" ? "primary" : fullAddress(o)}>
                        {o.id === "primary" ? "Primary · " : ""}
                        {fullAddress(o)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!isEvent && c && addrOptions.length <= 1 && (
                <div style={{ paddingLeft: 30 }}>
                  <AerialCard label={c.type === "commercial" ? "Commercial" : "Residential"} icon={c.type === "commercial" ? "corporate_fare" : "home"} address={fullAddress(c.address)} />
                </div>
              )}
              {!isEvent && <input className="input" placeholder="Job title (e.g. Interior Repaint - Living Room)" value={title} onChange={(e) => setTitle(e.target.value)} />}
            </div>
          </div>
          <div className="hcard" style={card}>
            <div className="hcard-head">
              <MI name="calendar_today" outlined size={19} />
              <span className="grow">Schedule</span>
              {!isEvent && (
                <span className="row gap8 small" style={{ fontWeight: 500 }}>
                  Schedule Later <Toggle on={later} onChange={setLater} />
                </span>
              )}
            </div>
            <div className="hcard-body" style={{ padding: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, opacity: later ? 0.45 : 1 }}>
              <label className="small bold">
                Start
                <input type="datetime-local" className="input" style={{ marginTop: 6 }} disabled={later} value={start} onChange={(e) => setStart(e.target.value)} />
              </label>
              <label className="small bold">
                End
                <input type="datetime-local" className="input" style={{ marginTop: 6 }} disabled={later} value={end} onChange={(e) => setEnd(e.target.value)} />
              </label>
              {!isEvent && !existing && (
                <>
                  <label className="small bold">
                    Repeats
                    <select className="input" style={{ marginTop: 6 }} disabled={later} value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
                      <option value="none">Does not repeat</option>
                      <option value="weekly">Every week</option>
                      <option value="biweekly">Every 2 weeks</option>
                      <option value="monthly">Every month</option>
                      <option value="quarterly">Every 3 months</option>
                    </select>
                  </label>
                  <label className="small bold" style={{ opacity: repeat === "none" ? 0.45 : 1 }}>
                    Number of visits
                    <input className="input" type="number" min={2} max={52} style={{ marginTop: 6 }} disabled={repeat === "none" || later} value={times} onChange={(e) => setTimes(Number(e.target.value))} />
                  </label>
                </>
              )}
            </div>
          </div>
          {!isEvent && (
            <div className="hcard" style={card}>
              <div className="hcard-head">
                <MI name="groups" outlined size={19} />
                <span className="grow">Crew</span>
                <span className="small muted">{crew.length ? `${crew.length} assigned` : "Unassigned"}</span>
              </div>
              <div className="hcard-body" style={{ padding: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
                {db.team.map((m) => {
                  const on = crew.includes(m.id);
                  return (
                    <button key={m.id} onClick={() => setCrew(on ? crew.filter((x) => x !== m.id) : [...crew, m.id])} className="row gap8" style={{ height: 38, padding: "0 12px 0 6px", borderRadius: 19, border: `1.5px solid ${on ? m.color : "#d6dae1"}`, background: on ? m.color + "18" : "#fff", fontSize: 13.5, fontWeight: on ? 600 : 400 }}>
                      <span style={{ width: 26, height: 26, borderRadius: "50%", background: m.color, color: "#fff", fontSize: 10, fontWeight: 700, display: "grid", placeItems: "center" }}>{initials(m.name)}</span>
                      {m.name}
                      {on && <Check size={14} />}
                    </button>
                  );
                })}
                {db.crews.map((cr) => (
                  <button key={cr.id} className="pill-chip" style={{ height: 38, borderRadius: 19 }} onClick={() => setCrew([...new Set([...crew, ...cr.memberIds])])}>
                    <MI name="groups" size={16} /> &nbsp;Add {cr.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!isEvent && (
            <div className="hcard" style={card}>
              <div className="hcard-head">
                <MI name="handyman" outlined size={19} />
                <span className="grow">Line Items</span>
                <b style={{ fontSize: 14 }}>{money(items.reduce((s, i) => s + lineTotal(i), 0))}</b>
              </div>
              <div className="hcard-body" style={{ padding: 16 }}>
                {items.map((i, k) => (
                  <div key={i.id} className="row gap8" style={{ marginBottom: 8 }}>
                    <input className="input grow" value={i.name} onChange={(e) => setItems(items.map((x, n) => (n === k ? { ...x, name: e.target.value } : x)))} />
                    <input className="input" style={{ width: 120 }} type="number" value={i.flatRate || i.unitPrice * i.qty} onChange={(e) => setItems(items.map((x, n) => (n === k ? { ...x, flatRate: Number(e.target.value), unitPrice: 0, qty: 1 } : x)))} />
                    <button className="icon-btn" onClick={() => setItems(items.filter((_, n) => n !== k))} aria-label="Remove">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
                <div className="row gap8">
                  <select className="input grow" value={svc} onChange={(e) => setSvc(e.target.value)}>
                    <option value="">Add a service or package…</option>
                    <optgroup label="Packages">
                      {db.packages.map((p) => (
                        <option key={p.id} value={"pkg:" + p.id}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Services">
                      {db.services.map((s) => (
                        <option key={s.id}>{s.name}</option>
                      ))}
                    </optgroup>
                  </select>
                  <button
                    className="btn btn-navy"
                    style={{ height: 40 }}
                    onClick={() => {
                      if (svc.startsWith("pkg:")) {
                        const p = db.packages.find((x) => x.id === svc.slice(4));
                        if (p) setItems([...items, ...p.items.map((x) => ({ ...x, id: uid() }))]);
                      } else {
                        const s = db.services.find((x) => x.name === svc);
                        setItems([...items, { id: uid(), name: s?.name ?? "Custom item", unitPrice: 0, qty: 1, flatRate: s?.price ?? 0 }]);
                      }
                      setSvc("");
                    }}
                  >
                    <Plus size={15} /> Add
                  </button>
                </div>
              </div>
            </div>
          )}
          <div className="hcard" style={card}>
            <div className="hcard-head">
              <MI name="sticky_note_2" outlined size={19} />
              <span className="grow">Notes</span>
            </div>
            <div className="hcard-body" style={{ padding: 16 }}>
              <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes for the crew…" />
            </div>
          </div>
        </div>
      </div>
      <div style={{ position: "fixed", left: "50%", bottom: 16, transform: "translateX(-50%)", width: 420, maxWidth: "calc(100% - 32px)" }}>
        <button className="btn btn-navy btn-block btn-lg" style={{ boxShadow: "var(--shadow-md)" }} onClick={save}>
          {isEvent ? "Create Event" : existing ? "Save Job" : repeat !== "none" && !later ? `Create ${Math.max(1, Math.min(52, times))} Visits` : "Create Job"}
        </button>
      </div>
    </div>
  );
}
