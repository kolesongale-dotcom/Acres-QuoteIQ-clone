import { ChevronDown, ChevronLeft, ChevronRight, Copy, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { money, uid } from "../lib/format";
import {
  calculate,
  newCabinets,
  newOther,
  newRoom,
  PREP_LABEL,
  roomWalls,
  SURFACE_LABEL,
  SURFACES,
  withDefaults,
  type Area,
  type AreaResult,
  type CabinetArea,
  type OtherArea,
  type PaintCalc,
  type PaintRates,
  type PrepLevel,
  type RoomArea,
  type Surface,
} from "../lib/paintcalc";
import { getDB } from "../lib/store";
import { MI, Toggle } from "./ui";

const num = (v: number) => (Number.isFinite(v) ? String(v) : "0");
const fmt = (v: number, d = 0) => v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 });

/** A labeled number box in the same style as the Service step's price fields. */
function NumBox({ label, value, onChange, suffix, width, step }: { label: string; value: number; onChange: (v: number) => void; suffix?: string; width?: number; step?: number }) {
  return (
    <label style={{ flex: width ? "none" : "1 1 112px", width, minWidth: width ?? 112, border: "1px solid #e6e9ef", borderRadius: 6, padding: "6px 9px", background: "#fff" }}>
      <div className="ellipsis" style={{ fontSize: 11.5, fontWeight: 500, color: "#3b3f45", marginBottom: 4 }} title={label}>
        {label}
      </div>
      <div className="row" style={{ background: "#f2f5fa", borderRadius: 5, paddingRight: suffix ? 8 : 0 }}>
        <input className="input" type="number" step={step} value={num(value)} onChange={(e) => onChange(Number(e.target.value))} onFocus={(e) => e.target.select()} style={{ background: "transparent", border: 0, height: 36, boxShadow: "none", padding: "0 6px 0 10px", minWidth: 0 }} />
        {suffix && <span className="tiny muted" style={{ whiteSpace: "nowrap" }}>{suffix}</span>}
      </div>
    </label>
  );
}

function Check({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <span className="row gap6" style={{ height: 30, padding: "0 10px", background: "#fff", borderRadius: 16, border: "1px solid #e1e4e9", fontSize: 12, fontWeight: 600 }}>
      <Toggle on={on} onChange={onChange} navy /> {label}
    </span>
  );
}

const ICON: Record<Area["kind"], string> = { room: "meeting_room", cabinet: "kitchen", other: "house_siding" };

