// Painting calculator: turns rooms, cabinets and other areas into priced
// estimate lines.
//
// Pricing rules (confirmed by the owner, 2026-11-21):
//  • Labor = hours × labor COST rate (what an hour of crew costs you).
//    Cabinets use a labor cost per door / drawer front / large frame instead.
//  • Gross-profit pricing on labor only: labor price = labor ÷ (1 − GP%).
//    GP% is profit ÷ sales, not a markup.
//  • Materials (paint, extras) and subcontractors pass through at cost.
//  • Paint gallons per surface use that surface's own coverage (sq ft/gal),
//    rounded up once per surface across the whole estimate.
//  • Cabinet prep level and upcharges are percent add-ons to cabinet labor.

import { uid } from "./format";
import type { LineItem, Material } from "./types";

export const SURFACES = ["walls", "ceilings", "trim", "cabinets", "siding", "deck", "other"] as const;
export type Surface = (typeof SURFACES)[number];

export const SURFACE_LABEL: Record<Surface, string> = {
  walls: "Walls",
  ceilings: "Ceilings",
  trim: "Trim",
  cabinets: "Cabinets",
  siding: "Exterior siding",
  deck: "Deck / fence stain",
  other: "Other",
};

export type PrepLevel = "light" | "medium" | "heavy";
export const PREP_LABEL: Record<PrepLevel, string> = { light: "Light", medium: "Medium", heavy: "Heavy (incl. grain filling)" };

export interface PaintRates {
  /** Target gross profit on labor, percent of the labor sale price. */
  gpPct: number;
  /** What one crew hour costs you (wage + payroll taxes), $/hour. */
  laborRate: number;
  surfaces: Record<Surface, { coverage: number; costPerGal: number }>;
  cabinet: {
    /** Labor cost per piece, $. */
    door: number;
    drawer: number;
    frame: number;
    /** Paintable sq ft per piece (both sides and edges), used for gallons. */
    doorSqft: number;
    drawerSqft: number;
    frameSqft: number;
    /** Percent added to cabinet labor for each prep level. */
    prep: Record<PrepLevel, number>;
    multiColorPct: number;
    interiorsPct: number;
    /** Subcontractor cost per hardware hole drilled or filled, $. */
    holeRate: number;
  };
}

export const DEFAULT_PAINT_RATES: PaintRates = {
  gpPct: 50,
  laborRate: 35,
  surfaces: {
    walls: { coverage: 350, costPerGal: 45 },
    ceilings: { coverage: 350, costPerGal: 32 },
    trim: { coverage: 350, costPerGal: 55 },
    cabinets: { coverage: 300, costPerGal: 70 },
    siding: { coverage: 300, costPerGal: 55 },
    deck: { coverage: 200, costPerGal: 50 },
    other: { coverage: 350, costPerGal: 45 },
  },
  cabinet: {
    door: 55,
    drawer: 25,
    frame: 65,
    doorSqft: 12,
    drawerSqft: 3,
    frameSqft: 20,
    prep: { light: 0, medium: 15, heavy: 35 },
    multiColorPct: 10,
    interiorsPct: 25,
    holeRate: 6,
  },
};

export interface Chunk {
  id: string;
  label: string;
  sqft: number;
}

interface AreaBase {
  id: string;
  name: string;
  coats: number;
  /** Extra materials for this area at cost (primer, caulk, patch...), $. */
  extraMaterials: number;
}

export interface RoomArea extends AreaBase {
  kind: "room";
  length: number;
  width: number;
  height: number;
  /** Extra labeled wall sq ft: bump-outs, alcoves. Negative subtracts. */
  chunks: Chunk[];
  ceiling: boolean;
  trim: boolean;
  hours: number;
}

export interface CabinetArea extends AreaBase {
  kind: "cabinet";
  doors: number;
  drawers: number;
  frames: number;
  prep: PrepLevel;
  multiColor: boolean;
  interiors: boolean;
  holes: number;
}

export interface OtherArea extends AreaBase {
  kind: "other";
  surface: Surface;
  sqft: number;
  hours: number;
}

export type Area = RoomArea | CabinetArea | OtherArea;

export interface PaintCalc {
  /** Rates used by this estimate (copied from the company defaults when it was started). */
  rates: PaintRates;
  areas: Area[];
}

export const newRoom = (n = 1): RoomArea => ({ id: uid(), kind: "room", name: n === 1 ? "Living Room" : `Room ${n}`, length: 0, width: 0, height: 8, chunks: [], ceiling: true, trim: true, coats: 2, hours: 0, extraMaterials: 0 });
export const newCabinets = (): CabinetArea => ({ id: uid(), kind: "cabinet", name: "Kitchen Cabinets", doors: 0, drawers: 0, frames: 0, prep: "medium", multiColor: false, interiors: false, holes: 0, coats: 2, extraMaterials: 0 });
export const newOther = (): OtherArea => ({ id: uid(), kind: "other", name: "Exterior Siding", surface: "siding", sqft: 0, coats: 2, hours: 0, extraMaterials: 0 });

