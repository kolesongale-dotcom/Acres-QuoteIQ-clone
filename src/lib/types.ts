export type ContactType = "residential" | "commercial";

export interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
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
  leadSource: string;
  notes: string;
  tags: string[];
  addNoteToEvents: boolean;
  blacklisted: boolean;
  emailSmsAutomation: boolean;
  agreedToMarketing: boolean;
  overrideTax: boolean;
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

export interface LineItem {
  id: string;
  name: string;
  description?: string;
  unitPrice: number;
  qty: number;
  flatRate: number;
  hourly?: boolean;
}

export interface Adjust {
  mode: "%" | "$";
  value: number;
}

export interface LogEntry {
  at: string;
  text: string;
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
  date: string;
  expiration: string | null;
  po: string;
  items: LineItem[];
  discount: Adjust;
  tax: Adjust;
  convenienceFee: number;
  deposit: Adjust;
  hidePrices: boolean;
  clientMessage: string;
  scopeOfWork: string;
  footer: string;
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
  subscription?: { interval: "Weekly" | "Monthly" | "Quarterly" | "Yearly"; nextDate: string };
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
  recurring?: "Weekly" | "Monthly" | "Quarterly" | "Yearly";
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

export interface DB {
  version: number;
  company: Company;
  user: { firstName: string; lastName: string; email: string; role: string };
  plan: { name: string; trial: boolean; renews: string };
  leadSources: string[];
  expenseTypes: string[];
  contacts: Contact[];
  services: Service[];
  jobs: Job[];
  estimates: Estimate[];
  invoices: Invoice[];
  expenses: Expense[];
  events: CalEvent[];
  notifications: Notification[];
  setup: SetupFlags;
  counters: { job: number; estimate: number; invoice: number };
}
