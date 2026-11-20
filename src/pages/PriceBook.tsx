import { ChevronDown, Download, MoreHorizontal, Plus, Search, SquarePen, Trash2 } from "lucide-react";
import { useState } from "react";
import { Menu, MI, Modal, ModalClose, usePopover, useToast } from "../components/ui";
import { uid } from "../lib/format";
import { update, useDB } from "../lib/store";
import type { Service, UnitType } from "../lib/types";
import { download } from "./Contacts";

const UNITS: UnitType[] = ["Per Quantity", "Per Hour", "Per Sq Ft", "Flat Rate"];

function ServiceForm({ initial, onClose }: { initial?: Service; onClose: () => void }) {
  const db = useDB();
  const toast = useToast();
  const [s, setS] = useState<Service>(initial ?? { id: "s" + uid(), name: "", unitType: "Per Quantity", price: 0, category: db.services[0]?.category ?? "Painting" });
  return (
    <Modal onClose={onClose} width={440}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>{initial ? "Edit Service" : "Create New Service"}</div>
        <label className="small bold">
          Service name
          <input className="input" autoFocus style={{ margin: "6px 0 12px" }} value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label className="small bold">
            Unit type
            <select className="input" style={{ marginTop: 6 }} value={s.unitType} onChange={(e) => setS({ ...s, unitType: e.target.value as UnitType })}>
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
          <label className="small bold">
            Default price
            <input className="input" type="number" style={{ marginTop: 6 }} value={s.price} onChange={(e) => setS({ ...s, price: Number(e.target.value) })} />
          </label>
          <label className="small bold" style={{ gridColumn: "span 2" }}>
            Category
            <input className="input" style={{ marginTop: 6 }} value={s.category} onChange={(e) => setS({ ...s, category: e.target.value })} />
          </label>
          <label className="small bold" style={{ gridColumn: "span 2" }}>
            Description (shown on estimates)
            <textarea className="textarea" style={{ marginTop: 6, minHeight: 70 }} value={s.description ?? ""} onChange={(e) => setS({ ...s, description: e.target.value })} />
          </label>
        </div>
        <button
          className="btn btn-black btn-block"
          style={{ height: 42, marginTop: 16 }}
          onClick={() => {
            if (!s.name.trim()) return toast("Name is required");
            update((d) => {
              const i = d.services.findIndex((x) => x.id === s.id);
              if (i >= 0) d.services[i] = s;
              else d.services.push(s);
              d.setup.services = true;
            });
            onClose();
          }}
        >
          Save Service
        </button>
      </div>
    </Modal>
  );
}

