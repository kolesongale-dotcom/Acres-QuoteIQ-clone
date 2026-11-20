import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Filter, Map as MapIcon, MapPin, Plus, User, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, MI, usePopover, useToast } from "../components/ui";
import { conflictIds, contactName, jobTotal, siteAddress } from "../lib/derive";
import { DOW, fullAddress, MONTHS, money, pad2, parseLocal, sameDay, time12, ymd } from "../lib/format";
import { update, useDB } from "../lib/store";
import type { CalEvent, Job } from "../lib/types";
import { AssignPopover, CrewAvatars, JobModal } from "./Jobs";

type View = "Day" | "Week" | "Month";
type Lanes = "employee" | "crew" | "all";
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const covers = (j: { start?: string; end?: string }, day: Date) => {
  if (!j.start) return false;
  const s = startOfDay(parseLocal(j.start));
  const e = startOfDay(parseLocal(j.end ?? j.start));
  return day >= s && day <= e;
};
const iso = (d: Date) => `${ymd(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:00`;

/** Moves a job or event to another day, keeping its times; optionally to a new start hour. */
function moveItem(kind: "job" | "event", id: string, day: Date, hour?: number) {
  update((d) => {
    const it = kind === "job" ? d.jobs.find((x) => x.id === id) : d.events.find((x) => x.id === id);
    if (!it?.start) return;
    const s = parseLocal(it.start);
    const e = parseLocal(it.end ?? it.start);
    const dur = e.getTime() - s.getTime();
    const ns = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour ?? s.getHours(), hour !== undefined ? 0 : s.getMinutes());
    it.start = iso(ns);
    it.end = iso(new Date(ns.getTime() + dur));
  });
}

