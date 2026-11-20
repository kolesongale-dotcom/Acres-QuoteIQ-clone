import { CalendarDays, ChevronDown, CircleCheck, Columns3, Download, Mail, MessageSquare, Plus, RefreshCw, Send, Tag, User } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SendDialog } from "../components/SendDialog";
import { Empty, Menu, MI, Modal, ModalClose, PagerNumbered, SearchBox, SortIcon, usePopover, useToast } from "../components/ui";
import { contactName, invoiceBalance, invoicePaid, invoiceStatus, invoiceTotal, todayISO } from "../lib/derive";
import { addInterval, mdy, money, parseLocal, uid } from "../lib/format";
import { getDB, nextNumber, update, useDB } from "../lib/store";
import type { Invoice } from "../lib/types";
import { download } from "./Contacts";
import { LogModal } from "./Estimates";
import { JobModal } from "./Jobs";

type Tab = "Pending" | "Subscriptions" | "Paid" | "Tips";
const RANGES = ["All Time", "Today", "Last 7 Days", "Last 30 Days", "This Month", "This Year"];
const inRange = (iso: string, r: string) => {
  const d = parseLocal(iso);
  const now = new Date();
  if (r === "All Time") return true;
  if (r === "Today") return iso === todayISO();
  if (r === "This Month") return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  if (r === "This Year") return d.getFullYear() === now.getFullYear();
  return now.getTime() - d.getTime() <= (r === "Last 7 Days" ? 7 : 30) * 86400000;
};

const statusChip = (s: string) => {
  const cls = s === "Paid" ? "chip-paid" : s === "Overdue" ? "chip-over" : s === "Partial" ? "chip-today" : "chip-up";
  return <span className={`chip ${cls}`}>{s}</span>;
};

export function duplicateInvoice(inv: Invoice) {
  const number = nextNumber("invoice");
  update((d) => {
    d.invoices.unshift({ ...structuredClone(inv), id: "i" + uid(), number, date: todayISO(), created: todayISO(), payments: [], tip: 0, sent: {}, log: [{ at: new Date().toISOString(), text: `Duplicated from invoice ${inv.number}` }] });
  });
  return number;
}

/** Splits an invoice's open balance into equal monthly installment invoices; the original keeps installment 1. */
function PaymentPlanDialog({ inv, onClose }: { inv: Invoice; onClose: () => void }) {
  const toast = useToast();
  const [count, setCount] = useState(3);
  const [start, setStart] = useState(todayISO());
  const balance = invoiceBalance(inv);
  const each = Math.floor((balance / count) * 100) / 100;
  const last = Math.round((balance - each * (count - 1)) * 100) / 100;
  return (
    <Modal onClose={onClose} width={420}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Create Payment Plan</div>
        <div className="small muted" style={{ marginBottom: 16 }}>
          Split the {money(balance)} balance on invoice {inv.number} into monthly installments.
        </div>
        <div className="row gap10">
          <label className="small bold grow">
            Installments
            <select className="input" style={{ marginTop: 6 }} value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[2, 3, 4, 6, 9, 12].map((n) => (
                <option key={n} value={n}>
                  {n} payments
                </option>
              ))}
            </select>
          </label>
          <label className="small bold grow">
            First due date
            <input className="input" type="date" style={{ marginTop: 6 }} value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
        </div>
        <div style={{ background: "#f2f5fa", borderRadius: 8, padding: 10, marginTop: 12 }}>
          {Array.from({ length: count }, (_, k) => (
            <div key={k} className="row small" style={{ height: 24 }}>
              <span className="grow">
                Installment {k + 1} · due {mdy(addInterval(start, "Monthly", k))}
              </span>
              <b>{money(k === count - 1 ? last : each)}</b>
            </div>
          ))}
        </div>
        <button
          className="btn btn-navy btn-block"
          style={{ height: 42, marginTop: 16 }}
          onClick={() => {
            update((d) => {
              const orig = d.invoices.find((x) => x.id === inv.id)!;
              const paid = invoicePaid(orig);
              const label = (k: number) => `Installment ${k + 1} of ${count} · invoice ${orig.number}`;
              for (let k = 1; k < count; k++) {
                const due = addInterval(start, "Monthly", k);
                d.invoices.unshift({ ...structuredClone(orig), id: "i" + uid(), number: d.counters.invoice++, date: due, created: todayISO(), dueDate: due, terms: "Due Upon Receipt", items: [{ id: uid(), name: label(k), unitPrice: 0, qty: 1, flatRate: k === count - 1 ? last : each }], discount: { mode: "$", value: 0 }, tax: { mode: "%", value: 0 }, convenienceFee: 0, payments: [], tip: 0, subscription: undefined, sent: {}, comments: [], log: [{ at: new Date().toISOString(), text: `Created by payment plan for invoice ${orig.number}` }] });
              }
              orig.items = [{ id: uid(), name: label(0), unitPrice: 0, qty: 1, flatRate: Math.round((each + paid) * 100) / 100 }];
              orig.discount = { mode: "$", value: 0 };
              orig.tax = { mode: "%", value: 0 };
              orig.convenienceFee = 0;
              orig.dueDate = start;
              orig.log.push({ at: new Date().toISOString(), text: `Split into a ${count}-payment plan` });
            });
            toast(`Payment plan created: ${count} installments`);
            onClose();
          }}
        >
          Create {count}-Payment Plan
        </button>
      </div>
    </Modal>
  );
}

