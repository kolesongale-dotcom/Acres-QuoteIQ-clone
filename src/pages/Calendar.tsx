import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Filter, Map as MapIcon, MapPin, Plus, User, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, MI, usePopover, useToast } from "../components/ui";
import { contactName, jobStatus, jobTotal } from "../lib/derive";
import { DOW, fullAddress, MONTHS, money, parseLocal, sameDay, time12, ymd } from "../lib/format";
import { useDB } from "../lib/store";
import type { CalEvent, Job } from "../lib/types";
import { JobModal } from "./Jobs";

type View = "Day" | "Week" | "Month";
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const covers = (j: { start?: string; end?: string }, day: Date) => {
  if (!j.start) return false;
  const s = startOfDay(parseLocal(j.start));
  const e = startOfDay(parseLocal(j.end ?? j.start));
  return day >= s && day <= e;
};

export function CalendarPage() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [view, setView] = useState<View>("Day");
  const [sel, setSel] = useState(startOfDay(new Date()));
  const [miniMonth, setMiniMonth] = useState(new Date(sel.getFullYear(), sel.getMonth(), 1));
  const [typesOpen, setTypesOpen] = useState(false);
  const [fullDay, setFullDay] = useState(false);
  const [viewJob, setViewJob] = useState<string | null>(null);
  const [viewEvent, setViewEvent] = useState<CalEvent | null>(null);
  const createPop = usePopover();
  const actionsPop = usePopover();
  const filterPop = usePopover();
  const [hideEvents, setHideEvents] = useState(false);
  const [hideDone, setHideDone] = useState(false);

  const jobs = useMemo(() => db.jobs.filter((j) => j.start && !j.scheduleLater && !(hideDone && j.done)), [db.jobs, hideDone]);
  const events = hideEvents ? [] : db.events;
  const dayJobs = (d: Date) => jobs.filter((j) => covers(j, d));
  const dayEvents = (d: Date) => events.filter((e) => covers(e, d));
  const monthJobs = jobs.filter((j) => {
    const s = parseLocal(j.start!);
    return s.getMonth() === sel.getMonth() && s.getFullYear() === sel.getFullYear();
  });
  const monthTotal = monthJobs.reduce((s, j) => s + jobTotal(j), 0);
  const dailyTotal = dayJobs(sel).reduce((s, j) => s + jobTotal(j), 0);
  const selJobs = dayJobs(sel);

  const step = (n: number) => {
    const d = view === "Day" ? addDays(sel, n) : view === "Week" ? addDays(sel, 7 * n) : new Date(sel.getFullYear(), sel.getMonth() + n, 1);
    setSel(d);
    setMiniMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  /* ---------- mini calendar ---------- */
  const gridStart = addDays(miniMonth, -miniMonth.getDay());
  const miniDays = Array.from({ length: 42 }, (_, k) => addDays(gridStart, k));
  const today = startOfDay(new Date());

  const legend = [
    ["Job", "Solid identity rail", "solid", "#1a2c55"],
    ["Event", "Dashed rail, no money", "dashed", "#7b3fc4"],
    ["Unassigned", "Dashed, pinned leftmost", "dashed", "#1a2c55"],
  ];
  const states = [
    ["Done", "Hatched fill, ✓ Done chip", "#309e46"],
    ["Conflict", "Red rail, overlaps another job", "#da3230"],
    ["Overdue", "Past end date, not done", "#e6a23c"],
  ];

  return (
    <div style={{ display: "flex", height: "100%", minHeight: 0 }}>
      <aside className="scroll-thin" style={{ width: 287, flex: "none", borderRight: "1px solid #e7e9ed", overflowY: "auto", padding: "16px 10px 20px" }}>
        <div className="row" style={{ padding: "0 2px 0 2px", marginBottom: 10 }}>
          <span className="grow" style={{ fontSize: 15.5, fontWeight: 600 }}>
            {MONTHS[miniMonth.getMonth()]} {miniMonth.getFullYear()}
          </span>
          <button className="icon-btn ghost sm" onClick={() => setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() - 1, 1))} aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <button className="icon-btn ghost sm" onClick={() => setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() + 1, 1))} aria-label="Next month">
            <ChevronRight size={18} />
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", rowGap: 2, textAlign: "center" }}>
          {["S", "M", "T", "W", "T", "F", "S"].map((d, k) => (
            <span key={k} style={{ fontSize: 11, color: "#6b7076", height: 20 }}>
              {d}
            </span>
          ))}
          {miniDays.map((d) => {
            const inMonth = d.getMonth() === miniMonth.getMonth();
            const js = dayJobs(d);
            const isToday = sameDay(d, today);
            const isSel = sameDay(d, sel);
            const allDone = js.length > 0 && js.every((j) => j.done);
            return (
              <button key={d.toISOString()} onClick={() => setSel(d)} style={{ height: 48, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, paddingTop: 2 }}>
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 13.5,
                    color: isToday ? "#fff" : inMonth ? "#1f2329" : "#b0b5bc",
                    background: isToday ? "#182e49" : isSel ? "#e6ebf5" : undefined,
                    boxShadow: isToday ? "0 0 0 2px #fff, 0 0 0 3.5px #c0392b" : undefined,
                    fontWeight: isToday ? 600 : 400,
                  }}
                >
                  {d.getDate()}
                </span>
                {js.length > 0 && (
                  <span className="row" style={{ gap: 2, fontSize: 9.5, color: "#4b5058", height: 10 }}>
                    <span style={{ width: 3, height: 8, borderRadius: 1, background: allDone ? "#309e46" : "#1a2c55" }} />
                    {js.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div style={{ fontSize: 12.5, fontWeight: 700, padding: "8px 2px 12px", borderBottom: "1px solid #e7e9ed" }}>
          {MONTHS[sel.getMonth()]} · {money(monthTotal)} · {monthJobs.length} jobs
        </div>
        {view !== "Day" && (
          <div style={{ padding: "12px 2px", borderBottom: "1px solid #e7e9ed" }}>
            <div className="caps" style={{ fontSize: 10.5, marginBottom: 8 }}>
              {DOW[sel.getDay()].toUpperCase()}, {MONTHS[sel.getMonth()].slice(0, 3).toUpperCase()} {sel.getDate()}
            </div>
            {selJobs.length === 0 && <div className="small muted">Nothing scheduled</div>}
            {selJobs.map((j) => (
              <button key={j.id} className="row gap8" style={{ width: "100%", textAlign: "left", marginBottom: 8 }} onClick={() => setViewJob(j.id)}>
                <span style={{ width: 52, textAlign: "right", fontSize: 11, color: "#4b5058", lineHeight: 1.2 }}>
                  {time12(j.start!, true)}
                  <br />
                  <span style={{ color: "#8a9098" }}>{time12(j.end ?? j.start!, true)}</span>
                </span>
                <span style={{ width: 3, alignSelf: "stretch", background: "#1a2c55", borderRadius: 2 }} />
                <span className="grow" style={{ minWidth: 0 }}>
                  <div className="ellipsis" style={{ fontSize: 13, fontWeight: 600 }}>
                    {contactName(db.contacts.find((c) => c.id === j.contactId))}
                  </div>
                  <div className="ellipsis tiny muted">{j.title}</div>
                </span>
              </button>
            ))}
          </div>
        )}
        <button className="row" style={{ width: "100%", height: 40, padding: "0 2px" }} onClick={() => setTypesOpen(!typesOpen)}>
          <span className="grow caps" style={{ textAlign: "left", fontSize: 10.5 }}>
            TYPES · 6
          </span>
          {typesOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {typesOpen && (
          <div style={{ padding: "0 2px" }}>
            {legend.map(([t, d, style, color]) => (
              <div key={t} className="row gap8" style={{ marginBottom: 8 }}>
                <span style={{ width: 0, height: 26, borderLeft: `3px ${style} ${color}` }} />
                <span>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>{t}</div>
                  <div className="tiny muted">{d}</div>
                </span>
              </div>
            ))}
            <div className="caps" style={{ fontSize: 10.5, margin: "6px 0 8px" }}>
              STATES
            </div>
            {states.map(([t, d, color]) => (
              <div key={t} className="row gap8" style={{ marginBottom: 8 }}>
                <span style={{ width: 3, height: 26, background: color, borderRadius: 2 }} />
                <span>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>{t}</div>
                  <div className="tiny muted">{d}</div>
                </span>
              </div>
            ))}
          </div>
        )}
      </aside>

      <section style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", padding: "8px 10px 10px 12px" }}>
        <div className="row gap10" style={{ marginBottom: 10 }}>
          <span style={{ fontSize: 16, fontWeight: 600 }}>
            {DOW[sel.getDay()]}, {MONTHS[sel.getMonth()].slice(0, 3)} {sel.getDate()} <span style={{ fontSize: 12, color: "#6b7076", fontWeight: 400 }}>{selJobs.length} job{selJobs.length === 1 ? "" : "s"}</span>
          </span>
          <div className="seg">
            {(["Day", "Week", "Month"] as View[]).map((v) => (
              <button key={v} className={view === v ? "on" : ""} onClick={() => setView(v)} style={{ padding: "0 20px" }}>
                {v}
              </button>
            ))}
          </div>
          <span className="grow" />
          <button className="btn btn-navy" style={{ height: 34, padding: "0 20px" }} onClick={createPop.open}>
            <Plus size={16} /> Create
          </button>
          <button className="btn btn-outline" style={{ height: 34, fontWeight: 500 }} onClick={actionsPop.open}>
            <Zap size={13} /> Actions
          </button>
        </div>
        <div className="row gap8" style={{ marginBottom: 8 }}>
          <button className="btn btn-navy btn-sm" style={{ height: 34 }} onClick={() => setSel(today)}>
            Today
          </button>
          <button className="icon-btn ghost sm" onClick={() => step(-1)} aria-label="Previous">
            <ChevronLeft size={17} />
          </button>
          <button className="icon-btn ghost sm" onClick={() => step(1)} aria-label="Next">
            <ChevronRight size={17} />
          </button>
          <button className="btn btn-outline btn-sm" style={{ height: 34, fontWeight: 500 }} onClick={filterPop.open}>
            <Filter size={13} /> Filter
          </button>
          <button className="btn btn-outline btn-sm" style={{ height: 34, fontWeight: 500 }} onClick={() => nav("/map")}>
            <MI name="alt_route" size={16} /> Route Optimization
          </button>
          <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => nav("/atlas/customers")} aria-label="Map">
            <MapIcon size={16} />
          </button>
          <span className="grow" />
          <div style={{ textAlign: "right", lineHeight: 1.15 }}>
            <div style={{ fontSize: 12 }}>
              <span className="muted">Monthly </span>
              <b style={{ fontSize: 14 }}>{money(monthTotal)}</b>
            </div>
            <div style={{ fontSize: 12 }}>
              <span className="muted">Daily </span>
              <b style={{ fontSize: 14 }}>{money(dailyTotal)}</b>
            </div>
          </div>
        </div>

        {view === "Day" && (
          <DayView
            day={sel}
            jobs={selJobs}
            events={dayEvents(sel)}
            fullDay={fullDay}
            setFullDay={setFullDay}
            onJob={setViewJob}
            onEvent={setViewEvent}
            onCreate={(hour) => nav(`/crm/jobs/new?date=${ymd(sel)}&hour=${hour}`)}
          />
        )}
        {view === "Week" && <WeekView sel={sel} jobsFor={dayJobs} eventsFor={dayEvents} onJob={setViewJob} onEvent={setViewEvent} onDay={setSel} />}
        {view === "Month" && <MonthView sel={sel} jobsFor={dayJobs} eventsFor={dayEvents} onJob={setViewJob} onEvent={setViewEvent} onDay={(d) => setSel(d)} />}
      </section>

      <Menu
        anchor={createPop.anchor}
        onClose={createPop.close}
        align="right"
        width={260}
        items={[
          { header: "CREATE" },
          { label: "Create Job", sub: "Scheduled work for a customer", icon: <MI name="work_outline" size={18} />, onClick: () => nav(`/crm/jobs/new?date=${ymd(sel)}`) },
          { label: "Create Event", sub: "A calendar entry on your schedule", icon: <MI name="event" outlined size={18} />, onClick: () => nav(`/crm/jobs/new?event=1&date=${ymd(sel)}`) },
        ]}
      />
      <Menu
        anchor={actionsPop.anchor}
        onClose={actionsPop.close}
        align="right"
        width={250}
        items={[
          { label: "Employee Timeline", icon: <MI name="sync_alt" size={18} />, right: <MI name="check" size={16} style={{ color: "#8a9098" }} />, onClick: () => {} },
          { label: "Crew Timeline", icon: <MI name="groups" size={18} />, onClick: () => toast("Crews are on the Beginner plan and up") },
          { label: "View as list", icon: <MI name="view_list" size={18} />, onClick: () => nav("/crm/jobs") },
          { label: "Google Calendar Sync", icon: <MI name="edit_calendar" outlined size={18} />, onClick: () => toast("Connect Google Calendar in Settings") },
          { sep: true },
          { label: "Schedule Later", icon: <MI name="schedule_send" outlined size={18} />, right: <span className="count" style={{ background: "#fff", border: "1px solid #d6dae1" }}>{db.jobs.filter((j) => j.scheduleLater).length}</span>, onClick: () => nav("/crm/jobs") },
          { label: "Export Schedule", icon: <MI name="download" size={18} />, onClick: () => toast("Schedule exported") },
          { sep: true },
          { label: "Mass Reschedule", icon: <MI name="event_repeat" outlined size={18} />, onClick: () => toast("Select jobs in the Jobs list to reschedule") },
          { label: "Mass Invoice", icon: <MI name="receipt_long" outlined size={18} />, onClick: () => nav("/crm/jobs") },
        ]}
      />
      <Menu
        anchor={filterPop.anchor}
        onClose={filterPop.close}
        items={[
          { label: hideEvents ? "Show events" : "Hide events", icon: <MI name="event" outlined size={17} />, onClick: () => setHideEvents(!hideEvents) },
          { label: hideDone ? "Show completed jobs" : "Hide completed jobs", icon: <MI name="task_alt" size={17} />, onClick: () => setHideDone(!hideDone) },
        ]}
      />
      {viewJob && <JobModal id={viewJob} onClose={() => setViewJob(null)} />}
      {viewEvent && (
        <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && setViewEvent(null)}>
          <div className="modal" style={{ width: 380, padding: 20 }}>
            <div className="row gap8" style={{ marginBottom: 8 }}>
              <span style={{ width: 4, height: 34, borderLeft: "3px dashed #7b3fc4" }} />
              <span className="grow" style={{ fontSize: 17, fontWeight: 700 }}>
                {viewEvent.title}
              </span>
            </div>
            <div className="small" style={{ marginBottom: 6 }}>
              {DOW[parseLocal(viewEvent.start).getDay()]}, {MONTHS[parseLocal(viewEvent.start).getMonth()]} {parseLocal(viewEvent.start).getDate()} · {time12(viewEvent.start)} - {time12(viewEvent.end)}
            </div>
            {viewEvent.notes && <div className="small muted">{viewEvent.notes}</div>}
            <button className="btn btn-outline btn-block" style={{ marginTop: 14 }} onClick={() => setViewEvent(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Weather() {
  return (
    <div
      className="row"
      style={{
        height: 60,
        borderRadius: 10,
        border: "1px solid #e3e6eb",
        padding: "0 14px",
        gap: 18,
        marginBottom: 10,
        background: "linear-gradient(90deg, #fff 0%, #fff 55%, #3a4572 78%, #242d4b 100%)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <span className="row gap6" style={{ fontSize: 14 }}>
        <MapPin size={15} /> Schwenksville, PA <ChevronDown size={14} />
      </span>
      <MI name="nightlight" size={30} style={{ color: "#f8c74a", transform: "rotate(-25deg)" }} />
      <span style={{ fontSize: 32, fontWeight: 700 }}>49°</span>
      <span style={{ lineHeight: 1.1 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>Clear</div>
        <div className="tiny muted">H: 69° L: 28°</div>
      </span>
      {[
        ["water_drop", "0%", "Precip"],
        ["air", "2 mph", "Wind"],
        ["opacity", "71%", "Humidity"],
      ].map(([ic, v, l]) => (
        <span key={l} style={{ textAlign: "center", lineHeight: 1.1, borderLeft: "1px solid #e3e6eb", paddingLeft: 14 }}>
          <div className="row gap4" style={{ fontSize: 13, fontWeight: 600 }}>
            <MI name={ic} size={14} style={{ color: "#3a82fa" }} />
            {v}
          </div>
          <div className="tiny muted">{l}</div>
        </span>
      ))}
      <span className="grow" />
      <span className="row gap4" style={{ color: "#fff" }}>
        <MI name="settings" size={22} /> <ChevronDown size={14} />
      </span>
    </div>
  );
}

function DayView({ day, jobs, events, fullDay, setFullDay, onJob, onEvent, onCreate }: { day: Date; jobs: Job[]; events: CalEvent[]; fullDay: boolean; setFullDay: (v: boolean) => void; onJob: (id: string) => void; onEvent: (e: CalEvent) => void; onCreate: (hour: number) => void }) {
  const db = useDB();
  const HOUR = 66;
  const hourOf = (iso: string, isEnd: boolean) => {
    const d = parseLocal(iso);
    if (!sameDay(d, day)) return isEnd ? 24 : 0;
    return d.getHours() + d.getMinutes() / 60;
  };
  const blocks = [...jobs.map((j) => ({ kind: "job" as const, j, s: hourOf(j.start!, false), e: hourOf(j.end ?? j.start!, true) })), ...events.map((ev) => ({ kind: "event" as const, ev, s: hourOf(ev.start, false), e: hourOf(ev.end, true) }))];
  const minH = blocks.length ? Math.max(0, Math.floor(Math.min(...blocks.map((b) => b.s))) - 1) : 7;
  const maxH = blocks.length ? Math.min(24, Math.ceil(Math.max(...blocks.map((b) => b.e))) + 1) : 18;
  const from = fullDay ? 0 : minH;
  const to = fullDay ? 24 : maxH;
  const hours = Array.from({ length: to - from }, (_, k) => from + k);
  const label = (h: number) => (h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`);
  return (
    <>
      <Weather />
      <div style={{ flex: 1, minHeight: 0, border: "1px solid #e3e6eb", borderRadius: 10, overflow: "auto", background: "#fff" }}>
        <div className="row" style={{ height: 56, borderBottom: "1px solid #e7e9ed", position: "sticky", top: 0, background: "#fff", zIndex: 3 }}>
          <span style={{ width: 52, textAlign: "center", fontSize: 12, color: "#4b5058", borderRight: "1px solid #e7e9ed", height: "100%", display: "grid", placeItems: "center" }}>Time</span>
          <span className="grow" style={{ textAlign: "center" }}>
            <div className="row gap6" style={{ justifyContent: "center", fontSize: 12.5, fontWeight: 600 }}>
              <MI name="event" outlined size={15} /> All Scheduled Jobs
            </div>
            <div className="tiny muted">
              {jobs.length} job{jobs.length === 1 ? "" : "s"}
            </div>
          </span>
        </div>
        <button className="row gap6" style={{ width: "100%", height: 34, justifyContent: "center", fontSize: 12.5, fontWeight: 500, borderBottom: "1px solid #e7e9ed" }} onClick={() => setFullDay(!fullDay)}>
          {fullDay ? <ChevronDown size={14} /> : <ChevronUp size={14} />} {fullDay ? "Show working hours" : "Show full day"}
        </button>
        <div style={{ position: "relative" }}>
          {hours.map((h) => (
            <div key={h} className="row" style={{ height: HOUR, borderBottom: "1px solid #eef0f4" }} onDoubleClick={() => onCreate(h)}>
              <span style={{ width: 52, alignSelf: "flex-start", fontSize: 11, color: "#6b7076", textAlign: "center", paddingTop: 4, borderRight: "1px solid #e7e9ed", height: "100%" }}>{label(h)}</span>
            </div>
          ))}
          {blocks.map((b, k) => {
            const top = (Math.max(b.s, from) - from) * HOUR;
            const height = Math.max(28, (Math.min(b.e, to) - Math.max(b.s, from)) * HOUR - 2);
            if (b.kind === "event") {
              return (
                <button key={"e" + k} onClick={() => onEvent(b.ev)} style={{ position: "absolute", display: "block", left: 56 + k * 6, right: 6, top, height, borderLeft: "3px dashed #7b3fc4", background: "#f4eefb", borderRadius: 4, textAlign: "left", padding: "4px 10px" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#5b2f96" }}>
                    {time12(b.ev.start)} - {time12(b.ev.end)}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{b.ev.title}</div>
                </button>
              );
            }
            const c = db.contacts.find((x) => x.id === b.j.contactId);
            const done = b.j.done;
            const st = jobStatus(b.j, db);
            return (
              <button
                key={b.j.id}
                onClick={() => onJob(b.j.id)}
                style={{
                  position: "absolute",
                  display: "block",
                  left: 56 + k * 6,
                  right: 6,
                  top,
                  height,
                  border: "1.5px dashed #9aa3b8",
                  borderRadius: 5,
                  textAlign: "left",
                  overflow: "hidden",
                  background: done ? "repeating-linear-gradient(135deg,#eef5ee 0 6px,#e3efe4 6px 7px)" : "#f1f0f5",
                }}
              >
                <div style={{ height: 18, background: done ? "#309e46" : "#717d98", color: "#fff", fontSize: 11, fontWeight: 700, padding: "0 8px", display: "flex", alignItems: "center" }}>
                  {time12(b.j.start!)} - {time12(b.j.end ?? b.j.start!)}
                </div>
                <div style={{ padding: "4px 8px" }}>
                  <div className="row gap6" style={{ fontSize: 14.5, color: "#5b6270", fontWeight: 600 }}>
                    <MI name="handyman" outlined size={14} /> {b.j.title}
                    <span className="chip chip-gray" style={{ height: 17, fontSize: 10 }}>
                      {done ? "✓ Done" : "Assign"}
                    </span>
                    {st === "Overdue" && <span className="chip chip-over" style={{ height: 17, fontSize: 10 }}>Overdue</span>}
                  </div>
                  <div className="row gap6 small muted">
                    <User size={12} /> {contactName(c)}
                  </div>
                  <div className="row gap6 small muted">
                    <MapPin size={12} /> {c ? fullAddress(c.address) : ""}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

function WeekView({ sel, jobsFor, eventsFor, onJob, onEvent, onDay }: { sel: Date; jobsFor: (d: Date) => Job[]; eventsFor: (d: Date) => CalEvent[]; onJob: (id: string) => void; onEvent: (e: CalEvent) => void; onDay: (d: Date) => void }) {
  const db = useDB();
  const start = addDays(sel, -sel.getDay());
  const days = Array.from({ length: 7 }, (_, k) => addDays(start, k));
  const today = startOfDay(new Date());
  return (
    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderTop: "1px solid #e7e9ed", minHeight: 0 }}>
      {days.map((d, k) => (
        <div key={k} style={{ borderRight: k < 6 ? "1px solid #e7e9ed" : undefined, display: "flex", flexDirection: "column", minWidth: 0 }} onClick={() => onDay(d)}>
          <div style={{ textAlign: "center", fontSize: 11, color: "#6b7076", height: 22, lineHeight: "22px" }}>{"SMTWTFS"[k]}</div>
          <div style={{ padding: "2px 6px 6px" }}>
            <span style={{ display: "inline-grid", placeItems: "center", width: 24, height: 24, borderRadius: "50%", fontSize: 12.5, background: sameDay(d, today) ? "#182e49" : undefined, color: sameDay(d, today) ? "#fff" : "#1f2329", boxShadow: sameDay(d, today) ? "0 0 0 2px #fff, 0 0 0 3.5px #c0392b" : undefined, fontWeight: sameDay(d, today) ? 600 : 400 }}>{d.getDate()}</span>
          </div>
          <div style={{ padding: "0 4px", display: "flex", flexDirection: "column", gap: 4 }}>
            {jobsFor(d).map((j) => (
              <button
                key={j.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onJob(j.id);
                }}
                style={{ textAlign: "left", background: j.done ? "#e3efe4" : "#e2e3e8", borderLeft: `3px solid ${j.done ? "#309e46" : "#1a2c55"}`, borderRadius: 3, padding: "4px 6px", minHeight: 64 }}
              >
                <div className="tiny" style={{ color: "#4b5058" }}>
                  {time12(j.start!, true)} – {time12(j.end ?? j.start!, true)}
                </div>
                <div className="ellipsis" style={{ fontSize: 12, fontWeight: 700 }}>
                  {contactName(db.contacts.find((c) => c.id === j.contactId))}
                </div>
                <div className="ellipsis tiny muted">{j.title}</div>
              </button>
            ))}
            {eventsFor(d).map((ev) => (
              <button
                key={ev.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onEvent(ev);
                }}
                style={{ textAlign: "left", background: "#f4eefb", borderLeft: "3px dashed #7b3fc4", borderRadius: 3, padding: "4px 6px" }}
              >
                <div className="tiny" style={{ color: "#5b2f96" }}>
                  {time12(ev.start, true)}
                </div>
                <div className="ellipsis" style={{ fontSize: 12, fontWeight: 600 }}>
                  {ev.title}
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function MonthView({ sel, jobsFor, eventsFor, onJob, onEvent, onDay }: { sel: Date; jobsFor: (d: Date) => Job[]; eventsFor: (d: Date) => CalEvent[]; onJob: (id: string) => void; onEvent: (e: CalEvent) => void; onDay: (d: Date) => void }) {
  const db = useDB();
  const first = new Date(sel.getFullYear(), sel.getMonth(), 1);
  const start = addDays(first, -first.getDay());
  const days = Array.from({ length: 42 }, (_, k) => addDays(start, k));
  const today = startOfDay(new Date());
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", borderTop: "1px solid #e7e9ed", minHeight: 0 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
        {"SMTWTFS".split("").map((d, k) => (
          <div key={k} style={{ textAlign: "center", fontSize: 11, color: "#6b7076", height: 22, lineHeight: "22px" }}>
            {d}
          </div>
        ))}
      </div>
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gridTemplateRows: "repeat(6, minmax(86px, 1fr))" }}>
        {days.map((d, k) => {
          const js = jobsFor(d);
          const evs = eventsFor(d);
          const inMonth = d.getMonth() === sel.getMonth();
          return (
            <div key={k} onClick={() => onDay(d)} style={{ borderRight: k % 7 < 6 ? "1px solid #e7e9ed" : undefined, borderBottom: "1px solid #e7e9ed", padding: "4px 0", minWidth: 0, overflow: "hidden", background: sameDay(d, sel) ? "#f7f9fd" : undefined }}>
              <div style={{ padding: "0 8px 4px" }}>
                <span style={{ display: "inline-grid", placeItems: "center", width: 24, height: 24, borderRadius: "50%", fontSize: 12.5, color: sameDay(d, today) ? "#fff" : inMonth ? "#1f2329" : "#b0b5bc", background: sameDay(d, today) ? "#182e49" : undefined, boxShadow: sameDay(d, today) ? "0 0 0 2px #fff, 0 0 0 3.5px #c0392b" : undefined }}>{d.getDate()}</span>
              </div>
              {js.slice(0, 3).map((j) => {
                const multi = j.end && !sameDay(parseLocal(j.start!), parseLocal(j.end));
                const isStart = sameDay(parseLocal(j.start!), d);
                const isEnd = sameDay(parseLocal(j.end ?? j.start!), d);
                const name = contactName(db.contacts.find((c) => c.id === j.contactId));
                const invoiced = db.invoices.some((i) => i.jobId === j.id);
                return multi ? (
                  <button
                    key={j.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onJob(j.id);
                    }}
                    className="row"
                    style={{ width: "100%", height: 20, background: j.done ? "#309e46" : "#1a2c55", color: "#fff", fontSize: 11, fontWeight: 700, padding: "0 6px", marginBottom: 3, borderRadius: isStart ? "3px 0 0 3px" : isEnd ? "0 3px 3px 0" : 0 }}
                  >
                    {!isStart && <span style={{ marginRight: 4 }}>‹</span>}
                    <span className="grow ellipsis" style={{ textAlign: "left" }}>
                      {name}
                    </span>
                    {isEnd ? <span style={{ fontWeight: 600 }}>{time12(j.start!, true)}</span> : <span>›</span>}
                  </button>
                ) : (
                  <button
                    key={j.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onJob(j.id);
                    }}
                    className="row gap4"
                    style={{ width: "calc(100% - 8px)", margin: "0 4px 3px", height: 20, background: j.done ? "#e3efe4" : "#e2e3e8", borderLeft: `3px solid ${j.done ? "#309e46" : "#1a2c55"}`, borderRadius: 3, fontSize: 11, fontWeight: 600, padding: "0 5px" }}
                  >
                    <span className="grow ellipsis" style={{ textAlign: "left" }}>
                      {name}
                    </span>
                    {invoiced && <MI name="receipt_long" outlined size={11} />}
                    <span style={{ color: "#6b7076", fontWeight: 500 }}>{time12(j.start!, true)}</span>
                  </button>
                );
              })}
              {evs.slice(0, 2).map((ev) => (
                <button
                  key={ev.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEvent(ev);
                  }}
                  className="row gap4"
                  style={{ width: "calc(100% - 8px)", margin: "0 4px 3px", height: 20, background: "#f4eefb", borderLeft: "3px dashed #7b3fc4", borderRadius: 3, fontSize: 11, fontWeight: 600, padding: "0 5px" }}
                >
                  <span className="grow ellipsis" style={{ textAlign: "left" }}>
                    {ev.title}
                  </span>
                </button>
              ))}
              {js.length > 3 && <div className="tiny muted" style={{ padding: "0 8px" }}>+{js.length - 3} more</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