function AreaCard({ a, r, set, remove, duplicate }: { a: Area; r?: AreaResult; set: (p: Partial<Area>) => void; remove: () => void; duplicate: () => void }) {
  const stats: string[] = [];
  if (r) {
    if (a.kind === "room") {
      stats.push(`Walls ${fmt(r.sqft.walls ?? 0)} sq ft`);
      if (a.ceiling) stats.push(`Ceiling ${fmt(r.sqft.ceilings ?? 0)} sq ft`);
      if (a.trim) stats.push(`Trim ${fmt(r.trimLf)} lf`);
    } else if (a.kind === "cabinet") stats.push(`${a.doors + a.drawers + a.frames} pieces · ${fmt(r.sqft.cabinets ?? 0)} paintable sq ft`);
    else stats.push(`${fmt(a.sqft)} sq ft`);
    stats.push(`${fmt(Object.values(r.gallons).reduce((s, g) => s + (g ?? 0), 0), 1)} gal`);
  }
  return (
    <div className="hcard" style={{ marginBottom: 14 }}>
      <div className="row gap10" style={{ height: 50, padding: "0 6px" }}>
        <span style={{ width: 34, height: 34, borderRadius: 9, background: "#2e3a4c", color: "#fff", display: "grid", placeItems: "center", flex: "none" }}>
          <MI name={ICON[a.kind]} outlined size={19} />
        </span>
        <input value={a.name} onChange={(e) => set({ name: e.target.value })} aria-label="Area name" style={{ border: 0, background: "transparent", fontSize: 15.5, fontWeight: 600, color: "#2e3a4c", flex: 1, minWidth: 0 }} />
        <span className="tiny muted" style={{ whiteSpace: "nowrap" }}>{a.kind === "room" ? "Interior room" : a.kind === "cabinet" ? "Cabinets" : SURFACE_LABEL[(a as OtherArea).surface]}</span>
        {[
          [<Copy size={14} key="c" />, duplicate, "Duplicate"],
          [<Trash2 size={14} key="t" />, remove, "Remove"],
        ].map(([ic, fn, label], k) => (
          <button key={k} title={label as string} aria-label={label as string} onClick={fn as () => void} style={{ width: 32, height: 32, borderRadius: 6, background: "#fff", border: "1px solid #e1e4e9", display: "grid", placeItems: "center", flex: "none" }}>
            {ic as React.ReactNode}
          </button>
        ))}
      </div>
      <div className="hcard-body" style={{ padding: "12px 14px" }}>
        {a.kind === "room" && <RoomFields a={a} set={set} />}
        {a.kind === "cabinet" && <CabinetFields a={a} set={set} />}
        {a.kind === "other" && <OtherFields a={a} set={set} />}
        {r && (
          <div className="row gap12" style={{ marginTop: 12, padding: "9px 12px", background: "#f7f8fb", borderRadius: 6, fontSize: 12.5, flexWrap: "wrap" }}>
            <span className="grow muted">{stats.join(" · ")}</span>
            <span className="muted">Labor {money(r.labor)}</span>
            <span className="muted">Materials {money(r.materials)}</span>
            {r.sub > 0 && <span className="muted">Sub {money(r.sub)}</span>}
            <span style={{ fontWeight: 700, color: "#309e46", fontSize: 14 }}>{money(Math.round(r.price + r.sub))}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function RoomFields({ a, set }: { a: RoomArea; set: (p: Partial<RoomArea>) => void }) {
  return (
    <>
      <div className="row gap8" style={{ flexWrap: "wrap", alignItems: "stretch" }}>
        <NumBox label="Length" suffix="ft" value={a.length} onChange={(v) => set({ length: v })} />
        <NumBox label="Width" suffix="ft" value={a.width} onChange={(v) => set({ width: v })} />
        <NumBox label="Wall height" suffix="ft" value={a.height} onChange={(v) => set({ height: v })} />
        <NumBox label="Coats" value={a.coats} onChange={(v) => set({ coats: v })} width={80} />
        <NumBox label="Labor hours" suffix="hrs" value={a.hours} onChange={(v) => set({ hours: v })} step={0.5} />
        <NumBox label="Extra materials" suffix="$" value={a.extraMaterials} onChange={(v) => set({ extraMaterials: v })} />
      </div>
      <div className="row gap8" style={{ marginTop: 10, flexWrap: "wrap" }}>
        <Check label="Ceiling" on={a.ceiling} onChange={(v) => set({ ceiling: v })} />
        <Check label="Trim" on={a.trim} onChange={(v) => set({ trim: v })} />
        <span className="tiny muted grow" style={{ textAlign: "right" }}>
          Walls = 2(L×H) + 2(W×H) = {fmt(2 * a.length * a.height + 2 * a.width * a.height)} sq ft{a.chunks.length > 0 ? ` + extras = ${fmt(roomWalls(a))} sq ft` : ""}
        </span>
      </div>
      {a.chunks.map((c, k) => (
        <div key={c.id} className="row gap8" style={{ marginTop: 8 }}>
          <MI name="add_box" outlined size={18} style={{ color: "#6b7280" }} />
          <input className="input grow" style={{ height: 34 }} placeholder="e.g. Bay window bump-out" value={c.label} onChange={(e) => set({ chunks: a.chunks.map((x, i) => (i === k ? { ...x, label: e.target.value } : x)) })} />
          <input className="input" type="number" style={{ width: 110, height: 34 }} value={num(c.sqft)} onFocus={(e) => e.target.select()} onChange={(e) => set({ chunks: a.chunks.map((x, i) => (i === k ? { ...x, sqft: Number(e.target.value) } : x)) })} aria-label="Square feet" />
          <span className="tiny muted">sq ft</span>
          <button onClick={() => set({ chunks: a.chunks.filter((_, i) => i !== k) })} aria-label="Remove extra area" style={{ width: 28, height: 28, display: "grid", placeItems: "center" }}>
            <X size={14} />
          </button>
        </div>
      ))}
      <button className="btn btn-gray btn-xs" style={{ marginTop: 8 }} onClick={() => set({ chunks: [...a.chunks, { id: uid(), label: "", sqft: 0 }] })}>
        <Plus size={13} /> Add wall sq ft (bump-out, alcove…)
      </button>
      <span className="tiny muted" style={{ marginLeft: 8 }}>Use a negative number to subtract (e.g. a large opening).</span>
    </>
  );
}

function CabinetFields({ a, set }: { a: CabinetArea; set: (p: Partial<CabinetArea>) => void }) {
  return (
    <>
      <div className="row gap8" style={{ flexWrap: "wrap", alignItems: "stretch" }}>
        <NumBox label="Doors" value={a.doors} onChange={(v) => set({ doors: v })} />
        <NumBox label="Drawer fronts" value={a.drawers} onChange={(v) => set({ drawers: v })} />
        <NumBox label="Large frames" value={a.frames} onChange={(v) => set({ frames: v })} />
        <NumBox label="Coats" value={a.coats} onChange={(v) => set({ coats: v })} width={80} />
        <NumBox label="Holes to drill/fill" value={a.holes} onChange={(v) => set({ holes: v })} />
        <NumBox label="Extra materials" suffix="$" value={a.extraMaterials} onChange={(v) => set({ extraMaterials: v })} />
      </div>
      <div className="row gap8" style={{ marginTop: 10, flexWrap: "wrap" }}>
        <span className="small bold">Prep</span>
        {(["light", "medium", "heavy"] as PrepLevel[]).map((p) => (
          <button key={p} className={`btn btn-xs ${a.prep === p ? "btn-navy" : "btn-gray"}`} onClick={() => set({ prep: p })}>
            {PREP_LABEL[p]}
          </button>
        ))}
        <span style={{ width: 8 }} />
        <Check label="Multiple colors" on={a.multiColor} onChange={(v) => set({ multiColor: v })} />
        <Check label="Paint interiors" on={a.interiors} onChange={(v) => set({ interiors: v })} />
      </div>
    </>
  );
}

function OtherFields({ a, set }: { a: OtherArea; set: (p: Partial<OtherArea>) => void }) {
  return (
    <div className="row gap8" style={{ flexWrap: "wrap", alignItems: "stretch" }}>
      <label style={{ flex: 1, minWidth: 150, border: "1px solid #e6e9ef", borderRadius: 6, padding: "6px 9px" }}>
        <div style={{ fontSize: 11.5, fontWeight: 500, color: "#3b3f45", marginBottom: 4 }}>Surface (sets coverage & paint cost)</div>
        <select className="input" value={a.surface} onChange={(e) => set({ surface: e.target.value as Surface })} style={{ background: "#f2f5fa", border: 0, height: 36 }}>
          {SURFACES.map((s) => (
            <option key={s} value={s}>
              {SURFACE_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
      <NumBox label="Area" suffix="sq ft" value={a.sqft} onChange={(v) => set({ sqft: v })} />
      <NumBox label="Coats" value={a.coats} onChange={(v) => set({ coats: v })} width={80} />
      <NumBox label="Labor hours" suffix="hrs" value={a.hours} onChange={(v) => set({ hours: v })} step={0.5} />
      <NumBox label="Extra materials" suffix="$" value={a.extraMaterials} onChange={(v) => set({ extraMaterials: v })} />
    </div>
  );
}

/** Editor for every calculator rate; used inside the calculator (this estimate) and in Settings (company defaults). */
export function RatesEditor({ rates, onChange, hideTop }: { rates: PaintRates; onChange: (r: PaintRates) => void; hideTop?: boolean }) {
  const c = rates.cabinet;
  const setCab = (p: Partial<PaintRates["cabinet"]>) => onChange({ ...rates, cabinet: { ...c, ...p } });
  const setSurface = (s: Surface, p: Partial<PaintRates["surfaces"][Surface]>) => onChange({ ...rates, surfaces: { ...rates.surfaces, [s]: { ...rates.surfaces[s], ...p } } });
  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 } as const;
  return (
    <div>
      {!hideTop && (
        <div style={{ ...grid, marginBottom: 14 }}>
          <NumBox label="Target GP on labor" suffix="%" value={rates.gpPct} onChange={(v) => onChange({ ...rates, gpPct: v })} />
          <NumBox label="Labor cost per crew hour" suffix="$/hr" value={rates.laborRate} onChange={(v) => onChange({ ...rates, laborRate: v })} />
        </div>
      )}
      <div className="caps" style={{ margin: "4px 0 8px" }}>Paint coverage & cost by surface</div>
      <div style={{ border: "1px solid #e6e9ef", borderRadius: 8, overflow: "hidden", marginBottom: 14 }}>
        <div className="row tiny muted" style={{ padding: "7px 10px", background: "#f7f8fb", fontWeight: 600 }}>
          <span className="grow">Surface</span>
          <span style={{ width: 120 }}>Coverage (sq ft/gal)</span>
          <span style={{ width: 110, marginLeft: 8 }}>Cost per gallon</span>
        </div>
        {SURFACES.map((s) => (
          <div key={s} className="row" style={{ padding: "5px 10px", borderTop: "1px solid #eef0f4" }}>
            <span className="grow small">{SURFACE_LABEL[s]}</span>
            <input className="input" type="number" aria-label={`${SURFACE_LABEL[s]} coverage`} style={{ width: 120, height: 32 }} value={num(rates.surfaces[s].coverage)} onChange={(e) => setSurface(s, { coverage: Number(e.target.value) })} />
            <input className="input" type="number" aria-label={`${SURFACE_LABEL[s]} cost per gallon`} style={{ width: 110, height: 32, marginLeft: 8 }} value={num(rates.surfaces[s].costPerGal)} onChange={(e) => setSurface(s, { costPerGal: Number(e.target.value) })} />
          </div>
        ))}
      </div>
      <div className="tiny muted" style={{ marginTop: -8, marginBottom: 14 }}>Trim is figured at half a square foot per linear foot.</div>
      <div className="caps" style={{ margin: "4px 0 8px" }}>Cabinets: your labor cost per piece</div>
      <div style={{ ...grid, marginBottom: 10 }}>
        <NumBox label="Per door" suffix="$" value={c.door} onChange={(v) => setCab({ door: v })} />
        <NumBox label="Per drawer front" suffix="$" value={c.drawer} onChange={(v) => setCab({ drawer: v })} />
        <NumBox label="Per large frame" suffix="$" value={c.frame} onChange={(v) => setCab({ frame: v })} />
        <NumBox label="Hardware hole (sub cost)" suffix="$" value={c.holeRate} onChange={(v) => setCab({ holeRate: v })} />
      </div>
      <div className="caps" style={{ margin: "10px 0 8px" }}>Cabinets: add-ons to labor</div>
      <div style={{ ...grid, marginBottom: 10 }}>
        <NumBox label="Light prep" suffix="%" value={c.prep.light} onChange={(v) => setCab({ prep: { ...c.prep, light: v } })} />
        <NumBox label="Medium prep" suffix="%" value={c.prep.medium} onChange={(v) => setCab({ prep: { ...c.prep, medium: v } })} />
        <NumBox label="Heavy prep (grain fill)" suffix="%" value={c.prep.heavy} onChange={(v) => setCab({ prep: { ...c.prep, heavy: v } })} />
        <NumBox label="Multiple colors" suffix="%" value={c.multiColorPct} onChange={(v) => setCab({ multiColorPct: v })} />
        <NumBox label="Paint interiors" suffix="%" value={c.interiorsPct} onChange={(v) => setCab({ interiorsPct: v })} />
      </div>
      <div className="caps" style={{ margin: "10px 0 8px" }}>Cabinets: paintable sq ft per piece (for gallons)</div>
      <div style={grid}>
        <NumBox label="Door" suffix="sq ft" value={c.doorSqft} onChange={(v) => setCab({ doorSqft: v })} />
        <NumBox label="Drawer front" suffix="sq ft" value={c.drawerSqft} onChange={(v) => setCab({ drawerSqft: v })} />
        <NumBox label="Large frame" suffix="sq ft" value={c.frameSqft} onChange={(v) => setCab({ frameSqft: v })} />
      </div>
      <div className="tiny muted" style={{ marginTop: 6 }}>Painting interiors also adds its % to the cabinet paint needed.</div>
    </div>
  );
}

function SumRow({ label, value, strong, color }: { label: string; value: string; strong?: boolean; color?: string }) {
  return (
    <div className="row" style={{ padding: "5px 0", fontSize: strong ? 15 : 13, fontWeight: strong ? 700 : 400, color }}>
      <span className="grow">{label}</span>
      <span>{value}</span>
    </div>
  );
}

/** Full-screen painting calculator. Returns the inputs on Apply; the caller turns them into estimate lines. */
export function PaintCalculator({ initial, onApply, onClose }: { initial?: PaintCalc; onApply: (calc: PaintCalc) => void; onClose: () => void }) {
  const [calc, setCalc] = useState<PaintCalc>(() =>
    initial ? { rates: withDefaults(initial.rates), areas: structuredClone(initial.areas) } : { rates: withDefaults(getDB().settings.paintCalc), areas: [newRoom()] },
  );
  const [showRates, setShowRates] = useState(false);
  const [dirty, setDirty] = useState(false);
  const res = calculate(calc);
  const change = (fn: (c: PaintCalc) => PaintCalc) => {
    setCalc(fn);
    setDirty(true);
  };
  const setArea = (id: string, p: Partial<Area>) => change((c) => ({ ...c, areas: c.areas.map((a) => (a.id === id ? ({ ...a, ...p } as Area) : a)) }));
  const add = (a: Area) => change((c) => ({ ...c, areas: [...c.areas, a] }));
  const rooms = calc.areas.filter((a) => a.kind === "room").length;
  const close = () => {
    if (!dirty || window.confirm("Close the calculator without adding it to the estimate?")) onClose();
  };
  const companyRates = withDefaults(getDB().settings.paintCalc);
  const ratesDiffer = JSON.stringify(companyRates) !== JSON.stringify(calc.rates);

  return createPortal(
    <div className="fs" style={{ zIndex: 60 }}>
      <div className="fs-head" style={{ borderBottom: "1px solid var(--divider)" }}>
        <button className="back" onClick={close} aria-label="Back">
          <ChevronLeft size={24} />
        </button>
        <div className="fs-title">Painting Calculator</div>
        <div className="fs-actions">
          <button className="btn btn-navy" style={{ height: 32 }} disabled={calc.areas.length === 0} onClick={() => onApply(calc)}>
            Add to Estimate · {money(res.price)}
          </button>
        </div>
      </div>
      <div className="fs-body" style={{ background: "#fbfbfc" }}>
        <div className="row" style={{ maxWidth: 1240, margin: "0 auto", padding: "18px 16px 40px", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 620px", minWidth: 0 }}>
            {calc.areas.length === 0 && (
              <div className="card" style={{ padding: 28, textAlign: "center", marginBottom: 14 }}>
                <div className="bold">No areas yet</div>
                <div className="small muted">Add a room, a set of cabinets, or another area below.</div>
              </div>
            )}
            {calc.areas.map((a) => (
              <AreaCard
                key={a.id}
                a={a}
                r={res.areas.find((x) => x.area.id === a.id)}
                set={(p) => setArea(a.id, p)}
                remove={() => change((c) => ({ ...c, areas: c.areas.filter((x) => x.id !== a.id) }))}
                duplicate={() => change((c) => ({ ...c, areas: c.areas.flatMap((x) => (x.id === a.id ? [x, { ...structuredClone(x), id: uid(), name: `${x.name} (copy)` }] : [x])) }))}
              />
            ))}
            <div className="row gap8" style={{ flexWrap: "wrap" }}>
              <button className="btn btn-navy grow" style={{ height: 42, minWidth: 160 }} onClick={() => add(newRoom(rooms + 1))}>
                <Plus size={16} strokeWidth={2.6} /> Add Room
              </button>
              <button className="btn btn-navy grow" style={{ height: 42, minWidth: 160 }} onClick={() => add(newCabinets())}>
                <Plus size={16} strokeWidth={2.6} /> Add Cabinets
              </button>
              <button className="btn btn-navy grow" style={{ height: 42, minWidth: 160 }} onClick={() => add(newOther())}>
                <Plus size={16} strokeWidth={2.6} /> Add Other Area
              </button>
            </div>
            <div className="tiny muted" style={{ marginTop: 8 }}>Other areas cover exterior siding, decks, fences or anything priced by square feet plus labor hours.</div>
          </div>

          <div style={{ flex: "1 1 340px", maxWidth: 420, position: "sticky", top: 18 }}>
            <div className="card" style={{ padding: 16, marginBottom: 14 }}>
              <div className="bold" style={{ marginBottom: 10 }}>Pricing</div>
              <div className="row gap8" style={{ alignItems: "stretch", marginBottom: 12 }}>
                <NumBox label="Target GP on labor" suffix="%" value={calc.rates.gpPct} onChange={(v) => change((c) => ({ ...c, rates: { ...c.rates, gpPct: v } }))} />
                <NumBox label="Labor cost / hour" suffix="$/hr" value={calc.rates.laborRate} onChange={(v) => change((c) => ({ ...c, rates: { ...c.rates, laborRate: v } }))} />
              </div>
              <SumRow label={`Labor (${fmt(res.hours, 1)} crew hrs + cabinet pieces)`} value={money(res.labor)} />
              <SumRow label="Materials at cost" value={money(res.materials)} />
              {res.subs > 0 && <SumRow label="Subcontractors at cost" value={money(res.subs)} />}
              <div style={{ borderTop: "1px solid var(--divider)", margin: "6px 0" }} />
              <SumRow label="Total cost (COGS)" value={money(res.cogs)} />
              <SumRow label="Price to customer" value={money(res.price)} strong />
              <SumRow label="Gross profit" value={`${money(res.grossProfit)} · ${fmt(res.overallGp * 100, 1)}% of price`} color="#309e46" />
              <div className="tiny muted" style={{ marginTop: 6 }}>
                Labor price = labor ÷ (1 − {fmt(Math.min(95, Math.max(0, calc.rates.gpPct)))}%). Materials and subs are added at cost, so overall GP is lower than the target.
              </div>
            </div>
            <div className="card" style={{ padding: 16, marginBottom: 14 }}>
              <div className="bold" style={{ marginBottom: 8 }}>Paint to buy</div>
              {res.paint.length === 0 ? (
                <div className="small muted">Enter measurements to see gallons.</div>
              ) : (
                res.paint.map((p) => <SumRow key={p.surface} label={`${SURFACE_LABEL[p.surface]} · ${p.gallons} gal (${fmt(p.exact, 1)} needed)`} value={money(p.cost)} />)
              )}
            </div>
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <button className="row gap8" style={{ width: "100%", padding: "13px 16px", textAlign: "left" }} onClick={() => setShowRates(!showRates)}>
                <MI name="tune" size={19} />
                <span className="grow bold">Rates for this estimate</span>
                {ratesDiffer && <span className="tiny" style={{ color: "#d4891a", fontWeight: 600 }}>Edited</span>}
                {showRates ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              {showRates && (
                <div style={{ padding: "0 16px 16px" }}>
                  <RatesEditor rates={calc.rates} hideTop onChange={(r) => change((c) => ({ ...c, rates: r }))} />
                  <div className="row gap8" style={{ marginTop: 12 }}>
                    <button className="btn btn-gray btn-sm" disabled={!ratesDiffer} onClick={() => change((c) => ({ ...c, rates: companyRates }))}>
                      Use company defaults
                    </button>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 6 }}>Changes here only affect this estimate. Company defaults are in Settings → Painting Calculator.</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
