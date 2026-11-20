export const uid = () => Math.random().toString(36).slice(2, 11) + Date.now().toString(36).slice(-4);

export const money = (n: number) =>
  "$" + (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const moneyPlain = (n: number) => "$" + (Math.round(n * 100) / 100).toFixed(2);

export const money0 = (n: number) =>
  n >= 1000 ? "$" + (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + "k" : "$" + Math.round(n);

export const pad2 = (n: number) => String(n).padStart(2, "0");

export const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export const parseLocal = (iso: string) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(iso);
};

export const mdy = (iso?: string | null) => {
  if (!iso) return "";
  const d = parseLocal(iso);
  return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}/${d.getFullYear()}`;
};

export const time12 = (iso: string, compact = false) => {
  const d = parseLocal(iso);
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? (compact ? "pm" : "PM") : compact ? "am" : "AM";
  h = h % 12 || 12;
  return `${h}:${pad2(m)}${compact ? "" : " "}${ap}`;
};

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MON = MONTHS.map((m) => m.slice(0, 3));

export const fullAddress = (a: { street: string; city: string; state: string; zip: string; country: string }) =>
  `${a.street}, ${a.city}, ${a.state} ${a.zip}, ${a.country}`;

export const formatPhone = (p: string) => p;

export const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

export function addInterval(iso: string, interval: "Weekly" | "Monthly" | "Quarterly" | "Yearly", times = 1): string {
  const d = parseLocal(iso.slice(0, 10));
  if (interval === "Weekly") d.setDate(d.getDate() + 7 * times);
  if (interval === "Monthly") d.setMonth(d.getMonth() + times);
  if (interval === "Quarterly") d.setMonth(d.getMonth() + 3 * times);
  if (interval === "Yearly") d.setFullYear(d.getFullYear() + times);
  return ymd(d);
}

export const daysBetween =(a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);
