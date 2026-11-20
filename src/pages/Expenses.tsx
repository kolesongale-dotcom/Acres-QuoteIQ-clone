import { Download, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Empty, Menu, MI, Modal, ModalClose, Pager, SearchBox, SelectBox, SortIcon, usePopover, useToast } from "../components/ui";
import { mdy, MON, money, parseLocal, uid } from "../lib/format";
import { todayISO } from "../lib/derive";
import { update, useDB } from "../lib/store";
import type { Expense } from "../lib/types";
import { download } from "./Contacts";

const RANGES = ["This Month", "Last 30 Days", "This Year (YTD)", "Last Year", "All Time"];
const inRange = (iso: string, r: string) => {
  const d = parseLocal(iso);
  const n = new Date();
  if (r === "All Time") return true;
  if (r === "This Month") return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
  if (r === "This Year (YTD)") return d.getFullYear() === n.getFullYear();
  if (r === "Last Year") return d.getFullYear() === n.getFullYear() - 1;
  return n.getTime() - d.getTime() <= 30 * 86400000;
};

function ExpenseForm({ initial, onClose }: { initial?: Expense; onClose: () => void }) {
  const db = useDB();
  const toast = useToast();
  const [x, setX] = useState<Expense>(initial ?? { id: "x" + uid(), type: db.expenseTypes[0], amount: 0, date: todayISO(), description: "", vendor: "" });
  const set = (p: Partial<Expense>) => setX({ ...x, ...p });
  return (
    <Modal onClose={onClose} width={460}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>{initial ? "Edit Expense" : "Create Expense"}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label className="small bold">
            Amount
            <input className="input" type="number" style={{ marginTop: 6 }} value={x.amount} onChange={(e) => set({ amount: Number(e.target.value) })} />
          </label>
          <label className="small bold">
            Date
            <input className="input" type="date" style={{ marginTop: 6 }} value={x.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label className="small bold">
            Type
            <select className="input" style={{ marginTop: 6 }} value={x.type} onChange={(e) => set({ type: e.target.value })}>
              {db.expenseTypes.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="small bold">
            Vendor
            <input className="input" style={{ marginTop: 6 }} value={x.vendor} onChange={(e) => set({ vendor: e.target.value })} />
          </label>
          <label className="small bold" style={{ gridColumn: "span 2" }}>
            Description
            <input className="input" style={{ marginTop: 6 }} value={x.description} onChange={(e) => set({ description: e.target.value })} />
          </label>
          <label className="small bold">
            Job (optional)
            <select className="input" style={{ marginTop: 6 }} value={x.jobId ?? ""} onChange={(e) => set({ jobId: e.target.value || undefined })}>
              <option value="">None</option>
              {db.jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  Job #{j.number} · {j.title}
                </option>
              ))}
            </select>
          </label>
          <label className="small bold">
            Repeats
            <select className="input" style={{ marginTop: 6 }} value={x.recurring ?? ""} onChange={(e) => set({ recurring: (e.target.value || undefined) as Expense["recurring"] })}>
              <option value="">Does not repeat</option>
              {["Weekly", "Monthly", "Quarterly", "Yearly"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        </div>
        <button
          className="btn btn-navy btn-block"
          style={{ height: 42, marginTop: 18 }}
          onClick={() => {
            update((d) => {
              const i = d.expenses.findIndex((e) => e.id === x.id);
              if (i >= 0) d.expenses[i] = x;
              else d.expenses.unshift(x);
            });
            toast(initial ? "Expense saved" : "Expense created");
            onClose();
          }}
        >
          {initial ? "Save Expense" : "Create Expense"}
        </button>
      </div>
    </Modal>
  );
}

export function Expenses() {
  const db = useDB();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [tab, setTab] = useState("All Expenses");
  const [q, setQ] = useState("");
  const [range, setRange] = useState("This Year (YTD)");
  const [type, setType] = useState("All Types");
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [editing, setEditing] = useState<Expense | null | "new">(sp.get("new") ? "new" : null);
  const rowPop = usePopover();
  const [row, setRow] = useState<Expense | null>(null);

  const rows = useMemo(
    () =>
      db.expenses
        .filter((x) => (tab !== "Recurring Expenses" || x.recurring) && inRange(x.date, range) && (type === "All Types" || x.type === type) && `${x.description} ${x.vendor} ${x.type}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.expenses, tab, range, type, q],
  );
  const total = rows.reduce((s, x) => s + x.amount, 0);
  const byType = db.expenseTypes.map((t) => ({ t, v: rows.filter((x) => x.type === t).reduce((s, x) => s + x.amount, 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const byMonth = Array.from({ length: 12 }, (_, m) => db.expenses.filter((x) => parseLocal(x.date).getMonth() === m && parseLocal(x.date).getFullYear() === new Date().getFullYear()).reduce((s, x) => s + x.amount, 0));

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="row" style={{ borderBottom: "1px solid #e7e9ed" }}>
        {["All Expenses", "Recurring Expenses", "Analytics"].map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex: 1, height: 46, fontSize: 15, color: tab === t ? "#1d2025" : "#5b6270", fontWeight: tab === t ? 500 : 400 }}>
            <span style={{ display: "inline-block", paddingBottom: 10, borderBottom: tab === t ? "3px solid #2e3a5c" : "3px solid transparent", marginTop: 12 }}>{t}</span>
          </button>
        ))}
      </div>
      <div className="row gap12" style={{ padding: "12px 16px 16px", flexWrap: "wrap" }}>
        <SearchBox value={q} onChange={setQ} placeholder={`Search ${db.expenses.length} expenses...`} style={{ flex: "1 1 320px", maxWidth: 642 }} />
        <SelectBox value={range} options={RANGES} onChange={setRange} style={{ width: 170 }} />
        <SelectBox value={type} options={["All Types", ...db.expenseTypes]} onChange={setType} gray style={{ width: 142, fontWeight: 600 }} />
        <span className="grow" />
        <button
          className="btn btn-outline"
          onClick={() => {
            setSelecting(!selecting);
            setSel([]);
          }}
        >
          <MI name="checklist" size={17} /> {selecting ? "Cancel" : "Select"}
        </button>
        {selecting && sel.length > 0 && (
          <button
            className="btn btn-danger"
            onClick={() => {
              update((d) => void (d.expenses = d.expenses.filter((x) => !sel.includes(x.id))));
              setSel([]);
              toast("Deleted");
            }}
          >
            <Trash2 size={14} /> Delete {sel.length}
          </button>
        )}
        <button className="btn btn-navy" onClick={() => download("expenses.csv", [["Date", "Type", "Vendor", "Description", "Amount"], ...rows.map((x) => [x.date, x.type, x.vendor, x.description, x.amount.toFixed(2)])].map((r) => r.map((v) => `"${v}"`).join(",")).join("\n"))}>
          <Download size={15} /> Export CSV
        </button>
        <button className="btn btn-navy" onClick={() => setEditing("new")}>
          <Plus size={16} /> Create Expense
        </button>
      </div>
      {tab === "Analytics" ? (
        <div style={{ padding: "0 16px 24px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div className="hcard">
            <div className="hcard-head">
              <MI name="bar_chart" size={20} /> Spending by Month
            </div>
            <div className="hcard-body" style={{ padding: 16 }}>
              {byMonth.map((v, m) => (
                <div key={m} className="row gap10" style={{ height: 24 }}>
                  <span className="small muted" style={{ width: 30 }}>
                    {MON[m]}
                  </span>
                  <div style={{ flex: 1, height: 10, background: "#eef0f4", borderRadius: 5, overflow: "hidden" }}>
                    <div style={{ width: `${(v / Math.max(1, ...byMonth)) * 100}%`, height: "100%", background: "var(--navy)" }} />
                  </div>
                  <span className="small" style={{ width: 80, textAlign: "right" }}>
                    {money(v)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="hcard">
            <div className="hcard-head">
              <MI name="pie_chart" outlined size={20} /> By Type · {money(total)}
            </div>
            <div className="hcard-body" style={{ padding: 16 }}>
              {byType.map((x) => (
                <div key={x.t} className="row gap10" style={{ height: 30, borderBottom: "1px solid #eceef2" }}>
                  <span className="grow">{x.t}</span>
                  <span className="small muted">{Math.round((x.v / total) * 100)}%</span>
                  <b style={{ width: 90, textAlign: "right" }}>{money(x.v)}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="tcard" style={{ flex: 1, marginBottom: 16, minHeight: 300 }}>
          <div className="tscroll">
            <table className="qt">
              <thead>
                <tr>
                  <th style={{ width: "18%" }}>
                    Type <SortIcon />
                  </th>
                  <th style={{ width: "13%" }}>
                    Amount <SortIcon />
                  </th>
                  <th style={{ width: "13%" }}>
                    Date <SortIcon />
                  </th>
                  <th style={{ width: "28%" }}>
                    Description <SortIcon />
                  </th>
                  <th style={{ textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.id} style={{ cursor: "pointer" }} onClick={() => (selecting ? setSel(sel.includes(x.id) ? sel.filter((s) => s !== x.id) : [...sel, x.id]) : setEditing(x))}>
                    <td>
                      <span className="row gap8">
                        {selecting && <input type="checkbox" readOnly checked={sel.includes(x.id)} />}
                        <span className="t-name">{x.type}</span>
                        {x.recurring && <span className="chip chip-blue">{x.recurring}</span>}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{money(x.amount)}</td>
                    <td>{mdy(x.date)}</td>
                    <td>
                      <div className="ellipsis" style={{ maxWidth: 360 }}>
                        {x.description}
                      </div>
                      <div className="t-sub">
                        {x.vendor}
                        {x.jobId && ` · Job #${db.jobs.find((j) => j.id === x.jobId)?.number}`}
                      </div>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <button
                        className="actions-btn"
                        onClick={(e) => {
                          setRow(x);
                          rowPop.open(e);
                        }}
                      >
                        Actions <MI name="expand_more" size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <Empty title="No expenses" desc="Create an expense to start tracking job costs." />}
          </div>
          <Pager total={rows.length} shown={Math.min(25, rows.length)} />
        </div>
      )}
      <Menu
        anchor={rowPop.anchor}
        onClose={rowPop.close}
        align="right"
        items={
          row
            ? [
                { label: "Edit", icon: <MI name="edit" size={17} />, onClick: () => setEditing(row) },
                { label: "Duplicate", icon: <MI name="content_copy" size={17} />, onClick: () => update((d) => void d.expenses.unshift({ ...row, id: "x" + uid(), date: todayISO() })) },
                { sep: true },
                { label: "Delete", danger: true, icon: <Trash2 size={15} />, onClick: () => update((d) => void (d.expenses = d.expenses.filter((e) => e.id !== row.id))) },
              ]
            : []
        }
      />
      {editing && (
        <ExpenseForm
          initial={editing === "new" ? undefined : editing}
          onClose={() => {
            setEditing(null);
            if (sp.get("new")) setSp({});
          }}
        />
      )}
    </div>
  );
}