const n = (v: number) => (Number.isFinite(v) ? v : 0);

export interface AreaResult {
  area: Area;
  /** Sq ft per surface (trim: linear ft ÷ 2). */
  sqft: Partial<Record<Surface, number>>;
  trimLf: number;
  /** Exact (unrounded) gallons per surface. */
  gallons: Partial<Record<Surface, number>>;
  hours: number;
  labor: number;
  laborPrice: number;
  paintCost: number;
  materials: number;
  sub: number;
  /** Customer price for the area's main line (labor price + materials). */
  price: number;
}

export interface CalcResult {
  areas: AreaResult[];
  paint: { surface: Surface; exact: number; gallons: number; cost: number }[];
  hours: number;
  labor: number;
  materials: number;
  subs: number;
  cogs: number;
  price: number;
  grossProfit: number;
  /** Gross profit ÷ total price (lower than the target, since materials have no markup). */
  overallGp: number;
}

export const roomWalls = (r: RoomArea) => 2 * n(r.length) * n(r.height) + 2 * n(r.width) * n(r.height) + r.chunks.reduce((s, c) => s + n(c.sqft), 0);

function measure(a: Area, rates: PaintRates): Pick<AreaResult, "sqft" | "trimLf" | "hours" | "labor" | "sub"> {
  if (a.kind === "room") {
    const trimLf = a.trim ? 2 * (n(a.length) + n(a.width)) : 0;
    const sqft: AreaResult["sqft"] = { walls: Math.max(0, roomWalls(a)) };
    if (a.ceiling) sqft.ceilings = n(a.length) * n(a.width);
    if (a.trim) sqft.trim = trimLf / 2;
    return { sqft, trimLf, hours: n(a.hours), labor: n(a.hours) * n(rates.laborRate), sub: 0 };
  }
  if (a.kind === "cabinet") {
    const c = rates.cabinet;
    const pct = n(c.prep[a.prep]) + (a.multiColor ? n(c.multiColorPct) : 0) + (a.interiors ? n(c.interiorsPct) : 0);
    const base = n(a.doors) * n(c.door) + n(a.drawers) * n(c.drawer) + n(a.frames) * n(c.frame);
    const paintSqft = (n(a.doors) * n(c.doorSqft) + n(a.drawers) * n(c.drawerSqft) + n(a.frames) * n(c.frameSqft)) * (a.interiors ? 1 + n(c.interiorsPct) / 100 : 1);
    return { sqft: { cabinets: paintSqft }, trimLf: 0, hours: 0, labor: base * (1 + pct / 100), sub: n(a.holes) * n(c.holeRate) };
  }
  return { sqft: { [a.surface]: n(a.sqft) }, trimLf: 0, hours: n(a.hours), labor: n(a.hours) * n(rates.laborRate), sub: 0 };
}

const gpFactor = (gpPct: number) => 1 - Math.min(95, Math.max(0, n(gpPct))) / 100;

export function calculate(calc: PaintCalc): CalcResult {
  const { rates } = calc;
  const rows = calc.areas.map((area) => {
    const m = measure(area, rates);
    const gallons: AreaResult["gallons"] = {};
    for (const [s, sq] of Object.entries(m.sqft) as [Surface, number][]) {
      const cov = n(rates.surfaces[s].coverage);
      gallons[s] = cov > 0 ? (sq * Math.max(0, n(area.coats))) / cov : 0;
    }
    return { area, ...m, gallons };
  });

  // Round gallons up once per surface, then share each surface's paint cost by each area's exact gallons.
  const paint = SURFACES.map((surface) => {
    const exact = rows.reduce((s, r) => s + (r.gallons[surface] ?? 0), 0);
    const gallons = Math.ceil(exact - 1e-9);
    return { surface, exact, gallons, cost: gallons * n(rates.surfaces[surface].costPerGal) };
  }).filter((p) => p.gallons > 0);

  const areas: AreaResult[] = rows.map((r) => {
    let paintCost = 0;
    for (const p of paint) {
      const g = r.gallons[p.surface] ?? 0;
      if (g > 0) paintCost += (g / p.exact) * p.cost;
    }
    const materials = paintCost + n(r.area.extraMaterials);
    const laborPrice = r.labor / gpFactor(rates.gpPct);
    return { ...r, paintCost, materials, laborPrice, price: laborPrice + materials };
  });

  const sum = (f: (a: AreaResult) => number) => areas.reduce((s, a) => s + f(a), 0);
  const labor = sum((a) => a.labor);
  const materials = sum((a) => a.materials);
  const subs = sum((a) => a.sub);
  const price = sum((a) => Math.round(a.price)) + sum((a) => Math.round(a.sub));
  const cogs = labor + materials + subs;
  return { areas, paint, hours: sum((a) => a.hours), labor, materials, subs, cogs, price, grossProfit: price - cogs, overallGp: price > 0 ? (price - cogs) / price : 0 };
}

