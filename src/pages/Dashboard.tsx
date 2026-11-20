import { ArrowUp, Check, ChevronRight, Lock, Search, Sparkles, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CompanyLogo } from "../components/Shell";
import { Menu, MI, Modal, ModalClose, SelectBox, usePopover, useToast } from "../components/ui";
import { BRAND } from "../lib/brand";
import { contactName, contactPerson, docTotals, inRange, invoiceBalance, invoiceStatus, invoiceTotal, jobStatus, RANGE_KEYS, setupProgress, todayISO, type SetupStep } from "../lib/derive";
import { fullAddress, MON, mdy, money, moneyPlain, parseLocal, ymd } from "../lib/format";
import { hasFeature } from "../lib/plans";
import { update, useDB } from "../lib/store";

/* ===================== Setup guide ===================== */

const EXTERNAL_STEPS: Record<string, { title: string; body: string; cta: string }> = {
  llc: { title: "Register Your LLC", body: "Protect your personal assets by forming an LLC. Our partner handles the state filing for you in a few minutes.", cta: "Start my LLC" },
  insurance: { title: "Get Business Insurance", body: "Get a free general liability quote built for painting contractors. Most customers ask for a certificate of insurance before you start.", cta: "Get a free quote" },
  website: { title: "Get A Website", body: "Launch a professional website that sends leads straight into your inbox.", cta: "Build my website" },
};

