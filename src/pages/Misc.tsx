import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Clock, Download, Eye, FileText, Globe, History, LayoutGrid, List, Lock, Mail, Mic, Paperclip, Phone, Play, Plus, RefreshCw, Search, Settings2, SlidersHorizontal, Sparkles, Trash2, TrendingUp, Upload, Users, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { signOutEverywhere } from "../components/CloudGate";
import { CompanyLogo } from "../components/Shell";
import { Empty, HCard, MI, Modal, ModalClose, PagerNumbered, SearchBox, SelectBox, Toggle, useToast } from "../components/ui";
import { BRAND } from "../lib/brand";
import { contactName, docTotals, estimateTotal, invoiceBalance, invoiceStatus, jobStatus } from "../lib/derive";
import { fullAddress, initials, money } from "../lib/format";
import { hasFeature, minPlanFor, PLANS, type Feature } from "../lib/plans";
import { isCloud, update, useDB } from "../lib/store";
import { cloudConfigured } from "../lib/supabase";
import type { Crew, TeamMember } from "../lib/types";

/* ---------- shared ---------- */

export function LockedPage({ title, dark, feature, children }: { title: string; dark?: boolean; feature: Feature; children?: ReactNode }) {
  const db = useDB();
  const nav = useNavigate();
  if (hasFeature(db.plan.name, feature)) return <>{children}</>;
  return (
    <div className={dark ? "locked-dark" : "locked-light"}>
      <div className="lock-card" style={{ width: dark ? 182 : 280, padding: dark ? "22px 12px 26px" : "26px 18px 26px" }}>
        <div className="lc-img">
          <Lock size={34} strokeWidth={1.6} />
        </div>
        <div className="lc-t">
          {dark ? "Upgrade Your Plan to:" : "Upgrade Your Plan To Access:"}
          <br />
          {title}
        </div>
        <button className="get-access" onClick={() => nav("/resources/subscription")}>
          Get Access Now!
        </button>
        <div className="tiny muted" style={{ marginTop: 10 }}>
          Included on {minPlanFor(feature)} and up
        </div>
      </div>
    </div>
  );
}