function lineFor(r: AreaResult): Pick<LineItem, "name" | "description"> {
  const a = r.area;
  if (a.kind === "room") {
    const parts = ["walls", a.ceiling && "ceiling", a.trim && "trim"].filter(Boolean) as string[];
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} & ${parts[parts.length - 1]}` : parts[0];
    const bits = [`${Math.round(r.sqft.walls ?? 0)} sq ft of walls`];
    if (a.ceiling) bits.push(`${Math.round(r.sqft.ceilings ?? 0)} sq ft of ceiling`);
    if (a.trim) bits.push(`${Math.round(r.trimLf)} linear ft of trim`);
    return { name: `${a.name} - ${list}`, description: `${bits.join(" · ")} · ${a.coats} coat${a.coats === 1 ? "" : "s"}` };
  }
  if (a.kind === "cabinet") {
    const pieces = [a.doors && `${a.doors} doors`, a.drawers && `${a.drawers} drawer fronts`, a.frames && `${a.frames} frames`].filter(Boolean).join(", ");
    const bits = [`${a.prep === "heavy" ? "Heavy prep incl. grain filling" : `${PREP_LABEL[a.prep]} prep`}`];
    if (a.multiColor) bits.push("multiple colors");
    if (a.interiors) bits.push("interiors painted");
    bits.push(`${a.coats} coat${a.coats === 1 ? "" : "s"}`);
    return { name: pieces ? `${a.name} - ${pieces}` : a.name, description: bits.join(" · ") };
  }
  return { name: a.name, description: `${Math.round(a.sqft)} sq ft · ${a.coats} coat${a.coats === 1 ? "" : "s"}` };
}

/** Estimate lines and internal material costs for a calculator result. Lines carry `calc` so re-applying replaces them. */
export function toEstimate(res: CalcResult): { items: LineItem[]; materials: Material[] } {
  const items: LineItem[] = [];
  for (const r of res.areas) {
    items.push({ id: uid(), calc: r.area.id, ...lineFor(r), unitPrice: 0, qty: 1, flatRate: Math.round(r.price) });
    if (r.area.kind === "cabinet" && r.sub > 0)
      items.push({ id: uid(), calc: r.area.id, name: `Drill & fill hardware holes (${r.area.holes})`, description: r.area.name, unitPrice: 0, qty: 1, flatRate: Math.round(r.sub) });
  }
  const materials: Material[] = res.paint.map((p) => ({ id: uid(), calc: true, name: `${SURFACE_LABEL[p.surface]} paint - ${p.gallons} gal`, cost: Math.round(p.cost * 100) / 100 }));
  for (const r of res.areas) if (r.area.extraMaterials > 0) materials.push({ id: uid(), calc: true, name: `Extra materials - ${r.area.name}`, cost: r.area.extraMaterials });
  for (const r of res.areas) if (r.sub > 0) materials.push({ id: uid(), calc: true, name: `Subcontractor - hardware holes (${r.area.name})`, cost: Math.round(r.sub * 100) / 100 });
  return { items, materials };
}

/** Swaps the calculator's lines in an item list, keeping hand-added lines where they are. */
export function mergeItems(existing: LineItem[], fresh: LineItem[]): LineItem[] {
  const at = existing.findIndex((i) => i.calc);
  const kept = existing.filter((i) => !i.calc);
  const pos = at < 0 ? kept.length : existing.slice(0, at).filter((i) => !i.calc).length;
  return [...kept.slice(0, pos), ...fresh, ...kept.slice(pos)];
}

/** Fills in any rate added after an estimate's rates were copied. */
export const withDefaults = (r?: Partial<PaintRates>): PaintRates => ({
  ...DEFAULT_PAINT_RATES,
  ...r,
  surfaces: { ...DEFAULT_PAINT_RATES.surfaces, ...r?.surfaces },
  cabinet: { ...DEFAULT_PAINT_RATES.cabinet, ...r?.cabinet, prep: { ...DEFAULT_PAINT_RATES.cabinet.prep, ...r?.cabinet?.prep } },
});