export function Invoices() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("Pending");
  const [q, setQ] = useState("");
  const [range, setRange] = useState("All Time");
  const [leadType, setLeadType] = useState("Lead Type");
  const [sendFilter, setSendFilter] = useState<"" | "email" | "text">("");
  const [sel, setSel] = useState<string[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [logOf, setLogOf] = useState<Invoice | null>(null);
  const [jobView, setJobView] = useState<string | null>(null);
  const createPop = usePopover();
  const rangePop = usePopover();
  const leadPop = usePopover();
  const emailPop = usePopover();
  const textPop = usePopover();
  const colsPop = usePopover();
  const rowPop = usePopover();
  const [row, setRow] = useState<Invoice | null>(null);
  const [sendFor, setSendFor] = useState<{ inv: Invoice; tpl: "invoice" | "reminder" } | null>(null);
  const [planFor, setPlanFor] = useState<Invoice | null>(null);

  const base = useMemo(
    () =>
      db.invoices.filter((i) => {
        const c = db.contacts.find((x) => x.id === i.contactId);
        if (!inRange(i.date, range)) return false;
        if (leadType !== "Lead Type" && c?.leadSource !== leadType) return false;
        if (sendFilter === "email" && i.sent.email) return false;
        if (sendFilter === "text" && i.sent.text) return false;
        if (q && !`${contactName(c)} ${i.number} ${c?.address.street} ${c?.phone} ${i.po}`.toLowerCase().includes(q.toLowerCase())) return false;
        return true;
      }),
    [db, q, range, leadType, sendFilter],
  );
  const groups: Record<Tab, Invoice[]> = {
    Pending: base.filter((i) => !i.subscription && invoiceStatus(i) !== "Paid"),
    Subscriptions: base.filter((i) => !!i.subscription),
    Paid: base.filter((i) => !i.subscription && invoiceStatus(i) === "Paid"),
    Tips: base.filter((i) => i.tip > 0),
  };
  const rows = [...groups[tab]].sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number);
  const amount = (t: Tab) => groups[t].reduce((s, i) => s + (t === "Tips" ? i.tip : t === "Pending" ? invoiceBalance(i) : invoiceTotal(i)), 0);

  const cols = ["Customer", "Invoice #", "Job #", "Date", "Created", "Services", "Total", "Amount Paid", "Balance Remaining", "Status"];
  const show = (c: string) => !hidden.includes(c);

  const markPaid = (inv: Invoice) => {
    update((d) => {
      const i = d.invoices.find((x) => x.id === inv.id)!;
      const bal = invoiceBalance(i);
      if (bal > 0) i.payments.push({ id: uid(), date: todayISO(), amount: bal, method: "Other" });
      i.log.push({ at: new Date().toISOString(), text: "Marked as paid" });
    });
    toast(`Invoice ${inv.number} marked as paid`);
  };
  const sendInv = (ids: string[], how: "email" | "text") => {
    update((d) =>
      d.invoices.forEach((i) => {
        if (!ids.includes(i.id)) return;
        i.sent[how] = todayISO();
        i.log.push({ at: new Date().toISOString(), text: `Sent by ${how}` });
      }),
    );
    toast(`Sent ${ids.length} invoice${ids.length > 1 ? "s" : ""} by ${how}`);
    setSel([]);
  };

  const menuItems = (i: Invoice) => [
    { label: "Edit Invoice", icon: <MI name="edit" size={18} />, onClick: () => nav(`/crm/invoices/${i.id}/edit`) },
    { label: "Duplicate Invoice", icon: <MI name="content_copy" size={17} />, onClick: () => toast(`Duplicated as invoice ${duplicateInvoice(i)}`) },
    { label: "Create Payment Plan", icon: <MI name="calendar_month" outlined size={18} />, disabled: invoiceBalance(i) <= 0 || !!i.subscription, onClick: () => setPlanFor(i) },
    ...(i.subscription
      ? [
          {
            label: i.subscription.active === false ? "Resume Subscription" : "Pause Subscription",
            icon: <MI name={i.subscription.active === false ? "play_circle" : "pause_circle"} outlined size={18} />,
            onClick: () => {
              const paused = i.subscription!.active === false;
              update((d) => {
                const x = d.invoices.find((v) => v.id === i.id)!;
                x.subscription!.active = paused;
                x.log.push({ at: new Date().toISOString(), text: paused ? "Subscription resumed" : "Subscription paused" });
              });
              toast(paused ? "Subscription resumed" : "Subscription paused");
            },
          },
        ]
      : []),
    { label: "View PDF", icon: <MI name="picture_as_pdf" outlined size={18} />, onClick: () => nav(`/crm/invoices/${i.id}/preview`) },
    { sep: true },
    { label: "Send Reminder", icon: <MI name="alarm" size={18} style={{ color: "#f29b1d" }} />, disabled: invoiceBalance(i) <= 0, onClick: () => setSendFor({ inv: i, tpl: "reminder" }) },
    { label: "Mark as Paid", icon: <MI name="attach_money" size={18} style={{ color: "#309e46" }} />, onClick: () => markPaid(i), disabled: invoiceStatus(i) === "Paid" },
    { sep: true },
    { label: "Send", icon: <Send size={16} fill="currentColor" />, onClick: () => setSendFor({ inv: i, tpl: "invoice" }) },
    { label: "Activity Log", icon: <MI name="history" size={18} />, onClick: () => setLogOf(i) },
    {
      label: "Copy Link",
      icon: <MI name="link" size={18} />,
      onClick: () => {
        navigator.clipboard?.writeText(`${location.origin}/crm/invoices/${i.id}/preview`);
        toast("Link copied");
      },
    },
    { sep: true },
    { label: "Delete Invoice", danger: true, icon: <MI name="delete" size={19} />, onClick: () => confirm(`Delete invoice ${i.number}?`) && update((d) => void (d.invoices = d.invoices.filter((x) => x.id !== i.id))) },
  ];

  const exportCSV = () =>
    download(
      "invoices.csv",
      [["Invoice #", "Customer", "Date", "Due", "Total", "Paid", "Balance", "Status"], ...rows.map((i) => [String(i.number), contactName(db.contacts.find((c) => c.id === i.contactId)), i.date, i.dueDate, invoiceTotal(i).toFixed(2), invoicePaid(i).toFixed(2), invoiceBalance(i).toFixed(2), invoiceStatus(i)])]
        .map((r) => r.map((v) => `"${v}"`).join(","))
        .join("\n"),
    );

  const tabs: [Tab, React.ReactNode][] = [
    ["Pending", <MI name="pending_actions" outlined size={18} key="p" />],
    ["Subscriptions", <RefreshCw size={15} key="s" />],
    ["Paid", <CircleCheck size={16} key="d" />],
    ["Tips", <MI name="paid" outlined size={18} key="t" />],
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
      <div className="page-head" style={{ paddingTop: 20 }}>
        <div>
          <h1 className="page-title">Invoices</h1>
          <div className="page-sub">Manage your invoices and subscriptions</div>
        </div>
        <button className="btn btn-navy" style={{ height: 37 }} onClick={createPop.open}>
          <Plus size={16} /> Create <ChevronDown size={15} />
        </button>
      </div>
      <div className="tabs" style={{ margin: "0 0 0 24px", gap: 2, borderBottomColor: "#e7e9ed" }}>
        {tabs.map(([t, ic]) => (
          <button key={t} className={`tab ${tab === t ? "active" : ""}`} style={{ padding: "8px 22px 10px", alignItems: "flex-start" }} onClick={() => setTab(t)}>
            <span style={{ marginTop: 3 }}>{ic}</span>
            <span style={{ textAlign: "left" }}>
              <span className="row gap6">
                {t} <span className="count">{groups[t].length}</span>
              </span>
              <span style={{ display: "block", fontSize: 11.5, color: "#8a9098", fontWeight: 400 }}>{money(amount(t))}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="row gap12" style={{ padding: "12px 24px 0", flexWrap: "wrap" }}>
        <SearchBox value={q} onChange={setQ} placeholder="Search name, #, address, phone or PO" style={{ flex: "1 1 300px", maxWidth: 470 }} />
        <button className="select" style={{ width: 160 }} onClick={rangePop.open}>
          <span className="row gap8">
            <CalendarDays size={15} /> {range}
          </span>
          <ChevronDown size={16} />
        </button>
        <button className="select" style={{ width: 160 }} onClick={leadPop.open}>
          <span className="row gap8">
            <User size={14} color="#8a9098" /> {leadType}
          </span>
          <ChevronDown size={16} />
        </button>
        <button className="select" style={{ width: 200 }} onClick={() => toast("No tags on invoices yet")}>
          <span className="row gap8">
            <Tag size={14} color="#8a9098" /> Tags
          </span>
          <ChevronDown size={16} />
        </button>
        <span className="grow" />
        <button className="btn btn-outline" style={{ height: 38, fontWeight: 500 }} onClick={colsPop.open}>
          <Columns3 size={15} /> Edit
        </button>
        <button className="btn btn-outline" style={{ height: 38, fontWeight: 500 }} onClick={exportCSV}>
          <Download size={15} /> Export
        </button>
      </div>
      <div className="row gap10" style={{ padding: "12px 24px 12px" }}>
        <button className="btn btn-outline" style={{ height: 38, fontWeight: 500 }} onClick={() => setRange("Today")}>
          <CalendarDays size={15} /> Invoice Date
        </button>
        <button className="btn btn-outline" style={{ height: 38, fontWeight: 500, background: sendFilter === "email" ? "#eef2fb" : undefined }} onClick={emailPop.open}>
          <Mail size={15} /> Email <ChevronDown size={14} />
        </button>
        <button className="btn btn-outline" style={{ height: 38, fontWeight: 500, background: sendFilter === "text" ? "#eef2fb" : undefined }} onClick={textPop.open}>
          <MessageSquare size={15} /> Text <ChevronDown size={14} />
        </button>
        <span className="grow" />
        <button className="btn" disabled={!sel.length} style={{ height: 38, background: sel.length ? "var(--navy)" : "#b9c2d4", color: "#fff", opacity: 1 }} title="Filter by date or sent status to send" onClick={() => sendInv(sel, sendFilter || "email")}>
          <Send size={15} fill="#fff" /> Send{sel.length ? ` (${sel.length})` : ""}
        </button>
      </div>
      <div className="tcard" style={{ margin: "0 24px", background: "#f2f5fa", flex: 1, minHeight: 340 }}>
        <div className="tscroll">
          <table className="qt" style={{ minWidth: 1300 }}>
            <thead>
              <tr>
                <th style={{ width: 120 }}>Actions</th>
                {cols.filter(show).map((c) => (
                  <th key={c}>
                    {c} {!["Services", "Balance Remaining", "Status"].includes(c) && (c === "Date" ? <ChevronDown size={13} style={{ verticalAlign: -2, color: "#6b7076" }} /> : <SortIcon />)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const c = db.contacts.find((x) => x.id === i.contactId);
                const j = db.jobs.find((x) => x.id === i.jobId);
                const isSel = sel.includes(i.id);
                const st = invoiceStatus(i);
                return (
                  <tr key={i.id} style={{ background: isSel ? "#e6ecf7" : undefined }}>
                    <td style={{ height: 52 }}>
                      <span className="row gap8">
                        <input type="checkbox" checked={isSel} onChange={() => setSel(isSel ? sel.filter((x) => x !== i.id) : [...sel, i.id])} />
                        <button
                          data-inv={i.id}
                          className="actions-btn"
                          onClick={(e) => {
                            setRow(i);
                            rowPop.open(e);
                          }}
                        >
                          Actions <ChevronDown size={13} />
                        </button>
                      </span>
                    </td>
                    {show("Customer") && (
                      <td style={{ cursor: "pointer" }} onClick={() => nav(`/crm/invoices/${i.id}/edit`)}>
                        <div className="t-name">{contactName(c)}</div>
                        <div className="t-sub">{c?.email}</div>
                      </td>
                    )}
                    {show("Invoice #") && <td>{i.number}</td>}
                    {show("Job #") && (
                      <td>
                        {j ? (
                          <button className="chip chip-gray" style={{ border: "1px solid #c9ccd3", background: "#e8eaef" }} onClick={() => setJobView(j.id)}>
                            <MI name="work_outline" size={12} /> Job #{j.number} <MI name="chevron_right" size={12} />
                          </button>
                        ) : (
                          <span className="muted">-</span>
                        )}
                      </td>
                    )}
                    {show("Date") && <td>{mdy(i.date)}</td>}
                    {show("Created") && <td>{mdy(i.created)}</td>}
                    {show("Services") && (
                      <td className="ellipsis" style={{ maxWidth: 190 }} title={i.items.map((x) => x.name).join(", ")}>
                        {i.items.map((x) => x.name).join(", ")}
                      </td>
                    )}
                    {show("Total") && <td>{money(invoiceTotal(i))}</td>}
                    {show("Amount Paid") && <td className={invoicePaid(i) ? "" : "muted"}>{invoicePaid(i) ? money(invoicePaid(i)) : "-"}</td>}
                    {show("Balance Remaining") && <td style={{ fontWeight: 600 }}>{money(invoiceBalance(i))}</td>}
                    {show("Status") && (
                      <td>
                        {i.subscription ? i.subscription.active === false ? <span className="chip chip-up">Paused · {i.subscription.interval}</span> : <span className="chip chip-blue">{i.subscription.interval} · next {mdy(i.subscription.nextDate)}</span> : tab === "Tips" ? <span className="chip chip-paid">Tip {money(i.tip)}</span> : statusChip(st)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <Empty icon={<MI name="receipt_long" outlined size={24} />} title={`No ${tab.toLowerCase()} invoices`} desc="Adjust the filters or create an invoice." />}
        </div>
      </div>
      <PagerNumbered from={rows.length ? 1 : 0} to={rows.length} total={rows.length} />

      <Menu
        anchor={createPop.anchor}
        onClose={createPop.close}
        align="right"
        width={250}
        items={[
          { header: "CREATE" },
          { label: "Create Invoice", sub: "Bill a customer once", icon: <MI name="receipt_long" outlined size={18} />, onClick: () => nav("/crm/invoices/new") },
          {
            label: "Create Subscription",
            sub: "Recurring invoice on a schedule",
            icon: <RefreshCw size={16} />,
            onClick: () => {
              const c = getDB().contacts[0];
              const number = nextNumber("invoice");
              const id = "i" + uid();
              update((d) => {
                d.invoices.unshift({ id, number, contactId: c.id, date: todayISO(), created: todayISO(), dueDate: todayISO(), terms: "Due Upon Receipt", po: "", items: [{ id: uid(), name: "Recurring Service", unitPrice: 0, qty: 1, flatRate: 0 }], discount: { mode: "$", value: 0 }, tax: { mode: "%", value: 0 }, convenienceFee: 0, payments: [], tip: 0, subscription: { interval: "Monthly", nextDate: todayISO() }, sent: {}, clientMessage: "", footer: "", createdBy: "Kole Gale", comments: [], log: [] });
              });
              nav(`/crm/invoices/${id}/edit`);
            },
          },
        ]}
      />
      <Menu anchor={rangePop.anchor} onClose={rangePop.close} items={RANGES.map((r) => ({ label: r, onClick: () => setRange(r) }))} />
      <Menu anchor={leadPop.anchor} onClose={leadPop.close} items={["Lead Type", ...db.leadSources].map((r) => ({ label: r === "Lead Type" ? "All lead types" : r, onClick: () => setLeadType(r) }))} />
      <Menu
        anchor={emailPop.anchor}
        onClose={emailPop.close}
        items={[
          { label: "All invoices", onClick: () => setSendFilter("") },
          { label: "Not emailed yet", onClick: () => setSendFilter("email") },
        ]}
      />
      <Menu
        anchor={textPop.anchor}
        onClose={textPop.close}
        items={[
          { label: "All invoices", onClick: () => setSendFilter("") },
          { label: "Not texted yet", onClick: () => setSendFilter("text") },
        ]}
      />
      <Menu anchor={colsPop.anchor} onClose={colsPop.close} align="right" items={cols.map((c) => ({ label: c, right: show(c) ? <MI name="check" size={16} /> : undefined, onClick: () => setHidden(show(c) ? [...hidden, c] : hidden.filter((x) => x !== c)) }))} />
      <Menu anchor={rowPop.anchor} onClose={rowPop.close} items={row ? menuItems(row) : []} width={225} />
      {sendFor && (
        <SendDialog
          template={sendFor.tpl}
          contactId={sendFor.inv.contactId}
          vars={{ number: String(sendFor.inv.number), total: money(invoiceBalance(sendFor.inv)), link: `${location.origin}/crm/invoices/${sendFor.inv.id}/preview` }}
          onSent={(how, to) =>
            update((d) => {
              const x = d.invoices.find((y) => y.id === sendFor.inv.id)!;
              if (sendFor.tpl === "invoice") x.sent[how === "Email" ? "email" : "text"] = todayISO();
              x.log.push({ at: new Date().toISOString(), text: `${sendFor.tpl === "reminder" ? "Reminder" : "Invoice"} sent by ${how.toLowerCase()} to ${to}` });
            })
          }
          onClose={() => setSendFor(null)}
        />
      )}
      {planFor && <PaymentPlanDialog inv={planFor} onClose={() => setPlanFor(null)} />}
      {logOf && <LogModal title={`Invoice ${logOf.number} · Activity`} log={logOf.log} onClose={() => setLogOf(null)} />}
      {jobView && <JobModal id={jobView} onClose={() => setJobView(null)} />}
    </div>
  );
}