const Strip = ({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) => (
  <div className="row" style={{ height: 50, padding: "0 16px", borderBottom: "1px solid #eceef2", gap: 10 }}>
    <div className="grow">
      <div style={{ fontSize: 14.5, fontWeight: 600 }}>{title}</div>
      {sub && <div className="tiny muted">{sub}</div>}
    </div>
    {right}
  </div>
);

const Head = ({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) => (
  <div className="page-head" style={{ paddingTop: 20 }}>
    <div>
      <h1 className="page-title" style={{ fontSize: 22 }}>
        {title}
      </h1>
      {sub && <div className="page-sub">{sub}</div>}
    </div>
    {right && <div className="row gap8">{right}</div>}
  </div>
);

/* ---------- AI AutoPilot ---------- */

export function AIAutopilot() {
  const db = useDB();
  const nav = useNavigate();
  const [msgs, setMsgs] = useState<{ me: boolean; t: string }[]>([]);
  const [q, setQ] = useState("");
  const answer = (text: string) => {
    const s = text.toLowerCase();
    if (s.includes("estimate")) {
      const open = db.estimates.filter((e) => e.status === "open");
      return `You have ${open.length} open estimates worth ${money(open.reduce((a, e) => a + estimateTotal(e), 0))}: ${open.map((e) => `#${e.number} ${contactName(db.contacts.find((c) => c.id === e.contactId))}`).join(", ")}.`;
    }
    if (s.includes("invoice") || s.includes("unpaid")) {
      const un = db.invoices.filter((i) => !i.subscription && invoiceStatus(i) !== "Paid");
      return `${un.length} invoices are unpaid, ${money(un.reduce((a, i) => a + invoiceBalance(i), 0))} outstanding. The oldest is invoice ${un.sort((a, b) => a.date.localeCompare(b.date))[0]?.number}.`;
    }
    if (s.includes("schedule") || s.includes("today") || s.includes("job")) {
      const t = db.jobs.filter((j) => jobStatus(j, db) === "Today");
      return t.length ? `Today: ${t.map((j) => `Job #${j.number} ${j.title} for ${contactName(db.contacts.find((c) => c.id === j.contactId))}`).join("; ")}.` : "Nothing is scheduled for today.";
    }
    if (s.includes("customer")) return `Your newest customers: ${[...db.contacts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3).map(contactName).join(", ")}.`;
    return `I can look up estimates, invoices, jobs and customers in ${db.company.name}. Try “Pending estimates” or “Unpaid invoices”.`;
  };
  const ask = (t: string) => {
    if (!t.trim()) return;
    setMsgs((m) => [...m, { me: true, t }, { me: false, t: answer(t) }]);
    setQ("");
  };
  const tiles = [
    ["📝", "Pending estimates", "See what needs follow-up"],
    ["📅", "My schedule", "Check your jobs today"],
    ["💰", "Unpaid invoices", "Review payments due"],
    ["👥", "Recent customers", "View recent activity"],
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Strip
        title={`${BRAND} AI`}
        sub="Ask me anything"
        right={
          <>
            <button className="btn btn-sm" style={{ border: "1.5px solid #f5b04a", background: "#fffaf1", color: "#2c3036", height: 32 }}>
              <MI name="star" size={15} style={{ color: "#f5a524" }} /> Free Trial
              <span style={{ width: 20, height: 20, borderRadius: 5, background: "#f5b04a", display: "grid", placeItems: "center" }}>
                <Sparkles size={11} />
              </span>
            </button>
            <button className="btn btn-gray btn-sm" style={{ height: 32 }} onClick={() => setMsgs([])}>
              <History size={14} /> History
            </button>
            <button className="btn btn-navy btn-sm" style={{ height: 34 }} onClick={() => setMsgs([])}>
              <Plus size={15} /> New
            </button>
          </>
        }
      />
      <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column", alignItems: "center", padding: "0 16px" }}>
        {msgs.length === 0 ? (
          <div style={{ marginTop: 100, textAlign: "center", width: 520, maxWidth: "100%" }}>
            <CompanyLogo size={46} />
            <div style={{ fontSize: 24, fontWeight: 600, marginTop: 14 }}>Hi {db.user.firstName}, how can I help?</div>
            <div style={{ fontSize: 13.5, color: "#5b6270", margin: "6px 0 20px" }}>Ask about your customers, estimates, invoices, or schedule.</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {tiles.map(([e, t, d]) => (
                <button key={t} className="row gap10" onClick={() => ask(t)} style={{ height: 84, padding: "0 14px", background: "#f2f4f8", border: "1px solid #e3e6eb", borderRadius: 10, textAlign: "left" }}>
                  <span style={{ fontSize: 24 }}>{e}</span>
                  <span>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{t}</div>
                    <div className="small muted">{d}</div>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ width: 640, maxWidth: "100%", padding: "24px 0" }}>
            {msgs.map((m, k) => (
              <div key={k} style={{ display: "flex", justifyContent: m.me ? "flex-end" : "flex-start", marginBottom: 12 }}>
                <div style={{ maxWidth: "80%", padding: "10px 14px", borderRadius: 12, background: m.me ? "var(--navy)" : "#f2f4f8", color: m.me ? "#fff" : "#1f2329", fontSize: 14, lineHeight: 1.5 }}>{m.t}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        style={{ width: 540, maxWidth: "calc(100% - 32px)", margin: "0 auto 16px", borderTop: "1px solid #eceef2", paddingTop: 12 }}
      >
        <div style={{ background: "#f2f4f8", border: "1px solid #e3e6eb", borderRadius: 12, padding: "12px 10px 8px" }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask Anything" style={{ border: 0, background: "transparent", width: "100%", fontSize: 15, padding: "0 6px 10px" }} />
          <div className="row gap8">
            <span style={{ width: 36, height: 36, borderRadius: "50%", border: "1px solid #d6dae1", display: "grid", placeItems: "center" }}>
              <Paperclip size={15} />
            </span>
            <span style={{ width: 36, height: 36, borderRadius: "50%", border: "1px solid #d6dae1", display: "grid", placeItems: "center" }}>
              <Globe size={15} />
            </span>
            <span className="row gap4" style={{ height: 36, padding: "0 12px", borderRadius: 18, border: "1px solid #c9ced8", fontSize: 13 }}>
              <Sparkles size={13} /> Auto <ChevronDown size={13} />
            </span>
            <span className="grow" />
            <button type="submit" className="btn btn-navy" style={{ height: 40, borderRadius: 8 }}>
              <Mic size={15} /> {q ? "Send" : "Speak"}
            </button>
          </div>
        </div>
      </form>
      <span hidden onClick={() => nav("/")} />
    </div>
  );
}

/* ---------- Cam ---------- */

export function Cam() {
  const toast = useToast();
  const [tab, setTab] = useState("Inspections");
  const [q, setQ] = useState("");
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
      <Head
        title={`${BRAND} Cam`}
        sub="Manage inspections, job forms, and before-after pictures"
        right={
          <>
            <button className="btn btn-navy" style={{ height: 37 }} onClick={() => toast("Camera capture works in the mobile app")}>
              <Plus size={16} /> Create <ChevronDown size={14} />
            </button>
            <button className="btn btn-outline" style={{ height: 37 }}>
              <Mail size={15} /> Drafts
            </button>
          </>
        }
      />
      <div className="tabs" style={{ margin: "0 24px", gap: 4 }}>
        {[
          ["Inspections", "assignment", 0],
          ["Job Forms", "work_outline", 0],
          ["Before-&-After Pictures", "compare", 0],
          ["File Manager", "folder", null],
        ].map(([t, ic, n]) => (
          <button key={t as string} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t as string)}>
            <MI name={ic as string} outlined size={17} /> {t}
            {n !== null && <span className="count">{n}</span>}
          </button>
        ))}
      </div>
      <div className="row gap10" style={{ padding: "10px 24px", borderBottom: "1px solid #eceef2" }}>
        <b style={{ fontSize: 13.5 }}>Templates</b>
        <span className="row gap8" style={{ height: 30, padding: "0 10px", border: "1px solid #d6dae1", borderRadius: 6, fontSize: 13 }}>
          Other Inspection <span className="count">2</span> <MI name="more_vert" size={15} />
        </span>
        <span className="grow" />
        <b style={{ fontSize: 13.5 }}>View All</b>
        <button className="btn btn-navy btn-sm">
          <Plus size={14} /> New
        </button>
      </div>
      <div className="row gap12" style={{ padding: "12px 24px" }}>
        <SearchBox value={q} onChange={setQ} placeholder="Search by name, email, or address..." style={{ flex: 1 }} />
        <SelectBox value="All Time" options={["All Time", "Last 30 Days"]} onChange={() => {}} style={{ width: 180 }} caret="line" />
        <SelectBox value="All" options={["All"]} onChange={() => {}} style={{ width: 180 }} caret="line" />
        <button className="btn btn-outline" style={{ height: 40 }}>
          <Download size={15} /> Export
        </button>
      </div>
      <div style={{ margin: "0 24px", flex: 1, minHeight: 300, background: "#f1f4f8", borderRadius: 10, display: "grid", placeItems: "center" }}>
        <Empty icon={<MI name="photo_camera" outlined size={46} style={{ color: "#9aa0a8" }} />} title="No entries found" desc="Create your first entry using the button above" />
      </div>
      <PagerNumbered from={0} to={0} total={0} />
    </div>
  );
}

/* ---------- QuickPay ---------- */

export function QuickPay() {
  const nav = useNavigate();
  const toast = useToast();
  const [slide, setSlide] = useState(0);
  const slides = [
    ["Get paid without an estimate or invoice.", "Key in an amount, hand over a QR code, and they pay from their phone."],
    ["Tap to pay, right on site.", "Cards, Apple Pay and Google Pay. Funds land in your bank in 2 business days."],
  ];
  return (
    <div style={{ minHeight: "100%", background: "#fafbfc", position: "relative", padding: "24px 16px" }}>
      <button onClick={() => nav(-1)} style={{ position: "absolute", left: 10, top: 10, width: 40, height: 40, borderRadius: "50%", background: "#eceef2", display: "grid", placeItems: "center" }} aria-label="Close">
        <X size={18} />
      </button>
      <div style={{ textAlign: "center", fontSize: 16, fontWeight: 600, marginTop: -4 }}>QuickPay</div>
      <div style={{ width: 432, maxWidth: "100%", margin: "70px auto 0" }}>
        <div className="row gap8" style={{ justifyContent: "center", fontSize: 22, fontWeight: 800, letterSpacing: 1 }}>
          {BRAND.toUpperCase()} <span style={{ fontWeight: 600, letterSpacing: 0 }}>Payments</span>
        </div>
        <div style={{ width: 104, height: 200, margin: "10px auto 26px", border: "2px solid #e1e4e9", borderRadius: 12, background: "#fff", padding: 8, fontSize: 6, textAlign: "left" }}>
          <div style={{ textAlign: "center", color: "#6b7076" }}>Request payment</div>
          <div style={{ textAlign: "center", fontSize: 15, fontWeight: 700 }}>$288</div>
          {["Product", "Payment methods", "Customer", "Due date"].map((r) => (
            <div key={r} style={{ borderBottom: "1px solid #eceef2", padding: "3px 0" }}>
              {r}
            </div>
          ))}
          <div style={{ marginTop: 92, background: "#111", color: "#fff", textAlign: "center", padding: 3, borderRadius: 3 }}>Create payment link</div>
        </div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>{slides[slide][0]}</div>
        <div style={{ fontSize: 14, color: "#4b5058", marginTop: 6 }}>{slides[slide][1]}</div>
        <div className="row gap4" style={{ justifyContent: "center", margin: "18px 0" }}>
          {slides.map((_, k) => (
            <button key={k} onClick={() => setSlide(k)} style={{ width: k === slide ? 30 : 10, height: 3, borderRadius: 2, background: k === slide ? "#1f2329" : "#d6dae1" }} aria-label={`Slide ${k + 1}`} />
          ))}
        </div>
        <button
          className="btn btn-black btn-block"
          style={{ height: 48, fontSize: 15 }}
          onClick={() => {
            update((d) => void (d.setup.payments = true));
            toast("QuickPay is ready");
            nav("/settings/payments");
          }}
        >
          Set up QuickPay
        </button>
      </div>
    </div>
  );
}

/* ---------- Locked core pages ---------- */

export function ClientPortal() {
  const db = useDB();
  return (
    <div style={{ position: "relative", height: "100%" }}>
      <LockedPage title="Client Portal" dark feature="clientPortal">
        <Head title="Client Portal" sub="Where customers view estimates, pay invoices and request work" />
        <div style={{ padding: "0 24px", display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 12 }}>
          {db.contacts.map((c) => (
            <div key={c.id} className="card" style={{ padding: 14 }}>
              <div className="bold">{contactName(c)}</div>
              <div className="small muted">{c.email}</div>
              <button className="btn btn-purple btn-sm" style={{ marginTop: 10 }}>
                <MI name="link" size={15} /> Copy portal link
              </button>
            </div>
          ))}
        </div>
      </LockedPage>
    </div>
  );
}

export function MapPage() {
  const db = useDB();
  return (
    <div style={{ position: "relative", height: "100%" }}>
      <LockedPage title="Map Tool" feature="mapTool">
        <Head title="Map" sub="Every customer and job on one map" />
        <div style={{ margin: "0 24px", height: "70%", borderRadius: 10, background: "radial-gradient(circle at 40% 40%, #dfe8d5, #cbd8c0)", position: "relative" }}>
          {db.contacts.map((c, k) => (
            <span key={c.id} title={contactName(c)} style={{ position: "absolute", left: `${15 + ((k * 37) % 70)}%`, top: `${15 + ((k * 23) % 70)}%`, color: "#e53935" }}>
              <MI name="place" size={28} />
            </span>
          ))}
        </div>
      </LockedPage>
    </div>
  );
}

/* ---------- Tools ---------- */

export function InstaQuote() {
  const toast = useToast();
  const [sched, setSched] = useState(true);
  const Period = () => <SelectBox value="This month" options={["This month", "Last month", "This year"]} onChange={() => {}} style={{ height: 28, fontSize: 12, padding: "0 8px" }} />;
  return (
    <div style={{ paddingBottom: 30 }}>
      <Head
        title="InstaQuote"
        sub="Let customers quote services themselves"
        right={
          <>
            <button className="btn btn-navy" onClick={() => toast("InstaQuote settings")}>
              <Settings2 size={15} /> Settings
            </button>
            <button className="btn btn-navy" onClick={() => toast("Opening live preview")}>
              <ArrowUpRight size={15} /> Live Preview
            </button>
          </>
        }
      />
      <div style={{ padding: "0 16px", display: "grid", gridTemplateColumns: "2fr 1fr 2fr", gap: 10 }}>
        <HCard icon={<MI name="bar_chart" size={19} />} title="Analytics" right={<Period />}>
          <div className="row" style={{ justifyContent: "space-around", padding: "20px 0", textAlign: "center" }}>
            {[
              ["0", "Form Views"],
              ["0", "Quotes Sent"],
              ["$0", "Avg Value"],
            ].map(([v, l]) => (
              <div key={l}>
                <div style={{ fontSize: 26, fontWeight: 700 }}>{v}</div>
                <div className="small muted">{l}</div>
              </div>
            ))}
          </div>
        </HCard>
        <HCard icon={<MI name="pie_chart" size={19} />} title="Report" right={<Period />}>
          <div style={{ textAlign: "center", padding: "18px 0", color: "#1e6fd9" }}>
            <TrendingUp size={36} />
            <div style={{ fontWeight: 700, fontSize: 15 }}>0% Conversion</div>
          </div>
        </HCard>
        <HCard icon={<MI name="schedule" size={19} />} title="InstaSchedule">
          <div style={{ padding: 14 }}>
            <div className="row" style={{ background: "#f2f5fa", borderRadius: 6, padding: "10px 12px", fontSize: 13 }}>
              <span className="grow">Allow customers to self-schedule after completing their quote.</span>
              <span className="tiny muted" style={{ marginRight: 8 }}>
                {sched ? "Enabled" : "Off"}
              </span>
              <Toggle on={sched} onChange={setSched} navy />
            </div>
            <div className="tiny muted" style={{ marginTop: 8 }}>
              When enabled, customers see your available times immediately after accepting their InstaQuote.
            </div>
          </div>
        </HCard>
        <div style={{ gridColumn: "span 2" }}>
          <HCard icon={<MI name="share" size={19} />} title="Share Your Form" right={<span className="small bold">View More</span>}>
            {[
              ["link", "Direct Link", "Send customers a direct link", "Copy"],
              ["web", "Website Embed", "Paste on your website as an iFrame", "Copy"],
              ["qr_code_2", "QR Code", "Download your InstaQuote QR code", "Download"],
            ].map(([ic, t, d, b]) => (
              <div key={t} className="row gap12" style={{ height: 60, padding: "0 14px", borderBottom: "1px solid #eceef2" }}>
                <span style={{ width: 34, height: 34, borderRadius: 7, background: "#1f2a44", color: "#fff", display: "grid", placeItems: "center" }}>
                  <MI name={ic} size={18} />
                </span>
                <span className="grow">
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{t}</div>
                  <div className="tiny muted">{d}</div>
                </span>
                <button className="btn btn-gray btn-xs" style={{ width: 110 }} onClick={() => toast(`${t} ${b === "Copy" ? "copied" : "downloaded"}`)}>
                  {b}
                </button>
              </div>
            ))}
          </HCard>
        </div>
        <div style={{ gridRow: "span 2" }}>
          <HCard icon={<MI name="mail" outlined size={19} />} title="Recent Submissions" style={{ height: "100%" }} bodyStyle={{ height: "calc(100% - 45px)", display: "grid", placeItems: "center" }}>
            <Empty icon={<MI name="inbox" outlined size={22} />} title="" desc="No InstaQuote submissions yet" />
          </HCard>
        </div>
        <HCard icon={<MI name="layers" size={19} />} title="Acceptance" right={<Period />}>
          <div style={{ padding: 14 }}>
            <div style={{ fontSize: 22, fontWeight: 700 }}>
              0% <span className="small muted">(0 of 0)</span>
            </div>
            <div className="small">Accepted InstaQuotes</div>
            <div className="tiny muted">No data for this period</div>
            <div style={{ background: "#f2f5fa", borderRadius: 6, padding: 10, marginTop: 10 }}>
              <div className="small bold">Performance Insights</div>
              <div className="tiny muted">No InstaQuote submissions yet. Share your form to start receiving leads.</div>
            </div>
          </div>
        </HCard>
        <HCard icon={<MI name="star_outline" size={19} />} title="Top Services" right={<Period />}>
          <Empty icon={<MI name="bar_chart" size={22} />} title="" desc="No service data yet" />
        </HCard>
      </div>
    </div>
  );
}

export function AIEstimates() {
  const nav = useNavigate();
  const [text, setText] = useState("");
  const need = Math.max(0, 25 - text.length);
  const score = text.length < 25 ? "Poor" : text.length < 120 ? "Fair" : "Great";
  return (
    <div>
      <Strip title="AI Estimate" right={<span className="chip chip-gray">1/3</span>} />
      <div style={{ textAlign: "center", padding: "22px 0 18px" }}>
        <span style={{ width: 56, height: 56, borderRadius: "50%", background: "#f1f3f6", display: "inline-grid", placeItems: "center" }}>
          <CompanyLogo size={28} />
        </span>
        <div style={{ fontSize: 21, fontWeight: 600, marginTop: 10 }}>Describe the Job</div>
        <div className="small muted">Tell us what the customer needs and we'll generate a detailed estimate</div>
      </div>
      <div style={{ padding: "0 16px", display: "flex", flexDirection: "column", gap: 14 }}>
        <HCard
          icon={<FileText size={16} />}
          title="Job Description"
          right={
            <span className="row gap6 tiny">
              Description Score <span className="chip" style={{ background: score === "Poor" ? "#fdf0dc" : "#dcf3e2", color: score === "Poor" ? "#b56a00" : "#2c8a45" }}>◯ {score}</span>
            </span>
          }
        >
          <div style={{ padding: 12 }}>
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={'e.g., "Repaint the living room, hallway and two bedrooms. Walls eggshell, ceilings flat white, trim semi-gloss. About 1,600 sq ft of wall space, some nail holes to patch..."'} style={{ width: "100%", minHeight: 150, border: 0, resize: "vertical", fontSize: 14 }} />
            <div className="row">
              <span className="grow tiny" style={{ color: need ? "#e08a1e" : "#2c8a45" }}>
                {need ? `ⓘ ${need} more characters needed` : "✓ Ready to generate"}
              </span>
              <button className="btn btn-gray btn-sm">
                <Mic size={14} /> Voice
              </button>
            </div>
          </div>
        </HCard>
        <HCard icon={<MI name="photo_camera" size={18} />} title="Photos" right={<span className="tiny muted">0/20</span>}>
          <div style={{ padding: 12 }}>
            <div className="small muted" style={{ marginBottom: 10 }}>
              Add photos of the work area for more accurate pricing
            </div>
            <div style={{ width: 92, height: 92, border: "1.5px dashed #c9ced8", borderRadius: 8, display: "grid", placeItems: "center", textAlign: "center", fontSize: 11 }}>
              <div>
                <MI name="add_photo_alternate" outlined size={24} />
                <div>Add Photo</div>
              </div>
            </div>
          </div>
        </HCard>
        <button className="btn btn-navy btn-lg" disabled={need > 0} onClick={() => nav("/crm/estimates/new")}>
          <Sparkles size={16} /> Generate Estimate
        </button>
      </div>
    </div>
  );
}

export function Pipelines() {
  const toast = useToast();
  return (
    <div>
      <div className="row gap10" style={{ padding: "14px 16px 10px" }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>Deals</div>
          <div className="tiny muted">0 deals · $0 open</div>
        </div>
        <span className="row" style={{ border: "1px solid #d6dae1", borderRadius: 7, overflow: "hidden" }}>
          <button style={{ width: 30, height: 28, display: "grid", placeItems: "center", background: "#f1f3f6" }}>
            <List size={14} />
          </button>
          <button style={{ width: 30, height: 28, display: "grid", placeItems: "center" }}>
            <LayoutGrid size={14} />
          </button>
        </span>
        <SelectBox value="No Pipeline selected" options={["No Pipeline selected"]} onChange={() => {}} style={{ height: 32, width: 160, fontSize: 12.5 }} />
        <button className="btn btn-outline btn-sm" style={{ borderRadius: 16 }}>
          Manage pipeline
        </button>
        <button className="btn btn-navy btn-sm" style={{ width: 136 }} onClick={() => toast("Create a pipeline first")}>
          Create deal
        </button>
        <Eye size={17} />
      </div>
      <div className="row gap10" style={{ padding: "0 16px 12px" }}>
        <SearchBox value="" onChange={() => {}} placeholder="Search deals" style={{ height: 32, width: 160 }} icon={14} />
        <SelectBox value="All Owners" options={["All Owners"]} onChange={() => {}} style={{ height: 32, width: 230 }} />
        <SelectBox value="Created: All Time" options={["Created: All Time"]} onChange={() => {}} style={{ height: 32, width: 160 }} />
        <SelectBox value="Activity: All Time" options={["Activity: All Time"]} onChange={() => {}} style={{ height: 32, width: 160 }} />
        <button className="btn btn-outline btn-sm">
          <SlidersHorizontal size={13} /> Filters (0)
        </button>
      </div>
      <div className="row" style={{ margin: "0 16px", border: "1px solid #e3e5ea", borderRadius: 10, overflow: "hidden" }}>
        {[
          ["Weighted forecast", "$0", "of $0 open · 0% average probability"],
          ["Total", "$0", "Avg $0 per deal"],
          ["Closed won", "$0", "0 deals"],
          ["New this month", "$0", "+0 deals"],
          ["Average deal age", "0 Days", "Open and closed"],
        ].map(([l, v, d], k) => (
          <div key={l} style={{ flex: k === 0 ? 2 : 1, padding: "10px 14px", background: k === 0 ? "#f1f3f6" : "#fff", borderRight: "1px solid #e3e5ea" }}>
            <div className="tiny muted">{l}</div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{v}</div>
            <div className="tiny muted">{d}</div>
          </div>
        ))}
      </div>
      <div style={{ textAlign: "center", padding: "60px 16px" }}>
        <FileText size={48} />
        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 20 }}>No pipeline added</div>
        <div className="small muted">No pipeline created in this project yet. Create your first item to start tracking progress.</div>
        <button className="btn" style={{ background: "#f5b04a", width: "min(630px, 100%)", marginTop: 20, height: 38 }} onClick={() => toast("Pipeline created")}>
          Create New Pipeline
        </button>
      </div>
    </div>
  );
}

export function Inventory() {
  const [tab, setTab] = useState("Products");
  return (
    <div>
      <Head
        title="Inventory"
        right={
          <>
            <button className="btn btn-outline btn-sm">
              <Upload size={13} /> Import
            </button>
            <button className="btn btn-outline btn-sm">
              <Download size={13} /> Export
            </button>
            <button className="btn btn-navy btn-sm">
              <Plus size={14} /> Add Product
            </button>
          </>
        }
      />
      <div className="tabs" style={{ margin: "0 24px" }}>
        {["Products", "Orders", "Activity", "Locations", "Insights"].map((t) => (
          <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div style={{ width: 370, maxWidth: "90%", margin: "40px auto", textAlign: "center" }}>
        <MI name="inventory_2" outlined size={90} style={{ color: "#b9c4d8" }} />
        <div style={{ fontSize: 17, fontWeight: 700, marginTop: 10 }}>Add your first product.</div>
        <div className="small muted" style={{ margin: "6px 0 16px" }}>
          Track what you carry, what it costs, and what is running low.
        </div>
        <button className="btn btn-navy btn-block" style={{ height: 42 }}>
          <MI name="add_circle" size={18} /> Add Product
        </button>
        <button className="btn btn-outline btn-block" style={{ height: 42, marginTop: 10 }}>
          <Upload size={15} /> Import Inventory
        </button>
      </div>
    </div>
  );
}

export function ChemicalTracking() {
  const db = useDB();
  const nav = useNavigate();
  const locked = !hasFeature(db.plan.name, "chemicalTracking");
  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "10px 24px" }}>
      <div className="tabs">
        {["Chemicals", "Applications", "Usage", "Licenses", "Lookup Tables", "Settings"].map((t, k) => (
          <button key={t} className={`tab ${k === 0 ? "active" : ""}`}>
            {t}
          </button>
        ))}
      </div>
      {locked && (
        <div style={{ background: "#fff8ea", border: "1px solid #f3dfb4", borderRadius: 8, padding: 14, margin: "14px auto", maxWidth: 800 }}>
          <div style={{ fontWeight: 700, color: "#8a3a00" }}>Chemical Tracking is locked on your plan</div>
          <div className="small" style={{ margin: "4px 0 10px" }}>
            It is on {minPlanFor("chemicalTracking")} and above. Upgrading unlocks EPA application records, the compliance log and the applicator license register.
          </div>
          <button className="btn btn-navy btn-block" onClick={() => nav("/resources/subscription")}>
            Switch plan
          </button>
        </div>
      )}
      <div style={{ opacity: locked ? 0.45 : 1, pointerEvents: locked ? "none" : undefined }}>
        <div className="row gap10" style={{ margin: "14px 0" }}>
          <SearchBox value="" onChange={() => {}} placeholder="Search by name or EPA #..." style={{ height: 32, width: 240 }} icon={13} />
          {["All 0", "Ready 0", "Needs setup 0", "Inactive 0"].map((c) => (
            <span key={c} className="small muted">
              {c}
            </span>
          ))}
        </div>
        <div className="tcard" style={{ margin: 0 }}>
          <table className="qt">
            <thead>
              <tr>
                {["Name ↑", "EPA #", "Category", "Default rate", "REI", "Cost", "RUP"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
          </table>
          <Empty icon={<MI name="science" outlined size={22} />} title="No chemicals yet" desc="Add the products you apply in the field.">
            <button className="btn btn-gray btn-sm" style={{ marginTop: 8 }}>
              Add Chemical
            </button>
          </Empty>
        </div>
      </div>
    </div>
  );
}

export function RemindersTasks() {
  const toast = useToast();
  const [mode, setMode] = useState("Task");
  const [tasks, setTasks] = useState<{ t: string; done: boolean }[]>(() => JSON.parse(localStorage.getItem("acres-tasks") ?? "[]"));
  const [filter, setFilter] = useState("All");
  const save = (t: typeof tasks) => {
    setTasks(t);
    localStorage.setItem("acres-tasks", JSON.stringify(t));
  };
  const shown = tasks.filter((t) => filter === "All" || (filter === "Completed" ? t.done : !t.done));
  return (
    <div>
      <div className="row" style={{ padding: "12px 16px", borderBottom: "1px solid #eceef2" }}>
        <span className="grow" />
        <div className="seg-soft">
          {["Task", "Reminders"].map((m) => (
            <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)} style={{ padding: "0 50px" }}>
              {m}
            </button>
          ))}
        </div>
        <span className="grow" />
        <MI name="settings" outlined size={20} style={{ marginRight: 14 }} />
        <button
          className="btn btn-navy"
          onClick={() => {
            const t = prompt("Task name");
            if (t) {
              save([...tasks, { t, done: false }]);
              toast("Task created");
            }
          }}
        >
          Create Task
        </button>
      </div>
      <div className="row gap16" style={{ padding: 16, alignItems: "flex-start" }}>
        <div style={{ width: 220, display: "flex", flexDirection: "column", gap: 10 }}>
          {[
            ["All", tasks.length],
            ["Today", tasks.filter((t) => !t.done).length],
            ["Scheduled", 0],
            ["Completed", tasks.filter((t) => t.done).length],
          ].map(([l, n]) => (
            <button key={l} onClick={() => setFilter(l as string)} className="row" style={{ height: 82, background: filter === l ? "#e6ebf5" : "#f1f4f8", borderRadius: 8, padding: "0 16px" }}>
              <MI name="format_list_bulleted" size={30} />
              <span className="grow" />
              <span style={{ textAlign: "right" }}>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{n}</div>
                <div className="small">{l}</div>
              </span>
            </button>
          ))}
        </div>
        <div className="grow">
          <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 14 }}>{filter}</div>
          {shown.length === 0 && <div className="small">No tasks yet</div>}
          {shown.map((t) => (
            <label key={t.t} className="row gap10" style={{ height: 40, borderBottom: "1px solid #eceef2" }}>
              <input type="checkbox" checked={t.done} onChange={() => save(tasks.map((x) => (x === t ? { ...x, done: !x.done } : x)))} />
              <span style={{ textDecoration: t.done ? "line-through" : undefined }}>{t.t}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FileManager() {
  const [tab, setTab] = useState("All");
  return (
    <div style={{ padding: "8px 16px 24px" }}>
      <div className="row gap10" style={{ justifyContent: "flex-end", height: 40 }}>
        <Plus size={18} />
        <Search size={16} />
        <b className="small">Select</b>
        <span style={{ width: 26, height: 26, borderRadius: 5, background: "#1f2a44", color: "#fff", display: "grid", placeItems: "center" }}>
          <LayoutGrid size={13} />
        </span>
        <Trash2 size={15} />
        <MI name="sort" size={18} />
      </div>
      <div className="row gap6 tiny" style={{ background: "#fdf7dd", border: "1px solid #f1e3a6", borderRadius: 4, height: 26, padding: "0 10px", marginBottom: 10 }}>
        ⚠ <b>Beta feature.</b> Unexpected results should be expected. If you run into any issues, please contact support.
      </div>
      <div style={{ background: "#f1f4f8", borderRadius: 8, padding: 12, marginBottom: 12 }}>
        <div className="row gap10" style={{ marginBottom: 10 }}>
          <MI name="cloud_queue" size={20} />
          <span className="grow">
            <div className="small bold">Storage</div>
            <div className="tiny muted">173 KB of 25 GB used</div>
          </span>
          <span className="chip chip-green">0%</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
          {["Photos", "Documents", "Videos", "Screenshots"].map((t) => (
            <div key={t} style={{ background: "#fff", borderRadius: 6, padding: 8, textAlign: "center", fontSize: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 11 }}>0 B</div>
              {t}
            </div>
          ))}
        </div>
        <div className="row gap8" style={{ marginTop: 8 }}>
          <button className="btn btn-gray btn-xs grow">Manage storage</button>
          <button className="btn btn-gray btn-xs grow">Buy storage</button>
        </div>
      </div>
      <div className="row" style={{ background: "#f1f4f8", borderRadius: 6, padding: 3, marginBottom: 10 }}>
        {["All", "Photos", "Documents", "Videos", "Screenshots"].map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex: 1, height: 28, borderRadius: 5, fontSize: 12, background: tab === t ? "var(--navy)" : undefined, color: tab === t ? "#fff" : "#2c3036" }}>
            {t}
          </button>
        ))}
      </div>
      <div className="row gap6" style={{ flexWrap: "wrap" }}>
        {["♥ Favorites", "Job", "Before/After", "Estimate", "Invoice", "Chat", "Deal", "Inspection", "Expense", "Signed", "Uploaded"].map((c) => (
          <span key={c} className="chip chip-gray">
            {c}
          </span>
        ))}
      </div>
      <Empty icon={<MI name="folder" outlined size={22} />} title={`No ${tab.toLowerCase()} yet`} desc="Files you upload across the app will appear here" style={{ paddingTop: 70 }} />
    </div>
  );
}

export function SignPage() {
  const [tab, setTab] = useState("Active");
  return (
    <div style={{ padding: "12px 16px" }}>
      <div className="small" style={{ marginBottom: 10 }}>
        Send a document once, or save it as a template to send again. Each person signs their own copy.
      </div>
      <div className="row gap10" style={{ marginBottom: 12 }}>
        <SearchBox value="" onChange={() => {}} placeholder="Search documents" style={{ flex: 1, height: 36 }} icon={16} />
        <button className="btn btn-orange">
          <Plus size={15} /> New Document
        </button>
      </div>
      <div className="tabs" style={{ marginBottom: 16 }}>
        {["Active", "Drafts", "Archived"].map((t) => (
          <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)} style={{ fontSize: 12.5 }}>
            {t} (0)
          </button>
        ))}
      </div>
      <div className="card" style={{ padding: 26, textAlign: "center" }}>
        <MI name="inbox" outlined size={22} />
        <div className="small" style={{ marginTop: 6 }}>
          Nothing sent yet. Upload a document, then send it once or save it as a template to reuse.
        </div>
      </div>
    </div>
  );
}

export function MapMeasure() {
  return (
    <div style={{ position: "relative", height: "100%" }}>
      <LockedPage title="MapMeasure Pro" feature="mapTool">
        <Head title="MapMeasure Pro" sub="Measure roofs, siding and lots from satellite imagery" />
        <Empty title="Search an address to start measuring" />
      </LockedPage>
    </div>
  );
}

/* ---------- Atlas ---------- */

export function Atlas() {
  const db = useDB();
  const loc = useLocation();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(loc.pathname.split("/")[2] ?? null);
  useEffect(() => setOpen(loc.pathname.split("/")[2] ?? null), [loc.pathname]);
  const items = [
    ["my-map", "My Map", "Show or hide any layer on your map.", "layers", "#3a82fa"],
    ["areas", "Areas", "Draw zones and track coverage.", "hexagon", "#7b3fc4"],
    ["door-knocking", "Door Knocking", "Knock doors and log every visit in the field.", "door_front", "#119b8a"],
    ["lead-generator", "Lead Generator", "Commercial businesses near your customers, ranked by fit.", "storefront", "#e0562a"],
    ["routing", "Routing", "Put your stops in the smartest driving order.", "alt_route", "#c1268f"],
    ["employees", "Employees", "See who is on the clock and what they are on.", "groups", "#5b6270"],
  ];
  const pins = db.contacts.map((c, k) => ({ c, x: 12 + ((k * 41) % 76), y: 14 + ((k * 29) % 70) }));
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="row gap12" style={{ padding: "8px 16px", borderBottom: "1px solid #eceef2" }}>
        <b className="small">Atlas</b>
        <SearchBox value={q} onChange={setQ} placeholder="Search opportunities..." style={{ flex: 1, height: 38 }} icon={15} />
        <button className="btn" style={{ border: "1.5px solid #f5b04a", background: "#fffaf1", height: 36 }}>
          <MI name="settings" outlined size={16} /> Atlas Settings
        </button>
      </div>
      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        <div className="scroll-thin" style={{ width: 520, flex: "none", overflowY: "auto", padding: "14px 14px", background: "#f6f7f9" }}>
          <div className="row gap8" style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>
            <MI name="diamond" outlined size={16} style={{ color: "#e6a23c" }} /> Atlas · {items.find((i) => i[0] === open)?.[1] ?? "Lead Generator"}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 12 }}>
            {[
              ["YOUR CUSTOMERS", String(db.contacts.length), "Workspace customers"],
              ["HIGH-MATCH NEARBY", "—", "Unlocks when you buy"],
              ["EST. PIPELINE VALUE", "—", "Needs your avg job value"],
            ].map(([l, v, d]) => (
              <div key={l} style={{ background: "#fff", border: "1px solid #e3e6eb", borderRadius: 8, padding: "8px 10px" }}>
                <div style={{ fontSize: 9, fontWeight: 600, color: "#6b7076", letterSpacing: 0.4 }}>{l}</div>
                <div style={{ fontSize: 20, fontWeight: 600 }}>{v}</div>
                <div style={{ fontSize: 9.5, color: "#6b7076" }}>{d}</div>
              </div>
            ))}
          </div>
          {items.map(([k, t, d, ic, col]) => {
            const isOpen = open === k;
            const locked = k === "employees" ? !hasFeature(db.plan.name, "atlasEmployees") : k === "routing" ? !hasFeature(db.plan.name, "routeOptimization") : false;
            return (
              <div key={k} style={{ background: "#fff", border: "1px solid #e3e6eb", borderRadius: 8, marginBottom: 12 }}>
                <button className="row gap12" style={{ width: "100%", height: 66, padding: "0 14px", textAlign: "left" }} onClick={() => setOpen(isOpen ? null : k)}>
                  <span style={{ width: 28, height: 28, borderRadius: 6, background: col + "1f", color: col, display: "grid", placeItems: "center" }}>
                    <MI name={ic} outlined size={16} />
                  </span>
                  <span className="grow">
                    <div style={{ fontSize: 15, fontWeight: 500 }}>{t}</div>
                    <div className="small muted">{d}</div>
                  </span>
                  {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
                {isOpen && (
                  <div style={{ padding: "0 14px 14px" }}>
                    {locked ? (
                      <div className="row gap8" style={{ border: "1px solid #e3e6eb", borderRadius: 6, padding: "10px 12px", fontWeight: 600, fontSize: 14 }}>
                        <Lock size={14} /> {t} is on the Elite and Max plans
                      </div>
                    ) : k === "lead-generator" ? (
                      <div className="small muted">Pick an area on the map to see commercial businesses near your {db.contacts.length} customers, ranked by fit.</div>
                    ) : (
                      db.contacts.slice(0, 5).map((c) => (
                        <div key={c.id} className="row gap8 small" style={{ height: 30 }}>
                          <MI name="place" size={15} style={{ color: "#e53935" }} /> {contactName(c)} <span className="muted">· {c.address.city}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div style={{ flex: 1, position: "relative", background: "radial-gradient(circle at 30% 30%, #5d6b4f, #3e4a36 45%, #2f3929 100%)", overflow: "hidden" }}>
          <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(115deg, transparent 48%, #d9c79a88 48%, #d9c79a88 51%, transparent 51%), linear-gradient(20deg, transparent 60%, #ffffff33 60%, #ffffff33 61%, transparent 61%)" }} />
          {pins.map(({ c, x, y }) => (
            <span key={c.id} className="row gap4" style={{ position: "absolute", left: `${x}%`, top: `${y}%`, color: "#fff", fontSize: 12, fontWeight: 600, textShadow: "0 1px 2px #000" }} title={fullAddress(c.address)}>
              <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#fff", color: "#5b6270", display: "grid", placeItems: "center" }}>
                <MI name="person" size={14} />
              </span>
              {contactName(c)}
            </span>
          ))}
          <div style={{ position: "absolute", left: 16, top: 16, background: "#fff", borderRadius: 6, boxShadow: "var(--shadow)" }}>
            <button style={{ width: 30, height: 30, display: "block" }}>+</button>
            <button style={{ width: 30, height: 30, display: "block", borderTop: "1px solid #eceef2" }}>−</button>
          </div>
          <div style={{ position: "absolute", right: 16, top: 16, display: "flex", flexDirection: "column", gap: 8 }}>
            <button className="btn btn-gray btn-sm" style={{ background: "#fff" }} onClick={() => toast("Click the map to drop a pin")}>
              + Drop a pin
            </button>
            <button className="btn btn-gray btn-sm" style={{ background: "#fff" }} onClick={() => toast("Draw an area to track coverage")}>
              ◇ Draw area
            </button>
          </div>
          <button style={{ position: "absolute", left: 18, bottom: 18, width: 46, height: 46, borderRadius: "50%", background: "#f5b04a", color: "#fff", fontSize: 22, fontWeight: 700 }}>?</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Inbox ---------- */

export function ScheduleRequests() {
  return <div style={{ height: "100%", display: "grid", placeItems: "center", fontSize: 13 }}>No Requests Yet</div>;
}

export function ContactRequests() {
  const nav = useNavigate();
  return (
    <div>
      <Strip title="Contact Forms" />
      <div style={{ padding: "12px 16px", maxWidth: 840 }}>
        <div className="small" style={{ marginBottom: 10 }}>
          Capture leads from your website.
        </div>
        <div className="row gap8" style={{ marginBottom: 14 }}>
          <button className="btn btn-outline btn-sm">All Forms</button>
          <button className="btn btn-navy btn-sm" onClick={() => nav("/settings/contact-forms")}>
            <Plus size={14} /> New Form
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 14 }}>
          {[
            ["inbox", "0", "Total Submissions"],
            ["hourglass_empty", "0", "Pending Review"],
            ["check_circle_outline", "—%", "Acceptance Rate"],
            ["description", "0", "Active Forms"],
          ].map(([ic, v, l]) => (
            <div key={l} className="card" style={{ padding: 12 }}>
              <MI name={ic} outlined size={18} style={{ color: "#5b6270" }} />
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{v}</div>
              <div className="tiny muted">{l}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <HCard icon={<MI name="inbox" outlined size={17} />} title="Recent Submissions" right={<span className="small link">View All</span>}>
            <Empty icon={<MI name="inbox" outlined size={20} />} title="No submissions yet" desc="Share your form to start collecting leads" />
          </HCard>
          <HCard icon={<MI name="description" outlined size={17} />} title="Your Forms" right={<span className="small link">See All</span>}>
            <Empty icon={<MI name="description" outlined size={20} />} title="No forms yet" desc="Create your first form to start capturing leads">
              <button className="btn btn-navy btn-xs" style={{ marginTop: 8 }}>
                <Plus size={12} /> New Form
              </button>
            </Empty>
          </HCard>
          <HCard icon={<MI name="hub" outlined size={17} />} title="Channels" right={<span className="small link">Manage</span>}>
            <div className="row gap6" style={{ padding: 12, flexWrap: "wrap" }}>
              {[
                ["Email", "#dcf3e2", "#2c8a45"],
                ["Phone", "#fdf0dc", "#b56a00"],
                ["Referral", "#fbe3f3", "#c1268f"],
                ["Walk-in", "#e3f2fc", "#2f7fc1"],
              ].map(([t, bg, fg]) => (
                <span key={t} className="chip" style={{ background: bg, color: fg, borderRadius: 12 }}>
                  {t}
                </span>
              ))}
            </div>
          </HCard>
          <HCard icon={<MI name="link" size={17} />} title="Quick Links">
            {["How to Integrate", "Analytics", "API Keys"].map((t) => (
              <div key={t} className="row" style={{ height: 38, padding: "0 12px", borderBottom: "1px solid #eceef2", fontSize: 13 }}>
                <span className="grow">{t}</span>
                <ChevronRight size={14} />
              </div>
            ))}
          </HCard>
        </div>
      </div>
    </div>
  );
}

export function Messages() {
  const [channel, setChannel] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<string[]>([]);
  const [t, setT] = useState("");
  return (
    <div className="row gap16" style={{ padding: 16, height: "100%", alignItems: "stretch" }}>
      <div className="card" style={{ width: 300, display: "flex", flexDirection: "column" }}>
        <div className="row gap8" style={{ padding: 14, fontSize: 16, fontWeight: 600, borderBottom: "1px solid #eceef2" }}>
          <MI name="chat_bubble_outline" size={19} /> Channels
        </div>
        <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8, borderBottom: "1px solid #eceef2" }}>
          <button className="btn btn-navy" style={{ justifyContent: "flex-start" }} onClick={() => setChannel("All Employees")}>
            <Users size={14} /> All Employees
          </button>
          <button className="btn btn-navy" style={{ justifyContent: "flex-start" }}>
            <Plus size={14} /> Custom Group
          </button>
        </div>
        {channel ? (
          <button className="row gap8" style={{ padding: "10px 14px", background: "#f2f5fa", fontWeight: 600, fontSize: 13 }}>
            # {channel}
          </button>
        ) : (
          <Empty icon={<MI name="chat_bubble_outline" size={22} />} title="" desc="No channels yet" style={{ flex: 1 }} />
        )}
      </div>
      <div className="card grow" style={{ display: "flex", flexDirection: "column" }}>
        {channel ? (
          <>
            <div style={{ padding: 14, borderBottom: "1px solid #eceef2", fontWeight: 600 }}># {channel}</div>
            <div style={{ flex: 1, padding: 14, overflow: "auto" }}>
              {msgs.map((m, k) => (
                <div key={k} style={{ marginBottom: 8 }}>
                  <b className="small">Kole Gale</b>
                  <div style={{ fontSize: 14 }}>{m}</div>
                </div>
              ))}
            </div>
            <form
              className="row gap8"
              style={{ padding: 12, borderTop: "1px solid #eceef2" }}
              onSubmit={(e) => {
                e.preventDefault();
                if (t.trim()) setMsgs([...msgs, t]);
                setT("");
              }}
            >
              <input className="input" value={t} onChange={(e) => setT(e.target.value)} placeholder="Message your team" />
              <button className="btn btn-navy" style={{ height: 40 }}>
                Send
              </button>
            </form>
          </>
        ) : (
          <Empty icon={<MI name="chat_bubble_outline" size={30} />} title="" desc="Select a channel to start messaging" style={{ flex: 1 }} />
        )}
      </div>
    </div>
  );
}

/* ---------- Phone ---------- */

export function VirtualCallTeam() {
  const [dir, setDir] = useState("Inbound");
  return (
    <div style={{ width: 740, maxWidth: "100%", margin: "0 auto", padding: "8px 16px" }}>
      <div className="tabs" style={{ marginBottom: 12 }}>
        {["Calls (0)", "Outbound Calls", "Agents", "Knowledge", "Numbers", "Billing", "Settings"].map((t, k) => (
          <button key={t} className={`tab ${k === 0 ? "active" : ""}`} style={{ fontSize: 12.5, padding: "8px 10px" }}>
            {t}
          </button>
        ))}
      </div>
      <div className="row" style={{ background: "#f1f4f8", borderRadius: 8, padding: 4, marginBottom: 10 }}>
        {["Inbound", "Outbound"].map((d) => (
          <button key={d} onClick={() => setDir(d)} style={{ flex: 1, height: 40, borderRadius: 6, background: dir === d ? "var(--navy)" : undefined, color: dir === d ? "#fff" : "#2c3036", fontSize: 13 }}>
            {d === "Inbound" ? "↙" : "↗"} {d} (0)
          </button>
        ))}
      </div>
      <SearchBox value="" onChange={() => {}} placeholder="Search by name, phone, email..." style={{ marginBottom: 10 }} />
      <div className="row gap10" style={{ marginBottom: 30 }}>
        <SelectBox value="All (0)" options={["All (0)"]} onChange={() => {}} style={{ flex: 1, height: 34 }} />
        <button className="btn btn-outline btn-sm">☐ Select</button>
      </div>
      <Empty icon={<MI name="phone_missed" size={30} />} title="" desc="No call logs available" />
    </div>
  );
}

export function ClientHub() {
  const toast = useToast();
  return (
    <div style={{ width: 660, maxWidth: "100%", margin: "0 auto", padding: "40px 16px" }}>
      <div style={{ fontSize: 28, fontWeight: 700 }}>Two-way text messaging</div>
      <div style={{ fontSize: 15, color: "#4b5058", margin: "8px 0 22px" }}>Text your customers from one number they recognize, and read every reply right here.</div>
      <div className="card" style={{ padding: 28 }}>
        <div style={{ height: 88, background: "#f2f4f7", borderRadius: 8, display: "grid", placeItems: "center", fontSize: 22, letterSpacing: 4, color: "#9aa0a8" }}>(•••) •••-••••</div>
        <div style={{ fontSize: 17, fontWeight: 600, marginTop: 20 }}>Request your business number</div>
        <div className="small" style={{ color: "#4b5058", margin: "6px 0 16px" }}>
          Choose three area codes you'd be happy with. Our team reserves the first one available and switches messaging on for you.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
          {["212", "310", "786"].map((p, k) => (
            <label key={p} className="tiny">
              {["1st", "2nd", "3rd"][k]} choice
              <input className="input" placeholder={p} style={{ marginTop: 4, textAlign: "center", letterSpacing: 3, background: "#f2f4f7", border: 0 }} defaultValue={k === 0 ? "610" : ""} />
            </label>
          ))}
        </div>
        <div className="tiny muted" style={{ margin: "10px 0 18px" }}>
          An area code is the first three digits of a phone number. 212 is New York, 310 is Los Angeles.
        </div>
        <div className="row gap12" style={{ borderTop: "1px solid #eceef2", paddingTop: 18 }}>
          <button className="btn btn-navy" onClick={() => toast("Number request sent")}>
            Send request
          </button>
          <span className="small muted">Most numbers are ready within one business day.</span>
        </div>
      </div>
    </div>
  );
}

export function VoiceCalls() {
  const [tab, setTab] = useState("Recents");
  return (
    <div style={{ height: "100%", position: "relative" }}>
      <div style={{ textAlign: "center", fontSize: 17, fontWeight: 500, padding: "16px 0 10px" }}>{tab}</div>
      <div className="row" style={{ borderBottom: "1px solid #eceef2" }}>
        {["Recents", "Voicemails"].map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex: 1, height: 34, fontSize: 12, color: tab === t ? "#1d2025" : "#8a9098", borderBottom: tab === t ? "2px solid #2e3a5c" : "2px solid transparent" }}>
            {t}
          </button>
        ))}
      </div>
      <button style={{ position: "absolute", right: 18, bottom: 18, width: 54, height: 54, borderRadius: 14, background: "#2fb36d", color: "#fff", display: "grid", placeItems: "center" }} aria-label="Dial">
        <Phone size={22} fill="#fff" />
      </button>
    </div>
  );
}

/* ---------- Employees ---------- */

function EmployeeRow({ m }: { m: TeamMember }) {
  const db = useDB();
  const active = db.jobs.find((j) => j.timerStart && j.crew.includes(m.id));
  return (
    <div className="row gap10" style={{ background: "#fff", border: "1px solid #e6e9ef", borderRadius: 8, padding: "8px 12px" }}>
      <span style={{ width: 28, height: 28, borderRadius: 6, background: m.color, color: "#fff", display: "grid", placeItems: "center", fontSize: 10, fontWeight: 700 }}>{initials(m.name)}</span>
      <span className="grow">
        <div className="small bold">
          {m.name} {m.login && <span className="status-dot" style={{ background: "#2fb36d", marginLeft: 4 }} />}
        </div>
        <div className="tiny muted">{m.email}</div>
      </span>
      <span style={{ textAlign: "right" }}>
        <div className="tiny muted">{m.role}</div>
        <div className="tiny">{active ? `On Job #${active.number}` : "Not clocked in"}</div>
      </span>
    </div>
  );
}

function MemberForm({ initial, onClose }: { initial?: TeamMember; onClose: () => void }) {
  const toast = useToast();
  const COLORS = ["#1a2c55", "#e6a23c", "#309e46", "#3a82fa", "#9d26b3", "#da3230", "#119b8a", "#5b6270"];
  const [m, setM] = useState<TeamMember>(initial ?? { id: "t" + Date.now().toString(36), name: "", role: "Field Crew", email: "", phone: "", color: COLORS[Math.floor(Math.random() * COLORS.length)], login: false, permissions: ["jobs", "calendar", "time"] });
  return (
    <Modal onClose={onClose} width={440}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 14 }}>{initial ? "Edit Team Member" : "Invite Team Member"}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <input className="input" style={{ gridColumn: "span 2" }} autoFocus placeholder="Full name" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
          <input className="input" placeholder="Email" value={m.email} onChange={(e) => setM({ ...m, email: e.target.value })} />
          <input className="input" placeholder="Phone" value={m.phone} onChange={(e) => setM({ ...m, phone: e.target.value })} />
          <select className="input" value={m.role} disabled={m.role === "Owner"} onChange={(e) => setM({ ...m, role: e.target.value as TeamMember["role"] })}>
            {(m.role === "Owner" ? ["Owner"] : ["Admin", "Office", "Field Crew"]).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <div className="row gap6">
            {COLORS.map((c) => (
              <button key={c} onClick={() => setM({ ...m, color: c })} style={{ width: 20, height: 20, borderRadius: "50%", background: c, outline: m.color === c ? "2px solid #1f2329" : "none", outlineOffset: 2 }} aria-label="Color" />
            ))}
          </div>
        </div>
        <div className="row" style={{ marginTop: 12, background: "#f2f5fa", borderRadius: 6, padding: "8px 10px" }}>
          <span className="grow">
            <div className="small bold">App login (uses a seat)</div>
            <div className="tiny muted">Off = crew member you schedule, who doesn't sign in.</div>
          </span>
          <Toggle on={m.login} onChange={(v) => setM({ ...m, login: v })} navy />
        </div>
        <button
          className="btn btn-navy btn-block"
          style={{ height: 42, marginTop: 16 }}
          disabled={!m.name.trim()}
          onClick={() => {
            update((d) => {
              const i = d.team.findIndex((x) => x.id === m.id);
              if (i >= 0) d.team[i] = m;
              else d.team.push(m);
            });
            toast(initial ? "Team member saved" : `${m.name} added to your team`);
            onClose();
          }}
        >
          {initial ? "Save" : "Add to Team"}
        </button>
      </div>
    </Modal>
  );
}

export function EmployeesOverview() {
  const nav = useNavigate();
  const db = useDB();
  return (
    <div style={{ padding: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
      <HCard icon={<Users size={16} />} title={<span className="row gap8">Employees <span className="chip chip-gray" style={{ height: 18, fontSize: 10.5 }}>{db.team.length} Total • {db.crews.length} Crews</span></span>} right={<button className="btn btn-outline btn-xs" onClick={() => nav("/employees/employees")}>Manage</button>} bodyStyle={{ background: "transparent", border: 0, padding: 8, minHeight: 300, display: "flex", flexDirection: "column", gap: 8 }}>
        {db.team.map((m) => (
          <EmployeeRow key={m.id} m={m} />
        ))}
      </HCard>
      <HCard icon={<TrendingUp size={16} />} title="Sales Tracker" right={<button className="btn btn-outline btn-xs" onClick={() => nav("/employees/sales-tracker")}>View Report</button>} bodyStyle={{ minHeight: 300, padding: 14 }}>
        <div className="small muted">YTD sales by employee</div>
        <div className="row" style={{ marginTop: 12, height: 34, borderBottom: "1px solid #eceef2" }}>
          <span className="grow small bold">
            {db.user.firstName} {db.user.lastName}
          </span>
          <b>{money(db.invoices.reduce((s, i) => s + i.payments.reduce((a, p) => a + p.amount, 0), 0))}</b>
        </div>
      </HCard>
      <HCard icon={<MI name="place" size={17} />} title="Live Crew Tracker" right={<button className="btn btn-outline btn-xs" onClick={() => nav("/employees/live-tracker")}>Manage</button>} bodyStyle={{ minHeight: 200 }}>
        <Empty title="" desc="No employees are sharing their location" />
      </HCard>
      <HCard icon={<MI name="chat" size={17} />} title="Communication" right={<button className="btn btn-outline btn-xs" onClick={() => nav("/employees/messages")}>Manage</button>} bodyStyle={{ minHeight: 200, padding: 14 }}>
        <div className="small muted">No recent chats available</div>
        <div className="small bold" style={{ marginTop: 20 }}>
          Recent Chats (0)
        </div>
      </HCard>
    </div>
  );
}

export function EmployeesList() {
  const [tab, setTab] = useState("Team");
  const toast = useToast();
  const nav = useNavigate();
  const db = useDB();
  const [editing, setEditing] = useState<TeamMember | "new" | null>(null);
  const [crewDraft, setCrewDraft] = useState<Crew | null>(null);
  const seats = PLANS.find((p) => p.name === db.plan.name)?.users ?? 1;
  const seatsUsed = db.team.filter((t) => t.login).length;
  return (
    <div style={{ padding: 16, maxWidth: 860 }}>
      <div className="small" style={{ marginBottom: 10 }}>
        Your team members, their roles, and what they can access.
      </div>
      <div className="row" style={{ background: "#f1f4f8", borderRadius: 8, padding: 3, marginBottom: 12 }}>
        {[
          ["Team", "person"],
          ["Crews", "groups"],
          ["Overview", "grid_view"],
        ].map(([t, ic]) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex: 1, height: 30, borderRadius: 6, background: tab === t ? "#fff" : undefined, fontSize: 12.5, boxShadow: tab === t ? "var(--shadow-sm)" : undefined }}>
            <MI name={ic} outlined size={13} /> {t}
          </button>
        ))}
      </div>
      {tab === "Team" && (
        <div className="card">
          <div className="row gap8" style={{ padding: "10px 12px", borderBottom: "1px solid #eceef2" }}>
            <span className="grow">
              <div className="small bold">Team members</div>
              <div className="tiny muted" style={{ color: seatsUsed > seats ? "#d23b2f" : undefined }}>
                {seatsUsed} of {seats} seats used{seatsUsed > seats ? " · add seats or upgrade" : ""}
              </div>
            </span>
            <button className="btn btn-outline btn-xs" onClick={() => nav("/settings/users-permissions")}>
              Permission Presets
            </button>
            <button className="btn btn-outline btn-xs" onClick={() => nav("/resources/subscription")}>
              Manage Seats
            </button>
            <button className="btn btn-navy btn-xs" onClick={() => setEditing("new")}>
              + Invite
            </button>
          </div>
          {db.team.map((m) => (
            <div key={m.id} className="row gap10" style={{ padding: "10px 12px", borderBottom: "1px solid #f0f1f4" }}>
              <span style={{ width: 30, height: 30, borderRadius: 7, background: m.color, color: "#fff", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700 }}>{initials(m.name)}</span>
              <span className="grow">
                <div className="small bold">
                  {m.name} <span className={`chip ${m.role === "Owner" ? "chip-green" : "chip-gray"}`} style={{ height: 16, fontSize: 9.5 }}>{m.role}</span>
                </div>
                <div className="tiny muted">
                  {m.email || "no email"} · {m.login ? "App login" : "No login (crew only)"} · {db.jobs.filter((j) => j.crew.includes(m.id) && !j.done && j.start).length} upcoming jobs
                </div>
              </span>
              <button onClick={() => setEditing(m)} aria-label="Edit">
                <MI name="edit" size={15} />
              </button>
              {m.role !== "Owner" && (
                <button
                  onClick={() => {
                    if (!confirm(`Remove ${m.name}? They'll be unassigned from their jobs.`)) return;
                    update((d) => {
                      d.team = d.team.filter((x) => x.id !== m.id);
                      d.jobs.forEach((j) => (j.crew = j.crew.filter((x) => x !== m.id)));
                      d.crews.forEach((c) => (c.memberIds = c.memberIds.filter((x) => x !== m.id)));
                    });
                    toast(`${m.name} removed`);
                  }}
                  aria-label="Remove"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {tab === "Crews" && (
        <div className="card">
          <div className="row" style={{ padding: "10px 12px", borderBottom: "1px solid #eceef2" }}>
            <span className="grow">
              <div className="small bold">Crews</div>
              <div className="tiny muted">Group people so you can assign a whole crew to a job in one tap.</div>
            </span>
            <button className="btn btn-navy btn-xs" onClick={() => setCrewDraft({ id: "cr" + Date.now().toString(36), name: "", memberIds: [] })}>
              + New Crew
            </button>
          </div>
          {crewDraft && (
            <div style={{ padding: 12, borderBottom: "1px solid #eceef2", background: "#f8f9fb" }}>
              <input className="input" autoFocus placeholder="Crew name (e.g. Crew B)" value={crewDraft.name} onChange={(e) => setCrewDraft({ ...crewDraft, name: e.target.value })} />
              <div className="row gap8" style={{ flexWrap: "wrap", margin: "10px 0" }}>
                {db.team.map((m) => {
                  const on = crewDraft.memberIds.includes(m.id);
                  return (
                    <button key={m.id} className={`pill-chip ${on ? "on" : ""}`} onClick={() => setCrewDraft({ ...crewDraft, memberIds: on ? crewDraft.memberIds.filter((x) => x !== m.id) : [...crewDraft.memberIds, m.id] })}>
                      {m.name}
                    </button>
                  );
                })}
              </div>
              <div className="row gap8" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-outline btn-sm" onClick={() => setCrewDraft(null)}>
                  Cancel
                </button>
                <button
                  className="btn btn-navy btn-sm"
                  disabled={!crewDraft.name.trim() || !crewDraft.memberIds.length}
                  onClick={() => {
                    update((d) => {
                      const i = d.crews.findIndex((c) => c.id === crewDraft.id);
                      if (i >= 0) d.crews[i] = crewDraft;
                      else d.crews.push(crewDraft);
                    });
                    setCrewDraft(null);
                  }}
                >
                  Save Crew
                </button>
              </div>
            </div>
          )}
          {db.crews.length === 0 && !crewDraft && <Empty title="No crews yet" desc="Create a crew to assign several people at once." />}
          {db.crews.map((c) => (
            <div key={c.id} className="row gap10" style={{ padding: "10px 12px", borderBottom: "1px solid #f0f1f4" }}>
              <MI name="groups" size={20} />
              <span className="grow">
                <div className="small bold">{c.name}</div>
                <div className="tiny muted">{c.memberIds.map((id) => db.team.find((t) => t.id === id)?.name).filter(Boolean).join(", ")}</div>
              </span>
              <button onClick={() => setCrewDraft(c)} aria-label="Edit crew">
                <MI name="edit" size={15} />
              </button>
              <button onClick={() => update((d) => void (d.crews = d.crews.filter((x) => x.id !== c.id)))} aria-label="Delete crew">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      {tab === "Overview" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
          {[
            ["Team members", db.team.length],
            ["Crews", db.crews.length],
            ["Unassigned upcoming jobs", db.jobs.filter((j) => j.start && !j.done && !j.crew.length).length],
          ].map(([l, v]) => (
            <div key={l as string} className="card" style={{ padding: 14 }}>
              <div style={{ fontSize: 24, fontWeight: 700 }}>{v}</div>
              <div className="small muted">{l}</div>
            </div>
          ))}
        </div>
      )}
      {editing && <MemberForm initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function LiveTracker() {
  const [share, setShare] = useState(false);
  return (
    <div style={{ padding: 16 }}>
      <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 12 }}>Live Crew Trackers</div>
      <div className="card" style={{ padding: 28, textAlign: "center", marginBottom: 12 }}>
        <span style={{ width: 44, height: 44, borderRadius: 10, background: "#fde3e1", color: "#d23b2f", display: "inline-grid", placeItems: "center" }}>
          <MI name="block" size={24} />
        </span>
        <div className="bold" style={{ marginTop: 8 }}>
          Location Access Blocked
        </div>
        <div className="small muted">Your browser is blocking location for this site — retrying alone won't work.</div>
        <div className="row gap8" style={{ justifyContent: "center", marginTop: 12 }}>
          <button className="btn btn-red btn-sm">How to Fix</button>
          <button className="btn btn-navy btn-sm">Try Again</button>
        </div>
      </div>
      <div className="card row" style={{ padding: "10px 14px", marginBottom: 12 }}>
        <MI name="share_location" size={18} />
        <span className="grow" style={{ marginLeft: 8 }}>
          <div className="small bold">Share Location</div>
          <div className="tiny muted">Clock in to share your location</div>
        </span>
        <Toggle on={share} onChange={setShare} navy />
      </div>
      <Empty icon={<MI name="location_off" size={24} />} title="" desc="No employees are currently sharing their location" />
    </div>
  );
}

export function TimeTracker() {
  const toast = useToast();
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [entries, setEntries] = useState<{ s: number; e: number }[]>(() => JSON.parse(localStorage.getItem("acres-time") ?? "[]"));
  const [tab, setTab] = useState("My Time");
  useEffect(() => {
    if (!start) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [start]);
  const el = start ? Math.floor((now - start) / 1000) : 0;
  const fmt = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
      <Head
        title="Time Tracking"
        sub="Track employee hours and manage time entries"
        right={
          <button className="btn btn-navy">
            <Plus size={15} /> Actions <ChevronDown size={14} />
          </button>
        }
      />
      <div className="row" style={{ justifyContent: "center" }}>
        <div className="tabs">
          {[
            ["My Time", entries.length],
            ["Employee Time", 0],
            ["Employees", 1],
            ["Job Times", 0],
          ].map(([t, n]) => (
            <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t as string)} style={{ fontSize: 13 }}>
              {t} <span className="count">{n}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="row" style={{ margin: "14px 24px", background: "#f1f4f8", borderRadius: 10, padding: "16px 22px" }}>
        <span className="grow">
          <div className="small">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
          <div style={{ fontSize: 42, fontWeight: 500, letterSpacing: 1 }}>{fmt(el)}</div>
        </span>
        <button
          className="btn"
          style={{ background: start ? "#da3230" : "#43a047", color: "#fff", height: 42, width: 136 }}
          onClick={() => {
            if (start) {
              const next = [...entries, { s: start, e: Date.now() }];
              setEntries(next);
              localStorage.setItem("acres-time", JSON.stringify(next));
              setStart(null);
              toast("Clocked out");
            } else {
              setStart(Date.now());
              setNow(Date.now());
            }
          }}
        >
          {start ? <><Clock size={15} /> Clock Out</> : <><Play size={14} fill="#fff" /> Clock In</>}
        </button>
      </div>
      <div className="row gap10" style={{ padding: "0 24px 12px" }}>
        <SearchBox value="" onChange={() => {}} placeholder="Search by employee, customer, or job..." style={{ flex: 1 }} />
        <SelectBox value="Last 30 Days" options={["Last 30 Days"]} onChange={() => {}} style={{ width: 150 }} />
        <SelectBox value="● All" options={["● All"]} onChange={() => {}} style={{ width: 420 }} />
      </div>
      <div style={{ margin: "0 24px", flex: 1, minHeight: 240, background: "#f1f4f8", borderRadius: 10, padding: 12 }}>
        {entries.length === 0 ? (
          <Empty icon={<Clock size={30} />} title="No time entries found" desc="Clock in or add a manual time entry to get started" />
        ) : (
          entries.map((x, k) => (
            <div key={k} className="row" style={{ height: 44, background: "#fff", borderRadius: 6, padding: "0 12px", marginBottom: 6, fontSize: 13 }}>
              <CircleCheck size={15} color="#309e46" />
              <span className="grow" style={{ marginLeft: 8 }}>
                {new Date(x.s).toLocaleString()} → {new Date(x.e).toLocaleTimeString()}
              </span>
              <b>{fmt(Math.floor((x.e - x.s) / 1000))}</b>
            </div>
          ))
        )}
      </div>
      <PagerNumbered from={entries.length ? 1 : 0} to={entries.length} total={entries.length} />
    </div>
  );
}

export function SalesTracker() {
  const db = useDB();
  const paid = db.invoices.reduce((s, i) => s + i.payments.reduce((a, p) => a + p.amount, 0), 0);
  const quoted = db.estimates.reduce((s, e) => s + docTotals(e).total, 0);
  return (
    <div style={{ padding: 10, height: "100%" }}>
      <div style={{ background: "#f1f4f8", borderRadius: 10, height: "100%", padding: 14 }}>
        <div className="row gap10">
          <span style={{ fontSize: 17, fontWeight: 600 }}>Sales Tracker</span>
          <SelectBox value="This Year (YTD)" options={["This Year (YTD)"]} onChange={() => {}} style={{ height: 32, width: 140, fontSize: 12.5 }} />
          <SelectBox value="All Employees" options={["All Employees"]} onChange={() => {}} style={{ height: 32, width: 170, fontSize: 12.5 }} />
          <span className="grow" />
          <button className="btn btn-outline btn-sm">
            <Download size={13} /> Export
          </button>
          <button className="icon-btn sm">
            <RefreshCw size={14} />
          </button>
        </div>
        <div className="card" style={{ marginTop: 14 }}>
          <table className="qt">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Estimates</th>
                <th>Quoted</th>
                <th>Won</th>
                <th>Collected</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="t-name">
                  {db.user.firstName} {db.user.lastName}
                </td>
                <td>{db.estimates.length}</td>
                <td>{money(quoted)}</td>
                <td>{db.estimates.filter((e) => e.status === "accepted" || e.status === "paid").length}</td>
                <td style={{ fontWeight: 600 }}>{money(paid)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ActivityLog() {
  const db = useDB();
  const entries = [
    ...db.estimates.flatMap((e) => e.log.map((l) => ({ ...l, what: `Estimate #${e.number}` }))),
    ...db.invoices.flatMap((i) => i.log.map((l) => ({ ...l, what: `Invoice ${i.number}` }))),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div>
      <Head title="Activity Log" sub="Everything your team did, newest first" />
      <div style={{ margin: "0 24px" }} className="card">
        {entries.slice(0, 60).map((e, k) => (
          <div key={k} className="row gap10" style={{ height: 46, padding: "0 14px", borderBottom: "1px solid #eceef2" }}>
            <History size={15} color="#8a9098" />
            <b className="small" style={{ width: 120 }}>
              {e.what}
            </b>
            <span className="grow small">{e.text}</span>
            <span className="tiny muted">{new Date(e.at).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Marketing ---------- */

export function WebsiteBuilder() {
  const nav = useNavigate();
  return (
    <div style={{ display: "flex", height: "100%" }}>
      <div style={{ width: 200, borderRight: "1px solid #eceef2", padding: 8, display: "flex", flexDirection: "column" }}>
        <div className="row gap8 small bold" style={{ height: 36, padding: "0 8px" }}>
          <MI name="web" outlined size={17} /> Website Builder
        </div>
        <div className="row gap8 small" style={{ height: 34, padding: "0 8px", background: "#f1f3f6", borderRadius: 6, marginTop: 10, fontWeight: 600 }}>
          <MI name="desktop_windows" outlined size={16} /> Websites
        </div>
        <span className="grow" />
        <button className="row gap4 tiny muted" style={{ padding: 8 }} onClick={() => nav("/dashboard")}>
          <ChevronLeft size={12} /> Back to {BRAND}
        </button>
      </div>
      <div style={{ flex: 1, background: "#c4c4c4", display: "grid", placeItems: "center" }}>
        <div className="card" style={{ padding: 24, textAlign: "center", width: 320 }}>
          <MI name="web" outlined size={32} />
          <div className="bold" style={{ marginTop: 8 }}>
            No websites yet
          </div>
          <div className="small muted" style={{ margin: "6px 0 14px" }}>
            Launch a painting website that sends leads to your inbox.
          </div>
          <button className="btn btn-navy">
            <Plus size={14} /> New Website
          </button>
        </div>
      </div>
    </div>
  );
}

export function Automations() {
  const [tab, setTab] = useState("Dashboard");
  return (
    <div style={{ position: "relative", height: "100%" }}>
      <LockedPage title="Automation Campaigns" feature="automations">
        <div style={{ maxWidth: 860, margin: "0 auto", padding: "20px 16px" }}>
          <span className="chip chip-gray">‹ AUTOMATION</span>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>Automations</div>
          <div className="small muted">Automatic emails and texts triggered by customer actions.</div>
          <div className="row" style={{ borderBottom: "1px solid #eceef2", marginTop: 16 }}>
            {["Dashboard", "Templates", "Queue", "History"].map((t) => (
              <button key={t} onClick={() => setTab(t)} style={{ flex: 1, height: 36, fontSize: 12.5, borderBottom: tab === t ? "2px solid #e6a23c" : "2px solid transparent", color: tab === t ? "#1d2025" : "#8a9098" }}>
                {t}
              </button>
            ))}
          </div>
          <Empty title="No automations yet" desc="Follow up on estimates and ask for reviews automatically." />
        </div>
      </LockedPage>
    </div>
  );
}

export function Blasts() {
  const db = useDB();
  const nav = useNavigate();
  const unlocked = hasFeature(db.plan.name, "textEmailBlasts");
  return (
    <div style={{ width: 520, maxWidth: "100%", margin: "0 auto", padding: "30px 16px" }}>
      {!unlocked && (
        <span className="chip chip-gray">
          <Lock size={11} /> Elite plan
        </span>
      )}
      <div style={{ fontSize: 20, fontWeight: 700, marginTop: 8 }}>Text & Email Blasts</div>
      <div className="small" style={{ margin: "4px 0 14px" }}>
        Send one text or email to all your customers in a few taps, and see what it brought back.
      </div>
      <div className="card" style={{ padding: 14, marginBottom: 16 }}>
        <div className="row">
          <span className="grow small bold">✉ Text + Email</span>
          <span className="chip chip-blue">Example</span>
        </div>
        <div className="bold" style={{ marginTop: 8 }}>
          Fall interior special
        </div>
        <div className="tiny muted">Sent Tue · Nov 17 at 7:17 PM · People who haven't been serviced in the last 6 months</div>
        <div className="row" style={{ justifyContent: "space-between", margin: "10px 0", width: 300 }}>
          {[
            ["312", "texts sent"],
            ["290", "emails delivered"],
            ["45%", "opened"],
          ].map(([v, l]) => (
            <div key={l}>
              <div className="bold">{v}</div>
              <div className="tiny muted">{l}</div>
            </div>
          ))}
        </div>
        <div className="small" style={{ background: "#e7f5ea", color: "#2c8a45", borderRadius: 6, padding: "6px 10px", fontWeight: 600 }}>
          ↗ Since it was sent: 14 booked a job · 6 accepted $4,150.00 · 9 paid $3,240.00
        </div>
      </div>
      {[
        ["flag", "Start From a Goal", "Fill open slots, run a seasonal deal or check in after a storm, with the words already written."],
        ["groups", "See Exactly Who Receives It", "Pick tags or a list and see exactly who gets a text or email, and who is left out and why."],
        ["smartphone", "Preview It Like Your Customer", "Check the text on a real-looking phone with each customer's name filled in."],
      ].map(([ic, t, d]) => (
        <div key={t} className="row gap10" style={{ marginBottom: 10, alignItems: "flex-start" }}>
          <span style={{ width: 22, height: 22, borderRadius: 5, border: "1px solid #d6dae1", display: "grid", placeItems: "center" }}>
            <MI name={ic} outlined size={13} />
          </span>
          <span>
            <div className="small bold">{t}</div>
            <div className="tiny muted">{d}</div>
          </span>
        </div>
      ))}
      <div className="tiny muted" style={{ margin: "14px 0" }}>
        Included on the Elite and Max plans, or add Mass Text & Email Campaigns to your plan.
      </div>
      <button className="btn btn-navy btn-block btn-lg" onClick={() => nav("/resources/subscription")}>
        {unlocked ? "New Blast" : "See Plans"}
      </button>
    </div>
  );
}

export function ReviewMultiplier() {
  const toast = useToast();
  const [period, setPeriod] = useState("Month");
  return (
    <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="row" style={{ background: "repeating-linear-gradient(135deg,#1e2a4d 0 8px,#22305a 8px 9px)", color: "#fff", borderRadius: 10, padding: "18px 22px" }}>
        <span className="grow">
          <div className="tiny" style={{ letterSpacing: 1, opacity: 0.8 }}>
            ● YOUR GOOGLE RATING
          </div>
          <div style={{ fontSize: 19, fontWeight: 700, marginTop: 4 }}>Connect your Google Business Profile</div>
          <div className="small" style={{ opacity: 0.85 }}>
            Your rating, your reviews and one-tap replies land here.
          </div>
        </span>
        <button className="btn btn-orange" onClick={() => toast("Google sign-in would open here")}>
          Open Google Reviews
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <div className="card" style={{ padding: 14, display: "flex", flexDirection: "column" }}>
          <div className="tiny bold" style={{ letterSpacing: 0.6, color: "#6b7076" }}>
            ● REQUESTS SENT
          </div>
          <div style={{ fontSize: 30, fontWeight: 700 }}>
            0 <span className="small muted" style={{ fontWeight: 400 }}>after invoice payment</span>
          </div>
          <span className="grow" style={{ minHeight: 60 }} />
          <div className="row" style={{ background: "#f1f3f6", borderRadius: 6, padding: 2 }}>
            {["Year", "Quarter", "Month"].map((p) => (
              <button key={p} onClick={() => setPeriod(p)} style={{ flex: 1, height: 26, borderRadius: 5, fontSize: 11.5, background: period === p ? "#fff" : undefined }}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div className="bold small">Automations + Blasts</div>
          <div className="tiny muted">Automate outreach after jobs, or mass send review requests to your customers via text and email.</div>
          <div style={{ marginTop: 10, height: 66, borderRadius: 6, background: "#cfd3e4", position: "relative" }}>
            <span className="adv-pill" style={{ top: 6, right: 6, height: 20, fontSize: 11 }}>
              <Lock size={10} /> Pro
            </span>
          </div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div className="bold small">Get more reviews</div>
          <div className="tiny muted" style={{ marginBottom: 6 }}>
            Three ways to ask.
          </div>
          {[
            ["layers", "Review platforms", "None added yet"],
            ["mail_outline", "Mass blast", "One-off email or text to every customer"],
            ["headset_mic", "AI call requests", "An agent rings customers and asks"],
          ].map(([ic, t, d]) => (
            <div key={t} className="row gap8" style={{ height: 38, borderTop: "1px solid #eceef2" }}>
              <MI name={ic} outlined size={16} />
              <span className="grow">
                <div className="tiny bold">{t}</div>
                <div className="tiny muted">{d}</div>
              </span>
              <ChevronRight size={13} />
            </div>
          ))}
        </div>
      </div>
      <div className="hcard">
        <div className="hcard-head" style={{ justifyContent: "center" }}>
          <span style={{ color: "#4285f4", fontWeight: 800 }}>G</span> Google Reviews
        </div>
        <div className="hcard-body" style={{ padding: 18, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <div>
            <div className="bold" style={{ fontSize: 17 }}>
              See the reviews you are getting, and reply without leaving {BRAND}
            </div>
            <div className="small muted" style={{ margin: "8px 0 14px" }}>
              Right now this screen only helps you ask for reviews. Connect your Google Business Profile and the reviews you receive land here too — with the ones still waiting on a reply at the top.
            </div>
            {["Sign in to Google", "Approve read and reply access", "Pick your business"].map((t, k) => (
              <div key={t} className="row gap10 small" style={{ marginBottom: 8 }}>
                <span className="count">{k + 1}</span> {t}
              </div>
            ))}
            <button
              className="btn btn-navy"
              style={{ marginTop: 8 }}
              onClick={() => {
                update((d) => void (d.setup.reviewMultiplier = true));
                toast("Review Multiplier is set up");
              }}
            >
              Set up Review Multiplier
            </button>
          </div>
          <div style={{ background: "#f6f7f9", borderRadius: 8, padding: 12 }}>
            <div className="tiny muted" style={{ marginBottom: 8 }}>
              What lands here once you connect
            </div>
            {[
              ["Denise M.", 5, "No — 6 days"],
              ["Rhonda P.", 2, "No — 11 days"],
              ["Luis F.", 5, "Yes"],
            ].map(([n, s, r]) => (
              <div key={n as string} className="row gap8 small" style={{ height: 32, borderBottom: "1px solid #eceef2" }}>
                <span style={{ color: "#f5a524" }}>{"★".repeat(s as number)}</span>
                <span className="grow">{n}</span>
                <span className={`chip ${(r as string).startsWith("Yes") ? "chip-green" : "chip-over"}`}>{r}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function GetMoreCustomers() {
  const tiles = [
    ["web", "Website Builder", "Professional websites made easy", "linear-gradient(135deg,#0b0b3b,#1a1a8a)"],
    ["campaign", "Video Ads", "Custom video ads for your business", "linear-gradient(135deg,#1c1c1c,#8a8a8a)"],
    ["mail", "Postcards", "Direct mail marketing", "linear-gradient(135deg,#0b0b3b,#1a1a8a)"],
    ["trending_up", "Lead Generator", "Meta-verified business contacts", "linear-gradient(135deg,#2b2b2b,#0d0d1a)"],
  ];
  return (
    <div style={{ padding: "30px 56px" }}>
      <div style={{ fontSize: 30, fontWeight: 600 }}>Grow Your Business</div>
      <div style={{ fontSize: 15, color: "#4b5058", margin: "6px 0 30px" }}>Powerful tools to help you get more customers and grow your revenue</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 30 }}>
        {tiles.map(([ic, t, d, bg]) => (
          <div key={t} style={{ height: 330, borderRadius: 10, background: bg, color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 16 }}>
            <span style={{ width: 46, height: 46, borderRadius: 8, background: "rgba(255,255,255,.18)", display: "grid", placeItems: "center" }}>
              <MI name={ic} outlined size={24} />
            </span>
            <div style={{ fontSize: 17, fontWeight: 700, marginTop: 14 }}>{t}</div>
            <div style={{ fontSize: 12.5, opacity: 0.85 }}>{d}</div>
            <span style={{ marginTop: 12, height: 22, padding: "0 12px", borderRadius: 11, border: "1px solid rgba(255,255,255,.6)", fontSize: 11, display: "grid", placeItems: "center" }}>Learn More</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Resources & support ---------- */

export function ResourcesPage() {
  const toast = useToast();
  return (
    <div style={{ padding: "18px 0" }}>
      <div style={{ width: 920, maxWidth: "calc(100% - 32px)", margin: "0 auto", background: "#f1f4f8", borderRadius: 12, padding: "30px 30px 120px", display: "flex", flexDirection: "column", gap: 14 }}>
        {["Academy", "Calculators", "National Averages", "Get Universal Contract", "Marketing Videos", "Get 1000 FREE Postcards", "Get Free Business Insurance Quote", "Get A Website Here"].map((t) => (
          <button key={t} className="btn btn-navy btn-block" style={{ height: 40, fontSize: 15, fontWeight: 700 }} onClick={() => toast(`${t} opens in a new tab`)}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

export function QuickBooksSync() {
  const toast = useToast();
  return (
    <div style={{ width: 560, maxWidth: "100%", margin: "50px auto", padding: 16, textAlign: "center" }}>
      <span style={{ width: 64, height: 64, borderRadius: "50%", background: "#2ca01c", color: "#fff", display: "inline-grid", placeItems: "center", fontSize: 26, fontWeight: 800 }}>qb</span>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: 14 }}>QuickBooks Sync</div>
      <div className="small muted" style={{ margin: "6px 0 18px" }}>
        Push customers, invoices and payments to QuickBooks Online automatically.
      </div>
      <button className="btn btn-navy btn-lg" onClick={() => toast("QuickBooks connection would open here")}>
        Connect QuickBooks
      </button>
    </div>
  );
}

export function SupportForm({ kind }: { kind: "bug" | "support" | "feature" }) {
  const toast = useToast();
  const nav = useNavigate();
  const [t, setT] = useState("");
  const title = kind === "bug" ? "Report a Bug" : kind === "feature" ? "Suggest a Feature" : "Contact Support";
  return (
    <div style={{ width: 600, maxWidth: "100%", margin: "40px auto", padding: 16 }}>
      <div style={{ fontSize: 22, fontWeight: 700 }}>{title}</div>
      <div className="small muted" style={{ margin: "6px 0 16px" }}>
        {kind === "bug" ? "Tell us what went wrong and what you expected to happen." : kind === "feature" ? "What should we build next?" : "We usually reply within one business day."}
      </div>
      <textarea className="textarea" style={{ minHeight: 160 }} value={t} onChange={(e) => setT(e.target.value)} />
      <button
        className="btn btn-navy"
        style={{ marginTop: 12 }}
        disabled={!t.trim()}
        onClick={() => {
          toast("Thanks! We got your message.");
          nav(-1);
        }}
      >
        Send
      </button>
    </div>
  );
}

export function Logout() {
  const nav = useNavigate();
  return (
    <div style={{ height: "100%", display: "grid", placeItems: "center" }}>
      <div className="card" style={{ padding: 28, width: 340, textAlign: "center" }}>
        <CompanyLogo size={48} />
        <div className="bold" style={{ fontSize: 17, marginTop: 12 }}>
          Sign out of {BRAND}?
        </div>
        <div className="small muted" style={{ margin: "6px 0 18px" }}>
          {isCloud() ? "Anything not yet saved is sent first. Your data stays safe in the cloud." : cloudConfigured ? "You're in demo mode. The sample data stays in this browser." : "This copy has no accounts set up, so your data stays in this browser."}
        </div>
        <div className="row gap10">
          <button className="btn btn-outline grow" onClick={() => nav(-1)}>
            Cancel
          </button>
          <button className="btn btn-navy grow" onClick={() => (cloudConfigured ? void signOutEverywhere() : nav("/dashboard"))}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
