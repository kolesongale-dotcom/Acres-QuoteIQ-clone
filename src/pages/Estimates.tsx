import { Check, ChevronDown, ChevronRight, CircleX, ExternalLink, History, Link2, Mail, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Empty, Menu, MI, Modal, ModalClose, SearchBox, SelectBox, usePopover, useToast } from "../components/ui";
import { SendDialog } from "../components/SendDialog";
import { acceptEstimate, contactName, contactPerson, docTotals, estimateTab, estimateTotal, lineTotal, siteAddress, todayISO, type EstimateTab } from "../lib/derive";
import { addInterval, fullAddress, mdy, money, moneyPlain, parseLocal, time12, uid } from "../lib/format";
import { getDB, nextNumber, update, useDB } from "../lib/store";
import type { Estimate, Interval, Invoice } from "../lib/types";
import { JobModal } from "./Jobs";

const TABS: EstimateTab[] = ["Draft", "Open", "Accepted", "Schedule", "Change Orders", "Declined", "Paid", "Archive"];
const ACCENT: Record<EstimateTab, string> = {
  Draft: "#374151",
  Open: "#e6a23c",
  Accepted: "#309e46",
  Schedule: "#197bd9",
  "Change Orders": "#9d26b3",
  Declined: "#da3230",
  Paid: "#309e46",
  Archive: "#9aa0a8",
};
const CHIP: Record<EstimateTab, [string, string, string]> = {
  Draft: ["#eeeff1", "#3b3f45", "edit"],
  Open: ["#faf2e4", "#c48a22", "schedule"],
  Accepted: ["#dcf3e2", "#2c8a45", "check_circle"],
  Schedule: ["#d9edfc", "#2f7fc1", "event"],
  "Change Orders": ["#f1e2f6", "#8a2aa0", "published_with_changes"],
  Declined: ["#fde3e1", "#d23b2f", "cancel"],
  Paid: ["#dbefe3", "#3f9a52", "paid"],
  Archive: ["#eeeff1", "#6b7076", "inventory_2"],
};

const RANGES = ["Last 30 Days", "Last 90 Days", "This Year", "All Time"];
const inRange = (iso: string, r: string) => {
  if (r === "All Time") return true;
  const d = parseLocal(iso);
  const now = new Date();
  if (r === "This Year") return d.getFullYear() === now.getFullYear();
  const days = r === "Last 30 Days" ? 30 : 90;
  return now.getTime() - d.getTime() <= days * 86400000;
};

export function invoiceFromDoc(e: Estimate, opts: { deposit?: boolean; subscription?: { interval: Interval; start: string } } = {}): string {
  const db = getDB();
  const t = docTotals(e);
  const number = nextNumber("invoice");
  const job = db.jobs.find((j) => j.id === e.jobId);
  const inv: Invoice = {
    id: "i" + uid(),
    number,
    jobId: e.jobId,
    contactId: e.contactId,
    date: todayISO(),
    created: todayISO(),
    dueDate: todayISO(),
    terms: "Due Upon Receipt",
    po: e.po,
    items: opts.deposit ? [{ id: uid(), name: `Deposit - ${job?.title ?? "Estimate #" + e.number}`, unitPrice: 0, qty: 1, flatRate: Math.round(t.deposit * 100) / 100 }] : e.items.map((i) => ({ ...i, id: uid() })),
    serviceAddress: e.serviceAddress,
    discount: opts.deposit ? { mode: "$", value: 0 } : e.discount,
    tax: opts.deposit ? { mode: "%", value: 0 } : e.tax,
    convenienceFee: e.convenienceFee,
    payments: [],
    tip: 0,
    sent: {},
    clientMessage: db.settings.invoiceDefaults.message,
    footer: e.footer,
    createdBy: e.createdBy,
    comments: [],
    log: [{ at: new Date().toISOString(), text: `${opts.deposit ? "Deposit invoice" : "Invoice"} created from Estimate #${e.number}` }],
  };
  if (opts.subscription) inv.subscription = { interval: opts.subscription.interval, nextDate: addInterval(opts.subscription.start, opts.subscription.interval), active: true };
  if (opts.subscription) inv.date = inv.created = inv.dueDate = opts.subscription.start;
  update((d) => {
    d.invoices.unshift(inv);
  });
  return inv.id;
}