export function CalendarPage() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [view, setView] = useState<View>("Day");
  const [sel, setSel] = useState(startOfDay(new Date()));
  const [miniMonth, setMiniMonth] = useState(new Date(sel.getFullYear(), sel.getMonth(), 1));
  const [typesOpen, setTypesOpen] = useState(false);
  const [fullDay, setFullDay] = useState(false);
  const [lanes, setLanes] = useState<Lanes>("employee");
  const [viewJob, setViewJob] = useState<string | null>(null);
  const [viewEvent, setViewEvent] = useState<CalEvent | null>(null);
  const createPop = usePopover();
  const actionsPop = usePopover();
  const filterPop = usePopover();
  const [hideEvents, setHideEvents] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const conflicts = useMemo(() => conflictIds(db), [db]);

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
    ["Conflict", "Red rail, a crew member is double-booked", "#da3230"],
    ["Overdue", "Past end date, not done", "#e6a23c"],
  ];

  return (
    <div style={{ display: "flex", height: "100%", minHeight: 0 }}>
      <aside className="scroll-thin" style={{ width: 287, flex: "none", borderRight: "1px solid #e7e9ed", overflowY: "auto", padding: "16px 10px 20px" }}>
        <div className="row" style={{ padding: "0 2px", marginBottom: 10 }}>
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
            const hasConflict = js.some((j) => conflicts.has(j.id));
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
                    <span style={{ width: 3, height: 8, borderRadius: 1, background: hasConflict ? "#da3230" : allDone ? "#309e46" : "#1a2c55" }} />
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
                <span style={{ width: 3, alignSelf: "stretch", background: conflicts.has(j.id) ? "#da3230" : "#1a2c55", borderRadius: 2 }} />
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
            <div className="tiny muted" style={{ marginTop: 8 }}>
              Tip: drag a job to another day or time to reschedule it.
            </div>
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
          {conflicts.size > 0 && (
            <span className="chip chip-over" style={{ height: 26 }}>
              <MI name="warning" size={13} /> {conflicts.size} jobs double-book a crew member
            </span>
          )}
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
            lanes={lanes}
            conflicts={conflicts}
            fullDay={fullDay}
            setFullDay={setFullDay}
            onJob={setViewJob}
            onEvent={setViewEvent}
            onCreate={(hour) => nav(`/crm/jobs/new?date=${ymd(sel)}&hour=${hour}`)}
          />
        )}
        {view === "Week" && <WeekView sel={sel} jobsFor={dayJobs} eventsFor={dayEvents} conflicts={conflicts} onJob={setViewJob} onEvent={setViewEvent} onDay={setSel} />}
        {view === "Month" && <MonthView sel={sel} jobsFor={dayJobs} eventsFor={dayEvents} conflicts={conflicts} onJob={setViewJob} onEvent={setViewEvent} onDay={(d) => setSel(d)} />}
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
          { label: "Employee Timeline", icon: <MI name="sync_alt" size={18} />, right: lanes === "employee" ? <MI name="check" size={16} style={{ color: "#8a9098" }} /> : undefined, onClick: () => (setLanes(lanes === "employee" ? "all" : "employee"), setView("Day")) },
          { label: "Crew Timeline", icon: <MI name="groups" size={18} />, right: lanes === "crew" ? <MI name="check" size={16} style={{ color: "#8a9098" }} /> : undefined, onClick: () => (db.crews.length ? (setLanes(lanes === "crew" ? "all" : "crew"), setView("Day")) : toast("Create a crew in Employees → Crews first")) },
          { label: "View as list", icon: <MI name="view_list" size={18} />, onClick: () => nav("/crm/jobs") },
          { label: "Google Calendar Sync", icon: <MI name="edit_calendar" outlined size={18} />, onClick: () => toast("Google Calendar sync needs an account connection") },
          { sep: true },
          { label: "Schedule Later", icon: <MI name="schedule_send" outlined size={18} />, right: <span className="count" style={{ background: "#fff", border: "1px solid #d6dae1" }}>{db.jobs.filter((j) => j.scheduleLater).length}</span>, onClick: () => nav("/crm/jobs") },
          {
            label: "Export Schedule",
            icon: <MI name="download" size={18} />,
            onClick: () => {
              const rows = [["Date", "Start", "End", "Customer", "Job", "Crew"], ...jobs.map((j) => [ymd(parseLocal(j.start!)), time12(j.start!), time12(j.end ?? j.start!), contactName(db.contacts.find((c) => c.id === j.contactId)), j.title, j.crew.map((m) => db.team.find((t) => t.id === m)?.name).join("; ")])];
              const a = document.createElement("a");
              a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n")], { type: "text/csv" }));
              a.download = "schedule.csv";
              a.click();
            },
          },
          { sep: true },
          { label: "Mass Reschedule", icon: <MI name="event_repeat" outlined size={18} />, onClick: () => toast("Drag jobs on the calendar to reschedule them") },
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
            <div className="row gap8" style={{ marginTop: 14 }}>
              <button
                className="btn btn-outline grow"
                onClick={() => {
                  update((d) => void (d.events = d.events.filter((x) => x.id !== viewEvent.id)));
                  setViewEvent(null);
                }}
              >
                Delete
              </button>
              <button className="btn btn-navy grow" onClick={() => setViewEvent(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Weather() {
  return (
    <div className="row" style={{ height: 60, borderRadius: 10, border: "1px solid #e3e6eb", padding: "0 14px", gap: 18, marginBottom: 10, background: "linear-gradient(90deg, #fff 0%, #fff 55%, #3a4572 78%, #242d4b 100%)", position: "relative", overflow: "hidden" }}>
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

interface Lane {
  key: string;
  label: string;
  color?: string;
  memberIds: string[];
  unassigned?: boolean;
}

function DayView({
  day,
  jobs,
  events,
  lanes: laneMode,
  conflicts,
  fullDay,
  setFullDay,
  onJob,
  onEvent,
  onCreate,
}: {
  day: Date;
  jobs: Job[];
  events: CalEvent[];
  lanes: Lanes;
  conflicts: Set<string>;
  fullDay: boolean;
  setFullDay: (v: boolean) => void;
  onJob: (id: string) => void;
  onEvent: (e: CalEvent) => void;
  onCreate: (hour: number) => void;
}) {
  const db = useDB();
  const assign = usePopover();
  const [assignFor, setAssignFor] = useState<Job | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const HOUR = 66;
  const hourOf = (isoStr: string, isEnd: boolean) => {
    const d = parseLocal(isoStr);
    if (!sameDay(d, day)) return isEnd ? 24 : 0;
    return d.getHours() + d.getMinutes() / 60;
  };
  const bh = db.settings.businessHours[day.getDay()];
  const spans = [...jobs.map((j) => [hourOf(j.start!, false), hourOf(j.end ?? j.start!, true)]), ...events.map((e) => [hourOf(e.start, false), hourOf(e.end, true)])];
  const openH = bh?.open ? Number(bh.from.slice(0, 2)) : 8;
  const closeH = bh?.open ? Math.ceil(Number(bh.to.slice(0, 2)) + Number(bh.to.slice(3)) / 60) : 17;
  const minH = spans.length ? Math.max(0, Math.min(openH, Math.floor(Math.min(...spans.map((s) => s[0]))) - 1)) : openH;
  const maxH = spans.length ? Math.min(24, Math.max(closeH, Math.ceil(Math.max(...spans.map((s) => s[1]))) + 1)) : closeH;
  const from = fullDay ? 0 : minH;
  const to = fullDay ? 24 : maxH;
  const hours = Array.from({ length: to - from }, (_, k) => from + k);
  const label = (h: number) => (h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`);

  const unassigned = jobs.filter((j) => !j.crew.length);
  const laneList: Lane[] =
    laneMode === "all"
      ? [{ key: "all", label: "All Scheduled Jobs", memberIds: [] }]
      : [
          ...(unassigned.length || events.length ? [{ key: "un", label: "Unassigned", memberIds: [], unassigned: true }] : []),
          ...(laneMode === "employee" ? db.team.map((t) => ({ key: t.id, label: t.name, color: t.color, memberIds: [t.id] })) : db.crews.map((c) => ({ key: c.id, label: c.name, memberIds: c.memberIds }))),
        ];
  const inLane = (j: Job, l: Lane) => (l.key === "all" ? true : l.unassigned ? !j.crew.length : j.crew.some((m) => l.memberIds.includes(m)));

  const drop = (ev: React.DragEvent, lane: Lane, hour: number) => {
    ev.preventDefault();
    setDragOver(null);
    const [kind, id, fromLane] = ev.dataTransfer.getData("text/plain").split("|");
    if (kind !== "job" && kind !== "event") return;
    moveItem(kind as "job" | "event", id, day, hour);
    if (kind === "job" && laneMode !== "all" && fromLane !== lane.key) {
      update((d) => {
        const j = d.jobs.find((x) => x.id === id);
        if (!j) return;
        const fromIds = laneList.find((l) => l.key === fromLane)?.memberIds ?? [];
        if (lane.unassigned) j.crew = [];
        else j.crew = [...new Set([...j.crew.filter((m) => !fromIds.includes(m)), ...lane.memberIds])];
      });
    }
  };

  return (
    <>
      <Weather />
      <div style={{ flex: 1, minHeight: 0, border: "1px solid #e3e6eb", borderRadius: 10, overflow: "auto", background: "#fff" }}>
        <div className="row" style={{ minHeight: 56, borderBottom: "1px solid #e7e9ed", position: "sticky", top: 0, background: "#fff", zIndex: 3, alignItems: "stretch" }}>
          <span style={{ width: 52, flex: "none", textAlign: "center", fontSize: 12, color: "#4b5058", borderRight: "1px solid #e7e9ed", display: "grid", placeItems: "center" }}>Time</span>
          {laneList.map((l) => {
            const n = laneMode === "all" ? jobs.length : jobs.filter((j) => inLane(j, l)).length;
            return (
              <span key={l.key} className="grow" style={{ textAlign: "center", minWidth: 160, borderRight: "1px solid #f0f1f4", display: "grid", placeItems: "center", padding: "6px 4px" }}>
                <span>
                  <div className="row gap6" style={{ justifyContent: "center", fontSize: 12.5, fontWeight: 600 }}>
                    {l.key === "all" ? <MI name="event" outlined size={15} /> : l.unassigned ? <MI name="person_off" outlined size={15} /> : laneMode === "employee" ? <CrewAvatars ids={l.memberIds} size={20} /> : <MI name="groups" size={15} />}
                    {l.label}
                  </div>
                  <div className="tiny muted">
                    {n} job{n === 1 ? "" : "s"}
                  </div>
                </span>
              </span>
            );
          })}
        </div>
        <button className="row gap6" style={{ width: "100%", height: 34, justifyContent: "center", fontSize: 12.5, fontWeight: 500, borderBottom: "1px solid #e7e9ed" }} onClick={() => setFullDay(!fullDay)}>
          {fullDay ? <ChevronDown size={14} /> : <ChevronUp size={14} />} {fullDay ? "Show working hours" : "Show full day"}
        </button>
        <div className="row" style={{ alignItems: "stretch" }}>
          <div style={{ width: 52, flex: "none", borderRight: "1px solid #e7e9ed" }}>
            {hours.map((h) => (
              <div key={h} style={{ height: HOUR, borderBottom: "1px solid #eef0f4", fontSize: 11, color: "#6b7076", textAlign: "center", paddingTop: 4 }}>
                {label(h)}
              </div>
            ))}
          </div>
          {laneList.map((l) => {
            const laneJobs = jobs.filter((j) => inLane(j, l));
            const laneEvents = l.key === "all" || l.unassigned ? events : [];
            return (
              <div key={l.key} className="grow" style={{ position: "relative", minWidth: 160, borderRight: "1px solid #f0f1f4" }}>
                {hours.map((h) => (
                  <div
                    key={h}
                    style={{ height: HOUR, borderBottom: "1px solid #eef0f4", background: dragOver === `${l.key}-${h}` ? "#e8eefb" : undefined }}
                    onDoubleClick={() => onCreate(h)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(`${l.key}-${h}`);
                    }}
                    onDragLeave={() => setDragOver(null)}
                    onDrop={(e) => drop(e, l, h)}
                  />
                ))}
                {laneEvents.map((ev, k) => {
                  const s = hourOf(ev.start, false);
                  const e = hourOf(ev.end, true);
                  return (
                    <button
                      key={ev.id}
                      draggable
                      onDragStart={(d) => d.dataTransfer.setData("text/plain", `event|${ev.id}|${l.key}`)}
                      onClick={() => onEvent(ev)}
                      style={{ position: "absolute", display: "block", left: 4 + k * 6, right: 4, top: (Math.max(s, from) - from) * HOUR, height: Math.max(26, (Math.min(e, to) - Math.max(s, from)) * HOUR - 2), borderLeft: "3px dashed #7b3fc4", background: "#f4eefb", borderRadius: 4, textAlign: "left", padding: "4px 10px", overflow: "hidden" }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#5b2f96" }}>
                        {time12(ev.start)} - {time12(ev.end)}
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{ev.title}</div>
                    </button>
                  );
                })}
                {laneJobs.map((j, k) => {
                  const s = hourOf(j.start!, false);
                  const e = hourOf(j.end ?? j.start!, true);
                  const c = db.contacts.find((x) => x.id === j.contactId);
                  const done = j.done;
                  const conflict = conflicts.has(j.id);
                  const unassignedJob = !j.crew.length;
                  return (
                    <div
                      key={j.id}
                      draggable
                      onDragStart={(d) => d.dataTransfer.setData("text/plain", `job|${j.id}|${l.key}`)}
                      onClick={() => onJob(j.id)}
                      style={{
                        position: "absolute",
                        left: 4 + (k % 3) * 8,
                        right: 4,
                        top: (Math.max(s, from) - from) * HOUR,
                        height: Math.max(30, (Math.min(e, to) - Math.max(s, from)) * HOUR - 2),
                        border: unassignedJob ? "1.5px dashed #9aa3b8" : "1px solid #d6dae3",
                        borderLeft: `4px ${unassignedJob ? "dashed" : "solid"} ${conflict ? "#da3230" : done ? "#309e46" : "#1a2c55"}`,
                        borderRadius: 5,
                        textAlign: "left",
                        overflow: "hidden",
                        cursor: "grab",
                        background: done ? "repeating-linear-gradient(135deg,#eef5ee 0 6px,#e3efe4 6px 7px)" : "#f1f0f5",
                        boxShadow: "0 1px 2px rgba(16,24,40,.06)",
                      }}
                    >
                      <div className="row" style={{ height: 18, background: conflict ? "#da3230" : done ? "#309e46" : "#717d98", color: "#fff", fontSize: 11, fontWeight: 700, padding: "0 8px" }}>
                        <span className="grow">
                          {time12(j.start!)} - {time12(j.end ?? j.start!)}
                        </span>
                        {conflict && <span>⚠ Conflict</span>}
                      </div>
                      <div style={{ padding: "4px 8px" }}>
                        <div className="row gap6" style={{ fontSize: 14, color: "#4b5058", fontWeight: 600 }}>
                          <MI name="handyman" outlined size={14} />
                          <span className="ellipsis">{j.title}</span>
                          {done ? (
                            <span className="chip chip-green" style={{ height: 17, fontSize: 10 }}>
                              ✓ Done
                            </span>
                          ) : unassignedJob ? (
                            <button
                              className="chip chip-gray"
                              style={{ height: 17, fontSize: 10 }}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setAssignFor(j);
                                assign.open(ev);
                              }}
                            >
                              Assign
                            </button>
                          ) : (
                            <CrewAvatars ids={j.crew} size={18} />
                          )}
                        </div>
                        <div className="row gap6 small muted">
                          <User size={12} /> {contactName(c)}
                        </div>
                        <div className="row gap6 small muted ellipsis">
                          <MapPin size={12} /> {c ? fullAddress(siteAddress(j, c)!) : ""}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <AssignPopover
        anchor={assign.anchor}
        onClose={assign.close}
        value={assignFor?.crew ?? []}
        onChange={(ids) => {
          if (!assignFor) return;
          update((d) => void (d.jobs.find((x) => x.id === assignFor.id)!.crew = ids));
          setAssignFor({ ...assignFor, crew: ids });
        }}
      />
    </>
  );
}

function dropOnDay(ev: React.DragEvent, d: Date) {
  ev.preventDefault();
  const [kind, id] = ev.dataTransfer.getData("text/plain").split("|");
  if (kind === "job" || kind === "event") moveItem(kind, id, d);
}

function WeekView({ sel, jobsFor, eventsFor, conflicts, onJob, onEvent, onDay }: { sel: Date; jobsFor: (d: Date) => Job[]; eventsFor: (d: Date) => CalEvent[]; conflicts: Set<string>; onJob: (id: string) => void; onEvent: (e: CalEvent) => void; onDay: (d: Date) => void }) {
  const db = useDB();
  const [over, setOver] = useState<number | null>(null);
  const start = addDays(sel, -sel.getDay());
  const days = Array.from({ length: 7 }, (_, k) => addDays(start, k));
  const today = startOfDay(new Date());
  return (
    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderTop: "1px solid #e7e9ed", minHeight: 0 }}>
      {days.map((d, k) => (
        <div
          key={k}
          style={{ borderRight: k < 6 ? "1px solid #e7e9ed" : undefined, display: "flex", flexDirection: "column", minWidth: 0, background: over === k ? "#eef3fc" : undefined }}
          onClick={() => onDay(d)}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(k);
          }}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => {
            setOver(null);
            dropOnDay(e, d);
          }}
        >
          <div style={{ textAlign: "center", fontSize: 11, color: "#6b7076", height: 22, lineHeight: "22px" }}>{"SMTWTFS"[k]}</div>
          <div style={{ padding: "2px 6px 6px" }}>
            <span style={{ display: "inline-grid", placeItems: "center", width: 24, height: 24, borderRadius: "50%", fontSize: 12.5, background: sameDay(d, today) ? "#182e49" : undefined, color: sameDay(d, today) ? "#fff" : "#1f2329", boxShadow: sameDay(d, today) ? "0 0 0 2px #fff, 0 0 0 3.5px #c0392b" : undefined, fontWeight: sameDay(d, today) ? 600 : 400 }}>{d.getDate()}</span>
          </div>
          <div style={{ padding: "0 4px", display: "flex", flexDirection: "column", gap: 4 }}>
            {jobsFor(d).map((j) => {
              const conflict = conflicts.has(j.id);
              return (
                <button
                  key={j.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", `job|${j.id}`)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onJob(j.id);
                  }}
                  style={{ textAlign: "left", background: j.done ? "#e3efe4" : "#e2e3e8", borderLeft: `3px ${j.crew.length ? "solid" : "dashed"} ${conflict ? "#da3230" : j.done ? "#309e46" : "#1a2c55"}`, borderRadius: 3, padding: "4px 6px", minHeight: 64, cursor: "grab" }}
                >
                  <div className="tiny" style={{ color: conflict ? "#da3230" : "#4b5058" }}>
                    {time12(j.start!, true)} – {time12(j.end ?? j.start!, true)} {conflict && "⚠"}
                  </div>
                  <div className="ellipsis" style={{ fontSize: 12, fontWeight: 700 }}>
                    {contactName(db.contacts.find((c) => c.id === j.contactId))}
                  </div>
                  <div className="ellipsis tiny muted">{j.title}</div>
                  {j.crew.length > 0 && <CrewAvatars ids={j.crew} size={16} />}
                </button>
              );
            })}
            {eventsFor(d).map((ev) => (
              <button
                key={ev.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", `event|${ev.id}`)}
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

function MonthView({ sel, jobsFor, eventsFor, conflicts, onJob, onEvent, onDay }: { sel: Date; jobsFor: (d: Date) => Job[]; eventsFor: (d: Date) => CalEvent[]; conflicts: Set<string>; onJob: (id: string) => void; onEvent: (e: CalEvent) => void; onDay: (d: Date) => void }) {
  const db = useDB();
  const [over, setOver] = useState<number | null>(null);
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
            <div
              key={k}
              onClick={() => onDay(d)}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(k);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                setOver(null);
                dropOnDay(e, d);
              }}
              style={{ borderRight: k % 7 < 6 ? "1px solid #e7e9ed" : undefined, borderBottom: "1px solid #e7e9ed", padding: "4px 0", minWidth: 0, overflow: "hidden", background: over === k ? "#eef3fc" : sameDay(d, sel) ? "#f7f9fd" : undefined }}
            >
              <div style={{ padding: "0 8px 4px" }}>
                <span style={{ display: "inline-grid", placeItems: "center", width: 24, height: 24, borderRadius: "50%", fontSize: 12.5, color: sameDay(d, today) ? "#fff" : inMonth ? "#1f2329" : "#b0b5bc", background: sameDay(d, today) ? "#182e49" : undefined, boxShadow: sameDay(d, today) ? "0 0 0 2px #fff, 0 0 0 3.5px #c0392b" : undefined }}>{d.getDate()}</span>
              </div>
              {js.slice(0, 3).map((j) => {
                const multi = j.end && !sameDay(parseLocal(j.start!), parseLocal(j.end));
                const isStart = sameDay(parseLocal(j.start!), d);
                const isEnd = sameDay(parseLocal(j.end ?? j.start!), d);
                const name = contactName(db.contacts.find((c) => c.id === j.contactId));
                const invoiced = db.invoices.some((i) => i.jobId === j.id);
                const conflict = conflicts.has(j.id);
                const common = {
                  draggable: true,
                  onDragStart: (e: React.DragEvent) => e.dataTransfer.setData("text/plain", `job|${j.id}`),
                  onClick: (e: React.MouseEvent) => {
                    e.stopPropagation();
                    onJob(j.id);
                  },
                };
                return multi ? (
                  <button key={j.id} {...common} className="row" style={{ width: "100%", height: 20, background: conflict ? "#da3230" : j.done ? "#309e46" : "#1a2c55", color: "#fff", fontSize: 11, fontWeight: 700, padding: "0 6px", marginBottom: 3, borderRadius: isStart ? "3px 0 0 3px" : isEnd ? "0 3px 3px 0" : 0, cursor: "grab" }}>
                    {!isStart && <span style={{ marginRight: 4 }}>‹</span>}
                    <span className="grow ellipsis" style={{ textAlign: "left" }}>
                      {name}
                    </span>
                    {isEnd ? <span style={{ fontWeight: 600 }}>{time12(j.start!, true)}</span> : <span>›</span>}
                  </button>
                ) : (
                  <button key={j.id} {...common} className="row gap4" style={{ width: "calc(100% - 8px)", margin: "0 4px 3px", height: 20, background: j.done ? "#e3efe4" : "#e2e3e8", borderLeft: `3px ${j.crew.length ? "solid" : "dashed"} ${conflict ? "#da3230" : j.done ? "#309e46" : "#1a2c55"}`, borderRadius: 3, fontSize: 11, fontWeight: 600, padding: "0 5px", cursor: "grab" }}>
                    <span className="grow ellipsis" style={{ textAlign: "left" }}>
                      {name}
                    </span>
                    {conflict && <span style={{ color: "#da3230" }}>⚠</span>}
                    {invoiced && <MI name="receipt_long" outlined size={11} />}
                    <span style={{ color: "#6b7076", fontWeight: 500 }}>{time12(j.start!, true)}</span>
                  </button>
                );
              })}
              {evs.slice(0, 2).map((ev) => (
                <button
                  key={ev.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", `event|${ev.id}`)}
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
              {js.length > 3 && (
                <div className="tiny muted" style={{ padding: "0 8px" }}>
                  +{js.length - 3} more
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