export function SetupGuide() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const { steps, done, total, pct } = setupProgress(db);
  const [ext, setExt] = useState<SetupStep | null>(null);
  const allDone = done === total;

  const open = (s: SetupStep) => {
    if (EXTERNAL_STEPS[s.key]) return setExt(s);
    if (s.flag && s.to) {
      update((d) => {
        d.setup[s.flag!] = true;
      });
    }
    if (s.to) nav(s.to);
  };

  const card: React.CSSProperties = { background: "#fff", borderRadius: 10, boxShadow: "0 1px 4px rgba(16,24,40,.08), 0 0 0 1px rgba(16,24,40,.03)", padding: "20px 20px" };
  return (
    <div style={{ padding: "30px 40px 40px", display: "flex", flexDirection: "column", gap: 30 }}>
      <div style={card}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#2a343d", marginBottom: 13 }}>Let's Get Started!</div>
        <div style={{ fontSize: 13, color: "#393c41", marginBottom: 28 }}>Complete these steps to fully set up your {BRAND} account and start maximizing your business potential.</div>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 18 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: "#2a343d" }}>Your Progress</span>
          <span style={{ fontSize: 15, fontWeight: 600, color: "#f5b866" }}>{pct}%</span>
        </div>
        <div style={{ height: 9, borderRadius: 5, background: "#f1f4fa", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: "var(--progress)", borderRadius: 5, transition: "width .3s" }} />
        </div>
        <div style={{ fontSize: 13, color: "#393c41", marginTop: 12 }}>
          {done} out of {total} required steps completed
        </div>
      </div>

      <div style={{ ...card, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 700, color: "#2a343d", marginBottom: 9 }}>Need Help?</div>
          <div style={{ fontSize: 13, color: "#393c41" }}>Schedule a walkthrough with our team here.</div>
        </div>
        <button className="btn btn-navy" style={{ height: 42, padding: "0 12px", fontSize: 13, fontWeight: 700 }} onClick={() => toast("Walkthrough request sent")}>
          Schedule Now
        </button>
      </div>

      <div style={card}>
        <div style={{ fontSize: 17, fontWeight: 700, color: "#2a343d" }}>Setup Checklist</div>
        <div style={{ fontSize: 13, color: "#393c41", margin: "2px 0 16px" }}>Tap on each step to complete it.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {steps.map((s) => (
            <div
              key={s.key}
              onClick={() => !s.done && open(s)}
              className="row"
              style={{
                height: 59,
                padding: "0 9px 0 17px",
                border: "1px solid #eceef2",
                borderRadius: 6,
                background: s.done ? "#f8f9fc" : "#fff",
                gap: 12,
                cursor: s.done ? "default" : "pointer",
              }}
            >
              <MI name={s.icon} outlined size={19} style={{ color: "#3b4250" }} />
              <span className="grow" style={{ fontSize: 14, color: s.done ? "#303749" : "#393c41", fontWeight: s.done ? 600 : 400, textDecoration: s.done ? "line-through" : undefined }}>
                {s.label}
              </span>
              {s.done ? (
                <span className="btn" style={{ height: 35, padding: "0 12px", background: "#c5e1a6", color: "#21381e", fontWeight: 700, fontSize: 13, borderRadius: 6 }}>
                  <Check size={15} strokeWidth={2.4} /> Done
                </span>
              ) : (
                <button className="btn btn-navy" style={{ height: 35, padding: "0 21px", fontWeight: 700, fontSize: 13, borderRadius: 6 }}>
                  Setup
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div style={card}>
        <div style={{ fontSize: 17, fontWeight: 700, color: "#2a343d", marginBottom: 10 }}>Complete Setup</div>
        <div style={{ fontSize: 13, color: "#393c41", marginBottom: 16 }}>Once you're done with the setup, mark it as complete. This will hide this guide from your dashboard.</div>
        <button
          className="btn btn-block"
          disabled={!allDone}
          style={{ height: 44, background: allDone ? "var(--navy)" : "#f1f4f9", color: allDone ? "#fff" : "#1d2025", border: "1px solid #e6e9ef", fontWeight: 700, fontSize: 13, opacity: 1 }}
          onClick={() => {
            update((d) => {
              d.setup.dismissed = true;
            });
            nav("/dashboard");
          }}
        >
          {allDone ? "Mark Setup Complete" : "Complete More Tasks First"}
        </button>
      </div>

      {ext && (
        <Modal onClose={() => setExt(null)} width={430}>
          <div style={{ padding: 24 }}>
            <ModalClose onClose={() => setExt(null)} />
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 10 }}>{EXTERNAL_STEPS[ext.key].title}</div>
            <div style={{ fontSize: 13.5, color: "#4b5058", lineHeight: 1.5, marginBottom: 20 }}>{EXTERNAL_STEPS[ext.key].body}</div>
            <div className="row gap10">
              <button className="btn btn-outline grow" onClick={() => setExt(null)}>
                Not now
              </button>
              <button
                className="btn btn-navy grow"
                onClick={() => {
                  update((d) => {
                    d.setup[ext.flag!] = true;
                  });
                  setExt(null);
                  if (ext.to) nav(ext.to);
                }}
              >
                {EXTERNAL_STEPS[ext.key].cta}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ===================== Dashboard ===================== */

const GREETINGS = ["Let's make some money", "Welcome back", "Look who's here"];
const ASKS = ["Show my revenue this quarter", "Compare expenses vs last year", "Profit and loss this year", "Which estimates need follow-up?"];

function Locked({ on }: { on: boolean }) {
  if (!on) return null;
  return (
    <>
      <div className="adv-lock" />
      <span className="adv-pill">
        <Lock size={12} strokeWidth={2.6} /> Advanced
      </span>
    </>
  );
}

function WCard({ icon, title, right, children, style, bodyStyle, locked }: { icon: string; title: string; right?: React.ReactNode; children: React.ReactNode; style?: React.CSSProperties; bodyStyle?: React.CSSProperties; locked?: boolean }) {
  return (
    <div className="hcard" style={{ display: "flex", flexDirection: "column", ...style }}>
      <div className="hcard-head" style={{ height: 44 }}>
        <MI name={icon} outlined size={20} />
        <span className="grow ellipsis" style={{ fontSize: 15.5 }}>
          {title}
        </span>
        {right}
      </div>
      <div className="hcard-body" style={{ flex: 1, position: "relative", overflow: "hidden", ...bodyStyle }}>
        <div style={locked ? { filter: "blur(5px)", pointerEvents: "none", height: "100%" } : { height: "100%" }}>{children}</div>
        <Locked on={!!locked} />
      </div>
    </div>
  );
}

const Range = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <SelectBox value={value} options={RANGE_KEYS} onChange={onChange} style={{ height: 30, fontSize: 12.5, padding: "0 10px", borderRadius: 6 }} />
);

/** Bars for a revenue chart: one per day for short ranges, one per month for long ones. */
function revenueBars(payments: { date: string; amount: number }[], range: string) {
  const now = new Date();
  const dayBars = (from: Date, n: number) =>
    Array.from({ length: n }, (_, k) => {
      const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + k);
      const key = ymd(d);
      return { label: `${MON[d.getMonth()]} ${d.getDate()}`, v: payments.filter((p) => p.date === key).reduce((s, p) => s + p.amount, 0) };
    });
  if (range === "Last 7 Days") return dayBars(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6), 7);
  if (range === "Last 30 Days") return dayBars(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29), 30);
  if (range === "This Month") return dayBars(new Date(now.getFullYear(), now.getMonth(), 1), now.getDate());
  if (range === "Last Month") {
    const f = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return dayBars(f, new Date(now.getFullYear(), now.getMonth(), 0).getDate());
  }
  const y = range === "Last Year" ? now.getFullYear() - 1 : now.getFullYear();
  return Array.from({ length: 12 }, (_, m) => ({ label: MON[m], v: payments.filter((p) => (range === "All Time" || parseLocal(p.date).getFullYear() === y) && parseLocal(p.date).getMonth() === m).reduce((s, p) => s + p.amount, 0) }));
}

function Donut({ parts, size = 120 }: { parts: { v: number; c: string }[]; size?: number }) {
  const total = parts.reduce((s, p) => s + p.v, 0) || 1;
  let acc = 0;
  const stops = parts.map((p) => {
    const a = (acc / total) * 360;
    acc += p.v;
    return `${p.c} ${a}deg ${(acc / total) * 360}deg`;
  });
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: `conic-gradient(${stops.join(",")})`, display: "grid", placeItems: "center" }}>
      <div style={{ width: size * 0.62, height: size * 0.62, borderRadius: "50%", background: "#fff" }} />
    </div>
  );
}