export function ScheduleDialog({ estimate, onClose }: { estimate: Estimate; onClose: () => void }) {
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const [from, setFrom] = useState("08:00");
  const [to, setTo] = useState("16:00");
  return (
    <Modal onClose={onClose} width={400}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Schedule Job</div>
        <div className="small muted" style={{ marginBottom: 16 }}>
          Estimate #{estimate.number} · {contactName(getDB().contacts.find((c) => c.id === estimate.contactId))}
        </div>
        <label className="small bold">
          Date
          <input type="date" className="input" style={{ marginTop: 6, marginBottom: 12 }} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="row gap10">
          <label className="small bold grow">
            Start
            <input type="time" className="input" style={{ marginTop: 6 }} value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="small bold grow">
            End
            <input type="time" className="input" style={{ marginTop: 6 }} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <button
          className="btn btn-navy btn-block"
          style={{ height: 42, marginTop: 18 }}
          onClick={() => {
            update((d) => {
              const e = d.estimates.find((x) => x.id === estimate.id)!;
              if (e.status === "open" || e.status === "draft") acceptEstimate(d, e.id, "Accepted when scheduled");
              e.log.push({ at: new Date().toISOString(), text: `Scheduled for ${mdy(date)}` });
              const j = d.jobs.find((x) => x.id === e.jobId);
              if (j) {
                j.start = `${date}T${from}:00`;
                j.end = `${date}T${to}:00`;
                j.scheduleLater = false;
                if (!e.changeOrder) j.items = e.items.filter((i) => !i.section).map((i) => ({ ...i }));
              }
            });
            toast(`Scheduled ${mdy(date)} ${time12(`${date}T${from}:00`)}`);
            onClose();
          }}
        >
          Schedule
        </button>
      </div>
    </Modal>
  );
}

