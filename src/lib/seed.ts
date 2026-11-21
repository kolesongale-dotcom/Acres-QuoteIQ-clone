import { pad2, ymd } from "./format";
import type { Adjust, Contact, DB, Estimate, Invoice, Job, LineItem, Settings, TeamMember } from "./types";

let n = 0;
const id = (p: string) => `${p}${++n}`;

const li = (name: string, unitPrice: number, qty: number, flatRate = 0): LineItem => ({
  id: id("li"),
  name,
  unitPrice,
  qty,
  flatRate,
});

const PA = (street: string, city: string, zip: string) => ({ street, city, state: "Pennsylvania", zip, country: "United States" });

const contact = (
  key: string,
  firstName: string,
  lastName: string,
  type: Contact["type"],
  phone: string,
  address: Contact["address"],
  leadSource: string,
  createdAt: string,
  extra: Partial<Contact> = {},
): Contact => ({
  id: key,
  firstName,
  lastName,
  type,
  email: `${firstName}.${lastName}`.toLowerCase().replace(/'/g, "") + "@example.com",
  phone,
  address,
  leadSource,
  notes: "",
  tags: [],
  addNoteToEvents: false,
  blacklisted: false,
  emailSmsAutomation: false,
  agreedToMarketing: false,
  overrideTax: false,
  createdAt,
  ...extra,
});

const contacts: Contact[] = [
  contact("c-sarah", "Sarah", "Mitchell", "residential", "+1 (610) 555 0101", PA("412 N Evans St", "Pottstown", "19464"), "Google", "2026-11-19", {
    notes: "TEST DATA - Interior repaint, prefers morning appointments. Has a dog.",
    addNoteToEvents: true,
  }),
  contact("c-tom", "Tom", "Reilly", "residential", "+1 (610) 555 0102", PA("1150 Farmington Ave", "Pottstown", "19464"), "Referral", "2026-11-19", {
    notes: "TEST DATA - Exterior siding repaint. Wants shutters done in a darker accent color.",
  }),
  contact("c-linda", "Linda", "Kowalski", "residential", "+1 (610) 555 0103", PA("88 Bridge St", "Phoenixville", "19460"), "Facebook", "2026-11-19", {
    notes: "TEST DATA - Whole-house interior. Works from home, needs quiet hours 12-1.",
  }),
  contact("c-brian", "Brian", "Nguyen", "residential", "+1 (610) 555 0104", PA("201 Croton Rd", "King of Prussia", "19406"), "Google", "2026-11-19", {
    notes: "TEST DATA - Accent wall first, then possible exterior.",
  }),
  contact("c-mainline", "Dana", "Whitfield", "commercial", "+1 (610) 555 0105", PA("1000 1st Ave", "King of Prussia", "19406"), "Email", "2026-11-19", {
    company: "Main Line Property Group",
    notes: "TEST DATA - Property manager. Unit turnovers between tenants, net 15 terms.",
  }),
  contact("c-greg", "Greg", "Harmon", "residential", "+1 (610) 555 0106", PA("45 N Lewis Rd", "Royersford", "19468"), "Postcard/Flyer", "2026-11-19", {
    notes: "TEST DATA - Front door and garage door refinish. Flexible on timing.",
  }),
  contact("c-maria", "Maria", "Santos", "residential", "+1 (610) 555 0107", PA("120 Swamp Pike", "Royersford", "19468"), "Referral", "2026-11-19", {
    notes: "TEST DATA - Deck cleaning and stain.",
  }),
  contact("c-dental", "Alan", "Brooks", "commercial", "+1 (610) 555 0108", PA("400 E Main St", "Collegeville", "19426"), "Other", "2026-11-19", {
    company: "Collegeville Family Dental",
    notes: "TEST DATA - Office is closed Fridays; work must happen after 5pm or Fridays.",
  }),
  contact("c-rachel", "Rachel", "Donovan", "residential", "+1 (610) 555 0109", PA("15 Walnut St", "Spring City", "19475"), "Google", "2026-10-28", {
    notes: "Trim and window casings, white dove.",
    agreedToMarketing: true,
  }),
  contact("c-church", "Mark", "Ellis", "commercial", "+1 (610) 555 0110", PA("230 Church Rd", "Limerick", "19468"), "Referral", "2026-10-30", {
    company: "Schuylkill Valley Church",
    notes: "Fellowship hall repaint. Must finish before Christmas services.",
  }),
  contact("c-kevin", "Kevin", "O'Brien", "residential", "+1 (610) 555 0111", PA("77 Ridge Pike", "Trappe", "19426"), "Facebook", "2026-10-08", {
    notes: "Basement finished last month. Happy customer — ask for review.",
    tags: ["Repeat"],
  }),
  contact("c-hannah", "Hannah", "Weiss", "residential", "+1 (610) 555 0112", PA("9 Brookside Dr", "Schwenksville", "19473"), "Postcard/Flyer", "2026-10-20", {
    notes: "Bathrooms done. Declined shutters for now — follow up in spring.",
  }),
];

const serviceNames = [
  "1 Color Paint - Standard",
  "2 Color Paint configuration",
  "Upgraded Paint/ Longer Warranty",
  "Doors",
  "Repairs",
  "Kitchen",
  "Living Room",
  "Dining Room",
  "Master Bedroom",
  "Bedroom 2",
  "Bedroom 3",
  "Bedroom 4",
  "Bathroom 1",
  "Bathroom 2",
  "Bathroom 3",
  "Laundry Room",
  "Basement",
  "Hallways",
  "Garage",
  "Additional Area",
  "Door & Trim Only",
  "Paint Upgrade to Premium Paint",
  "Drywall Repair",
];

const at = (d: string, t: string) => `${d}T${t}:00`;

const job = (
  number: number,
  contactId: string,
  title: string,
  items: LineItem[],
  sched: { start?: string; end?: string; later?: boolean },
  extra: Partial<Job> = {},
): Job => ({
  id: `j${number}`,
  number,
  contactId,
  title,
  start: sched.start,
  end: sched.end,
  scheduleLater: !!sched.later,
  done: false,
  workflow: "Pending",
  items,
  crew: [],
  notes: "",
  report: "",
  chemicals: "",
  createdAt: "2026-11-19",
  ...extra,
});

const jobs: Job[] = [
  job(101, "c-sarah", "Interior Repaint - Living Room and Hallway", [li("Interior Repaint - Living Room and Hallway", 0, 1, 2400)], { start: at("2026-11-10", "08:00"), end: at("2026-11-10", "16:00") }, { done: true, workflow: "Completed" }),
  job(102, "c-tom", "Exterior Siding Repaint", [li("Exterior Siding Repaint", 0, 1, 5200), li("Trim, Fascia and Shutters", 0, 1, 1600)], { start: at("2026-11-24", "08:00"), end: at("2026-11-26", "16:00") }),
  job(103, "c-mainline", "Unit Turnover Repaint - Apt 3B", [li("Unit Turnover Repaint - Apt 3B", 0, 1, 1850)], { start: at("2026-11-20", "09:00"), end: at("2026-11-20", "15:00") }),
  job(104, "c-maria", "Deck Cleaning and Stain", [li("Deck Cleaning and Stain", 0, 1, 950)], { start: at("2026-11-05", "09:00"), end: at("2026-11-05", "13:00") }, { done: true, workflow: "Completed" }),
  job(105, "c-linda", "Whole-House Interior Repaint", [li("Living Room", 0, 1, 2200), li("Kitchen", 0, 1, 1800), li("Master Bedroom", 0, 1, 1600), li("Bedroom 2", 0, 1, 1600), li("Hallways", 0, 1, 1400)], { start: at("2026-12-01", "08:00"), end: at("2026-12-02", "16:00") }),
  job(106, "c-dental", "Office Suite Repaint", [li("Office Suite Repaint", 0, 1, 5000)], { start: at("2026-12-05", "07:00"), end: at("2026-12-05", "15:00") }),
  job(107, "c-brian", "Bedroom Accent Wall", [li("Bedroom Accent Wall", 0, 1, 425)], { start: at("2026-11-19", "13:00"), end: at("2026-11-19", "17:00") }),
  job(108, "c-greg", "Front Door and Garage Door Refinish", [li("Doors", 325, 2)], { later: true }),
  job(109, "c-brian", "Exterior Repaint - Two Story Colonial", [li("1 Color Paint - Standard", 2.4, 3000)], {}),
  job(110, "c-mainline", "Common Area Repaint - Building A", [li("Hallways", 6.5, 1200), li("Doors", 65, 45), li("Repairs", 0, 1, 1300)], {}),
  job(111, "c-dental", "Exterior Repaint", [li("1 Color Paint - Standard", 2.1, 2400)], {}),
  job(112, "c-rachel", "Exterior Trim Repaint", [li("Door & Trim Only", 0, 1, 1900)], { start: at("2026-12-08", "08:00"), end: at("2026-12-08", "16:00") }),
  job(113, "c-kevin", "Basement Repaint", [li("Basement", 0, 1, 1350)], { start: at("2026-10-22", "08:00"), end: at("2026-10-22", "16:00") }, { done: true, workflow: "Completed" }),
  job(114, "c-church", "Fellowship Hall Repaint", [li("Fellowship Hall - Walls & Ceiling", 2, 2400)], { start: at("2026-12-14", "08:00"), end: at("2026-12-16", "16:00") }),
  job(115, "c-hannah", "Bathroom 1 & 2 Repaint", [li("Bathroom 1", 0, 1, 420), li("Bathroom 2", 0, 1, 360)], { start: at("2026-10-28", "09:00"), end: at("2026-10-28", "15:00") }, { done: true, workflow: "Completed" }),
  job(116, "c-hannah", "Exterior Shutters Repaint", [li("Exterior Shutters Repaint", 0, 1, 1150)], {}),
  job(117, "c-mainline", "Unit Turnover Repaint - Apt 2A", [li("Unit Turnover Repaint - Apt 2A", 0, 1, 1700)], {}),
  job(118, "c-kevin", "Kitchen Cabinet Touch-up", [li("Kitchen", 0, 1, 380)], { start: at("2026-11-20", "13:00"), end: at("2026-11-20", "16:00") }),
  job(119, "c-mainline", "Monthly Common Area Touch-ups", [li("Monthly Common Area Touch-ups", 0, 1, 350)], { start: at("2026-12-07", "08:00"), end: at("2026-12-07", "11:00") }, { seriesId: "ser-mainline" }),
  job(120, "c-mainline", "Monthly Common Area Touch-ups", [li("Monthly Common Area Touch-ups", 0, 1, 350)], { start: at("2027-01-04", "08:00"), end: at("2027-01-04", "11:00") }, { seriesId: "ser-mainline" }),
  job(121, "c-mainline", "Monthly Common Area Touch-ups", [li("Monthly Common Area Touch-ups", 0, 1, 350)], { start: at("2027-02-01", "08:00"), end: at("2027-02-01", "11:00") }, { seriesId: "ser-mainline" }),
];

const CREW_BY_JOB: Record<number, string[]> = {
  101: ["t-kole", "t-mike"],
  102: ["t-mike", "t-dan"],
  103: ["t-dan"],
  104: ["t-kole"],
  105: ["t-mike"],
  112: ["t-dan"],
  113: ["t-kole"],
  114: ["t-mike", "t-dan"],
  115: ["t-kole"],
  118: ["t-dan"],
  119: ["t-dan"],
  120: ["t-dan"],
  121: ["t-dan"],
};
jobs.forEach((j) => (j.crew = CREW_BY_JOB[j.number] ?? []));
jobs.find((j) => j.number === 101)!.timeEntries = [{ id: "te1", start: "2026-11-10T08:05:00", end: "2026-11-10T15:50:00", who: "t-kole" }];
jobs.find((j) => j.number === 104)!.timeEntries = [{ id: "te2", start: "2026-11-05T09:00:00", end: "2026-11-05T12:40:00", who: "t-kole" }];
jobs.find((j) => j.number === 113)!.timeEntries = [{ id: "te3", start: "2026-10-22T08:10:00", end: "2026-10-22T16:20:00", who: "t-kole" }];

const none: Adjust = { mode: "$", value: 0 };
const pct0: Adjust = { mode: "%", value: 0 };

const est = (number: number, jobNum: number, status: Estimate["status"], date: string, extra: Partial<Estimate> = {}): Estimate => {
  const j = jobs.find((x) => x.number === jobNum)!;
  return {
    id: `e${number}`,
    number,
    jobId: j.id,
    contactId: j.contactId,
    kind: "Standard Estimate",
    status,
    changeOrder: false,
    date,
    expiration: null,
    po: "",
    items: j.items.map((i) => ({ ...i, id: id("li") })),
    discount: none,
    tax: pct0,
    convenienceFee: 0,
    deposit: none,
    hidePrices: false,
    clientMessage: "",
    scopeOfWork: "",
    footer: "",
    createdBy: "Kole Gale",
    comments: [],
    log: [{ at: `${date}T09:00:00`, text: "Estimate created by Kole Gale" }],
    ...extra,
  };
};

const estimates: Estimate[] = [
  est(101, 109, "open", "2026-11-19", { log: [{ at: "2026-11-19T09:00:00", text: "Estimate created by Kole Gale" }, { at: "2026-11-19T09:05:00", text: "Sent by email to brian.nguyen@example.com" }] }),
  est(102, 110, "draft", "2026-11-19"),
  est(103, 111, "open", "2026-11-19", { log: [{ at: "2026-11-19T09:00:00", text: "Estimate created by Kole Gale" }, { at: "2026-11-19T09:20:00", text: "Sent by email to alan.brooks@example.com" }, { at: "2026-11-19T10:12:00", text: "Viewed by Alan Brooks" }] }),
  est(104, 112, "accepted", "2026-11-02", { deposit: { mode: "%", value: 30 } }),
  est(105, 113, "paid", "2026-10-12"),
  est(106, 114, "accepted", "2026-11-09", { deposit: { mode: "%", value: 30 }, scopeOfWork: "Prep, prime and paint fellowship hall walls and ceiling. Two coats, eggshell walls, flat ceiling." }),
  est(107, 116, "declined", "2026-11-03"),
  est(108, 108, "accepted", "2026-11-12"),
  est(109, 105, "accepted", "2026-11-06", { deposit: { mode: "%", value: 30 } }),
  est(110, 102, "accepted", "2026-11-04", { deposit: { mode: "$", value: 2000 } }),
  est(111, 104, "paid", "2026-10-27"),
  est(112, 101, "accepted", "2026-11-01"),
  est(113, 117, "archived", "2026-09-15"),
  est(114, 102, "open", "2026-11-18", {
    changeOrder: true,
    parentId: "e110",
    items: [li("Front Porch Ceiling", 0, 1, 450)],
    log: [{ at: "2026-11-18T15:30:00", text: "Change order created from Estimate #110" }],
  }),
];
estimates.find((e) => e.number === 102)!.materials = [
  { id: "m1", name: "Duration Interior - 12 gal", cost: 816 },
  { id: "m2", name: "Primer, caulk, patch, tape", cost: 145 },
];
estimates.find((e) => e.number === 102)!.items.unshift({ id: id("li"), name: "Hallways & Stairwells", unitPrice: 0, qty: 0, flatRate: 0, section: true });

const inv = (number: number, jobNum: number | null, contactId: string, date: string, items: LineItem[], extra: Partial<Invoice> = {}): Invoice => ({
  id: `i${number}`,
  number,
  jobId: jobNum ? `j${jobNum}` : undefined,
  contactId,
  date,
  created: date,
  dueDate: date,
  terms: "Due Upon Receipt",
  po: "",
  items,
  discount: none,
  tax: pct0,
  convenienceFee: 0,
  payments: [],
  tip: 0,
  sent: {},
  clientMessage: "",
  footer: "",
  createdBy: "Kole Gale",
  comments: [],
  log: [{ at: `${date}T09:00:00`, text: "Invoice created by Kole Gale" }],
  ...extra,
});

const pay = (date: string, amount: number, method: "Card" | "Cash" | "Check" | "ACH") => ({ id: id("p"), date, amount, method });

const invoices: Invoice[] = [
  inv(101, 101, "c-sarah", "2026-11-19", [li("Interior Repaint - Living Room and Hallway", 0, 1, 2400)]),
  inv(102, 104, "c-maria", "2026-11-05", [li("Deck Cleaning and Stain", 0, 1, 950)], { payments: [pay("2026-11-06", 950, "Card")], tip: 50, sent: { email: "2026-11-05" } }),
  inv(103, 113, "c-kevin", "2026-10-22", [li("Basement", 0, 1, 1350)], { payments: [pay("2026-10-25", 1350, "Check")], tip: 75, sent: { email: "2026-10-22", text: "2026-10-22" } }),
  inv(104, 115, "c-hannah", "2026-10-28", [li("Bathroom 1", 0, 1, 420), li("Bathroom 2", 0, 1, 360)], { dueDate: "2026-11-12", terms: "Net 15", sent: { email: "2026-10-28" } }),
  inv(105, 102, "c-tom", "2026-11-10", [li("Deposit - Exterior Siding Repaint", 0, 1, 2000)], { payments: [pay("2026-11-12", 2000, "ACH")], sent: { email: "2026-11-10" } }),
  inv(106, 103, "c-mainline", "2026-11-18", [li("Unit Turnover Repaint - Apt 3B", 0, 1, 1850)], { dueDate: "2026-12-03", terms: "Net 15", sent: { email: "2026-11-18" } }),
  inv(107, 107, "c-brian", "2026-11-19", [li("Bedroom Accent Wall", 0, 1, 425)]),
  inv(108, 105, "c-linda", "2026-11-07", [li("Deposit - Whole-House Interior Repaint (30%)", 0, 1, 2580)], { payments: [pay("2026-11-08", 2580, "Card")], sent: { email: "2026-11-07" } }),
  inv(109, 114, "c-church", "2026-11-10", [li("Deposit - Fellowship Hall Repaint (30%)", 0, 1, 1440)], { dueDate: "2026-12-01", terms: "Net 21", sent: { email: "2026-11-10" } }),
  inv(110, 108, "c-greg", "2026-11-14", [li("Doors", 325, 2)], { sent: { text: "2026-11-14" } }),
  inv(111, 112, "c-rachel", "2026-11-03", [li("Deposit - Exterior Trim Repaint (30%)", 0, 1, 570)], { payments: [pay("2026-11-04", 300, "Cash")], sent: { email: "2026-11-03" } }),
  inv(112, null, "c-mainline", "2026-11-01", [li("Monthly Common Area Touch-ups", 0, 1, 350)], { subscription: { interval: "Monthly", nextDate: "2026-12-01" }, payments: [pay("2026-11-01", 350, "ACH")] }),
];

const CATEGORY_OF = (name: string) =>
  /Paint|Warranty/.test(name) ? "Paint Options" : /Door/.test(name) ? "Doors & Trim" : /Repair/.test(name) ? "Repairs" : "Interior Rooms";

export function defaultSettings(companyName: string): Settings {
  const day = (open: boolean, from = "07:00", to = "17:00") => ({ open, from, to });
  return {
    businessHours: [day(false), day(true), day(true), day(true), day(true), day(true), day(true, "08:00", "12:00")],
    terms:
      "1. A deposit (if listed) is due when the estimate is accepted. The balance is due upon completion.\n2. Customer will remove small items and wall hangings before work begins.\n3. Color changes after paint is purchased may incur additional charges.\n4. Workmanship is warrantied for 2 years from the completion date.",
    pdfFooter: `Thank you for choosing ${companyName}! Fully insured.`,
    proposal: {
      about: `${companyName} is a locally owned painting company serving Montgomery and Chester counties. We treat every home like our own: careful prep, clean lines and a spotless job site at the end of every day.`,
      whyUs: "• Licensed and fully insured\n• Premium Sherwin-Williams and Benjamin Moore paints\n• Furniture moved and floors protected at no charge\n• Daily cleanup and a final walkthrough with you",
      warranty: "All workmanship is covered for 2 years. If paint peels or blisters because of our prep or application, we come back and fix it at no cost.",
      testimonials: "“They painted our whole first floor in two days and the place was cleaner than when they arrived.” — Linda K., Phoenixville\n“On time, on budget, and the trim lines are perfect.” — Kevin O., Trappe",
    },
    estimateDefaults: { expirationDays: 30, depositPct: 0, message: "Thanks for the opportunity to quote your project! Let us know if you have any questions." },
    invoiceDefaults: { terms: "Due Upon Receipt", message: "Thank you for your business!" },
    templates: {
      estimate: { subject: "Your estimate #{{number}} from {{company}}", body: "Hi {{name}},\n\nThanks for having us out. Your estimate #{{number}} for {{total}} is ready to review and sign here:\n{{link}}\n\n{{company}}", sms: "Hi {{name}}, your estimate #{{number}} from {{company}} ({{total}}) is ready: {{link}}" },
      invoice: { subject: "Invoice {{number}} from {{company}}", body: "Hi {{name}},\n\nThank you for your business! Invoice {{number}} for {{total}} is ready. You can view and pay it here:\n{{link}}\n\n{{company}}", sms: "Hi {{name}}, invoice {{number}} from {{company}} ({{total}}) is ready: {{link}}" },
      reminder: { subject: "Friendly reminder: invoice {{number}}", body: "Hi {{name}},\n\nJust a friendly reminder that invoice {{number}} has a balance of {{total}}. You can pay online here:\n{{link}}\n\nThank you!\n{{company}}", sms: "Hi {{name}}, friendly reminder that invoice {{number}} ({{total}}) is still open: {{link}}" },
      onTheWay: { subject: "We're on the way", body: "Hi {{name}}, our crew is on the way and should arrive shortly. — {{company}}", sms: "Hi {{name}}, {{company}} is on the way! See you soon." },
      confirmation: { subject: "Appointment confirmed for {{date}}", body: "Hi {{name}},\n\nThis confirms your appointment with {{company}} on {{date}} at {{time}}.\n\nReply to this message if you need to reschedule.", sms: "Hi {{name}}, this confirms {{company}} on {{date}} at {{time}}. Reply to reschedule." },
      portal: { subject: "Your customer portal with {{company}}", body: "Hi {{name}},\n\nView your estimates, invoices and appointments any time in your portal:\n{{link}}", sms: "Hi {{name}}, here's your {{company}} customer portal: {{link}}" },
    },
    notifications: { estimateViewed: true, estimateAccepted: true, invoicePaid: true, newLead: true, jobCompleted: false, dailySummary: false },
    autoJobTimer: false,
    callingMode: "phone",
    calendarTemplates: [
      { id: "ct1", title: "Estimate walkthrough", minutes: 60, notes: "Measure rooms, photograph surfaces, confirm colors." },
      { id: "ct2", title: "Paint store pickup", minutes: 30, notes: "" },
      { id: "ct3", title: "Color consultation", minutes: 45, notes: "Bring fan deck and sample boards." },
    ],
    contactNotesTemplate: "Paint colors:\nAccess / pets:\nBest time to reach:",
  };
}

export const DEFAULT_TEAM: TeamMember[] = [
  { id: "t-kole", name: "Kole Gale", role: "Owner", email: "kolesong@hotmail.com", phone: "(610) 906 9406", color: "#1a2c55", login: true, permissions: ["all"] },
  { id: "t-mike", name: "Mike Russo", role: "Field Crew", email: "mike.russo@example.com", phone: "+1 (610) 555 0141", color: "#e6a23c", login: false, permissions: ["jobs", "calendar", "time"] },
  { id: "t-dan", name: "Dan Kepler", role: "Field Crew", email: "dan.kepler@example.com", phone: "+1 (610) 555 0142", color: "#309e46", login: false, permissions: ["jobs", "calendar", "time"] },
];

/**
 * The sample data below is written as of this day (the day the test data was
 * entered in QuoteIQ). makeSeed() moves every date by however many days have
 * passed since, so "today's" job is always today and nothing goes overdue on
 * its own.
 */
export const SEED_ANCHOR = "2026-11-19";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(T[\d:.]+Z?)?$/;

const dayNumber = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

function shiftDate(s: string, days: number): string {
  const m = DATE_RE.exec(s);
  if (!m) return s;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + days));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}${m[4] ?? ""}`;
}

function shiftAll(v: unknown, days: number): unknown {
  if (typeof v === "string") return shiftDate(v, days);
  if (Array.isArray(v)) return v.map((x) => shiftAll(x, days));
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    for (const k of Object.keys(o)) o[k] = shiftAll(o[k], days);
  }
  return v;
}

/**
 * Demo data only (db.demoAnchor set): moves every date in the data forward by
 * the days since it was last moved, so the demo always looks like it was set
 * up today. Data without demoAnchor (cloud companies, real data) is untouched.
 */
export function rollDemoDates(db: DB, today = ymd(new Date())): DB {
  if (!db.demoAnchor) return db;
  const days = dayNumber(today) - dayNumber(db.demoAnchor);
  if (days !== 0) {
    const { demoAnchor: _skip, ...rest } = db;
    shiftAll(rest, days);
  }
  db.demoAnchor = today;
  return db;
}

export function makeSeed(): DB {
  return rollDemoDates(buildSeed());
}

function buildSeed(): DB {
  return {
    demoAnchor: SEED_ANCHOR,
    version: 2,
    categories: ["Interior Rooms", "Paint Options", "Doors & Trim", "Repairs", "Exterior"],
    packages: [
      { id: "pk1", name: "Standard Bedroom Refresh", items: [{ name: "Master Bedroom", unitPrice: 0, qty: 1, flatRate: 650 }, { name: "Door & Trim Only", unitPrice: 0, qty: 1, flatRate: 180 }] },
      { id: "pk2", name: "Whole Bathroom Package", items: [{ name: "Bathroom 1", unitPrice: 0, qty: 1, flatRate: 420 }, { name: "Drywall Repair", unitPrice: 0, qty: 1, flatRate: 120 }] },
    ],
    team: DEFAULT_TEAM,
    crews: [{ id: "cr-a", name: "Crew A", memberIds: ["t-mike", "t-dan"] }],
    settings: defaultSettings("KG Painting"),
    company: {
      name: "KG Painting",
      email: "kolesong@hotmail.com",
      phone: "(610) 906 9406",
      street: "409 Dartmoor Rd",
      city: "Schwenksville",
      state: "PA",
      zip: "19473",
      website: "",
      taxRate: 0,
    },
    user: { firstName: "Kole", lastName: "Gale", email: "kolesong@hotmail.com", role: "Owner" },
    plan: { name: "Essentials", trial: true, renews: "2026-12-03" },
    leadSources: ["Google", "Referral", "Facebook", "Email", "Postcard/Flyer", "Yard Sign", "Nextdoor", "Other"],
    expenseTypes: ["Materials", "Supplies", "Fuel", "Equipment", "Marketing", "Insurance", "Software", "Subcontractor", "Meals", "Vehicle", "Other"],
    contacts,
    services: serviceNames.map((name, i) => ({ id: `s${i + 1}`, name, unitType: "Per Quantity", price: 0, category: CATEGORY_OF(name) })),
    jobs,
    estimates,
    invoices,
    expenses: [
      { id: "x1", type: "Materials", amount: 689.5, date: "2026-11-08", description: "Emerald Interior Satin - 10 gal", vendor: "Sherwin-Williams", jobId: "j101" },
      { id: "x2", type: "Materials", amount: 1124.25, date: "2026-11-17", description: "Duration Exterior - 15 gal + primer", vendor: "Sherwin-Williams", jobId: "j102" },
      { id: "x3", type: "Supplies", amount: 186.4, date: "2026-11-03", description: "Frog tape, plastic sheeting, roller covers", vendor: "The Home Depot" },
      { id: "x4", type: "Fuel", amount: 78.2, date: "2026-11-14", description: "Truck fuel", vendor: "Wawa" },
      { id: "x5", type: "Equipment", amount: 145, date: "2026-11-15", description: "32 ft extension ladder rental (3 days)", vendor: "Sunbelt Rentals", jobId: "j102" },
      { id: "x6", type: "Marketing", amount: 389, date: "2026-10-05", description: "1,000 door hanger postcards", vendor: "PostcardMania" },
      { id: "x7", type: "Insurance", amount: 142, date: "2026-11-01", description: "General liability policy", vendor: "NEXT Insurance", recurring: "Monthly" },
      { id: "x8", type: "Software", amount: 29.99, date: "2026-10-03", description: "Field service software - Essentials", vendor: "Acres IQ", recurring: "Monthly" },
      { id: "x9", type: "Subcontractor", amount: 450, date: "2026-10-24", description: "Drywall patch and texture", vendor: "Mike's Drywall", jobId: "j113" },
      { id: "x10", type: "Meals", amount: 64.35, date: "2026-11-10", description: "Crew lunch", vendor: "Wawa", jobId: "j101" },
      { id: "x11", type: "Fuel", amount: 71.9, date: "2026-10-30", description: "Truck fuel", vendor: "Sunoco" },
      { id: "x12", type: "Materials", amount: 212.8, date: "2026-11-04", description: "Arborcoat semi-transparent deck stain", vendor: "Benjamin Moore", jobId: "j104" },
      { id: "x13", type: "Vehicle", amount: 612, date: "2026-11-01", description: "Work truck payment", vendor: "Ally Auto", recurring: "Monthly" },
    ],
    events: [
      { id: "ev1", title: "Sherwin-Williams Pro Desk pickup", start: "2026-11-23T07:00:00", end: "2026-11-23T07:30:00", notes: "Pick up Duration order for Reilly job." },
      { id: "ev2", title: "Walkthrough - Weiss shutters", start: "2026-11-17T10:00:00", end: "2026-11-17T11:00:00", notes: "", contactId: "c-hannah" },
      { id: "ev3", title: "Truck inspection", start: "2026-12-03T12:00:00", end: "2026-12-03T13:00:00", notes: "" },
    ],
    notifications: [
      { id: "n1", title: "Estimate #103 viewed", body: "Alan Brooks opened your estimate.", at: "2026-11-19T10:12:00", read: false, scope: "you" },
      { id: "n2", title: "Invoice 101 created", body: "Sarah Mitchell · $2,400.00", at: "2026-11-19T09:40:00", read: false, scope: "you" },
      { id: "n3", title: "Payment received", body: "Linda Kowalski paid $2,580.00 on invoice 108.", at: "2026-11-08T14:03:00", read: true, scope: "you" },
      { id: "n4", title: "Estimate declined", body: "Hannah Weiss declined estimate #107.", at: "2026-11-05T18:22:00", read: true, scope: "you" },
      { id: "n5", title: "Kole Gale completed Job #101", body: "Interior Repaint - Living Room and Hallway", at: "2026-11-10T16:04:00", read: true, scope: "team" },
    ],
    setup: {
      companySetup: false,
      services: false,
      payments: false,
      reviewMultiplier: false,
      contract: false,
      llc: false,
      insurance: false,
      website: false,
      dismissed: false,
    },
    counters: { job: 122, estimate: 115, invoice: 113 },
  };
}