const PALETTE = ["#1a2c55", "#f5a524", "#3a82fa", "#309e46", "#9d26b3", "#da3230", "#119b8a", "#8a9098"];

export function Dashboard() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const progress = setupProgress(db);
  const locked = !hasFeature(db.plan.name, "advancedDashboard");
  const [ask, setAsk] = useState("");
  const [askIdx, setAskIdx] = useState(0);
  const [greet] = useState(() => GREETINGS[Math.floor(Math.random() * GREETINGS.length)]);
  const [sort, setSort] = useState<"Oldest" | "Newest" | "Price">("Oldest");
  const [q, setQ] = useState("");
  const [askOpen, setAskOpen] = useState<string | null>(null);
  const menu = usePopover();
  const [menuInv, setMenuInv] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setAskIdx((i) => (i + 1) % ASKS.length), 3500);
    return () => window.clearInterval(t);
  }, []);

  const [rSales, setRSales] = useState("This Year (YTD)");
  const [rRev, setRRev] = useState("Last 30 Days");
  const [rPL, setRPL] = useState("This Month");
  const [rExp, setRExp] = useState("This Year (YTD)");
  const [rType, setRType] = useState("Last 30 Days");
  const [rSvc, setRSvc] = useState("Last 30 Days");
  const [rLeads, setRLeads] = useState("Last 30 Days");
  const [rHub, setRHub] = useState("Last 30 Days");

  const year = new Date().getFullYear();
  const payments = db.invoices.flatMap((i) => i.payments.map((p) => ({ ...p, invoice: i })));
  const sumPay = (r: string) => payments.filter((p) => inRange(p.date, r)).reduce((s, p) => s + p.amount, 0);
  const ytdSales = sumPay(rSales);
  const lastYear = rSales.startsWith("This Year") ? payments.filter((p) => parseLocal(p.date).getFullYear() === year - 1).reduce((s, p) => s + p.amount, 0) : 0;
  const unpaid = db.invoices.filter((i) => !i.subscription && invoiceStatus(i) !== "Paid");
  const unpaidSorted = useMemo(() => {
    const list = unpaid.filter((i) => {
      const c = db.contacts.find((x) => x.id === i.contactId);
      return !q || contactName(c).toLowerCase().includes(q.toLowerCase()) || String(i.number).includes(q);
    });
    if (sort === "Oldest") list.sort((a, b) => a.date.localeCompare(b.date));
    if (sort === "Newest") list.sort((a, b) => b.date.localeCompare(a.date));
    if (sort === "Price") list.sort((a, b) => invoiceBalance(b) - invoiceBalance(a));
    return list;
  }, [unpaid, sort, q, db.contacts]);
  const totalUnpaid = unpaid.reduce((s, i) => s + invoiceBalance(i), 0);

  const estimatesSent = db.estimates.filter((e) => e.status !== "draft" && e.status !== "archived");
  const won = db.estimates.filter((e) => e.status === "accepted" || e.status === "paid");
  const closeRatio = estimatesSent.length ? (won.length / estimatesSent.length) * 100 : 0;
  const paidInvoices = db.invoices.filter((i) => invoiceStatus(i) === "Paid" && !i.subscription);
  const avgTicket = paidInvoices.length ? paidInvoices.reduce((s, i) => s + invoiceTotal(i), 0) / paidInvoices.length : 0;
  const expIn = (r: string) => db.expenses.filter((x) => inRange(x.date, r));
  const expYear = rExp === "Last Year" ? year - 1 : year;
  const expensesYTD = expIn(rExp);
  const expTotal = expensesYTD.reduce((s, x) => s + x.amount, 0);
  const byMonth = Array.from({ length: 12 }, (_, m) => expensesYTD.filter((x) => parseLocal(x.date).getMonth() === m && (rExp === "All Time" || parseLocal(x.date).getFullYear() === expYear)).reduce((s, x) => s + x.amount, 0));
  const expByType = db.expenseTypes.map((t) => ({ t, v: expIn(rType).filter((x) => x.type === t).reduce((s, x) => s + x.amount, 0) })).filter((x) => x.v > 0);
  const revBars = revenueBars(payments, rRev);
  const revTotal = revBars.reduce((s, b) => s + b.v, 0);
  const salesBySvc = (() => {
    const m = new Map<string, number>();
    db.jobs.filter((j) => j.done && j.start && inRange(j.start, rSvc)).forEach((j) => j.items.forEach((i) => m.set(i.name, (m.get(i.name) ?? 0) + (i.flatRate || i.unitPrice * i.qty))));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  })();
  const leadCounts = db.leadSources.map((s) => ({ s, n: db.contacts.filter((c) => c.leadSource === s && inRange(c.createdAt, rLeads)).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const totalLeads = leadCounts.reduce((s, x) => s + x.n, 0);
  const todaysJobs = db.jobs.filter((j) => jobStatus(j, db) === "Today");
  const gross = sumPay(rPL);
  const plExpenses = expIn(rPL).reduce((s, x) => s + x.amount, 0);

  const menuItems = (id: string) => {
    const inv = db.invoices.find((i) => i.id === id)!;
    return [
      { label: "Edit Invoice", icon: <MI name="edit" size={18} />, onClick: () => nav(`/crm/invoices/${id}/edit`) },
      { label: "View PDF", icon: <MI name="picture_as_pdf" outlined size={18} />, onClick: () => nav(`/crm/invoices/${id}/preview`) },
      { label: "Mark as Paid", icon: <MI name="attach_money" size={18} style={{ color: "#309e46" }} />, onClick: () => markPaid(inv.id) },
    ];
  };
  const markPaid = (id: string) => {
    update((d) => {
      const i = d.invoices.find((x) => x.id === id)!;
      const bal = invoiceBalance(i);
      if (bal > 0) i.payments.push({ id: `p${Date.now()}`, date: todayISO(), amount: bal, method: "Other" });
      i.log.push({ at: new Date().toISOString(), text: "Marked as paid" });
    });
    toast("Invoice marked as paid");
  };

  if (progress.done < progress.total && !db.setup.dismissed) return <SetupGuide />;

  const chips = [
    { label: "Revenue", icon: "trending_up" },
    { label: "Expenses", icon: "pie_chart_outline" },
    { label: "Sales funnel", icon: "filter_alt" },
    { label: "Profit & loss", icon: "account_balance" },
    { label: "Top customers", icon: "groups" },
  ];

  return (
    <div style={{ background: "#fff", minHeight: "100%" }}>
      <div
        style={{
          height: 128,
          padding: "16px 24px",
          background:
            "radial-gradient(1px 1px at 12% 30%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 34% 18%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 58% 40%, #ffffffcc 50%, transparent 51%), radial-gradient(1px 1px at 72% 22%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 86% 48%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 46% 62%, #ffffffaa 50%, transparent 51%), radial-gradient(1.2px 1.2px at 22% 70%, #ffffffaa 50%, transparent 51%), radial-gradient(60% 60% at 92% 120%, #ffffff 0%, #ffffff00 70%), linear-gradient(180deg, #1c2650 0%, #2f3b6b 55%, #8a91b4 88%, #ffffff 100%)",
          color: "#fff",
          position: "relative",
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.3 }}>
          {greet}, {db.user.firstName}
          {greet === "Look who's here" ? "!" : ""}
        </div>
        <div style={{ fontSize: 16, opacity: 0.85, marginTop: 2 }}>Here are the latest insights from your company</div>
        <div className="row gap8" style={{ position: "absolute", right: 22, top: 22 }}>
          <MI name="nightlight" size={30} style={{ color: "#f8d36a", transform: "rotate(-20deg)" }} />
          <span style={{ fontSize: 36, fontWeight: 700 }}>49°</span>
          <MI name="expand_more" size={20} />
          <button onClick={() => nav("/settings/company-profile")} style={{ color: "#fff", marginLeft: 10 }} aria-label="Company settings">
            <MI name="settings" size={28} />
          </button>
        </div>
      </div>
      <div style={{ padding: "0 15px", marginTop: -40, position: "relative" }}>
        <form
          className="row gap10"
          style={{ height: 56, background: "#fff", border: "1px solid #e3e6eb", borderRadius: 12, padding: "0 8px 0 10px", boxShadow: "var(--shadow)" }}
          onSubmit={(e) => {
            e.preventDefault();
            setAskOpen(ask || ASKS[askIdx]);
          }}
        >
          <span style={{ width: 38, height: 38, borderRadius: 9, background: "#fdeee0", display: "grid", placeItems: "center" }}>
            <Sparkles size={18} color="#1f2329" />
          </span>
          <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={`Ask “${ASKS[askIdx]}”`} style={{ border: 0, flex: 1, fontSize: 15.5 }} />
          <button type="submit" style={{ width: 38, height: 38, borderRadius: 9, background: "#f0f2f5", display: "grid", placeItems: "center", color: "#8a9098" }} aria-label="Ask">
            <ArrowUp size={18} />
          </button>
        </form>
        <div className="row gap8" style={{ margin: "12px 0 10px", flexWrap: "wrap" }}>
          {chips.map((c) => (
            <button key={c.label} className="pill-chip" style={{ height: 34, gap: 6, borderRadius: 17, fontSize: 13.5 }} onClick={() => setAskOpen(c.label)}>
              <MI name={c.icon} size={15} /> {c.label}
            </button>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 4fr) minmax(0, 3fr)", gap: 9, paddingBottom: 24 }}>
          {/* map */}
          <div style={{ height: 382, borderRadius: 10, position: "relative", overflow: "hidden", background: "radial-gradient(circle at 30% 40%, #3b4741 0%, #2b3530 45%, #252d29 100%)" }}>
            <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(#ffffff08 1px, transparent 1px), linear-gradient(90deg, #ffffff08 1px, transparent 1px)", backgroundSize: "44px 44px" }} />
            <span className="chip" style={{ position: "absolute", left: "50%", top: 22, transform: "translateX(-50%)", height: 32, padding: "0 12px", background: "#fff", color: "#1d2025", borderRadius: 16, fontSize: 14 }}>
              <span className="status-dot" style={{ background: "#2fb36d" }} /> Today's jobs
            </span>
            <button className="btn" style={{ position: "absolute", right: 16, top: 16, height: 44, background: "#f5b04a", color: "#1d2025", borderRadius: 8, fontSize: 15, fontWeight: 600 }} onClick={() => nav("/atlas/customers")}>
              <MI name="map" outlined size={18} /> Open Atlas
            </button>
            {todaysJobs.map((j, k) => (
              <span key={j.id} title={j.title} style={{ position: "absolute", left: `${44 + k * 9}%`, top: `${46 + k * 6}%`, width: 10, height: 10, borderRadius: "50%", background: "#2fb36d", boxShadow: "0 0 0 3px #2fb36d40" }} />
            ))}
            <div style={{ position: "absolute", left: 16, right: 16, bottom: 16, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
              {[
                { t: "Optimize route", d: "On the Elite and Max plans.", ic: "alt_route", bg: "#fbe3f3", c: "#c1268f", lock: !hasFeature(db.plan.name, "routeOptimization") },
                { t: "Prospect", d: "Knock doors and track every visit on the map.", ic: "door_front", bg: "#ddf3f0", c: "#119b8a" },
                { t: "Find new customers", d: "Discover businesses not along your routes.", ic: "travel_explore", bg: "#fde7df", c: "#e0562a" },
              ].map((x) => (
                <button key={x.t} className="row gap10" style={{ height: 106, padding: "0 12px", borderRadius: 10, background: "rgba(255,255,255,.18)", border: "1px solid rgba(255,255,255,.28)", color: "#fff", textAlign: "left", backdropFilter: "blur(6px)" }} onClick={() => nav("/atlas/lead-generator")}>
                  <span style={{ width: 36, height: 36, borderRadius: 8, background: x.bg, color: x.c, display: "grid", placeItems: "center", flex: "none" }}>
                    <MI name={x.ic} size={20} />
                  </span>
                  <span className="grow">
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{x.t}</div>
                    <div style={{ fontSize: 12, opacity: 0.9, lineHeight: 1.3 }}>{x.d}</div>
                  </span>
                  {x.lock ? <Lock size={15} /> : <ChevronRight size={17} />}
                </button>
              ))}
            </div>
          </div>

          {/* google reviews */}
          <div className="hcard" style={{ display: "flex", flexDirection: "column" }}>
            <div className="hcard-head" style={{ height: 44 }}>
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
                <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
                <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
              </svg>
              <span style={{ fontSize: 15.5 }}>Google Reviews</span>
              <span className="chip chip-gray" style={{ marginLeft: 4 }}>
                Example · Not connected
              </span>
            </div>
            <div className="hcard-body" style={{ flex: 1, padding: "14px 16px", display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 20, fontWeight: 700 }}>3 reviews waiting on you</div>
              <div className="small muted" style={{ marginBottom: 10 }}>
                Oldest 11 days
              </div>
              {[
                ["Rhonda P.", 2, 11],
                ["Denise M.", 5, 6],
                ["Marcus T.", 5, 2],
              ].map(([n, s, d]) => (
                <div key={n as string} className="row" style={{ height: 46, borderTop: "1px solid #eceef2", gap: 10 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600, width: 90 }}>{n}</span>
                  <span className="row" style={{ gap: 1 }}>
                    {[1, 2, 3, 4, 5].map((k) => (
                      <Star key={k} size={13} fill={k <= (s as number) ? "#f5a524" : "none"} color={k <= (s as number) ? "#f5a524" : "#c9ccd1"} />
                    ))}
                  </span>
                  <span className="grow" />
                  <span className="chip" style={{ background: (d as number) > 7 ? "#fde3e1" : "#fbf0dc", color: (d as number) > 7 ? "#d23b2f" : "#b56a00" }}>
                    Waiting {d} days
                  </span>
                </div>
              ))}
              <div className="grow" />
              <button className="btn btn-navy btn-block" style={{ height: 40 }} onClick={() => nav("/marketing/review-multiplier")}>
                Reply now
              </button>
            </div>
          </div>

          {/* left column stack */}
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 179px", gap: 9 }}>
              <WCard icon="trending_up" title="YTD Sales" right={<Range value={rSales} onChange={setRSales} />}>
                <div style={{ padding: "14px 16px" }}>
                  <div style={{ fontSize: 26, fontWeight: 700 }}>{money(ytdSales)}</div>
                  <div className="row gap6 small" style={{ marginTop: 4 }}>
                    {rSales.startsWith("This Year") ? (
                      <>
                        <span className="chip chip-paid">{lastYear ? `${Math.round(((ytdSales - lastYear) / lastYear) * 100)}%` : "↑ 100%"}</span>
                        <span className="muted">from last year</span>
                      </>
                    ) : (
                      <span className="muted">{payments.filter((p) => inRange(p.date, rSales)).length} payments · {rSales}</span>
                    )}
                  </div>
                  <button className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => setAskOpen("Revenue")}>
                    View Chart
                  </button>
                </div>
              </WCard>
              <WCard icon="percent" title="Close Ratio" locked={locked}>
                <div style={{ padding: "14px 12px" }}>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{closeRatio.toFixed(2)}%</div>
                  <div className="tiny muted">YTD Close Ratio</div>
                  <div style={{ fontSize: 15, fontWeight: 600, marginTop: 8 }}>{closeRatio.toFixed(2)}%</div>
                  <div className="tiny muted">MTD</div>
                </div>
              </WCard>
            </div>

            <WCard icon="insights" title="Revenue Flow" right={<Range value={rRev} onChange={setRRev} />} locked={locked} style={{ height: 330 }}>
              <div style={{ padding: "14px 16px", height: "100%", display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{money(revTotal)}</div>
                <div className="small muted">Total Revenue · {rRev}</div>
                <div className="row" style={{ alignItems: "flex-end", gap: 4, flex: 1, marginTop: 14 }}>
                  {revBars.map((b, k) => (
                    <div key={k} title={`${b.label}: ${money(b.v)}`} style={{ flex: 1, height: `${Math.max(3, (b.v / Math.max(1, ...revBars.map((x) => x.v))) * 100)}%`, background: b.v ? "var(--navy)" : "#e8ebf1", borderRadius: 3 }} />
                  ))}
                </div>
                <div className="row tiny muted" style={{ justifyContent: "space-between", marginTop: 4 }}>
                  <span>{revBars[0]?.label}</span>
                  <span>{revBars[revBars.length - 1]?.label}</span>
                </div>
              </div>
            </WCard>

            <div style={{ display: "grid", gridTemplateColumns: "196px minmax(0,1fr)", gap: 9 }}>
              <WCard icon="confirmation_number" title="Average Ticket" locked={locked} style={{ height: 160 }}>
                <div style={{ padding: "14px 12px" }}>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{money(avgTicket)}</div>
                  <div className="tiny muted">YTD Average Ticket</div>
                </div>
              </WCard>
              <WCard icon="balance" title="Profit & Loss" right={<Range value={rPL} onChange={setRPL} />} locked={locked} style={{ height: 160 }}>
                <div className="row" style={{ padding: "14px 16px", gap: 24 }}>
                  {[
                    ["Net Profit", gross - plExpenses],
                    ["Gross Sales", gross],
                    ["Expenses", plExpenses],
                  ].map(([l, v]) => (
                    <div key={l as string}>
                      <div style={{ fontSize: 18, fontWeight: 700 }}>{money(v as number)}</div>
                      <div className="tiny muted">{l}</div>
                    </div>
                  ))}
                </div>
              </WCard>
            </div>

            <WCard icon="account_balance_wallet" title="YTD Expenses" right={<Range value={rExp} onChange={setRExp} />} locked={locked} style={{ height: 360 }}>
              <div style={{ padding: "14px 16px" }}>
                <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 10 }}>{money(expTotal)}</div>
                {byMonth.map((v, m) => (
                  <div key={m} className="row gap10" style={{ height: 21 }}>
                    <span className="tiny muted" style={{ width: 26 }}>
                      {MON[m]}
                    </span>
                    <div style={{ flex: 1, height: 9, background: "#eef0f4", borderRadius: 5, overflow: "hidden" }}>
                      <div style={{ width: `${(v / Math.max(1, ...byMonth)) * 100}%`, height: "100%", background: "var(--navy)" }} />
                    </div>
                    <span className="tiny" style={{ width: 70, textAlign: "right" }}>
                      {money(v)}
                    </span>
                  </div>
                ))}
              </div>
            </WCard>

            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,4fr)", gap: 9 }}>
              <WCard icon="source" title="Leads By Source" right={<Range value={rLeads} onChange={setRLeads} />} locked={locked} style={{ height: 318 }}>
                <div className="row gap16" style={{ padding: 16 }}>
                  <div style={{ position: "relative" }}>
                    <Donut parts={leadCounts.map((x, k) => ({ v: x.n, c: PALETTE[k % PALETTE.length] }))} />
                    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
                      <div>
                        <div style={{ fontSize: 20, fontWeight: 700 }}>{totalLeads}</div>
                        <div className="tiny muted">Total</div>
                      </div>
                    </div>
                  </div>
                  <div className="grow">
                    {leadCounts.map((x, k) => (
                      <div key={x.s} className="row gap8" style={{ height: 26, fontSize: 12.5 }}>
                        <span className="status-dot" style={{ background: PALETTE[k % PALETTE.length] }} />
                        <span className="grow">{x.s}</span>
                        <b>{x.n}</b>
                        <span className="muted" style={{ width: 34, textAlign: "right" }}>
                          {Math.round((x.n / totalLeads) * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </WCard>
              <WCard icon="group_add" title="Lead Hub" right={<Range value={rHub} onChange={setRHub} />} locked={locked} style={{ height: 318 }}>
                <div style={{ padding: "8px 16px" }}>
                  {[
                    ["Open Estimates", db.estimates.filter((e) => e.status === "open" && inRange(e.date, rHub)).length, "Follow Up", "/crm/estimates?tab=Open"],
                    ["Accepted Estimates", db.estimates.filter((e) => e.status === "accepted" && inRange(e.date, rHub)).length, "Schedule", "/crm/estimates?tab=Schedule"],
                    ["Unpaid Invoices", unpaid.filter((i) => inRange(i.date, rHub)).length, "Collect", "/crm/invoices"],
                  ].map(([l, n, b, to]) => (
                    <div key={l as string} className="row" style={{ height: 64, borderBottom: "1px solid #eceef2", gap: 12 }}>
                      <span style={{ fontSize: 22, fontWeight: 700, width: 34 }}>{n}</span>
                      <span className="grow" style={{ fontSize: 14 }}>
                        {l}
                      </span>
                      <button className="btn btn-navy btn-sm" onClick={() => nav(to as string)}>
                        {b}
                      </button>
                    </div>
                  ))}
                </div>
              </WCard>
            </div>
          </div>

          {/* right column stack */}
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            <WCard icon="receipt_long" title="Outstanding Invoices" style={{ height: 820 }} bodyStyle={{ display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", height: "100%" }}>
                <div className="row gap8">
                  <div className="seg-soft">
                    {(["Oldest", "Newest", "Price"] as const).map((s) => (
                      <button key={s} className={sort === s ? "on" : ""} onClick={() => setSort(s)} style={{ padding: "0 14px" }}>
                        {s}
                      </button>
                    ))}
                  </div>
                  <label className="search grow" style={{ height: 36 }}>
                    <Search size={15} />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search outstanding invoices" />
                  </label>
                </div>
                <div className="small muted" style={{ margin: "10px 0 4px" }}>
                  Review invoices that are past due or pending payment.
                </div>
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>Total Unpaid Invoices:</span>
                  <span style={{ fontSize: 16, fontWeight: 700 }}>{money(totalUnpaid)}</span>
                </div>
                <div className="scroll-thin" style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
                  {unpaidSorted.map((inv) => {
                    const c = db.contacts.find((x) => x.id === inv.contactId)!;
                    const j = db.jobs.find((x) => x.id === inv.jobId);
                    const st = invoiceStatus(inv);
                    return (
                      <div key={inv.id} style={{ border: "1px solid #e6e9ef", borderRadius: 8, background: "#fff" }}>
                        <div className="row gap8" style={{ padding: "10px 12px 4px" }}>
                          <span className="small muted">· {mdy(inv.date)}</span>
                          <span className="grow" />
                          <span className={`chip ${st === "Overdue" ? "chip-over" : st === "Partial" ? "chip-today" : "chip-up"}`}>{st}</span>
                          <b style={{ fontSize: 15 }}>{moneyPlain(invoiceBalance(inv))}</b>
                        </div>
                        <div style={{ padding: "0 12px 8px" }}>
                          <div className="row gap8" style={{ marginBottom: 4 }}>
                            <b style={{ fontSize: 15 }}>{contactName(c)}</b>
                            {j && (
                              <button className="chip chip-gray" onClick={() => nav(`/crm/jobs?view=${j.id}`)}>
                                <MI name="work_outline" size={12} /> Job #{j.number} <ChevronRight size={11} />
                              </button>
                            )}
                          </div>
                          <span className="chip chip-gray" style={{ marginBottom: 6 }}>
                            <span style={{ width: 14, height: 14, borderRadius: 3, background: "#d6d9df", fontSize: 7, display: "grid", placeItems: "center", fontWeight: 700 }}>KG</span> Created by {inv.createdBy}
                          </span>
                          <div className="small link" style={{ lineHeight: 1.7 }}>
                            <div>{c.email}</div>
                            <div>{c.phone}</div>
                            <div className="ellipsis">{fullAddress(c.address)}</div>
                          </div>
                        </div>
                        <div className="row" style={{ background: "#f7f7f5", height: 34, padding: "0 12px", fontSize: 13, justifyContent: "space-between" }}>
                          <button className="row gap6" onClick={() => toast("Comment added")}>
                            <MI name="add_box" outlined size={15} /> Add comment
                          </button>
                          <button className="link small row gap4" onClick={() => nav(`/crm/invoices/${inv.id}/preview`)}>
                            <MI name="history" size={14} /> Log
                          </button>
                        </div>
                        <div className="row gap8" style={{ padding: 10 }}>
                          <button className="btn btn-xs btn-orange" onClick={() => toast(`Reminder sent to ${contactPerson(c)}`)}>
                            <MI name="alarm" size={14} /> Send reminder
                          </button>
                          <button className="btn btn-xs btn-green" onClick={() => markPaid(inv.id)}>
                            <Check size={13} /> Mark as paid
                          </button>
                          <span className="grow" />
                          <button
                            className="icon-btn sm"
                            aria-label="Invoice actions"
                            onClick={(e) => {
                              setMenuInv(inv.id);
                              menu.open(e);
                            }}
                          >
                            <MI name="more_vert" size={18} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {unpaidSorted.length === 0 && <div className="empty">No outstanding invoices</div>}
                </div>
              </div>
            </WCard>
            <WCard icon="wallet" title="Expense By Type" right={<Range value={rType} onChange={setRType} />} locked={locked} style={{ height: 300 }}>
              <div className="row gap16" style={{ padding: 16 }}>
                <Donut parts={expByType.map((x, k) => ({ v: x.v, c: PALETTE[k % PALETTE.length] }))} />
                <div className="grow">
                  {!expByType.length && <div className="small muted">No expenses in this period</div>}
                  {expByType.slice(0, 7).map((x, k) => (
                    <div key={x.t} className="row gap8" style={{ height: 24, fontSize: 12.5 }}>
                      <span className="status-dot" style={{ background: PALETTE[k % PALETTE.length] }} />
                      <span className="grow">{x.t}</span>
                      <b>{money(x.v)}</b>
                    </div>
                  ))}
                </div>
              </div>
            </WCard>
            <WCard icon="category" title="Sales By Service" right={<Range value={rSvc} onChange={setRSvc} />} locked={locked} style={{ height: 300 }}>
              <div className="row gap16" style={{ padding: 16 }}>
                <Donut parts={salesBySvc.map(([, v], k) => ({ v, c: PALETTE[k % PALETTE.length] }))} />
                <div className="grow">
                  {!salesBySvc.length && <div className="small muted">No completed jobs in this period</div>}
                  {salesBySvc.map(([n, v], k) => (
                    <div key={n} className="row gap8" style={{ height: 24, fontSize: 12.5 }}>
                      <span className="status-dot" style={{ background: PALETTE[k % PALETTE.length] }} />
                      <span className="grow ellipsis">{n}</span>
                      <b>{money(v)}</b>
                    </div>
                  ))}
                </div>
              </div>
            </WCard>
          </div>
        </div>
      </div>
      <Menu anchor={menu.anchor} onClose={menu.close} items={menuInv ? menuItems(menuInv) : []} align="right" />
      {askOpen && (
        <Modal onClose={() => setAskOpen(null)} width={560}>
          <div style={{ padding: 24 }}>
            <ModalClose onClose={() => setAskOpen(null)} />
            <div className="row gap10" style={{ marginBottom: 14 }}>
              <CompanyLogo size={32} />
              <div>
                <div style={{ fontWeight: 700 }}>{BRAND} AI</div>
                <div className="small muted">{askOpen}</div>
              </div>
            </div>
            <div style={{ background: "#f6f7f9", borderRadius: 10, padding: 16, fontSize: 14, lineHeight: 1.6 }}>
              <div>
                YTD collected revenue is <b>{money(ytdSales)}</b> across {paidInvoices.length} paid invoices. You have <b>{money(totalUnpaid)}</b> outstanding on {unpaid.length} invoices, and{" "}
                <b>{money(db.estimates.filter((e) => e.status === "open").reduce((s, e) => s + docTotals(e).total, 0))}</b> in open estimates waiting on customers.
              </div>
              <div style={{ marginTop: 8 }}>
                Expenses this year total <b>{money(expTotal)}</b>, so net profit is roughly <b>{money(gross - expTotal)}</b>.
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
