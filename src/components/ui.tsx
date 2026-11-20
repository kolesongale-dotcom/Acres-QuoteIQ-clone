import { ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, Search as SearchIcon, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function MI({ name, outlined, size, style, className }: { name: string; outlined?: boolean; size?: number; style?: React.CSSProperties; className?: string }) {
  return (
    <span className={`${outlined ? "material-icons-outlined" : "material-icons"} ${className ?? ""}`} style={{ fontSize: size, ...style }} aria-hidden>
      {name}
    </span>
  );
}

export function Toggle({ on, onChange, navy }: { on: boolean; onChange?: (v: boolean) => void; navy?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} className={`toggle ${on ? "on" : ""} ${navy ? "navy" : ""}`} onClick={() => onChange?.(!on)} />;
}

export function SearchBox({ value, onChange, placeholder, style, icon = 18 }: { value: string; onChange: (v: string) => void; placeholder: string; style?: React.CSSProperties; icon?: number }) {
  return (
    <label className="search" style={style}>
      <SearchIcon size={icon} strokeWidth={2.2} color="#2c3036" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function SelectBox({
  value,
  options,
  onChange,
  icon,
  style,
  gray,
  caret = "fill",
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  icon?: ReactNode;
  style?: React.CSSProperties;
  gray?: boolean;
  caret?: "fill" | "line";
}) {
  return (
    <label className={`select ${gray ? "gray" : ""}`} style={style}>
      <span className="row gap8" style={{ minWidth: 0 }}>
        {icon}
        <span className="ellipsis">{value}</span>
      </span>
      {caret === "fill" ? <MI name="arrow_drop_down" size={22} style={{ marginRight: -6, color: "#2c3036" }} /> : <ChevronDown size={16} />}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

export const SortIcon = () => (
  <span className="sort">
    <ChevronsUpDown size={14} strokeWidth={2} />
  </span>
);

export function Empty({ icon, title, desc, children, style }: { icon?: ReactNode; title: string; desc?: string; children?: ReactNode; style?: React.CSSProperties }) {
  return (
    <div className="empty" style={style}>
      {icon && <div className="ico">{icon}</div>}
      <div className="t">{title}</div>
      {desc && <div className="d">{desc}</div>}
      {children}
    </div>
  );
}

export function HCard({ icon, title, right, children, style, bodyStyle }: { icon?: ReactNode; title: ReactNode; right?: ReactNode; children?: ReactNode; style?: React.CSSProperties; bodyStyle?: React.CSSProperties }) {
  return (
    <div className="hcard" style={style}>
      <div className="hcard-head">
        {icon}
        <span className="grow ellipsis">{title}</span>
        {right}
      </div>
      <div className="hcard-body" style={bodyStyle}>
        {children}
      </div>
    </div>
  );
}

export function Pager({ total, shown, label = "items" }: { total: number; shown: number; label?: string }) {
  void label;
  return (
    <div className="tfoot">
      <span>
        Rows per page: <b style={{ color: "#2c3036", fontWeight: 500, marginLeft: 4 }}>25</b>
      </span>
      <MI name="arrow_drop_down" size={20} style={{ marginLeft: -18, color: "#2c3036" }} />
      <span>{total === 0 ? "0 of 0" : `1-${shown} of ${total}`}</span>
      <span className="row gap16">
        <ChevronLeft size={18} color="#b0b5bc" />
        <ChevronRight size={18} color="#b0b5bc" />
      </span>
    </div>
  );
}

export function PagerNumbered({ from, to, total }: { from: number; to: number; total: number }) {
  return (
    <div className="row" style={{ height: 62, padding: "0 24px", fontSize: 13, color: "#8a9098", justifyContent: "space-between" }}>
      <span>
        Showing {total === 0 ? "0-0" : `${from}-${to}`} of {total}
      </span>
      <span className="row gap16">
        <span>
          Rows per page: <b style={{ color: "#2c3036", fontWeight: 500, fontSize: 15, marginLeft: 6 }}>25</b>
          <MI name="arrow_drop_down" size={20} style={{ color: "#2c3036", marginLeft: 6 }} />
        </span>
        <span className="pager">
          <ChevronLeft size={16} color="#b0b5bc" />
          <span className="pg">1</span>
          <ChevronRight size={16} color="#b0b5bc" />
        </span>
      </span>
    </div>
  );
}

/* ---------- popover menu ---------- */
export interface MenuEntry {
  label?: string;
  sub?: string;
  icon?: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  sep?: boolean;
  header?: string;
  right?: ReactNode;
}

export function usePopover() {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const open = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setAnchor((e.currentTarget as HTMLElement).getBoundingClientRect());
  }, []);
  const close = useCallback(() => setAnchor(null), []);
  return { anchor, open, close };
}

export function Popover({ anchor, onClose, children, align = "left", width }: { anchor: DOMRect | null; onClose: () => void; children: ReactNode; align?: "left" | "right"; width?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    if (!anchor || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    let top = anchor.bottom + 6;
    if (top + r.height > window.innerHeight - 8) top = Math.max(8, anchor.top - r.height - 6);
    let left = align === "right" ? anchor.right - r.width : anchor.left;
    left = Math.min(Math.max(8, left), window.innerWidth - r.width - 8);
    setPos({ top, left });
  }, [anchor, align]);
  useEffect(() => {
    if (!anchor) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onClose);
    };
  }, [anchor, onClose]);
  if (!anchor) return null;
  return createPortal(
    <div ref={ref} className="menu" style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width }}>
      {children}
    </div>,
    document.body,
  );
}

export function Menu({ anchor, onClose, items, align, width }: { anchor: DOMRect | null; onClose: () => void; items: MenuEntry[]; align?: "left" | "right"; width?: number }) {
  return (
    <Popover anchor={anchor} onClose={onClose} align={align} width={width}>
      {items.map((it, i) =>
        it.sep ? (
          <div key={i} className="menu-sep" />
        ) : it.header ? (
          <div key={i} className="menu-label">
            {it.header}
          </div>
        ) : (
          <button
            key={i}
            className={`menu-item ${it.danger ? "danger" : ""}`}
            disabled={it.disabled}
            style={it.sub ? { height: 50 } : undefined}
            onClick={() => {
              onClose();
              it.onClick?.();
            }}
          >
            {it.icon && <span style={{ width: 20, display: "grid", placeItems: "center", color: it.danger ? "#e0362c" : it.disabled ? "#b3b7bd" : "#2c3036" }}>{it.icon}</span>}
            <span className="grow" style={{ minWidth: 0 }}>
              <div>{it.label}</div>
              {it.sub && <div style={{ fontSize: 11.5, color: "#8f949b", marginTop: 1 }}>{it.sub}</div>}
            </span>
            {it.right}
          </button>
        ),
      )}
    </Popover>
  );
}

/* ---------- modal ---------- */
export function Modal({ children, onClose, width = 520, style }: { children: ReactNode; onClose: () => void; width?: number; style?: React.CSSProperties }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width, maxWidth: "100%", ...style }}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ModalClose({ onClose, style }: { onClose: () => void; style?: React.CSSProperties }) {
  return (
    <button onClick={onClose} style={{ position: "absolute", top: 20, right: 20, color: "#2c3036", ...style }} aria-label="Close">
      <X size={20} />
    </button>
  );
}

/* ---------- toast ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number>();
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 2400);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && <div className="toast">{msg}</div>}
    </ToastCtx.Provider>
  );
}

export function NewBadge() {
  return <span className="new-badge">NEW</span>;
}
