import type { PaintCalc, PaintRates } from "./paintcalc";

export type ContactType = "residential" | "commercial";

export interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface SiteAddress extends Address {
  id: string;
  type: ContactType;
}

export interface FileMeta {
  id: string;
  name: string;
  type: string;
  size: number;
  addedAt: string;
}

export interface PersonRef {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
}

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  prefix?: string;
  company?: string;
  type: ContactType;
  email: string;
  phone: string;
  address: Address;
  extraAddresses?: SiteAddress[];
  additional?: PersonRef[];
  attachments?: FileMeta[];
  photoId?: string;
  leadSource: string;
  notes: string;
  tags: string[];
  addNoteToEvents: boolean;
  blacklisted: boolean;
  emailSmsAutomation: boolean;
  agreedToMarketing: boolean;
  overrideTax: boolean;
  taxRate?: number;
  createdAt: string;
}

export type UnitType = "Per Quantity" | "Per Hour" | "Per Sq Ft" | "Flat Rate";

export interface Service {
  id: string;
  name: string;
  unitType: UnitType;
  price: number;
  category: string;
  description?: string;
}

export interface Package {
  id: string;
  name: string;
  items: { name: string; unitPrice: number; qty: number; flatRate: number }[];
}

export interface LineItem {
  id: string;
  name: string;
  description?: string;
  unitPrice: number;
  qty: number;
  flatRate: number;
  hourly?: boolean;
  section?: boolean;
  /** Set on lines made by the painting calculator (the area's id); re-applying the calculator replaces them. */
  calc?: string;
}

export interface Material {
  id: string;
  name: string;
  cost: number;
  /** Made by the painting calculator; re-applying it replaces these. */
  calc?: boolean;
}

export interface Adjust {
  mode: "%" | "$";
  value: number;
}

export interface LogEntry {
  at: string;
  text: string;
}

export interface TimeEntry {
  id: string;
  start: string;
  end: string;
  who: string;
}

export interface Job {
  id: string;
  number: number;
  contactId: string;
  title: string;
  start?: string;
  end?: string;
  scheduleLater: boolean;
  done: boolean;
  workflow: "Pending" | "On the way" | "In progress" | "Completed";
  items: LineItem[];
  crew: string[];
  notes: string;
  report: string;
  chemicals: string;
  createdAt: string;
  serviceAddress?: Address;
  timeEntries?: TimeEntry[];
  timerStart?: string;
  seriesId?: string;
  attachments?: FileMeta[];
}

export type EstimateStatus = "draft" | "open" | "accepted" | "declined" | "paid" | "archived";

export interface Estimate {
  id: string;
  number: number;
  jobId: string;
  contactId: string;
  kind: "Standard Estimate" | "Quick Estimate";
  status: EstimateStatus;
  changeOrder: boolean;
  parentId?: string;
  applied?: boolean;
  date: string;
  expiration: string | null;
  po: string;
  items: LineItem[];
  materials?: Material[];
  showMaterials?: boolean;
  discount: Adjust;
  tax: Adjust;
  convenienceFee: number;
  deposit: Adjust;
  hidePrices: boolean;
  clientMessage: string;
  scopeOfWork: string;
  footer: string;
  proposal?: { enabled: boolean; intro: string };
  /** Painting calculator inputs, kept so the estimate can be re-opened and adjusted. */
  calc?: PaintCalc;
  serviceAddress?: Address;
  createdBy: string;
  comments: string[];
  log: LogEntry[];
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  method: "Card" | "Cash" | "Check" | "ACH" | "Other";
  note?: string;
}

export type Interval = "Weekly" | "Monthly" | "Quarterly" | "Yearly";

export interface Invoice {
  id: string;
  number: number;
  jobId?: string;
  contactId: string;
  date: string;
  created: string;
  dueDate: string;
  terms: string;
  po: string;
  items: LineItem[];
  discount: Adjust;
  tax: Adjust;
  convenienceFee: number;
  payments: Payment[];
  tip: number;
  subscription?: { interval: Interval; nextDate: string; active?: boolean };
  fromSubscription?: string;
  serviceAddress?: Address;
  sent: { email?: string; text?: string };
  clientMessage: string;
  footer: string;
  createdBy: string;
  comments: string[];
  log: LogEntry[];
}

export interface Expense {
  id: string;
  type: string;
  amount: number;
  date: string;
  description: string;
  vendor: string;
  jobId?: string;
  recurring?: Interval;
  nextDate?: string;
  fromRecurring?: string;
}

export interface CalEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  notes: string;
  contactId?: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  scope: "you" | "team";
}

export interface Company {
  name: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  website: string;
  taxRate: number;
}

export interface SetupFlags {
  companySetup: boolean;
  services: boolean;
  payments: boolean;
  reviewMultiplier: boolean;
  contract: boolean;
  llc: boolean;
  insurance: boolean;
  website: boolean;
  dismissed: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  role: "Owner" | "Admin" | "Office" | "Field Crew";
  email: string;
  phone: string;
  color: string;
  login: boolean;
  permissions: string[];
}

export interface Crew {
  id: string;
  name: string;
  memberIds: string[];
}

export type TemplateKey = "estimate" | "invoice" | "reminder" | "onTheWay" | "confirmation" | "portal";

export interface DayHours {
  open: boolean;
  from: string;
  to: string;
}

export interface Settings {
  businessHours: DayHours[];
  terms: string;
  pdfFooter: string;
  proposal: { about: string; whyUs: string; warranty: string; testimonials: string };
  estimateDefaults: { expirationDays: number; depositPct: number; message: string };
  invoiceDefaults: { terms: string; message: string };
  templates: Record<TemplateKey, { subject: string; body: string; sms: string }>;
  notifications: Record<string, boolean>;
  autoJobTimer: boolean;
  callingMode: "phone" | "clientHub";
  calendarTemplates: { id: string; title: string; minutes: number; notes: string }[];
  contactNotesTemplate: string;
  /** Company default rates for the painting calculator (DEFAULT_PAINT_RATES when unset). */
  paintCalc?: PaintRates;
}

export interface DB {
  version: number;
  /** Sample data only: the day its dates were last moved to stay current (see rollDemoDates). Never saved to the cloud. */
  demoAnchor?: string;
  company: Company;
  user: { firstName: string; lastName: string; email: string; role: string };
  plan: { name: string; trial: boolean; renews: string };
  leadSources: string[];
  expenseTypes: string[];
  categories: string[];
  contacts: Contact[];
  services: Service[];
  packages: Package[];
  jobs: Job[];
  estimates: Estimate[];
  invoices: Invoice[];
  expenses: Expense[];
  events: CalEvent[];
  notifications: Notification[];
  team: TeamMember[];
  crews: Crew[];
  settings: Settings;
  setup: SetupFlags;
  counters: { job: number; estimate: number; invoice: number };
}
