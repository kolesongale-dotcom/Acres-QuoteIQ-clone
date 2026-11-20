import { BRAND } from "./brand";
import { parseLocal, sameDay, ymd } from "./format";
import type { Adjust, Contact, DB, Estimate, Invoice, Job, LineItem } from "./types";

export const today = () => new Date();
export const todayISO = () => ymd(new Date());

export const lineTotal = (i: LineItem) => (i.flatRate > 0 ? i.flatRate : i.unitPrice * i.qty);
export const itemsSubtotal = (items: LineItem[]) => items.reduce((s, i) => s + lineTotal(i), 0);
const adj = (a: Adjust, base: number) => (a.mode === "%" ? (base * a.value) / 100 : a.value);

export function docTotals(d: { items: LineItem[]; discount: Adjust; tax: Adjust; convenienceFee: number; deposit?: Adjust }) {
  const subtotal = itemsSubtotal(d.items);
  const discount = adj(d.discount, subtotal);
  const afterDiscount = subtotal - discount;
  const tax = adj(d.tax, afterDiscount);
  const fee = (afterDiscount * (d.convenienceFee || 0)) / 100;
  const total = afterDiscount + tax + fee;
  const deposit = d.deposit ? adj(d.deposit, total) : 0;
  return { subtotal, discount, afterDiscount, tax, fee, total, deposit };
}

export const contactName = (c?: Contact) => (c ? c.company || `${c.firstName} ${c.lastName}`.trim() : "Unknown");
export const contactPerson = (c?: Contact) => (c ? `${c.firstName} ${c.lastName}`.trim() : "");
export const cityState = (c: Contact) => `${c.address.city}, ${c.address.state}`;

export const invoiceTotal = (inv: Invoice) => docTotals(inv).total;
export const invoicePaid = (inv: Invoice) => inv.payments.reduce((s, p) => s + p.amount, 0);
export const invoiceBalance = (inv: Invoice) => Math.max(0, invoiceTotal(inv) - invoicePaid(inv));

export type InvoiceStatus = "Paid" | "Partial" | "Pending" | "Overdue";
export function invoiceStatus(inv: Invoice): InvoiceStatus {
  const bal = invoiceBalance(inv);
  if (bal <= 0.005) return "Paid";
  if (invoicePaid(inv) > 0) return "Partial";
  if (inv.dueDate < todayISO() && inv.terms !== "Due Upon Receipt") return "Overdue";
  return "Pending";
}

export const jobTotal = (j: Job) => itemsSubtotal(j.items);

export type JobStatus = "Paid" | "Done" | "Schedule Later" | "Today" | "Overdue" | "Upcoming" | "Unscheduled";
export function jobStatus(j: Job, db: DB): JobStatus {
  const invs = db.invoices.filter((i) => i.jobId === j.id && !i.subscription);
  const total = jobTotal(j);
  const paid = invs.reduce((s, i) => s + invoicePaid(i), 0);
  if (j.done && total > 0 && paid >= total - 0.005) return "Paid";
  if (j.done) return "Done";
  if (j.scheduleLater) return "Schedule Later";
  if (!j.start) return "Unscheduled";
  const now = today();
  const s = parseLocal(j.start);
  const e = parseLocal(j.end || j.start);
  if (sameDay(s, now) || (s <= now && e >= now)) return "Today";
  if (e < now) return "Overdue";
  return "Upcoming";
}

export const isScheduled = (j: Job) => !!j.start || j.scheduleLater;

export type EstimateTab = "Draft" | "Open" | "Accepted" | "Schedule" | "Change Orders" | "Declined" | "Paid" | "Archive";
export function estimateTab(e: Estimate, db: DB): EstimateTab {
  if (e.status === "archived") return "Archive";
  if (e.changeOrder) return "Change Orders";
  if (e.status === "draft") return "Draft";
  if (e.status === "open") return "Open";
  if (e.status === "declined") return "Declined";
  if (e.status === "paid") return "Paid";
  const j = db.jobs.find((x) => x.id === e.jobId);
  if (j && j.start) return "Accepted";
  return "Schedule";
}
export const estimateTotal = (e: Estimate) => docTotals(e).total;

export interface SetupStep {
  key: string;
  label: string;
  icon: string;
  done: boolean;
  to?: string;
  flag?: keyof DB["setup"];
}

export function setupSteps(db: DB): SetupStep[] {
  const s = db.setup;
  return [
    { key: "company", label: "Finish Company Setup", icon: "corporate_fare", done: s.companySetup, to: "/settings/company-profile", flag: "companySetup" },
    { key: "services", label: "Setup Your List Of Services", icon: "home_repair_service", done: s.services, to: "/crm/price-book", flag: "services" },
    { key: "contact", label: "Create Your First Contact", icon: "contact_mail", done: db.contacts.length > 0, to: "/crm/contacts/new" },
    { key: "payments", label: `Connect ${BRAND} Payments`, icon: "payments", done: s.payments, to: "/settings/payments", flag: "payments" },
    { key: "estimate", label: "Create Your First Estimate", icon: "request_quote", done: db.estimates.length > 0, to: "/crm/estimates/new" },
    { key: "invoice", label: "Create Your First Invoice", icon: "description", done: db.invoices.length > 0, to: "/crm/invoices/new" },
    { key: "review", label: "Setup Your Review Multiplier", icon: "star_outline", done: s.reviewMultiplier, to: "/marketing/review-multiplier", flag: "reviewMultiplier" },
    { key: "contract", label: "Setup Your Customer Contract", icon: "assignment", done: s.contract, to: "/settings/terms-conditions", flag: "contract" },
    { key: "llc", label: "Register Your LLC", icon: "corporate_fare", done: s.llc, flag: "llc" },
    { key: "insurance", label: "Get Business Insurance", icon: "shield", done: s.insurance, flag: "insurance" },
    { key: "website", label: "Get A Website", icon: "web", done: s.website, to: "/marketing/website-builder", flag: "website" },
  ];
}

export const setupProgress = (db: DB) => {
  const steps = setupSteps(db);
  const done = steps.filter((x) => x.done).length;
  return { steps, done, total: steps.length, pct: Math.round((done / steps.length) * 100) };
};