export function PriceBook() {
  const db = useDB();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const more = usePopover();
  const list = db.services.filter((s) => (cat === "All" || s.category === cat) && s.name.toLowerCase().includes(q.toLowerCase()));

  const move = (from: number, to: number) =>
    update((d) => {
      const [x] = d.services.splice(from, 1);
      d.services.splice(to, 0, x);
    });

  return (
    <div style={{ minHeight: "100%" }}>
      <div style={{ padding: "26px 32px 24px", borderBottom: "1px solid #e7e9ed" }}>
        <div className="row" style={{ maxWidth: 805, alignItems: "flex-start" }}>
          <div className="grow">
            <div style={{ fontSize: 24, fontWeight: 700 }}>Services</div>
            <div style={{ fontSize: 14, color: "#4b5058", marginTop: 6 }}>Price Book — every service with its unit type and price.</div>
          </div>
          <div className="row gap8">
            <button className="btn btn-outline" style={{ height: 36, fontWeight: 600 }} onClick={() => download("services.csv", [["Name", "Unit Type", "Price", "Category"], ...db.services.map((s) => [s.name, s.unitType, String(s.price), s.category])].map((r) => r.map((v) => `"${v}"`).join(",")).join("\n"))}>
              <Download size={14} /> Export CSV
            </button>
            <button className="btn btn-black" style={{ height: 36 }} onClick={() => setEditing("new")}>
              <Plus size={15} /> Add Service
            </button>
            <button className="icon-btn" onClick={more.open} aria-label="More">
              <MoreHorizontal size={18} />
            </button>
          </div>
        </div>
      </div>
      <div style={{ padding: "16px 32px 40px", maxWidth: 870 }}>
        <div className="row gap6 small" style={{ color: "#4b5058", marginBottom: 12 }}>
          <MI name="drag_indicator" size={14} /> Long press on the grip to reorder the position.
        </div>
        <div className="row gap10" style={{ marginBottom: 18 }}>
          <label className="search grow" style={{ height: 40 }}>
            <Search size={15} color="#5b6270" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Services" />
          </label>
          <label className="select" style={{ width: 200 }}>
            {cat}
            <ChevronDown size={16} />
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              <option>All</option>
              {[...new Set(db.services.map((s) => s.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <button className="btn btn-black btn-block" style={{ height: 44, marginBottom: 18, fontSize: 14 }} onClick={() => setEditing("new")}>
          Create New Service
        </button>
        {list.map((s) => {
          const idx = db.services.indexOf(s);
          return (
            <div
              key={s.id}
              draggable
              onDragStart={() => setDrag(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag !== null && drag !== idx) move(drag, idx);
                setDrag(null);
              }}
              style={{ border: "1px solid #e4e7ec", borderRadius: 9, marginBottom: 14, overflow: "hidden", opacity: drag === idx ? 0.5 : 1 }}
            >
              <div className="row gap10" style={{ height: 58, padding: "0 10px 0 18px", background: "var(--hatch)", borderBottom: "1px solid #eceef2" }}>
                <MI name="drag_indicator" size={18} style={{ cursor: "grab", color: "#3b3f45" }} />
                <span className="grow" style={{ fontSize: 15, fontWeight: 700 }}>
                  {s.name}
                </span>
                <input
                  value={idx + 1}
                  onChange={(e) => {
                    const to = Math.min(db.services.length, Math.max(1, Number(e.target.value) || 1)) - 1;
                    if (to !== idx) move(idx, to);
                  }}
                  style={{ width: 42, height: 30, borderRadius: 6, border: "1px solid #d6dae1", textAlign: "center", fontSize: 13, background: "#fff" }}
                />
                <button className="icon-btn sm" onClick={() => setEditing(s)} aria-label="Edit service">
                  <SquarePen size={14} />
                </button>
                <button className="icon-btn sm" style={{ borderColor: "#f3c9c4", background: "#fff5f3", color: "#e0362c" }} onClick={() => confirm(`Delete ${s.name}?`) && update((d) => void (d.services = d.services.filter((x) => x.id !== s.id)))} aria-label="Delete service">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="row gap8" style={{ height: 52, padding: "0 10px 0 16px", background: "#fff" }}>
                <span style={{ fontSize: 13, color: "#4b5058" }}>Unit Type:</span>
                <select value={s.unitType} onChange={(e) => update((d) => void (d.services.find((x) => x.id === s.id)!.unitType = e.target.value as UnitType))} style={{ height: 26, borderRadius: 5, background: "#f2f3f4", border: "1px solid #e1e4e9", fontSize: 12.5, fontWeight: 600, padding: "0 6px" }}>
                  {UNITS.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
                <span className="grow" />
                <span style={{ color: "#d4a24c", fontWeight: 700 }}>$</span>
                <input
                  type="number"
                  value={s.price}
                  onChange={(e) =>
                    update((d) => {
                      d.services.find((x) => x.id === s.id)!.price = Number(e.target.value);
                      d.setup.services = true;
                    })
                  }
                  style={{ width: 84, height: 30, borderRadius: 6, border: "1px solid #e1e4e9", background: "#f8f9fb", textAlign: "right", padding: "0 10px", fontSize: 14 }}
                />
                <button onClick={() => setOpen(open === s.id ? null : s.id)} aria-label="Details">
                  <ChevronDown size={15} style={{ transform: open === s.id ? "rotate(180deg)" : undefined }} />
                </button>
              </div>
              {open === s.id && (
                <div style={{ padding: "4px 16px 14px", background: "#fff", fontSize: 13, color: "#4b5058" }}>
                  <div>Category: {s.category}</div>
                  <div style={{ marginTop: 4 }}>{s.description || "No description. Edit the service to add one for your estimates."}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Menu
        anchor={more.anchor}
        onClose={more.close}
        align="right"
        items={[
          { label: "Service Categories", icon: <MI name="category" outlined size={17} />, onClick: () => toast("Group services by category in the Category field") },
          { label: "Import Services", icon: <MI name="upload_file" outlined size={17} />, onClick: () => toast("CSV import coming soon") },
          { label: "Packages", icon: <MI name="inventory_2" outlined size={17} />, onClick: () => toast("Bundle services into packages coming soon") },
        ]}
      />
      {editing && <ServiceForm initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