export function SubscriptionDialog({ estimate, onClose }: { estimate: Estimate; onClose: () => void }) {
  const nav = useNavigate();
  const toast = useToast();
  const [interval, setInterval] = useState<Interval>("Monthly");
  const [start, setStart] = useState(todayISO());
  return (
    <Modal onClose={onClose} width={420}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Convert to Subscription</div>
        <div className="small muted" style={{ marginBottom: 16 }}>
          Bill {money(estimateTotal(estimate))} on a schedule. A new invoice is created automatically each period.
        </div>
        <div className="row gap10">
          <label className="small bold grow">
            Repeats
            <select className="input" style={{ marginTop: 6 }} value={interval} onChange={(e) => setInterval(e.target.value as Interval)}>
              {["Weekly", "Monthly", "Quarterly", "Yearly"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label className="small bold grow">
            First invoice
            <input className="input" type="date" style={{ marginTop: 6 }} value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
        </div>
        <div className="small muted" style={{ marginTop: 10 }}>
          Next invoice after that: {mdy(addInterval(start, interval))}
        </div>
        <button
          className="btn btn-navy btn-block"
          style={{ height: 42, marginTop: 16 }}
          onClick={() => {
            const id = invoiceFromDoc(estimate, { subscription: { interval, start } });
            toast(`${interval} subscription created`);
            onClose();
            nav(`/crm/invoices/${id}/edit`);
          }}
        >
          Create Subscription
        </button>
      </div>
    </Modal>
  );
}

export function PricingModal({ e, onClose }: { e: Estimate; onClose: () => void }) {
  return (
    <Modal onClose={onClose} width={588}>
      <div style={{ padding: "24px 22px 26px" }}>
        <ModalClose onClose={onClose} style={{ top: 26, right: 26 }} />
        <span className="chip chip-blue" style={{ height: 26, border: "1px solid #b9d0e6", fontSize: 12.5 }}>
          <MI name="list_alt" outlined size={14} /> {e.kind}
        </span>
        <div style={{ fontSize: 18, fontWeight: 700, color: "#2e3a4c", marginTop: 14 }}>Full Pricing Breakdown</div>
        <div className="small" style={{ color: "#5b6270", marginBottom: 18 }}>
          EST #{e.number}
        </div>
        <div style={{ borderBottom: "1px solid #e7e9ed", marginBottom: 12 }}>
          <span style={{ display: "inline-block", padding: "0 0 10px", borderBottom: "2px solid #2e3a4c", fontWeight: 600, fontSize: 14 }}>Services</span>
        </div>
        {e.items.map((i) => (
          <div key={i.id} className="row gap12" style={{ border: "1px solid #e6e9ef", borderRadius: 8, padding: "12px 14px", marginBottom: 8 }}>
            <span style={{ width: 28, height: 28, borderRadius: "50%", background: "#fdeedd", color: "#e6a23c", display: "grid", placeItems: "center", alignSelf: "flex-start" }}>
              <MI name="schedule" size={17} />
            </span>
            <span className="grow">
              <div style={{ fontSize: 15, fontWeight: 600, color: "#2e3a4c" }}>{i.name}</div>
              <div className="small muted" style={{ marginTop: 4 }}>
                {i.flatRate > 0 ? "Flat rate" : `${i.qty.toLocaleString()} unit × ${moneyPlain(i.unitPrice)}`}
              </div>
            </span>
            <b style={{ fontSize: 15 }}>{money(lineTotal(i))}</b>
          </div>
        ))}
        {(() => {
          const t = docTotals(e);
          return (
            <div style={{ marginTop: 10, fontSize: 13.5 }}>
              {t.discount > 0 && (
                <div className="row" style={{ justifyContent: "space-between", height: 24 }}>
                  <span className="muted">Discount</span>-{money(t.discount)}
                </div>
              )}
              {t.tax > 0 && (
                <div className="row" style={{ justifyContent: "space-between", height: 24 }}>
                  <span className="muted">Tax</span>
                  {money(t.tax)}
                </div>
              )}
              <div className="row" style={{ justifyContent: "space-between", height: 28, fontWeight: 700 }}>
                <span>Total</span>
                {money(t.total)}
              </div>
              {t.deposit > 0 && (
                <div className="row" style={{ justifyContent: "space-between", height: 24 }}>
                  <span className="muted">Deposit required</span>
                  {money(t.deposit)}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </Modal>
  );
}

export function LogModal({ title, log, onClose }: { title: string; log: { at: string; text: string }[]; onClose: () => void }) {
  return (
    <Modal onClose={onClose} width={440}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 14 }}>{title}</div>
        {[...log].reverse().map((l, k) => (
          <div key={k} className="row gap10" style={{ alignItems: "flex-start", padding: "8px 0", borderBottom: "1px solid #eceef2" }}>
            <History size={15} style={{ marginTop: 2, color: "#8a9098" }} />
            <span className="grow" style={{ fontSize: 13.5 }}>
              {l.text}
            </span>
            <span className="tiny muted">
              {mdy(l.at)} {time12(l.at, true)}
            </span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function Estimates() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [sp] = useSearchParams();
  const [tab, setTab] = useState<EstimateTab>((sp.get("tab") as EstimateTab) || "Draft");
  const [q, setQ] = useState("");
  const [range, setRange] = useState("Last 90 Days");
  const [creator, setCreator] = useState("Creator");
  const [tag, setTag] = useState("Tags");
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [details, setDetails] = useState<Estimate | null>(null);
  const [logOf, setLogOf] = useState<Estimate | null>(null);
  const [schedule, setSchedule] = useState<Estimate | null>(null);
  const [jobView, setJobView] = useState<string | null>(null);
  const [commenting, setCommenting] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const kebab = usePopover();
  const invPop = usePopover();
  const [menuFor, setMenuFor] = useState<Estimate | null>(null);
  const [sendFor, setSendFor] = useState<Estimate | null>(null);
  const [invFor, setInvFor] = useState<Estimate | null>(null);
  const [subFor, setSubFor] = useState<Estimate | null>(null);

  const filtered = useMemo(
    () =>
      db.estimates.filter((e) => {
        if (!inRange(e.date, range)) return false;
        const c = db.contacts.find((x) => x.id === e.contactId);
        if (tag !== "Tags" && !c?.tags.includes(tag)) return false;
        if (creator !== "Creator" && e.createdBy !== creator) return false;
        if (q) {
          const hay = `${contactName(c)} ${contactPerson(c)} ${e.number} ${c ? fullAddress(c.address) : ""} ${c?.phone} ${e.po}`.toLowerCase();
          if (!hay.includes(q.toLowerCase())) return false;
        }
        return true;
      }),
    [db, q, range, tag, creator],
  );
  const byTab = (t: EstimateTab) => filtered.filter((e) => estimateTab(e, db) === t);
  const list = byTab(tab).sort((a, b) => b.date.localeCompare(a.date));
  const groups = list.reduce<Record<string, Estimate[]>>((acc, e) => ((acc[e.date] ||= []).push(e), acc), {});

  const setStatus = (id: string, status: Estimate["status"], text: string) =>
    update((d) => {
      const e = d.estimates.find((x) => x.id === id)!;
      e.status = status;
      e.log.push({ at: new Date().toISOString(), text });
    });

  const markPaid = (e: Estimate) => {
    const invId = invoiceFromDoc(e);
    update((d) => {
      const inv = d.invoices.find((i) => i.id === invId)!;
      inv.payments.push({ id: uid(), date: todayISO(), amount: docTotals(inv).total, method: "Other" });
      const est = d.estimates.find((x) => x.id === e.id)!;
      if (est.changeOrder && !est.applied) acceptEstimate(d, est.id, "Accepted (paid)");
      est.status = "paid";
      est.log.push({ at: new Date().toISOString(), text: `Marked paid · Invoice ${inv.number}` });
      const j = d.jobs.find((x) => x.id === e.jobId);
      if (j) j.done = true;
    });
    toast(`Estimate #${e.number} marked paid`);
  };

  const duplicate = (e: Estimate) => {
    const number = nextNumber("estimate");
    const jobNumber = nextNumber("job");
    const src = getDB().jobs.find((j) => j.id === e.jobId);
    const jid = "j" + uid();
    update((d) => {
      d.jobs.push({ ...(src ? structuredClone(src) : ({} as never)), id: jid, number: jobNumber, contactId: e.contactId, title: src?.title ?? "Estimate", start: undefined, end: undefined, scheduleLater: false, done: false, workflow: "Pending", items: e.items.map((i) => ({ ...i, id: uid() })), crew: src?.crew ?? [], notes: "", report: "", chemicals: "", createdAt: todayISO() });
      d.estimates.unshift({ ...structuredClone(e), id: "e" + uid(), number, jobId: jid, status: "draft", date: todayISO(), comments: [], log: [{ at: new Date().toISOString(), text: `Duplicated from Estimate #${e.number}` }] });
    });
    toast(`Duplicated as Estimate #${number}`);
    setTab("Draft");
  };

  const menuItems = (e: Estimate) => [
    { label: "Edit Estimate", icon: <Pencil size={17} fill="currentColor" />, onClick: () => nav(`/crm/estimates/${e.id}/edit`) },
    {
      label: "Mark As Accepted",
      sub: "Needs customer signature",
      icon: <MI name="check_circle" outlined size={19} />,
      disabled: e.status !== "open" && e.status !== "draft",
      onClick: () => confirm("Mark this estimate as accepted without a customer signature?") && update((d) => acceptEstimate(d, e.id, `Marked as accepted by ${d.user.firstName} ${d.user.lastName}`)),
    },
    {
      label: "Create Change Order",
      sub: "Add work to this accepted job",
      icon: <MI name="published_with_changes" size={19} />,
      disabled: e.changeOrder || !(e.status === "accepted" || e.status === "paid"),
      onClick: () => {
        const number = nextNumber("estimate");
        const id = "e" + uid();
        update((d) => {
          d.estimates.unshift({ ...structuredClone(e), id, number, status: "draft", changeOrder: true, parentId: e.id, applied: false, date: todayISO(), items: [], materials: [], deposit: { mode: "$", value: 0 }, proposal: undefined, comments: [], log: [{ at: new Date().toISOString(), text: `Change order created from Estimate #${e.number}` }] });
        });
        nav(`/crm/estimates/${id}/services`);
      },
    },
    { label: "Duplicate Estimate", icon: <MI name="content_copy" size={18} />, onClick: () => duplicate(e) },
    { label: "Assign to Job", icon: <MI name="work_outline" size={19} />, onClick: () => setJobView(e.jobId) },
    { label: "View PDF", icon: <MI name="picture_as_pdf" outlined size={19} />, onClick: () => nav(`/crm/estimates/${e.id}/preview`) },
    { sep: true },
    { label: "Send", icon: <Send size={17} fill="currentColor" />, onClick: () => setSendFor(e) },
    {
      label: "Copy Link",
      icon: <Link2 size={17} />,
      onClick: () => {
        navigator.clipboard?.writeText(`${location.origin}/crm/estimates/${e.id}/preview`);
        toast("Link copied");
      },
    },
    { label: "Activity Log", icon: <MI name="history" size={19} />, onClick: () => setLogOf(e) },
    { sep: true },
    { label: "Convert to Subscription", icon: <MI name="autorenew" size={19} />, onClick: () => setSubFor(e) },
    e.status === "archived"
      ? { label: "Unarchive Estimate", icon: <MI name="unarchive" outlined size={19} />, onClick: () => setStatus(e.id, "draft", "Unarchived") }
      : { label: "Archive Estimate", icon: <MI name="archive" outlined size={19} />, onClick: () => setStatus(e.id, "archived", "Archived") },
    { sep: true },
    {
      label: "Delete Estimate",
      danger: true,
      icon: <MI name="delete" size={20} />,
      onClick: () => confirm(`Delete Estimate #${e.number}?`) && update((d) => void (d.estimates = d.estimates.filter((x) => x.id !== e.id))),
    },
  ];

  const logSend = (e: Estimate, how: "Email" | "Text", to: string) =>
    update((d) => {
      const x = d.estimates.find((y) => y.id === e.id)!;
      if (x.status === "draft") x.status = "open";
      x.log.push({ at: new Date().toISOString(), text: `Sent by ${how.toLowerCase()} to ${to}` });
    });

  const openInvoice = (ev: React.MouseEvent, e: Estimate) => {
    if (docTotals(e).deposit > 0) {
      setInvFor(e);
      invPop.open(ev);
    } else nav(`/crm/invoices/${invoiceFromDoc(e)}/edit`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
      <div className="row gap12" style={{ padding: "12px 18px 10px", flexWrap: "wrap" }}>
        <SearchBox value={q} onChange={setQ} placeholder="Search name, #, address, phone or PO" style={{ flex: "1 1 360px", marginRight: 8 }} />
        <SelectBox value={tag} options={["Tags", ...new Set(db.contacts.flatMap((c) => c.tags))]} onChange={setTag} icon={<MI name="label" outlined size={16} />} style={{ height: 38, minWidth: 106 }} />
        <SelectBox value={creator} options={["Creator", ...new Set(db.estimates.map((e) => e.createdBy))]} onChange={setCreator} icon={<MI name="person_outline" size={16} />} style={{ height: 38, minWidth: 124 }} />
        <SelectBox value={range} options={RANGES} onChange={setRange} style={{ height: 38, width: 160 }} />
        <button
          className="btn btn-navy"
          style={{ height: 38, fontWeight: 700 }}
          onClick={() => {
            setSelecting(!selecting);
            setSel([]);
          }}
        >
          <MI name="checklist" size={18} /> {selecting ? "Cancel" : "Select"}
        </button>
        <button className="btn btn-navy" style={{ height: 38, fontWeight: 700 }} onClick={() => nav("/crm/estimates/new")}>
          <Plus size={17} /> Create Estimate
        </button>
      </div>
      <div className="tabs" style={{ padding: "0 4px", gap: 0, borderBottomColor: "#dfe2e7", overflowX: "auto" }}>
        {TABS.map((t) => {
          const items = byTab(t);
          return (
            <button key={t} className={`tab stack ${tab === t ? "active" : ""}`} style={{ color: tab === t ? "#1d2025" : "#2c3036", fontWeight: 500, padding: "8px 14px 7px" }} onClick={() => setTab(t)}>
              <span>
                {t} ({items.length})
              </span>
              <span className="amt">{money(items.reduce((s, e) => s + estimateTotal(e), 0))}</span>
            </button>
          );
        })}
      </div>
      {selecting && (
        <div className="row gap10" style={{ padding: "10px 18px", background: "#f7f8fa", borderBottom: "1px solid #eceef2" }}>
          <span className="small bold">{sel.length} selected</span>
          <button className="btn btn-outline btn-sm" onClick={() => setSel(list.map((e) => e.id))}>
            Select all
          </button>
          <span className="grow" />
          <button
            className="btn btn-outline btn-sm"
            disabled={!sel.length}
            onClick={() => {
              update((d) => d.estimates.forEach((e) => sel.includes(e.id) && (e.status = "archived")));
              setSel([]);
              toast("Archived");
            }}
          >
            <MI name="archive" outlined size={16} /> Archive
          </button>
          <button
            className="btn btn-danger btn-sm"
            disabled={!sel.length}
            onClick={() => {
              if (!confirm(`Delete ${sel.length} estimates?`)) return;
              update((d) => void (d.estimates = d.estimates.filter((e) => !sel.includes(e.id))));
              setSel([]);
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      )}
      {list.length === 0 && <Empty icon={<MI name="request_quote" outlined size={24} />} title={`No ${tab.toLowerCase()} estimates`} desc="Estimates in this status will show up here." style={{ padding: "80px 16px" }} />}
      {Object.entries(groups).map(([date, items]) => (
        <div key={date}>
          <div style={{ height: 42, display: "flex", alignItems: "center", padding: "0 16px", background: "linear-gradient(180deg,#f0f0f0,#f6f6f6)", fontSize: 15, fontWeight: 600, color: "#2c3036" }}>{mdy(date)}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(520px, 1fr))", gap: 10, padding: "10px 9px 18px" }}>
            {items.map((e) => {
              const c = db.contacts.find((x) => x.id === e.contactId)!;
              const j = db.jobs.find((x) => x.id === e.jobId);
              const t = estimateTab(e, db);
              const [cbg, cfg, cic] = CHIP[t];
              const isSel = sel.includes(e.id);
              return (
                <div
                  key={e.id}
                  onClick={() => selecting && setSel(isSel ? sel.filter((x) => x !== e.id) : [...sel, e.id])}
                  style={{ background: "#fff", borderRadius: 8, boxShadow: "0 1px 4px rgba(16,24,40,.12)", borderLeft: `4px solid ${ACCENT[t]}`, overflow: "hidden", outline: isSel ? "2px solid var(--navy)" : undefined, cursor: selecting ? "pointer" : undefined }}
                >
                  <div className="row gap8" style={{ height: 44, padding: "0 10px", background: "#f7f7f5" }}>
                    {selecting && <span className={`check ${isSel ? "on" : ""}`}>{isSel && <Check size={11} strokeWidth={3} />}</span>}
                    <button className="chip chip-blue" style={{ height: 22, border: "1px solid #b9d0e6" }} onClick={() => setDetails(e)}>
                      <MI name="list_alt" outlined size={12} /> View Details <ChevronDown size={11} />
                    </button>
                    {j && (
                      <button className="chip chip-blue" style={{ height: 22, border: "1px solid #b9d0e6" }} onClick={() => setJobView(j.id)}>
                        <MI name="work_outline" size={12} /> Job #{j.number} <ChevronRight size={11} />
                      </button>
                    )}
                    <span style={{ fontSize: 13.5, color: "#2c3036" }}>· {mdy(e.date)}</span>
                    <span className="grow" />
                    <button
                      data-kebab={e.id}
                      className="icon-btn sm"
                      style={{ width: 34, height: 34, boxShadow: "var(--shadow-sm)" }}
                      onClick={(ev) => {
                        setMenuFor(e);
                        kebab.open(ev);
                      }}
                      aria-label="Estimate actions"
                    >
                      <MI name="more_vert" size={20} />
                    </button>
                  </div>
                  <div className="row" style={{ padding: "8px 10px 6px", alignItems: "flex-start" }}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap6">
                        <span style={{ fontSize: 16.5, fontWeight: 700, color: "#2e3a4c" }}>{contactName(c)}</span>
                        <button onClick={() => nav(`/crm/contacts/${c.id}`)} style={{ color: "#2f6ea5" }} aria-label="Open contact">
                          <ExternalLink size={14} />
                        </button>
                      </div>
                      {c.company && <div style={{ fontSize: 12.5, color: "#3b3f45" }}>{contactPerson(c)}</div>}
                      {e.changeOrder && (
                        <div className="small" style={{ color: "#8a2aa0", fontWeight: 600, marginTop: 2 }}>
                          Change order for Estimate #{db.estimates.find((x) => x.id === e.parentId)?.number}
                          {e.applied ? " · added to job" : ""}
                        </div>
                      )}
                      <span className="chip chip-gray" style={{ margin: "6px 0 8px", height: 22 }}>
                        <span style={{ width: 15, height: 15, borderRadius: 3, background: "#d6d9df", fontSize: 7, display: "grid", placeItems: "center", fontWeight: 700 }}>KG</span>
                        Created by {e.createdBy}
                      </span>
                      <div style={{ fontSize: 13.5, lineHeight: "25px" }}>
                        <div className="row gap8">
                          <Mail size={12} color="#5b6270" />
                          <a className="link" href={`mailto:${c.email}`}>
                            {c.email}
                          </a>
                        </div>
                        <div className="row gap8">
                          <MI name="call" outlined size={13} style={{ color: "#5b6270" }} />
                          <a className="link" href={`tel:${c.phone}`}>
                            {c.phone}
                          </a>
                        </div>
                        <div className="row gap8" style={{ minWidth: 0 }}>
                          <MI name="place" outlined size={13} style={{ color: "#5b6270" }} />
                          <span className="link ellipsis">{fullAddress(siteAddress(e, c)!)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="row gap8">
                      <span className="chip" style={{ background: cbg, color: cfg, height: 24 }}>
                        <MI name={cic} outlined size={13} /> {t === "Schedule" ? "Accepted" : t === "Archive" ? "Archived" : t === "Change Orders" ? `Change Order · ${e.status[0].toUpperCase() + e.status.slice(1)}` : t}
                      </span>
                      <span style={{ fontSize: 18.5, fontWeight: 700, color: "#2e3a4c" }}>{moneyPlain(estimateTotal(e))}</span>
                    </div>
                  </div>
                  {e.comments.length > 0 && (
                    <div style={{ padding: "0 10px 6px" }}>
                      {e.comments.map((cm, k) => (
                        <div key={k} className="small" style={{ background: "#fffbe8", border: "1px solid #f3e3a8", borderRadius: 6, padding: "4px 8px", marginTop: 4 }}>
                          {cm}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="row" style={{ height: 34, padding: "0 10px", background: "#f7f7f5", fontSize: 13.5 }}>
                    {commenting === e.id ? (
                      <input
                        autoFocus
                        className="grow"
                        style={{ border: 0, background: "transparent", fontSize: 13.5 }}
                        placeholder="Write a comment and press Enter"
                        value={comment}
                        onChange={(ev) => setComment(ev.target.value)}
                        onBlur={() => setCommenting(null)}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter" && comment.trim()) {
                            update((d) => void d.estimates.find((x) => x.id === e.id)!.comments.push(comment.trim()));
                            setComment("");
                            setCommenting(null);
                          }
                        }}
                      />
                    ) : (
                      <button className="row gap6 grow" style={{ color: "#2c3036" }} onClick={() => setCommenting(e.id)}>
                        <MI name="add_box" outlined size={15} /> Add comment
                      </button>
                    )}
                    <button className="row gap4 link" style={{ fontSize: 13.5 }} onClick={() => setLogOf(e)}>
                      <History size={13} /> Log
                    </button>
                  </div>
                  <div className="row gap8" style={{ padding: 9 }}>
                    {(t === "Open" || t === "Accepted" || t === "Schedule") && (
                      <button className="btn btn-blue btn-xs" style={{ height: 29, fontSize: 14, fontWeight: 600 }} onClick={() => setSchedule(e)}>
                        <MI name="calendar_today" outlined size={15} /> Schedule
                      </button>
                    )}
                    {t !== "Archive" && (
                      <button className="btn btn-slate btn-xs" style={{ height: 29, fontSize: 14, fontWeight: 600 }} onClick={(ev) => openInvoice(ev, e)}>
                        <MI name="description" size={15} /> Invoice
                      </button>
                    )}
                    {(t === "Draft" || t === "Open") && (
                      <button className="btn btn-red btn-xs" style={{ height: 29, fontSize: 14, fontWeight: 600 }} onClick={() => setStatus(e.id, "declined", "Declined")}>
                        <CircleX size={15} /> Decline
                      </button>
                    )}
                    {t === "Declined" && (
                      <button className="btn btn-outline btn-xs" style={{ height: 29, fontSize: 14 }} onClick={() => setStatus(e.id, "open", "Reopened")}>
                        <MI name="undo" size={15} /> Reopen
                      </button>
                    )}
                    {t === "Archive" && (
                      <button className="btn btn-outline btn-xs" style={{ height: 29, fontSize: 14 }} onClick={() => setStatus(e.id, "draft", "Unarchived")}>
                        <MI name="unarchive" outlined size={15} /> Unarchive
                      </button>
                    )}
                    {t !== "Paid" && t !== "Declined" && t !== "Archive" && (
                      <button className="btn btn-green btn-xs" style={{ height: 29, fontSize: 14, fontWeight: 600 }} onClick={() => markPaid(e)}>
                        <Check size={15} strokeWidth={2.6} /> Mark paid
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <Menu anchor={kebab.anchor} onClose={kebab.close} items={menuFor ? menuItems(menuFor) : []} align="right" width={258} />
      <Menu
        anchor={invPop.anchor}
        onClose={invPop.close}
        width={270}
        items={
          invFor
            ? [
                { header: "CREATE INVOICE" },
                { label: `Invoice deposit · ${money(docTotals(invFor).deposit)}`, sub: "Bill the deposit now, the rest later", icon: <MI name="savings" outlined size={18} />, onClick: () => nav(`/crm/invoices/${invoiceFromDoc(invFor, { deposit: true })}/edit`) },
                { label: `Invoice full amount · ${money(docTotals(invFor).total)}`, sub: "Bill every service on the estimate", icon: <MI name="receipt_long" outlined size={18} />, onClick: () => nav(`/crm/invoices/${invoiceFromDoc(invFor)}/edit`) },
              ]
            : []
        }
      />
      {sendFor && (
        <SendDialog
          template="estimate"
          contactId={sendFor.contactId}
          vars={{ number: String(sendFor.number), total: money(estimateTotal(sendFor)), link: `${location.origin}/crm/estimates/${sendFor.id}/preview` }}
          onSent={(how, to) => logSend(sendFor, how, to)}
          onClose={() => setSendFor(null)}
        />
      )}
      {subFor && <SubscriptionDialog estimate={subFor} onClose={() => setSubFor(null)} />}
      {details && <PricingModal e={details} onClose={() => setDetails(null)} />}
      {logOf && <LogModal title={`Estimate #${logOf.number} · Activity`} log={logOf.log} onClose={() => setLogOf(null)} />}
      {schedule && <ScheduleDialog estimate={schedule} onClose={() => setSchedule(null)} />}
      {jobView && <JobModal id={jobView} onClose={() => setJobView(null)} />}
    </div>
  );
}
