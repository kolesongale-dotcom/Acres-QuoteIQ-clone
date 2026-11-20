import type { Adjust, Contact, DB, Estimate, Invoice, Job, LineItem } from "./types";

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
  crew: ["Kole Gale"],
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
];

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
];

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

export function makeSeed(): DB {
  return {
    version: 1,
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
    services: serviceNames.map((name, i) => ({ id: `s${i + 1}`, name, unitType: "Per Quantity", price: 0, category: "Painting" })),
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
      { id: "x8", type: "Software", amount: 29.99, date: "2026-11-03", description: "Field service software - Essentials", vendor: "Acres IQ", recurring: "Monthly" },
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
    counters: { job: 118, estimate: 114, invoice: 113 },
  };
}
