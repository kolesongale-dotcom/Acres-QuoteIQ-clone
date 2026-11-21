import { Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Copy, ImagePlus, Link2, Mail, MapPin, MessageSquare, Pencil, Plus, Printer, Search, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { PaintCalculator } from "../components/PaintCalculator";
import { SendDialog } from "../components/SendDialog";
import { calculate, mergeItems, toEstimate } from "../lib/paintcalc";
import { CompanyLogo } from "../components/Shell";
import { Empty, Menu, MI, Modal, ModalClose, Toggle, usePopover, useToast } from "../components/ui";
import { BRAND } from "../lib/brand";
import { acceptEstimate, contactName, contactPerson, docTotals, invoiceBalance, invoicePaid, invoiceStatus, lineTotal, siteAddress, todayISO } from "../lib/derive";
import { addInterval, fullAddress, initials, mdy, money, moneyPlain, uid, ymd } from "../lib/format";
import { getDB, nextNumber, update, useDB } from "../lib/store";
import type { Address, Adjust, Contact, Estimate, Interval, Invoice, LineItem, Material } from "../lib/types";
import { AerialCard } from "./Contacts";

type Kind = "estimate" | "invoice";
type Step = "customer" | "service" | "edit" | "proposal" | "preview";
type Doc = (Estimate | Invoice) & Partial<Estimate> & Partial<Invoice>;

const plusDays = (from: string, n: number) => {
  const d = new Date(from + "T00:00:00");
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const dueFrom = (terms: string, from: string) => plusDays(from, Number(terms.replace(/\D/g, "")) || 0);

const taxFor = (c: Contact | undefined, companyRate: number): Adjust => ({ mode: "%", value: c?.overrideTax && c.taxRate != null ? c.taxRate : companyRate });

function blankDoc(kind: Kind, contactId: string): Doc {
  const db = getDB();
  const c = db.contacts.find((x) => x.id === contactId);
  const today = todayISO();
  const base = {
    id: (kind === "estimate" ? "e" : "i") + uid(),
    number: 0,
    contactId,
    po: "",
    items: [] as LineItem[],
    discount: { mode: "$", value: 0 } as Adjust,
    tax: taxFor(c, db.company.taxRate),
    convenienceFee: 0,
    footer: "",
    createdBy: `${db.user.firstName} ${db.user.lastName}`,
    comments: [],
    log: [],
  };
  if (kind === "estimate") {
    const ed = db.settings.estimateDefaults;
    return {
      ...base,
      jobId: "",
      kind: "Standard Estimate",
      status: "draft",
      changeOrder: false,
      date: today,
      expiration: ed.expirationDays > 0 ? plusDays(today, ed.expirationDays) : null,
      deposit: ed.depositPct > 0 ? { mode: "%", value: ed.depositPct } : { mode: "$", value: 0 },
      hidePrices: false,
      scopeOfWork: "",
      clientMessage: ed.message,
      materials: [],
    } as Doc;
  }
  const idf = db.settings.invoiceDefaults;
  return { ...base, date: today, created: today, dueDate: dueFrom(idf.terms, today), terms: idf.terms, clientMessage: idf.message, payments: [], tip: 0, sent: {} } as Doc;
}

const iconTile = (size = 38, icon = "format_paint") => (
  <span style={{ width: size, height: size, borderRadius: 9, background: "#2e3a4c", color: "#fff", display: "grid", placeItems: "center", flex: "none", boxShadow: "inset 0 0 0 2px #ffffff22" }}>
    <MI name={icon} outlined size={size * 0.55} />
  </span>
);

/** A fresh editor for each document, so one document never briefly renders as another (e.g. estimate → invoice). */
export function DocEditor({ kind }: { kind: Kind }) {
  const { id } = useParams();
  return <DocEditorView key={`${kind}:${id ?? "new"}`} kind={kind} />;
}

function DocEditorView({ kind }: { kind: Kind }) {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const loc = useLocation();
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const isNew = !id;
  const list = kind === "estimate" ? db.estimates : db.invoices;
  const existing = list.find((x) => x.id === id) as Doc | undefined;
  const qStep = sp.get("step");
  const step: Step = loc.pathname.endsWith("/preview") ? "preview" : loc.pathname.endsWith("/services") ? (qStep === "edit" ? "edit" : qStep === "proposal" ? "proposal" : "service") : "customer";
  const [doc, setDoc] = useState<Doc>(() => existing ?? blankDoc(kind, sp.get("contact") ?? ""));
  useEffect(() => {
    if (existing) setDoc(existing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const [scrolled, setScrolled] = useState(false);
  const Title = kind === "estimate" ? (doc.changeOrder ? "Change Order" : isNew ? "Create Estimate" : "Update Estimate") : isNew ? "Create Invoice" : "Update Invoice";
  const set = (p: Partial<Doc>) => setDoc((d) => ({ ...d, ...p }) as Doc);
  const base = `/crm/${kind === "estimate" ? "estimates" : "invoices"}`;
  const proposalOn = kind === "estimate" && !!doc.proposal?.enabled;

  if (!isNew && !existing) return <Empty title={`${kind === "estimate" ? "Estimate" : "Invoice"} not found`} />;

  const reload = () => {
    const fresh = ((kind === "estimate" ? getDB().estimates : getDB().invoices) as Doc[]).find((x) => x.id === doc.id);
    if (fresh) setDoc(fresh);
  };

  const commit = (d: Doc = doc): Doc => {
    let saved = d;
    if (!saved.number) {
      const number = nextNumber(kind);
      saved = { ...saved, number, log: [{ at: new Date().toISOString(), text: `${kind === "estimate" ? "Estimate" : "Invoice"} created by ${saved.createdBy}` }] } as Doc;
      if (kind === "estimate" && !saved.jobId) {
        const jobNumber = nextNumber("job");
        const jid = "j" + uid();
        update((x) => {
          x.jobs.push({ id: jid, number: jobNumber, contactId: saved.contactId, title: saved.items.find((i) => !i.section)?.name ?? "Estimate", start: undefined, end: undefined, scheduleLater: false, done: false, workflow: "Pending", items: [], crew: [], notes: "", report: "", chemicals: "", createdAt: todayISO(), serviceAddress: saved.serviceAddress });
        });
        saved = { ...saved, jobId: jid } as Doc;
      }
    }
    const final = saved;
    update((x) => {
      const arr = (kind === "estimate" ? x.estimates : x.invoices) as Doc[];
      const i = arr.findIndex((y) => y.id === final.id);
      if (i >= 0) arr[i] = final;
      else arr.unshift(final);
      if (kind === "estimate" && !final.changeOrder) {
        const j = x.jobs.find((y) => y.id === final.jobId);
        if (j && !j.start) {
          j.items = final.items.filter((it) => !it.section).map((it) => ({ ...it }));
          j.serviceAddress = final.serviceAddress;
          if (j.title === "Estimate" && final.items.find((it) => !it.section)) j.title = final.items.find((it) => !it.section)!.name;
        }
      }
    });
    setDoc(final);
    return final;
  };

  const goStep = (s: Step) => {
    if (!doc.contactId) return toast("Choose a customer first");
    const d = commit();
    const to: Record<Step, string> = {
      customer: `${base}/${d.id}/edit`,
      service: `${base}/${d.id}/services`,
      edit: `${base}/${d.id}/services?step=edit`,
      proposal: `${base}/${d.id}/services?step=proposal`,
      preview: `${base}/${d.id}/preview`,
    };
    nav(to[s]);
  };

  const totals = docTotals(doc);
  const nextOf: Partial<Record<Step, Step>> = { service: "edit", edit: proposalOn ? "proposal" : "preview", proposal: "preview" };
  const prevOf: Partial<Record<Step, Step>> = { service: "customer", edit: "service", proposal: "edit" };

  return (
    <div className="fs">
      <div className={`fs-head ${scrolled ? "scrolled" : ""}`}>
        <button
          className="back"
          onClick={() => {
            if (doc.contactId && (doc.number || doc.items.length)) commit();
            nav(base);
          }}
          aria-label="Back"
        >
          <ChevronLeft size={24} />
        </button>
        <div className="fs-title" style={{ fontSize: 20 }}>
          {Title}
        </div>
        {step === "edit" && (
          <span style={{ position: "absolute", right: 14, top: 14, color: "#f5a524" }}>
            <Sparkles size={20} fill="#f5a524" />
          </span>
        )}
      </div>
      {step !== "customer" && (
        <div className="stepper" style={{ padding: step === "edit" ? "0 120px 0 150px" : "0 140px" }}>
          {(["service", "edit", "proposal", "preview"] as const).map((s) => {
            const disabled = s === "proposal" && !proposalOn;
            return (
              <button key={s} className={`${step === s ? "on" : ""} ${disabled ? "dim" : ""}`} onClick={() => !disabled && goStep(s)} title={disabled ? "Turn on “Convert to Proposal” in the Edit step" : undefined}>
                <span>{s[0].toUpperCase() + s.slice(1)}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="fs-body" onScroll={(e) => setScrolled((e.target as HTMLElement).scrollTop > 4)} style={{ position: "relative" }}>
        {step === "edit" && (
          <button onClick={() => toast("AI CoPilot: try “Write with AI” in the Scope of Work section")} style={{ position: "fixed", left: 0, top: "50%", transform: "translateY(-50%)", width: 32, height: 570, background: "var(--navy)", color: "#fff", display: "grid", placeItems: "center", zIndex: 2 }}>
            <span style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={12} color="#f5a524" fill="#f5a524" style={{ transform: "rotate(90deg)" }} /> AI CoPilot
            </span>
          </button>
        )}
        {step === "customer" && <CustomerStep kind={kind} doc={doc} set={set} />}
        {step === "service" && <ServiceStep kind={kind} doc={doc} set={set} save={(p) => commit({ ...doc, ...p } as Doc)} />}
        {step === "edit" && <EditStep kind={kind} doc={doc} set={set} totals={totals} goService={() => goStep("service")} goProposal={() => goStep("proposal")} />}
        {step === "proposal" && <ProposalStep doc={doc} set={set} />}
        {step === "preview" && <PreviewStep kind={kind} doc={doc} commit={commit} reload={reload} />}
      </div>
      {step === "customer" && (
        <div style={{ position: "fixed", left: "50%", bottom: 16, transform: "translateX(-50%)", width: 460, maxWidth: "calc(100% - 32px)" }}>
          <button className="btn btn-navy btn-block" style={{ height: 50, fontSize: 15, borderRadius: 8, boxShadow: "var(--shadow-md)" }} onClick={() => goStep("service")}>
            Next
          </button>
        </div>
      )}
      {(step === "service" || step === "edit" || step === "proposal") && (
        <div className="row" style={{ position: "fixed", left: 0, right: 0, bottom: 0, height: 78, padding: "0 160px", gap: 160, background: "linear-gradient(180deg,#ffffff00,#fff 30%)" }}>
          <button className="btn btn-light grow" style={{ height: 50, maxWidth: 476, fontSize: 14, border: "1px solid #e6e9ef" }} onClick={() => goStep(prevOf[step]!)}>
            Back
          </button>
          <button className="btn btn-navy grow" style={{ height: 50, maxWidth: 712, fontSize: 14, background: "#2e3a5c" }} onClick={() => goStep(nextOf[step]!)}>
            {step === "edit" ? "Proceed" : "Next"}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- customer step ---------------- */

function AddressPicker({ c, value, onChange }: { c: Contact; value?: Address; onChange: (a?: Address) => void }) {
  const options = [{ id: "primary", type: c.type, ...c.address }, ...(c.extraAddresses ?? [])];
  const current = value ? options.find((o) => fullAddress(o) === fullAddress(value))?.id ?? "primary" : "primary";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {options.map((o) => (
        <button key={o.id} onClick={() => onChange(o.id === "primary" ? undefined : { street: o.street, city: o.city, state: o.state, zip: o.zip, country: o.country })} style={{ position: "relative", textAlign: "left", borderRadius: 8, outline: current === o.id ? "2.5px solid #1a2c55" : "none", outlineOffset: 2 }}>
          <AerialCard label={`${o.type === "commercial" ? "Commercial" : "Residential"}${o.id === "primary" ? " · Primary" : ""}`} icon={o.type === "commercial" ? "corporate_fare" : "home"} address={fullAddress(o)} actions={current === o.id ? <span className="chip chip-green">Selected</span> : undefined} />
        </button>
      ))}
    </div>
  );
}

function CustomerStep({ kind, doc, set }: { kind: Kind; doc: Doc; set: (p: Partial<Doc>) => void }) {
  const db = useDB();
  const nav = useNavigate();
  const c = db.contacts.find((x) => x.id === doc.contactId);
  const [billing, setBilling] = useState(false);
  return (
    <div style={{ width: 918, maxWidth: "calc(100% - 32px)", margin: "16px auto 110px", display: "flex", flexDirection: "column", gap: 18 }}>
      {doc.changeOrder && (
        <div className="row gap10" style={{ background: "#f4e8fb", border: "1px solid #e2c6f1", borderRadius: 8, padding: "10px 14px", fontSize: 13.5 }}>
          <MI name="published_with_changes" size={18} style={{ color: "#8a2aa0" }} />
          <span>
            Change order for <b>Estimate #{db.estimates.find((e) => e.id === doc.parentId)?.number}</b>. When the customer accepts it, its services are added to Job #{db.jobs.find((j) => j.id === doc.jobId)?.number}.
          </span>
        </div>
      )}
      <div className="hcard">
        <div className="hcard-head" style={{ height: 40 }}>
          <MI name="person_outline" size={21} />
          <span className="grow" style={{ fontWeight: 500, fontSize: 15.5 }}>
            Customer Details
          </span>
          <button className="btn btn-navy btn-xs" style={{ height: 27, fontSize: 13, fontWeight: 700, padding: "0 22px" }} onClick={() => nav("/crm/contacts/new")}>
            + New Customer
          </button>
        </div>
        <div className="hcard-body" style={{ padding: "14px 16px" }}>
          <div className="row gap16">
            <MI name="person" size={22} />
            <select
              className="input"
              value={doc.contactId}
              disabled={!!doc.changeOrder}
              onChange={(e) => {
                const nc = db.contacts.find((x) => x.id === e.target.value);
                set({ contactId: e.target.value, serviceAddress: undefined, tax: taxFor(nc, db.company.taxRate) });
              }}
              style={{ background: "#f2f5fa", fontStyle: "italic", color: "#5b6270", height: 38 }}
            >
              <option value="">Select a customer</option>
              {db.contacts.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.blacklisted ? "⚠ " : ""}
                  {contactPerson(x)}
                  {x.company ? ` — ${x.company}` : ""}
                  {x.blacklisted ? " (blacklisted)" : ""}
                </option>
              ))}
            </select>
          </div>
          {c?.blacklisted && (
            <div className="small" style={{ background: "#fde3e1", color: "#a8261d", borderRadius: 6, padding: "8px 10px", marginTop: 10 }}>
              <b>{contactPerson(c)} is blacklisted.</b> You can still continue, but double-check before quoting or scheduling.
            </div>
          )}
          {c?.overrideTax && c.taxRate != null && (
            <div className="small" style={{ background: "#eef4fc", color: "#2f5e8f", borderRadius: 6, padding: "8px 10px", marginTop: 10 }}>
              This customer uses a custom tax rate of <b>{c.taxRate}%</b> instead of the company rate.
            </div>
          )}
          {c && (
            <>
              <div style={{ border: "1px solid #e6e9ef", borderRadius: 7, marginTop: 10, overflow: "hidden" }}>
                <div className="row" style={{ height: 40, padding: "0 12px", borderBottom: "1px solid #eceef2" }}>
                  <span className="grow" style={{ fontSize: 14, fontWeight: 600 }}>
                    {kind === "estimate" ? "Estimate" : "Invoice"} Contacts
                  </span>
                  <span className="count">{1 + (c.additional?.length ?? 0)}</span>
                </div>
                <div className="row gap10" style={{ height: 48, padding: "0 12px", background: "#f2f5fa" }}>
                  <MI name="radio_button_checked" size={20} />
                  <span style={{ width: 30, height: 30, borderRadius: "50%", background: "#1f2a44", color: "#fff", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700 }}>{initials(contactPerson(c))}</span>
                  <span className="grow">
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{contactPerson(c)}</div>
                    <div className="tiny muted">Primary · gets the invoice</div>
                  </span>
                  <span className="chip chip-gray" style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5 }}>
                    PRIMARY
                  </span>
                </div>
                {(c.additional ?? []).map((p) => (
                  <div key={p.id} className="row gap10" style={{ height: 46, padding: "0 12px", borderTop: "1px solid #eceef2" }}>
                    <MI name="radio_button_unchecked" size={20} style={{ color: "#9aa0a8" }} />
                    <span style={{ width: 30, height: 30, borderRadius: "50%", background: "#d6d9df", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700 }}>{initials(p.name)}</span>
                    <span className="grow">
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{p.name}</div>
                      <div className="tiny muted">{p.role || "Additional contact"} · gets texts and emails</div>
                    </span>
                  </div>
                ))}
                <button className="row gap10" style={{ height: 46, padding: "0 12px", width: "100%", fontWeight: 600, fontSize: 14, borderTop: "1px solid #eceef2" }} onClick={() => nav(`/crm/contacts/${c.id}`)}>
                  <MI name="add_circle_outline" size={20} /> Add contact
                </button>
              </div>
              <div className="tiny muted" style={{ margin: "6px 0 12px" }}>
                Everyone here gets {kind} texts and emails. Primary receives the {kind}.
              </div>
              <div className="ffield">
                <MI name="call" size={20} />
                <div className="ff-body">
                  <label>Phone Number</label>
                  <input value={c.phone.replace(/[()\s]/g, "").replace(/^\+1/, "+1 ")} readOnly />
                </div>
              </div>
              <div className="ffield" style={{ marginTop: 12 }}>
                <MI name="email" size={20} />
                <div className="ff-body">
                  <label>Email</label>
                  <input value={c.email} readOnly />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      {c && (
        <div className="hcard">
          <div className="hcard-head" style={{ height: 40 }}>
            <MI name="place" outlined size={20} />
            <span className="grow" style={{ fontWeight: 500, fontSize: 15.5 }}>
              Service Address
            </span>
          </div>
          <div className="hcard-body" style={{ padding: "14px 16px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
            <div>
              <div className="small muted" style={{ fontWeight: 500, marginBottom: 6 }}>
                Job address {(c.extraAddresses?.length ?? 0) > 0 && "· tap to choose"}
              </div>
              <AddressPicker c={c} value={doc.serviceAddress} onChange={(a) => set({ serviceAddress: a })} />
              <button className="row gap8" style={{ marginTop: 14, fontWeight: 600, fontSize: 13.5 }} onClick={() => nav(`/crm/contacts/${c.id}`)}>
                <MI name="add_circle_outline" size={17} /> Add new address
              </button>
            </div>
            <div style={{ borderLeft: "1px solid #eceef2", paddingLeft: 12 }}>
              <div className="small muted" style={{ fontWeight: 500, marginBottom: 6 }}>
                Billing address
              </div>
              <div className="row gap8" style={{ fontSize: 13.5, fontWeight: 600 }}>
                <MI name="check_circle_outline" size={16} /> {doc.serviceAddress ? fullAddress(c.address) : "Same as job address"}
              </div>
              <button className="row gap8" style={{ marginTop: 14, fontWeight: 600, fontSize: 13.5 }} onClick={() => setBilling(!billing)}>
                <Plus size={15} /> Set billing address
              </button>
              {billing && <div className="small muted" style={{ marginTop: 10 }}>The billing address is the contact's primary address. Change it on the contact page.</div>}
            </div>
          </div>
        </div>
      )}
      {c && kind === "estimate" && (
        <div className="hcard">
          <div className="hcard-head" style={{ height: 44 }}>
            <MI name="description" outlined size={20} />
            <span className="grow" style={{ fontWeight: 500, fontSize: 15.5 }}>
              Choose Estimate Type
            </span>
            <button className="btn btn-gray btn-xs" style={{ height: 28, fontWeight: 500 }}>
              <CircleHelp size={13} /> Help
            </button>
          </div>
          <div className="hcard-body" style={{ padding: "14px 16px" }}>
            <select className="input" value={doc.kind} onChange={(e) => set({ kind: e.target.value as Estimate["kind"] })} style={{ background: "#f2f5fa", height: 38 }}>
              <option>Standard Estimate</option>
              <option>Quick Estimate</option>
            </select>
            <div className="small" style={{ textAlign: "center", color: "#5b6270", margin: "10px 0 14px" }}>
              Choose Estimate Type. Default: Standard
            </div>
            <ExpirationRow doc={doc} set={set} />
            <PoRow doc={doc} set={set} />
          </div>
        </div>
      )}
      {c && kind === "invoice" && (
        <div className="hcard">
          <div className="hcard-head" style={{ height: 44 }}>
            <MI name="receipt_long" outlined size={20} />
            <span className="grow" style={{ fontWeight: 500, fontSize: 15.5 }}>
              Invoice Terms
            </span>
          </div>
          <div className="hcard-body" style={{ padding: "14px 16px" }}>
            <TermsRows doc={doc} set={set} />
            <PoRow doc={doc} set={set} />
            <RecurringRows doc={doc} set={set} />
          </div>
        </div>
      )}
    </div>
  );
}

function ExpirationRow({ doc, set }: { doc: Doc; set: (p: Partial<Doc>) => void }) {
  return (
    <div className="row" style={{ height: 36 }}>
      <span className="grow" style={{ fontSize: 13.5, fontWeight: 500 }}>
        Expiration date
      </span>
      <label className="row gap6" style={{ fontSize: 13.5, position: "relative", cursor: "pointer" }}>
        {doc.expiration ? mdy(doc.expiration) : "Never"} <MI name="edit_calendar" outlined size={16} />
        <input type="date" value={doc.expiration ?? ""} onChange={(e) => set({ expiration: e.target.value || null })} style={{ position: "absolute", inset: 0, opacity: 0 }} />
      </label>
      {doc.expiration && (
        <button onClick={() => set({ expiration: null })} style={{ marginLeft: 8, color: "#8a9098" }} aria-label="Clear expiration">
          <X size={14} />
        </button>
      )}
    </div>
  );
}

function PoRow({ doc, set }: { doc: Doc; set: (p: Partial<Doc>) => void }) {
  return (
    <div className="row" style={{ height: 44, background: "#f2f5fa", borderRadius: 6, padding: "0 10px", marginTop: 4 }}>
      <span className="grow" style={{ fontSize: 14, fontWeight: 600 }}>
        PO #
      </span>
      <label className="row gap6" style={{ height: 28, border: "1px solid #d6dae1", borderRadius: 5, padding: "0 8px", background: "#f8f9fb", color: "#8a9098", fontSize: 13.5 }}>
        <input value={doc.po} onChange={(e) => set({ po: e.target.value })} placeholder="Optional" style={{ border: 0, background: "transparent", width: 90, textAlign: "right" }} />
        <Pencil size={12} />
      </label>
    </div>
  );
}

function TermsRows({ doc, set }: { doc: Doc; set: (p: Partial<Doc>) => void }) {
  const terms = ["Due Upon Receipt", "Net 7", "Net 15", "Net 21", "Net 30", "Net 60"];
  return (
    <>
      <div className="row" style={{ height: 36 }}>
        <span className="grow" style={{ fontSize: 13.5, fontWeight: 500 }}>
          Terms
        </span>
        <select value={doc.terms} onChange={(e) => set({ terms: e.target.value, dueDate: dueFrom(e.target.value, doc.date) })} style={{ border: 0, background: "transparent", fontSize: 13.5, textAlign: "right" }}>
          {terms.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="row" style={{ height: 36 }}>
        <span className="grow" style={{ fontSize: 13.5, fontWeight: 500 }}>
          Due date
        </span>
        <label className="row gap6" style={{ fontSize: 13.5, position: "relative" }}>
          {mdy(doc.dueDate)} <MI name="edit_calendar" outlined size={16} />
          <input type="date" value={doc.dueDate ?? ""} onChange={(e) => set({ dueDate: e.target.value })} style={{ position: "absolute", inset: 0, opacity: 0 }} />
        </label>
      </div>
    </>
  );
}

function RecurringRows({ doc, set }: { doc: Doc; set: (p: Partial<Doc>) => void }) {
  const sub = doc.subscription;
  if (doc.fromSubscription) return <div className="small muted" style={{ marginTop: 10 }}>Created automatically by a recurring invoice.</div>;
  return (
    <div style={{ marginTop: 10, background: "#f2f5fa", borderRadius: 6, padding: "6px 10px" }}>
      <div className="row" style={{ height: 36 }}>
        <span className="grow">
          <div style={{ fontSize: 14, fontWeight: 600 }}>Recurring invoice</div>
          <div className="tiny muted">A new copy of this invoice is created automatically on each next date.</div>
        </span>
        <Toggle on={!!sub && sub.active !== false} onChange={(v) => set({ subscription: v ? { interval: sub?.interval ?? "Monthly", nextDate: sub?.nextDate ?? addInterval(doc.date, sub?.interval ?? "Monthly"), active: true } : sub ? { ...sub, active: false } : undefined })} navy />
      </div>
      {sub && sub.active !== false && (
        <div className="row gap10" style={{ marginTop: 6, marginBottom: 4 }}>
          <label className="small bold grow">
            Repeats
            <select className="input" style={{ marginTop: 4, height: 34 }} value={sub.interval} onChange={(e) => set({ subscription: { ...sub, interval: e.target.value as Interval } })}>
              {["Weekly", "Monthly", "Quarterly", "Yearly"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label className="small bold grow">
            Next invoice date
            <input className="input" type="date" style={{ marginTop: 4, height: 34 }} value={sub.nextDate} onChange={(e) => set({ subscription: { ...sub, nextDate: e.target.value } })} />
          </label>
        </div>
      )}
    </div>
  );
}

/* ---------------- service step ---------------- */

function ServiceStep({ kind, doc, set, save }: { kind: Kind; doc: Doc; set: (p: Partial<Doc>) => void; save: (p: Partial<Doc>) => void }) {
  const db = useDB();
  const toast = useToast();
  const [calcOpen, setCalcOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const setItem = (i: number, p: Partial<LineItem>) => set({ items: doc.items.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const available = db.services.filter((s) => !doc.items.some((i) => i.name === s.name) && (cat === "All" || s.category === cat) && s.name.toLowerCase().includes(q.toLowerCase()));
  const packages = db.packages.filter((p) => cat === "All" && p.name.toLowerCase().includes(q.toLowerCase()));
  const num = (v: number) => (Number.isFinite(v) ? String(v) : "0");
  return (
    <div style={{ width: 1132, maxWidth: "calc(100% - 32px)", margin: "18px auto 110px" }}>
      <div className="row gap12" style={{ marginBottom: 18 }}>
        <label className="search" style={{ flex: 1, height: 38, background: "#fff" }}>
          <Search size={20} color="#2c3036" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Services" />
        </label>
        <label className="select" style={{ flex: 1, height: 38, background: "#f2f5fa" }}>
          {cat}
          <MI name="arrow_drop_down" size={22} />
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option>All</option>
            {db.categories.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="row gap12" style={{ marginBottom: 12 }}>
        <button className="btn btn-navy grow" style={{ height: 42, borderRadius: 6 }} onClick={() => set({ items: [...doc.items, { id: uid(), name: "New Service", unitPrice: 0, qty: 1, flatRate: 0 }] })}>
          <Plus size={16} strokeWidth={2.6} /> Add Service
        </button>
        {kind === "estimate" && (
          <button className="btn btn-outline grow" style={{ height: 42, borderRadius: 6, fontWeight: 600 }} onClick={() => setCalcOpen(true)}>
            <MI name="format_paint" outlined size={18} /> {doc.calc ? "Edit Painting Calculator" : "Painting Calculator"}
          </button>
        )}
      </div>
      {calcOpen && (
        <PaintCalculator
          initial={doc.calc}
          onClose={() => setCalcOpen(false)}
          onApply={(calc) => {
            const fresh = toEstimate(calculate(calc));
            // Saved right away so a calculator session is never lost by leaving the page.
            save({ calc, items: mergeItems(doc.items, fresh.items), materials: [...(doc.materials ?? []).filter((m) => !m.calc), ...fresh.materials] });
            setCalcOpen(false);
            toast(`${doc.calc ? "Updated" : "Added"} ${fresh.items.length} line${fresh.items.length === 1 ? "" : "s"} from the calculator`);
          }}
        />
      )}
      {doc.items.map((it, i) =>
        it.section ? (
          <div key={it.id} className="row gap10" style={{ height: 46, padding: "0 12px", marginBottom: 14, border: "1.5px dashed #c9ced8", borderRadius: 8, background: "#fafbfc" }}>
            <MI name="segment" size={18} />
            <input value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} style={{ border: 0, background: "transparent", fontSize: 15, fontWeight: 700, flex: 1 }} />
            <span className="tiny muted">Section header</span>
            <button onClick={() => set({ items: doc.items.filter((_, k) => k !== i) })} aria-label="Remove section">
              <Trash2 size={14} />
            </button>
          </div>
        ) : (
          <div key={it.id} className="hcard" style={{ marginBottom: 14, padding: "0 6px 6px" }}>
            <div className="row gap10" style={{ height: 50, padding: "0 6px" }}>
              {iconTile(36)}
              <input value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} style={{ border: 0, background: "transparent", fontSize: 15.5, fontWeight: 500, color: "#2e3a4c", flex: 1 }} />
              {it.calc && (
                <button className="row gap4 tiny" title="Made by the Painting Calculator. Re-applying the calculator replaces this line." onClick={() => setCalcOpen(true)} style={{ height: 24, padding: "0 8px", borderRadius: 12, background: "#eef2fb", color: "#1a2c55", fontWeight: 600, whiteSpace: "nowrap" }}>
                  <MI name="format_paint" outlined size={13} /> Calculator
                </button>
              )}
              <span className="row gap6" style={{ height: 30, padding: "0 10px", background: "#fff", borderRadius: 16, border: "1px solid #e1e4e9", fontSize: 11.5, fontWeight: 600 }}>
                qty <Toggle on={!!it.hourly} onChange={(v) => setItem(i, { hourly: v })} navy /> Hourly
              </span>
              {[
                [<Trash2 size={14} key="t" />, () => set({ items: doc.items.filter((_, k) => k !== i) }), "Remove"],
                [<Copy size={14} key="c" />, () => set({ items: [...doc.items.slice(0, i + 1), { ...it, id: uid() }, ...doc.items.slice(i + 1)] }), "Duplicate"],
                [<ImagePlus size={14} key="i" />, () => {}, "Add image"],
                [<MapPin size={14} key="m" />, () => {}, "Area"],
              ].map(([ic, fn, label], k) => (
                <button key={k} title={label as string} onClick={fn as () => void} style={{ width: 32, height: 32, borderRadius: 6, background: "#fff", border: "1px solid #e1e4e9", display: "grid", placeItems: "center" }}>
                  {ic as React.ReactNode}
                </button>
              ))}
            </div>
            <div className="hcard-body row gap12" style={{ padding: "14px 18px", alignItems: "stretch" }}>
              <div style={{ flex: 1, border: "1px solid #e6e9ef", borderRadius: 6, padding: "8px 10px" }}>
                <div style={{ fontSize: 12.5, fontWeight: 500, marginBottom: 6 }}>{it.hourly ? "Rate/Hour" : "Price/Unit"}</div>
                <input className="input" type="number" value={num(it.unitPrice)} onChange={(e) => setItem(i, { unitPrice: Number(e.target.value), flatRate: 0 })} style={{ background: "#f2f5fa", border: 0, height: 44 }} />
              </div>
              <span style={{ alignSelf: "center", fontSize: 18, fontWeight: 700 }}>×</span>
              <div style={{ flex: 1, border: "1px solid #e6e9ef", borderRadius: 6, padding: "8px 10px" }}>
                <div style={{ fontSize: 12.5, fontWeight: 500, marginBottom: 6 }}>{it.hourly ? "Hours" : "Quantity"}</div>
                <input className="input" type="number" value={num(it.qty)} onChange={(e) => setItem(i, { qty: Number(e.target.value), flatRate: 0 })} style={{ background: "#f2f5fa", border: 0, height: 44 }} />
              </div>
              <span style={{ alignSelf: "center", fontSize: 18, fontWeight: 700 }}>=</span>
              <div style={{ flex: 1, background: "#f2f5fa", borderRadius: 6, display: "grid", placeItems: "center", alignContent: "center" }}>
                <div style={{ fontSize: 12.5, fontWeight: 500 }}>Total</div>
                <div style={{ fontSize: 21, fontWeight: 700, color: "#309e46" }}>${lineTotal(it).toFixed(2)}</div>
              </div>
              <span style={{ alignSelf: "center", fontSize: 10, color: "#9aa0a8", borderLeft: "1px solid #d6dae1", padding: "10px 6px" }}>or</span>
              <div style={{ flex: 1, border: "1px solid #c9ced8", borderRadius: 6, padding: "8px 10px" }}>
                <div style={{ fontSize: 12.5, fontWeight: 500, marginBottom: 6 }}>Flat Rate</div>
                <input className="input" type="number" value={num(it.flatRate)} onChange={(e) => setItem(i, { flatRate: Number(e.target.value) })} style={{ background: "#f2f5fa", border: 0, height: 44 }} />
              </div>
            </div>
          </div>
        ),
      )}
      {packages.length > 0 && <div className="caps" style={{ margin: "16px 2px 8px" }}>PACKAGES</div>}
      {packages.map((p) => (
        <button
          key={p.id}
          className="row gap10"
          style={{ width: "100%", height: 56, padding: "0 20px 0 18px", background: "#fff", borderRadius: 8, boxShadow: "0 1px 4px rgba(16,24,40,.12)", marginBottom: 7, textAlign: "left" }}
          onClick={() => set({ items: [...doc.items, ...p.items.map((x) => ({ ...x, id: uid() }))] })}
        >
          {iconTile(38, "inventory_2")}
          <span className="grow">
            <div style={{ fontSize: 18.5, fontWeight: 600, color: "#2e3a4c" }}>{p.name}</div>
            <div className="tiny muted">
              {p.items.map((x) => x.name).join(" + ")} · {money(p.items.reduce((s, x) => s + (x.flatRate || x.unitPrice * x.qty), 0))}
            </div>
          </span>
          <Plus size={20} />
        </button>
      ))}
      {(packages.length > 0 || available.length > 0) && <div className="caps" style={{ margin: "16px 2px 8px" }}>SERVICES</div>}
      {available.map((s) => (
        <button
          key={s.id}
          className="row gap10"
          style={{ width: "100%", height: 56, padding: "0 20px 0 18px", background: "#fff", borderRadius: 8, boxShadow: "0 1px 4px rgba(16,24,40,.12)", marginBottom: 7, textAlign: "left" }}
          onClick={() => set({ items: [...doc.items, { id: uid(), name: s.name, description: s.description, unitPrice: s.price, qty: 1, flatRate: 0, hourly: s.unitType === "Per Hour" }] })}
        >
          {iconTile(38)}
          <span className="grow" style={{ fontSize: 18.5, fontWeight: 600, color: "#2e3a4c" }}>
            {s.name}
          </span>
          <MI name="arrow_drop_down" size={28} style={{ color: "#2e3a4c" }} />
        </button>
      ))}
    </div>
  );
}

/* ---------------- edit step ---------------- */

function AdjRow({ label, adj, onChange, total, pctOnly }: { label: string; adj: Adjust; onChange: (a: Adjust) => void; total: number; pctOnly?: boolean }) {
  return (
    <div className="row gap8" style={{ height: 41, background: "#f2f5fa", borderRadius: 6, padding: "0 10px", marginBottom: 9 }}>
      <span style={{ fontSize: 14, fontWeight: 500 }}>{label}</span>
      {!pctOnly && (
        <span className="row" style={{ background: "#e9ecf2", borderRadius: 6 }}>
          {(["%", "$"] as const).map((m) => (
            <button key={m} onClick={() => onChange({ ...adj, mode: m })} style={{ width: 36, height: 30, borderRadius: 6, fontSize: 12.5, fontWeight: 700, background: adj.mode === m ? "var(--navy)" : "transparent", color: adj.mode === m ? "#fff" : "#6b7076" }}>
              {m}
            </button>
          ))}
        </span>
      )}
      <input type="number" value={adj.value} onChange={(e) => onChange({ ...adj, value: Number(e.target.value) })} style={{ width: 70, border: 0, background: "transparent", fontSize: 13.5, color: "#6b7076" }} />
      <span className="grow" />
      <span style={{ border: "1px solid #d6dae1", borderRadius: 5, padding: "3px 6px", fontSize: 13.5, background: "#fff" }}>{moneyPlain(total)}</span>
    </div>
  );
}

function Collapsible({ icon, title, sub, children, defaultOpen = false, badge }: { icon: string; title: string; sub: string; children: React.ReactNode; defaultOpen?: boolean; badge?: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="hcard" style={{ marginBottom: 10, padding: open ? "0 5px 5px" : 0 }}>
      <button className="row gap10" style={{ width: "100%", height: 56, padding: "0 12px", textAlign: "left" }} onClick={() => setOpen(!open)}>
        <MI name={icon} outlined size={18} />
        <span className="grow">
          <div style={{ fontSize: 14.5, fontWeight: 500 }}>{title}</div>
          <div className="tiny muted">{sub}</div>
        </span>
        {badge}
        <ChevronDown size={17} style={{ transform: open ? "rotate(180deg)" : undefined }} />
      </button>
      {open && (
        <div className="hcard-body" style={{ padding: 12 }}>
          {children}
        </div>
      )}
    </div>
  );
}

function EditStep({ kind, doc, set, totals, goService, goProposal }: { kind: Kind; doc: Doc; set: (p: Partial<Doc>) => void; totals: ReturnType<typeof docTotals>; goService: () => void; goProposal: () => void }) {
  const db = useDB();
  const nav = useNavigate();
  const c = db.contacts.find((x) => x.id === doc.contactId);
  const [markup, setMarkup] = useState<string | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const rowMenu = usePopover();
  const [rowIdx, setRowIdx] = useState<number | null>(null);
  const materials = doc.materials ?? [];
  const setMaterials = (m: Material[]) => set({ materials: m });
  const materialsTotal = materials.reduce((s, m) => s + (m.cost || 0), 0);
  const move = (from: number, to: number) => {
    const items = [...doc.items];
    const [x] = items.splice(from, 1);
    items.splice(to, 0, x);
    set({ items });
  };
  const row = (label: string, value: string, bold = false) => (
    <div className="row" style={{ height: 41, background: "#f2f5fa", borderRadius: 6, padding: "0 10px", marginBottom: 9, fontWeight: bold ? 700 : 500, fontSize: 14 }}>
      <span className="grow">{label}</span>
      <span style={{ fontWeight: bold ? 700 : 400 }}>{value}</span>
    </div>
  );
  return (
    <div style={{ width: 1088, maxWidth: "calc(100% - 80px)", margin: "20px auto 120px", paddingLeft: 20 }}>
      <div className="hcard" style={{ marginBottom: 14 }}>
        <div className="hcard-head" style={{ height: 38 }}>
          <MI name="description" outlined size={19} />
          <span className="grow" style={{ fontWeight: 500 }}>
            {kind === "estimate" ? (doc.changeOrder ? "Change Order" : "Estimate") : "Invoice"} Details
          </span>
        </div>
        <div className="hcard-body" style={{ padding: "6px 10px 10px" }}>
          <div className="row" style={{ height: 34, fontSize: 13 }}>
            <span className="grow">{kind === "estimate" ? "Estimate #" : "Invoice #"}</span>
            <span className="row gap6">
              {doc.number || "New"} <Pencil size={12} fill="currentColor" />
            </span>
          </div>
          {kind === "estimate" ? <ExpirationRow doc={doc} set={set} /> : <TermsRows doc={doc} set={set} />}
          <PoRow doc={doc} set={set} />
          <div className="row" style={{ height: 36, fontSize: 13, marginTop: 6 }}>
            <span className="grow">Date</span>
            <label className="row gap6" style={{ position: "relative" }}>
              {mdy(doc.date)} <MI name="edit_calendar" outlined size={15} />
              <input type="date" value={doc.date} onChange={(e) => set({ date: e.target.value })} style={{ position: "absolute", inset: 0, opacity: 0 }} />
            </label>
          </div>
          <div style={{ fontSize: 13 }}>To: {contactPerson(c)}</div>
          {kind === "invoice" && <RecurringRows doc={doc} set={set} />}
        </div>
      </div>

      <div className="hcard" style={{ marginBottom: 14 }}>
        <div className="hcard-head" style={{ height: 38 }}>
          <MI name="handyman" outlined size={19} />
          <span className="grow" style={{ fontWeight: 500 }}>
            Services
          </span>
        </div>
        <div className="hcard-body" style={{ padding: "4px 10px 10px" }}>
          <div className="row caps" style={{ height: 40, borderBottom: "1px solid #eceef2", fontSize: 11.5, color: "#2c3036" }}>
            <span className="grow">SERVICE</span>
            <span style={{ width: 110, textAlign: "right", paddingRight: 22 }}>AMOUNT ($)</span>
          </div>
          {doc.items.map((it, i) => (
            <div
              key={it.id}
              draggable
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag !== null && drag !== i) move(drag, i);
                setDrag(null);
              }}
              className="row gap8"
              style={{ height: it.section ? 44 : 52, fontSize: 13.5, fontWeight: 500, opacity: drag === i ? 0.4 : 1, background: it.section ? "#f7f8fa" : undefined, borderRadius: 6, padding: it.section ? "0 4px" : 0 }}
            >
              <MI name="drag_indicator" size={16} style={{ color: "#5b6270", cursor: "grab" }} />
              {it.section ? (
                <input value={it.name} onChange={(e) => set({ items: doc.items.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} style={{ flex: 1, border: 0, background: "transparent", fontWeight: 700, fontSize: 14, textTransform: "uppercase", letterSpacing: 0.4 }} />
              ) : (
                <span className="grow">{it.name}</span>
              )}
              {!it.section && <span style={{ fontWeight: 600, fontSize: 14 }}>{doc.hidePrices ? "—" : money(lineTotal(it))}</span>}
              <button
                onClick={(e) => {
                  setRowIdx(i);
                  rowMenu.open(e);
                }}
                aria-label="Row actions"
              >
                <MI name="more_vert" size={18} />
              </button>
            </div>
          ))}
          <button className="row gap8" style={{ height: 40, fontSize: 12.5, fontWeight: 600, paddingLeft: 12 }} onClick={() => set({ items: [...doc.items, { id: uid(), name: "New Section", unitPrice: 0, qty: 0, flatRate: 0, section: true }] })}>
            <Plus size={14} /> Add Section
          </button>
          <div className="row" style={{ height: 44, borderTop: "1px solid #eceef2", fontWeight: 600 }}>
            <span className="grow" style={{ fontSize: 13 }}>
              Subtotal
            </span>
            <span style={{ fontSize: 16, fontWeight: 700 }}>{money(totals.subtotal)}</span>
          </div>
          <button className="btn btn-outline btn-block" style={{ height: 40, border: "1.5px solid #2e3a4c", fontWeight: 600 }} onClick={goService}>
            <Plus size={15} /> Add Service
          </button>
        </div>
      </div>

      {kind === "estimate" && (
        <div className="hcard" style={{ marginBottom: 14 }}>
          <div className="hcard-head" style={{ height: 38 }}>
            <MI name="inventory_2" outlined size={19} />
            <span className="grow" style={{ fontWeight: 500 }}>
              Materials
            </span>
            <span className="chip" style={{ background: "#fdf0d9", color: "#b56a00", border: "1px solid #f3d29a", height: 22 }}>
              Public Beta <MI name="help" size={13} />
            </span>
          </div>
          <div className="hcard-body" style={{ padding: 10 }}>
            <div className="row" style={{ marginBottom: 10 }}>
              <span className="grow">
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>Display Inventory to Customer</div>
                <div className="tiny muted">Customer sees one "Materials & Supplies" line. The total is unchanged.</div>
              </span>
              <span className="row gap8 tiny bold">
                {doc.showMaterials ? "ON" : "OFF"} <Toggle on={!!doc.showMaterials} onChange={(v) => set({ showMaterials: v })} navy />
              </span>
            </div>
            <div className="row small" style={{ height: 34, padding: "0 10px", border: "1px solid #eceef2", borderRadius: 4, fontWeight: 500 }}>
              <span className="grow">Material Name</span>
              <span style={{ width: 240 }}>Cost</span>
              <span style={{ width: 30 }} />
            </div>
            {materials.map((m, k) => (
              <div key={m.id} className="row gap8" style={{ marginTop: 6 }}>
                <input className="input grow" placeholder="e.g. Duration Exterior - 5 gal" value={m.name} onChange={(e) => setMaterials(materials.map((x, n) => (n === k ? { ...x, name: e.target.value } : x)))} />
                <input className="input" type="number" style={{ width: 240 }} value={m.cost} onChange={(e) => setMaterials(materials.map((x, n) => (n === k ? { ...x, cost: Number(e.target.value) } : x)))} />
                <button style={{ width: 30 }} onClick={() => setMaterials(materials.filter((_, n) => n !== k))} aria-label="Remove material">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {materials.length === 0 ? (
              <div className="small" style={{ textAlign: "center", padding: "12px 0" }}>
                No materials added. Tap "+ Add Material" to add one.
              </div>
            ) : (
              <div className="row small" style={{ padding: "10px 10px 4px", fontWeight: 600 }}>
                <span className="grow">Material cost · margin after materials</span>
                <span>
                  {money(materialsTotal)} · {money(totals.subtotal - totals.discount - materialsTotal)}
                </span>
              </div>
            )}
            <button className="btn btn-navy btn-block" style={{ height: 40, marginTop: 6 }} onClick={() => setMaterials([...materials, { id: uid(), name: "", cost: 0 }])}>
              + Add Material
            </button>
          </div>
        </div>
      )}

      <div className="hcard" style={{ marginBottom: 14 }}>
        <div className="hcard-head" style={{ height: 38 }}>
          <MI name="attach_money" size={20} />
          <span className="grow" style={{ fontWeight: 500 }}>
            Billing Information
          </span>
        </div>
        <div className="hcard-body" style={{ padding: 10 }}>
          <button className="row" style={{ width: "100%", height: 41, background: "#f2f5fa", borderRadius: 6, padding: "0 10px", marginBottom: 9, fontWeight: 500 }} onClick={() => setMarkup("10")}>
            <span className="grow" style={{ textAlign: "left" }}>
              Mark Up All
            </span>
            <ChevronRight size={15} />
          </button>
          <button className="row" style={{ width: "100%", height: 41, background: "#f2f5fa", borderRadius: 6, padding: "0 10px", marginBottom: 9, fontWeight: 500 }} onClick={() => set({ hidePrices: !doc.hidePrices })}>
            <span className="grow" style={{ textAlign: "left" }}>
              Hide Prices {doc.hidePrices && <span className="chip chip-gray">On</span>}
            </span>
            <ChevronRight size={15} />
          </button>
          {row("Subtotal", moneyPlain(totals.subtotal))}
          <AdjRow label="Discount" adj={doc.discount} onChange={(a) => set({ discount: a })} total={totals.discount} />
          {row("Subtotal Less Discount", moneyPlain(totals.afterDiscount))}
          <AdjRow label="Tax Rate" adj={doc.tax} onChange={(a) => set({ tax: a })} total={totals.tax} />
          <AdjRow label="Convenience Fee %" adj={{ mode: "%", value: doc.convenienceFee }} onChange={(a) => set({ convenienceFee: a.value })} total={totals.fee} pctOnly />
          {kind === "estimate" && <AdjRow label="Deposit" adj={doc.deposit ?? { mode: "$", value: 0 }} onChange={(a) => set({ deposit: a })} total={totals.deposit} />}
          {row("Total", moneyPlain(totals.total))}
          {kind === "invoice" && (
            <>
              {row("Amount Paid", moneyPlain(invoicePaid(doc as Invoice)))}
              {row("Balance Due", moneyPlain(Math.max(0, totals.total - invoicePaid(doc as Invoice))), true)}
              <button className="btn btn-green btn-block" style={{ height: 40, marginBottom: 10 }} onClick={() => setPayOpen(true)}>
                <MI name="payments" outlined size={17} /> Record Payment
              </button>
            </>
          )}
          {!db.setup.payments && (
            <div style={{ border: "1px solid #e1e4e9", borderRadius: 8, overflow: "hidden" }}>
              <div style={{ padding: "12px 10px", background: "#f2f5fa" }}>
                <div className="row">
                  <span className="grow" style={{ fontSize: 20, fontWeight: 700 }}>
                    SETUP INCOMPLETE
                  </span>
                  <span style={{ width: 24, height: 24, borderRadius: "50%", background: "#f34334", color: "#fff", display: "grid", placeItems: "center", fontWeight: 700 }}>!</span>
                </div>
                <div style={{ fontSize: 14, margin: "4px 0 12px" }}>Please finish your registration in order to accept online payments.</div>
                <div style={{ fontSize: 14 }}>Accepted payment methods:</div>
                <div className="row gap6" style={{ marginTop: 4, fontSize: 11, fontWeight: 700 }}>
                  {["VISA", "MC", "PayPal", " Pay", "G Pay", "AMEX"].map((p) => (
                    <span key={p} style={{ height: 22, padding: "0 6px", border: "1px solid #c9ced8", borderRadius: 3, display: "grid", placeItems: "center", background: "#fff", color: p === "VISA" ? "#1a1f71" : "#2c3036" }}>
                      {p}
                    </span>
                  ))}
                  <span style={{ fontWeight: 400 }}>+23 more...</span>
                </div>
              </div>
              <div style={{ padding: 10, background: "#fff" }}>
                <button className="btn btn-navy btn-block" style={{ height: 40 }} onClick={() => nav("/settings/payments")}>
                  Setup
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {kind === "estimate" && (
        <Collapsible icon="dashboard_customize" title="Convert to Proposal" sub={doc.proposal?.enabled ? "Proposal is on — sections from Proposal+ wrap this estimate" : "Add a proposal"} defaultOpen={!!doc.proposal?.enabled} badge={doc.proposal?.enabled ? <span className="chip chip-green" style={{ marginRight: 8 }}>On</span> : undefined}>
          <div className="row" style={{ marginBottom: 10 }}>
            <span className="grow">
              <div style={{ fontSize: 14, fontWeight: 600 }}>Turn this estimate into a proposal</div>
              <div className="tiny muted">Adds a cover page plus your About, Why Us, Warranty and Reviews sections from Settings → Proposal+.</div>
            </span>
            <Toggle on={!!doc.proposal?.enabled} onChange={(v) => set({ proposal: { enabled: v, intro: doc.proposal?.intro ?? "" } })} navy />
          </div>
          {doc.proposal?.enabled && (
            <button className="btn btn-navy btn-sm" onClick={goProposal}>
              Open Proposal step <ChevronRight size={14} />
            </button>
          )}
        </Collapsible>
      )}
      <Collapsible icon="chat" title="Client Message" sub={doc.clientMessage ? "Message added" : "Add message"}>
        <textarea className="textarea" value={doc.clientMessage} onChange={(e) => set({ clientMessage: e.target.value })} placeholder={`Thanks for choosing ${db.company.name}!`} />
      </Collapsible>
      {kind === "estimate" && (
        <Collapsible icon="assignment" title="Scope of Work" sub={doc.scopeOfWork ? "Scope added" : "Add scope of work"}>
          <textarea className="textarea" style={{ minHeight: 130 }} value={doc.scopeOfWork ?? ""} onChange={(e) => set({ scopeOfWork: e.target.value })} />
          <button
            className="btn btn-outline btn-sm"
            style={{ marginTop: 8 }}
            onClick={() => set({ scopeOfWork: `Scope of work for ${contactName(c)}:\n` + doc.items.filter((i) => !i.section).map((i) => `• ${i.name}: surface prep (clean, scrape, sand, patch and caulk as needed), prime bare areas, apply two finish coats.`).join("\n") + "\n• Protect floors, furniture and landscaping; daily cleanup and final walkthrough." })}
          >
            <Sparkles size={13} /> Write with AI
          </button>
        </Collapsible>
      )}
      <Collapsible icon="attach_file" title="Documents" sub="Add documents">
        <Empty title="No documents" desc="Attach contracts, specs or color sheets from the contact's Attachments." style={{ padding: 16 }} />
      </Collapsible>
      <Collapsible icon="photo_camera" title="Photos" sub="Add photos">
        <Empty title="No photos" desc="Add before photos from the job site." style={{ padding: 16 }} />
      </Collapsible>
      <Collapsible icon="auto_awesome" title="Add AI Photos (Optional)" sub="Tap to add AI-generated photos">
        <div className="small muted">Generate a color-preview mockup of the finished job for the customer.</div>
      </Collapsible>
      <Collapsible icon="edit_note" title="Footer" sub={doc.footer ? "Custom footer" : `Default: ${db.settings.pdfFooter.slice(0, 50)}${db.settings.pdfFooter.length > 50 ? "…" : ""}`}>
        <textarea className="textarea" value={doc.footer} onChange={(e) => set({ footer: e.target.value })} placeholder={db.settings.pdfFooter} />
        <div className="tiny muted" style={{ marginTop: 6 }}>
          Leave empty to use the company footer from Settings → PDF Custom Footer.
        </div>
      </Collapsible>
      <Collapsible icon="assignment" title="Inspection Forms" sub="Attach or create forms">
        <Empty title="No inspection forms" desc={`Create forms in ${BRAND} Cam.`} style={{ padding: 16 }} />
      </Collapsible>

      <Menu
        anchor={rowMenu.anchor}
        onClose={rowMenu.close}
        align="right"
        items={
          rowIdx === null
            ? []
            : [
                ...(doc.items[rowIdx]?.section ? [] : [{ label: "Edit in Service step", icon: <Pencil size={14} />, onClick: goService }]),
                { label: "Move up", icon: <MI name="arrow_upward" size={16} />, disabled: rowIdx === 0, onClick: () => move(rowIdx, rowIdx - 1) },
                { label: "Move down", icon: <MI name="arrow_downward" size={16} />, disabled: rowIdx === doc.items.length - 1, onClick: () => move(rowIdx, rowIdx + 1) },
                { label: "Duplicate", icon: <Copy size={14} />, onClick: () => set({ items: [...doc.items.slice(0, rowIdx + 1), { ...doc.items[rowIdx], id: uid() }, ...doc.items.slice(rowIdx + 1)] }) },
                { sep: true },
                { label: "Delete", danger: true, icon: <Trash2 size={14} />, onClick: () => set({ items: doc.items.filter((_, k) => k !== rowIdx) }) },
              ]
        }
      />
      {markup !== null && (
        <Modal onClose={() => setMarkup(null)} width={360}>
          <div style={{ padding: 22 }}>
            <ModalClose onClose={() => setMarkup(null)} />
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 12 }}>Mark Up All</div>
            <div className="small muted" style={{ marginBottom: 10 }}>
              Raise every line item by a percentage.
            </div>
            <input className="input" type="number" value={markup} onChange={(e) => setMarkup(e.target.value)} />
            <button
              className="btn btn-navy btn-block"
              style={{ marginTop: 14, height: 40 }}
              onClick={() => {
                const f = 1 + Number(markup) / 100;
                set({ items: doc.items.map((i) => ({ ...i, unitPrice: Math.round(i.unitPrice * f * 100) / 100, flatRate: Math.round(i.flatRate * f * 100) / 100 })) });
                setMarkup(null);
              }}
            >
              Apply {markup}% markup
            </button>
          </div>
        </Modal>
      )}
      {payOpen && <RecordPayment doc={doc as Invoice} onClose={() => setPayOpen(false)} onSave={(p) => set({ payments: [...((doc as Invoice).payments ?? []), p] })} />}
    </div>
  );
}

/* ---------------- proposal step ---------------- */

function ProposalStep({ doc, set }: { doc: Doc; set: (p: Partial<Doc>) => void }) {
  const db = useDB();
  const nav = useNavigate();
  const c = db.contacts.find((x) => x.id === doc.contactId);
  const p = db.settings.proposal;
  const sections: [string, string, string][] = [
    ["info", "About Us", p.about],
    ["thumb_up", "Why Choose Us", p.whyUs],
    ["verified_user", "Warranty", p.warranty],
    ["reviews", "What Customers Say", p.testimonials],
  ];
  return (
    <div style={{ width: 918, maxWidth: "calc(100% - 32px)", margin: "18px auto 110px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="hcard">
        <div className="hcard-head">
          <MI name="auto_stories" outlined size={19} />
          <span className="grow">Cover Page</span>
        </div>
        <div className="hcard-body" style={{ padding: 14 }}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>Painting Proposal</div>
          <div className="small muted" style={{ marginBottom: 10 }}>
            Prepared for {contactName(c)} · {fullAddress(siteAddress(doc, c) ?? c!.address)}
          </div>
          <label className="small bold">
            Personal introduction
            <textarea
              className="textarea"
              style={{ marginTop: 6 }}
              value={doc.proposal?.intro ?? ""}
              onChange={(e) => set({ proposal: { enabled: true, intro: e.target.value } })}
              placeholder={`Hi ${c?.firstName ?? ""}, thank you for considering ${db.company.name}. Below is our plan for your project…`}
            />
          </label>
        </div>
      </div>
      {sections.map(([ic, t, body]) => (
        <div key={t} className="hcard">
          <div className="hcard-head">
            <MI name={ic} outlined size={19} />
            <span className="grow">{t}</span>
            <button className="btn btn-gray btn-xs" onClick={() => nav("/settings/proposal")}>
              Edit in Proposal+
            </button>
          </div>
          <div className="hcard-body" style={{ padding: 14, fontSize: 13.5, whiteSpace: "pre-wrap", lineHeight: 1.55 }}>
            {body || <span className="muted">Empty — add text in Settings → Proposal+.</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- payments ---------------- */

export function RecordPayment({ doc, onClose, onSave }: { doc: Invoice; onClose: () => void; onSave: (p: Invoice["payments"][number]) => void }) {
  const bal = Math.max(0, docTotals(doc).total - invoicePaid(doc));
  const [amount, setAmount] = useState(bal.toFixed(2));
  const [method, setMethod] = useState<Invoice["payments"][number]["method"]>("Card");
  const [date, setDate] = useState(todayISO());
  return (
    <Modal onClose={onClose} width={380}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 14 }}>Record Payment</div>
        <label className="small bold">
          Amount
          <input className="input" type="number" style={{ margin: "6px 0 12px" }} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="small bold">
          Method
          <select className="input" style={{ margin: "6px 0 12px" }} value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
            {["Card", "Cash", "Check", "ACH", "Other"].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="small bold">
          Date
          <input className="input" type="date" style={{ marginTop: 6 }} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button
          className="btn btn-green btn-block"
          style={{ height: 42, marginTop: 16 }}
          onClick={() => {
            onSave({ id: uid(), amount: Number(amount), method, date });
            onClose();
          }}
        >
          Save Payment
        </button>
      </div>
    </Modal>
  );
}

/* ---------------- preview / document ---------------- */

export function DocumentPaper({ kind, doc }: { kind: Kind; doc: Doc }) {
  const db = useDB();
  const c = db.contacts.find((x) => x.id === doc.contactId);
  const t = docTotals(doc);
  const job = db.jobs.find((j) => j.id === doc.jobId);
  const isInv = kind === "invoice";
  const status = isInv ? invoiceStatus(doc as Invoice) : null;
  const paid = isInv ? invoicePaid(doc as Invoice) : 0;
  const co = db.company;
  const svc = doc.serviceAddress;
  const footer = doc.footer || db.settings.pdfFooter;
  const materialsTotal = (doc.materials ?? []).reduce((s, m) => s + (m.cost || 0), 0);
  const proposal = !isInv && doc.proposal?.enabled;
  const p = db.settings.proposal;
  const line = (l: string, v: string, bold = false, color?: string) => (
    <div className="row" style={{ justifyContent: "space-between", fontSize: 13.5, height: 22, fontWeight: bold ? 600 : 400 }}>
      <span>{l}</span>
      <span style={{ color }}>{v}</span>
    </div>
  );
  const paper: React.CSSProperties = { width: 816, maxWidth: "100%", background: "#fff", boxShadow: "0 2px 12px rgba(0,0,0,.15)", padding: "48px 48px 40px", fontFamily: "Roboto, Inter, sans-serif", color: "#202124", display: "flex", flexDirection: "column" };
  const sectionBlock = (title: string, body: string) =>
    body ? (
      <div style={{ marginTop: 26 }}>
        <div style={{ fontSize: 13, letterSpacing: 1.2, color: "#5f6368", fontWeight: 600, textTransform: "uppercase", borderBottom: "2px solid #f5a524", paddingBottom: 6, marginBottom: 10 }}>{title}</div>
        <div style={{ fontSize: 14, whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{body}</div>
      </div>
    ) : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, alignItems: "center", width: "100%" }}>
      {proposal && (
        <div className="paper" style={{ ...paper, minHeight: 1056 }}>
          <div className="row" style={{ alignItems: "flex-start" }}>
            <CompanyLogo size={72} radius={2} />
            <span className="grow" />
            <div style={{ textAlign: "right", fontSize: 13 }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{co.name}</div>
              <div>{co.phone}</div>
              <div>{co.email}</div>
            </div>
          </div>
          <div style={{ marginTop: 120, fontSize: 14, letterSpacing: 3, color: "#f5a524", fontWeight: 700 }}>PROPOSAL</div>
          <div style={{ fontSize: 40, fontWeight: 300, lineHeight: 1.15, marginTop: 8 }}>{job?.title ?? "Painting Project"}</div>
          <div style={{ fontSize: 16, marginTop: 14, color: "#5f6368" }}>
            Prepared for {contactName(c)} · {mdy(doc.date)}
          </div>
          <div style={{ fontSize: 14, color: "#5f6368" }}>{fullAddress(siteAddress(doc, c) ?? c!.address)}</div>
          {doc.proposal?.intro && <div style={{ marginTop: 40, fontSize: 15, lineHeight: 1.65, whiteSpace: "pre-wrap" }}>{doc.proposal.intro}</div>}
          {sectionBlock("About Us", p.about)}
          {sectionBlock("Why Choose Us", p.whyUs)}
          {sectionBlock("Our Warranty", p.warranty)}
          {sectionBlock("What Customers Say", p.testimonials)}
        </div>
      )}
      <div className="paper" style={{ ...paper, minHeight: 1056 }}>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="grow">
            <div style={{ fontSize: 38, fontWeight: 400, letterSpacing: 0.5, marginBottom: 14 }}>{isInv ? "INVOICE" : doc.changeOrder ? "CHANGE ORDER" : "ESTIMATE"}</div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{co.name}</div>
            <div style={{ fontSize: 15 }}>
              {co.street}, {co.city}, {co.state} {co.zip}, USA
            </div>
            <div style={{ fontSize: 13 }}>{co.email}</div>
            <div style={{ fontSize: 13 }}>{co.phone}</div>
          </div>
          <CompanyLogo size={104} radius={2} />
        </div>
        <div className="row" style={{ alignItems: "flex-start", marginTop: 48, gap: 40 }}>
          <div className="grow">
            <div style={{ fontSize: 15, color: "#5f6368", marginBottom: 12 }}>{isInv ? "Bill To" : "Prepared For"}</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{contactName(c)}</div>
            {c?.company && <div style={{ fontSize: 13 }}>Attn: {contactPerson(c)}</div>}
            <div style={{ fontSize: 13 }}>{c?.address.street}</div>
            <div style={{ fontSize: 13 }}>
              {c?.address.city}, {c?.address.state} {c?.address.zip}, {c?.address.country}
            </div>
            <div style={{ fontSize: 13 }}>{c?.email}</div>
            <div style={{ fontSize: 13 }}>{c?.phone.replace(/ (\d{4})$/, "-$1")}</div>
            {svc && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 12, color: "#5f6368" }}>Service address</div>
                <div style={{ fontSize: 13 }}>{fullAddress(svc)}</div>
              </div>
            )}
          </div>
          <div style={{ width: 268 }}>
            <div style={{ fontSize: 15, color: "#5f6368", marginBottom: 12 }}>{isInv ? "Invoice" : "Estimate"} details</div>
            {line(`${isInv ? "Invoice" : "Estimate"} no:`, String(doc.number || "Draft"), true)}
            {job && line("Job no:", String(job.number), true)}
            {isInv ? (
              <>
                {line("Terms:", doc.terms!, true)}
                {line("Invoice date:", mdy(doc.date), true)}
                {line("Due date:", mdy(doc.dueDate), true)}
                {line("Status:", status === "Paid" ? "Paid" : "Payment Required", true, status === "Paid" ? "#2e7d32" : "#d93025")}
              </>
            ) : (
              <>
                {line("Date:", mdy(doc.date), true)}
                {line("Expires:", doc.expiration ? mdy(doc.expiration) : "Never", true)}
                {doc.changeOrder && line("Original estimate:", `#${db.estimates.find((e) => e.id === doc.parentId)?.number ?? ""}`, true)}
              </>
            )}
            {doc.po && line("PO #:", doc.po, true)}
          </div>
        </div>
        <div style={{ marginTop: 32, borderTop: "1px solid #dadce0" }}>
          <div className="row" style={{ background: "#f1f3f4", height: 32, padding: "0 12px", fontSize: 11.5, letterSpacing: 0.8, color: "#5f6368", fontWeight: 600 }}>
            <span className="grow">PRODUCT OR SERVICE</span>
            {!doc.hidePrices && <span>AMOUNT</span>}
          </div>
          {doc.items.map((i) =>
            i.section ? (
              <div key={i.id} style={{ padding: "14px 12px 6px", fontSize: 12.5, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: "#1a2c55", borderBottom: "2px solid #1a2c55" }}>
                {i.name}
              </div>
            ) : (
              <div key={i.id} className="row" style={{ minHeight: 38, padding: "6px 12px", borderBottom: "1px solid #dadce0", fontSize: 14.5 }}>
                <span className="grow" style={{ fontWeight: 600 }}>
                  {i.name}
                  {i.description && <div style={{ fontWeight: 400, fontSize: 12, color: "#5f6368" }}>{i.description}</div>}
                  {i.flatRate === 0 && i.qty !== 1 && <div style={{ fontWeight: 400, fontSize: 12, color: "#5f6368" }}>{i.qty.toLocaleString()} × {moneyPlain(i.unitPrice)}{i.hourly ? " / hr" : ""}</div>}
                </span>
                {!doc.hidePrices && <span>{money(lineTotal(i))}</span>}
              </div>
            ),
          )}
          {doc.showMaterials && materialsTotal > 0 && (
            <div className="row" style={{ minHeight: 38, padding: "6px 12px", borderBottom: "1px solid #dadce0", fontSize: 14.5, color: "#5f6368" }}>
              <span className="grow">Materials & Supplies (included above)</span>
              {!doc.hidePrices && <span>{money(materialsTotal)}</span>}
            </div>
          )}
        </div>
        <div style={{ alignSelf: "flex-end", width: 300, marginTop: 20 }}>
          <div className="row" style={{ justifyContent: "space-between", height: 34, fontSize: 15 }}>
            <span>Subtotal</span>
            {money(t.subtotal)}
          </div>
          {t.discount > 0 && (
            <div className="row" style={{ justifyContent: "space-between", height: 30, fontSize: 14 }}>
              <span>Discount</span>-{money(t.discount)}
            </div>
          )}
          {t.tax > 0 && (
            <div className="row" style={{ justifyContent: "space-between", height: 30, fontSize: 14 }}>
              <span>Tax ({doc.tax.mode === "%" ? `${doc.tax.value}%` : "flat"})</span>
              {money(t.tax)}
            </div>
          )}
          {t.fee > 0 && (
            <div className="row" style={{ justifyContent: "space-between", height: 30, fontSize: 14 }}>
              <span>Convenience fee</span>
              {money(t.fee)}
            </div>
          )}
          <div className="row" style={{ justifyContent: "space-between", height: 40, fontSize: 17, fontWeight: 700, borderTop: "1px solid #dadce0" }}>
            <span>{isInv ? "Invoice Total" : doc.changeOrder ? "Change Order Total" : "Estimate Total"}</span>
            {money(t.total)}
          </div>
          {isInv && (
            <>
              {paid > 0 && (
                <div className="row" style={{ justifyContent: "space-between", height: 30, fontSize: 14 }}>
                  <span>Payments</span>-{money(paid)}
                </div>
              )}
              <div className="row" style={{ justifyContent: "space-between", height: 38, fontSize: 15, fontWeight: 700, background: "#f1f3f4", padding: "0 8px" }}>
                <span>Balance Due</span>
                {money(invoiceBalance(doc as Invoice))}
              </div>
            </>
          )}
          {!isInv && t.deposit > 0 && (
            <div className="row" style={{ justifyContent: "space-between", height: 30, fontSize: 14 }}>
              <span>Deposit Required</span>
              {money(t.deposit)}
            </div>
          )}
        </div>
        {doc.scopeOfWork && (
          <div style={{ marginTop: 28 }}>
            <div style={{ fontSize: 15, color: "#5f6368", marginBottom: 6 }}>Scope of Work</div>
            <div style={{ fontSize: 13, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{doc.scopeOfWork}</div>
          </div>
        )}
        {doc.clientMessage && <div style={{ marginTop: 20, fontSize: 13, whiteSpace: "pre-wrap" }}>{doc.clientMessage}</div>}
        {!isInv && db.settings.terms && (
          <div style={{ marginTop: 28 }}>
            <div style={{ fontSize: 15, color: "#5f6368", marginBottom: 6 }}>Terms & Conditions</div>
            <div style={{ fontSize: 11.5, whiteSpace: "pre-wrap", lineHeight: 1.5, color: "#3c4043" }}>{db.settings.terms}</div>
          </div>
        )}
        <div className="grow" />
        {!isInv && (
          <div className="row" style={{ marginTop: 40, gap: 30 }}>
            <div className="grow" style={{ borderTop: "1px solid #202124", paddingTop: 6, fontSize: 12, color: "#5f6368" }}>
              {doc.status === "accepted" || doc.status === "paid" ? <span style={{ fontFamily: "cursive", fontSize: 20, color: "#1a2c55" }}>{contactPerson(c)}</span> : null}
              <div>Customer Signature</div>
            </div>
            <div style={{ width: 200, borderTop: "1px solid #202124", paddingTop: 6, fontSize: 12, color: "#5f6368" }}>Date</div>
          </div>
        )}
        {footer && <div style={{ marginTop: 20, fontSize: 11.5, color: "#5f6368", whiteSpace: "pre-wrap" }}>{footer}</div>}
        <div style={{ marginTop: 28, borderTop: "1px solid #dadce0", paddingTop: 0 }}>
          <span style={{ display: "inline-block", marginTop: -1, background: "#1a73e8", color: "#fff", padding: "11px 20px", fontSize: 15.5, fontWeight: 500 }}>View {isInv ? "Invoice" : "Estimate"} Online</span>
        </div>
      </div>
    </div>
  );
}

function PreviewStep({ kind, doc, commit, reload }: { kind: Kind; doc: Doc; commit: (d?: Doc) => Doc; reload: () => void }) {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const c = db.contacts.find((x) => x.id === doc.contactId);
  const [sending, setSending] = useState<"Email" | "Text" | null>(null);
  const t = docTotals(doc);
  const logSend = (how: "Email" | "Text", to: string) => {
    const next = { ...doc, log: [...doc.log, { at: new Date().toISOString(), text: `Sent by ${how.toLowerCase()} to ${to}` }] } as Doc;
    if (kind === "estimate" && next.status === "draft") next.status = "open";
    if (kind === "invoice") next.sent = { ...(next.sent ?? {}), [how === "Email" ? "email" : "text"]: todayISO() };
    commit(next);
  };
  const accepted = kind === "estimate" && (doc.status === "accepted" || doc.status === "paid");
  return (
    <div style={{ background: "#eef0f3", minHeight: "100%", padding: "20px 16px 60px" }}>
      <div className="row gap8 no-print" style={{ maxWidth: 816, margin: "0 auto 14px", flexWrap: "wrap" }}>
        <button className="btn btn-navy" onClick={() => setSending("Email")}>
          <Mail size={15} /> Send Email
        </button>
        <button className="btn btn-navy" onClick={() => setSending("Text")}>
          <MessageSquare size={15} /> Send Text
        </button>
        <button
          className="btn btn-outline"
          onClick={() => {
            navigator.clipboard?.writeText(location.href);
            toast("Link copied");
          }}
        >
          <Link2 size={15} /> Copy Link
        </button>
        <button className="btn btn-outline" onClick={() => window.print()}>
          <Printer size={15} /> Print / PDF
        </button>
        <span className="grow" />
        {kind === "estimate" && !accepted && (
          <button
            className="btn btn-green"
            onClick={() => {
              commit();
              update((d) => acceptEstimate(d, doc.id, `Accepted and signed by ${contactPerson(c)}`));
              reload();
              toast(doc.changeOrder ? "Change order accepted · services added to the job" : "Estimate accepted");
            }}
          >
            <Check size={15} /> Customer Accept & Sign
          </button>
        )}
        {accepted && (
          <span className="chip chip-green" style={{ height: 34, fontSize: 13 }}>
            <Check size={14} /> Accepted
          </span>
        )}
        <button className="btn btn-outline" onClick={() => nav(`/crm/${kind === "estimate" ? "estimates" : "invoices"}`)}>
          <X size={15} /> Done
        </button>
      </div>
      <DocumentPaper kind={kind} doc={doc} />
      {sending && (
        <SendDialog
          template={kind === "estimate" ? "estimate" : "invoice"}
          contactId={doc.contactId}
          channel={sending}
          vars={{ number: String(doc.number), total: money(kind === "invoice" ? invoiceBalance(doc as Invoice) : t.total), link: `${location.origin}/crm/${kind === "estimate" ? "estimates" : "invoices"}/${doc.id}/preview` }}
          onSent={logSend}
          onClose={() => setSending(null)}
        />
      )}
    </div>
  );
}
