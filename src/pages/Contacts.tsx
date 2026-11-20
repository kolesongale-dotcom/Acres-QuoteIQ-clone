import { ArrowUpDown, ChevronDown, ChevronLeft, CirclePlus, Download, FilePlus2, Mail, MessageSquare, MoreVertical, Pencil, Phone, Plus, Sparkles, Tag, Trash2, UserPlus, Zap } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Empty, Menu, MI, Modal, ModalClose, Pager, SearchBox, SortIcon, Toggle, usePopover, useToast, type MenuEntry } from "../components/ui";
import { BRAND } from "../lib/brand";
import { cityState, contactName, contactPerson, estimateTab, estimateTotal, invoiceStatus, invoiceTotal, jobStatus, jobTotal } from "../lib/derive";
import { fullAddress, initials, mdy, money, uid } from "../lib/format";
import { getDB, update, useDB } from "../lib/store";
import { deleteFile, fileSize, getFile, openFile, saveFile } from "../lib/files";
import type { Contact, PersonRef, SiteAddress } from "../lib/types";

export function useFileUrl(id?: string) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let alive = true;
    let made: string | undefined;
    if (!id) {
      setUrl(undefined);
      return;
    }
    getFile(id).then((b) => {
      if (b && alive) {
        made = URL.createObjectURL(b);
        setUrl(made);
      }
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [id]);
  return url;
}

export function TypeIcon({ type }: { type: Contact["type"] }) {
  return type === "commercial" ? (
    <span className="type-ico com" title="Commercial">
      <MI name="corporate_fare" size={15} />
    </span>
  ) : (
    <span className="type-ico res" title="Residential">
      <MI name="home" outlined size={15} />
    </span>
  );
}

export function contactActions(c: Contact, nav: (to: string) => void): MenuEntry[] {
  return [
    { label: "Edit Contact", icon: <Pencil size={16} />, onClick: () => nav(`/crm/contacts/${c.id}`) },
    { label: "Recent jobs", icon: <MI name="work_history" outlined size={18} />, onClick: () => nav(`/crm/jobs?contact=${c.id}`) },
    { sep: true },
    { label: "Call", icon: <Phone size={16} />, onClick: () => (window.location.href = `tel:${c.phone.replace(/[^\d+]/g, "")}`) },
    { label: "Send Text", icon: <MessageSquare size={16} />, onClick: () => (window.location.href = `sms:${c.phone.replace(/[^\d+]/g, "")}`) },
    { label: "Send Email", icon: <Mail size={16} />, onClick: () => (window.location.href = `mailto:${c.email}`) },
    { sep: true },
    { label: "Quick Estimate", icon: <Zap size={16} fill="currentColor" />, onClick: () => nav(`/crm/estimates/new?contact=${c.id}&quick=1`) },
    { label: "Standard Estimate", icon: <MI name="assignment" outlined size={18} />, onClick: () => nav(`/crm/estimates/new?contact=${c.id}`) },
    { label: "New Invoice", icon: <MI name="receipt_long" outlined size={18} />, onClick: () => nav(`/crm/invoices/new?contact=${c.id}`) },
    { label: "Schedule Job", icon: <MI name="calendar_today" outlined size={17} />, onClick: () => nav(`/crm/jobs/new?contact=${c.id}`) },
  ];
}

function toCSV(rows: string[][]) {
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function download(name: string, text: string) {
  const blob = new Blob([text], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function Contacts() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [sortKey, setSortKey] = useState<"name" | "email" | "newest">("name");
  const [tag, setTag] = useState<string | null>(null);
  const sortPop = usePopover();
  const tagPop = usePopover();
  const more = usePopover();
  const rowPop = usePopover();
  const [rowId, setRowId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const allTags = [...new Set(db.contacts.flatMap((c) => c.tags))];
  const rows = useMemo(() => {
    const s = q.toLowerCase();
    const list = db.contacts.filter(
      (c) =>
        (!tag || c.tags.includes(tag)) &&
        (!s || `${contactName(c)} ${contactPerson(c)} ${c.email} ${c.phone} ${c.address.city}`.toLowerCase().includes(s)),
    );
    if (sortKey === "name") list.sort((a, b) => contactName(a).localeCompare(contactName(b)));
    if (sortKey === "email") list.sort((a, b) => a.email.localeCompare(b.email));
    if (sortKey === "newest") list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return list;
  }, [db.contacts, q, sortKey, tag]);

  const exportCSV = () => {
    download(
      "contacts.csv",
      toCSV([
        ["First Name", "Last Name", "Company", "Type", "Phone", "Email", "Street", "City", "State", "Zip", "Lead Source", "Tags", "Notes"],
        ...db.contacts.map((c) => [c.firstName, c.lastName, c.company ?? "", c.type, c.phone, c.email, c.address.street, c.address.city, c.address.state, c.address.zip, c.leadSource, c.tags.join("; "), c.notes]),
      ]),
    );
  };

  const importCSV = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    const head = lines[0].split(",").map((h) => h.replace(/"/g, "").trim().toLowerCase());
    const col = (row: string[], name: string) => row[head.indexOf(name)]?.replace(/^"|"$/g, "") ?? "";
    let added = 0;
    update((d) => {
      for (const line of lines.slice(1)) {
        const r = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')) ?? [];
        const first = col(r, "first name");
        if (!first) continue;
        d.contacts.push(blankContact({ firstName: first, lastName: col(r, "last name"), company: col(r, "company") || undefined, phone: col(r, "phone"), email: col(r, "email"), address: { street: col(r, "street"), city: col(r, "city"), state: col(r, "state"), zip: col(r, "zip"), country: "United States" } }));
        added++;
      }
    });
    toast(`Imported ${added} contacts`);
  };

  const rowContact = db.contacts.find((c) => c.id === rowId);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="row gap12" style={{ padding: "12px 16px 30px", flexWrap: "wrap" }}>
        <SearchBox value={q} onChange={setQ} placeholder={`Search ${db.contacts.length} contacts...`} style={{ flex: "1 1 360px", height: 40 }} icon={21} />
        <button className="btn btn-outline" style={{ height: 42 }} onClick={sortPop.open}>
          <MI name="sort" size={17} /> Sort <ChevronDown size={14} />
        </button>
        <button className="btn btn-outline" style={{ height: 42 }} onClick={tagPop.open}>
          <Tag size={15} /> {tag ?? "Tags"} <ChevronDown size={14} />
        </button>
        <button className="btn btn-outline" onClick={exportCSV}>
          <Download size={15} /> Export CSV
        </button>
        <button className="btn btn-outline" onClick={() => fileRef.current?.click()}>
          <FilePlus2 size={15} /> Import Contacts
        </button>
        <input ref={fileRef} type="file" accept=".csv" hidden onChange={(e) => e.target.files?.[0] && importCSV(e.target.files[0])} />
        <button className="btn btn-navy" style={{ height: 36 }} onClick={() => nav("/crm/contacts/new")}>
          <UserPlus size={16} /> Create Contact
        </button>
        <button className="icon-btn ghost" onClick={more.open} aria-label="More actions">
          <MoreVertical size={20} />
        </button>
      </div>
      <div className="tcard" style={{ flex: 1, marginBottom: 16, minHeight: 300 }}>
        <div className="tscroll">
          <table className="qt">
            <thead>
              <tr>
                <th style={{ width: "16%" }}>
                  Name <SortIcon />
                </th>
                <th style={{ width: "7%" }}>Type</th>
                <th style={{ width: "14%" }}>Phone</th>
                <th style={{ width: "20%" }}>
                  Email <SortIcon />
                </th>
                <th style={{ width: "16%" }}>Address</th>
                <th style={{ width: "10%" }}>Tags</th>
                <th style={{ width: "15%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} style={{ cursor: "pointer" }} onClick={() => nav(`/crm/contacts/${c.id}`)}>
                  <td>
                    <div className="t-name row gap6">
                      {contactName(c)}
                      {c.blacklisted && (
                        <span className="chip chip-over" style={{ height: 17, fontSize: 10 }}>
                          Blacklisted
                        </span>
                      )}
                    </div>
                    {c.company && <div className="t-sub">{contactPerson(c)}</div>}
                  </td>
                  <td>
                    <TypeIcon type={c.type} />
                  </td>
                  <td>{c.phone}</td>
                  <td>{c.email}</td>
                  <td>{cityState(c)}</td>
                  <td style={{ color: c.tags.length ? undefined : "#a3a7ae", textAlign: c.tags.length ? undefined : "center" }}>
                    {c.tags.length ? c.tags.map((t) => <span key={t} className="chip chip-gray" style={{ marginRight: 4 }}>{t}</span>) : "-"}
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <button
                      className="actions-btn"
                      onClick={(e) => {
                        setRowId(c.id);
                        rowPop.open(e);
                      }}
                    >
                      Actions <ChevronDown size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <Empty title="No contacts found" desc="Try a different search or create a contact." />}
        </div>
        <Pager total={rows.length} shown={Math.min(25, rows.length)} />
      </div>

      <Menu
        anchor={sortPop.anchor}
        onClose={sortPop.close}
        items={[
          { label: "Name (A-Z)", icon: <ArrowUpDown size={15} />, onClick: () => setSortKey("name"), right: sortKey === "name" ? <MI name="check" size={16} /> : undefined },
          { label: "Email", icon: <Mail size={15} />, onClick: () => setSortKey("email"), right: sortKey === "email" ? <MI name="check" size={16} /> : undefined },
          { label: "Date Added (Newest)", icon: <MI name="schedule" size={17} />, onClick: () => setSortKey("newest"), right: sortKey === "newest" ? <MI name="check" size={16} /> : undefined },
        ]}
      />
      <Menu
        anchor={tagPop.anchor}
        onClose={tagPop.close}
        items={[{ label: "All contacts", onClick: () => setTag(null) }, ...(allTags.length ? [{ sep: true }] : []), ...allTags.map((t) => ({ label: t, icon: <Tag size={14} />, onClick: () => setTag(t) }))]}
      />
      <Menu
        anchor={more.anchor}
        onClose={more.close}
        align="right"
        items={[
          { label: "Manage Contact Tags", icon: <Tag size={15} />, onClick: () => nav("/settings/contact-tags") },
          { label: "Manage Lead Sources", icon: <MI name="trending_up" size={17} />, onClick: () => nav("/settings/lead-sources") },
          { label: "Import from CSV", icon: <FilePlus2 size={15} />, onClick: () => fileRef.current?.click() },
        ]}
      />
      <Menu anchor={rowPop.anchor} onClose={rowPop.close} items={rowContact ? contactActions(rowContact, nav) : []} align="right" width={205} />
    </div>
  );
}

export function blankContact(p: Partial<Contact> = {}): Contact {
  return {
    id: "c-" + uid(),
    firstName: "",
    lastName: "",
    type: "residential",
    email: "",
    phone: "",
    address: { street: "", city: "", state: "Pennsylvania", zip: "", country: "United States" },
    leadSource: "Google",
    notes: "",
    tags: [],
    addNoteToEvents: false,
    blacklisted: false,
    emailSmsAutomation: false,
    agreedToMarketing: false,
    overrideTax: false,
    createdAt: new Date().toISOString().slice(0, 10),
    ...p,
  };
}

/* ===================== Contact detail ===================== */

function FField({ icon, label, required, children }: { icon: string; label?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="ffield" style={{ marginTop: label ? 8 : 0 }}>
      <MI name={icon} size={20} />
      <div className="ff-body">
        {label && (
          <label>
            {label} {required && <span className="req">*</span>}
          </label>
        )}
        {children}
      </div>
    </div>
  );
}

export function QuickActionsDialog({ contactId, onClose }: { contactId: string; onClose: () => void }) {
  const nav = useNavigate();
  const pop = usePopover();
  return (
    <Modal onClose={onClose} width={368}>
      <div style={{ padding: "18px 8px 18px" }}>
        <div className="row" style={{ justifyContent: "center", position: "relative", marginBottom: 12 }}>
          <span style={{ fontSize: 19, fontWeight: 700, color: "#2e3a4c" }}>Quick Actions</span>
          <span style={{ position: "absolute", right: 12, top: -4, width: 36, height: 36, borderRadius: "50%", background: "#f1f3f6", display: "grid", placeItems: "center" }}>
            <MI name="bolt" size={18} />
          </span>
        </div>
        <div style={{ textAlign: "center", fontSize: 13.5, color: "#5b6270", padding: "0 20px 14px", lineHeight: 1.4 }}>Create an estimate, invoice, or schedule a job with this contact pre-selected.</div>
        <div style={{ background: "#f2f4f8", borderRadius: 8, padding: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <button className="btn btn-navy" style={{ height: 40 }} onClick={() => nav(`/crm/invoices/new?contact=${contactId}`)}>
            <MI name="receipt_long" outlined size={17} /> Invoice
          </button>
          <button className="btn btn-navy" style={{ height: 40 }} onClick={() => nav(`/crm/jobs/new?contact=${contactId}`)}>
            <MI name="calendar_today" outlined size={16} /> Schedule
          </button>
          <button className="btn btn-navy" style={{ height: 40, gridColumn: "span 2" }} onClick={pop.open}>
            <MI name="description" outlined size={17} /> Estimate <MI name="arrow_drop_down" size={20} />
          </button>
        </div>
        <button className="btn btn-danger btn-block" style={{ height: 40, marginTop: 14, width: "calc(100% - 20px)", marginLeft: 10 }} onClick={onClose}>
          Cancel
        </button>
      </div>
      <Menu
        anchor={pop.anchor}
        onClose={pop.close}
        items={[
          { label: "Quick Estimate", icon: <Zap size={15} fill="currentColor" />, onClick: () => nav(`/crm/estimates/new?contact=${contactId}&quick=1`) },
          { label: "Standard Estimate", icon: <MI name="assignment" outlined size={17} />, onClick: () => nav(`/crm/estimates/new?contact=${contactId}`) },
        ]}
      />
    </Modal>
  );
}

export function AerialCard({ label, icon, address, actions }: { label: string; icon: string; address: string; actions?: React.ReactNode }) {
  return (
    <div
      style={{
        height: 120,
        borderRadius: 8,
        position: "relative",
        overflow: "hidden",
        background:
          "radial-gradient(circle at 20% 70%, #4a5a3c 0 12%, transparent 13%), radial-gradient(circle at 70% 30%, #6b6f72 0 10%, transparent 11%), radial-gradient(circle at 85% 80%, #3e4b33 0 14%, transparent 15%), linear-gradient(115deg, #2c3427 0%, #4a4f4a 30%, #5d625f 31%, #5d625f 34%, #3b4334 35%, #2f3a2a 70%, #545a56 71%, #545a56 73%, #2b3326 74%)",
      }}
    >
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(14,18,28,.78), rgba(14,18,28,.35))" }} />
      <div style={{ position: "absolute", left: 12, top: 12, right: 12, color: "#fff" }}>
        <div className="row gap8" style={{ height: 30 }}>
          <MI name={icon} size={20} />
          <span style={{ fontSize: 14 }}>{label}</span>
          <span className="grow" />
          {actions}
        </div>
        <div className="row gap8" style={{ marginTop: 8, fontSize: 14 }}>
          <MI name="place" size={20} />
          <span>{address}</span>
        </div>
      </div>
      <div style={{ position: "absolute", right: 8, bottom: 4, fontSize: 8, color: "#ffffffaa" }}>Map data ©2026</div>
    </div>
  );
}

function Section({ icon, title, sub, color, children, defaultOpen = true }: { icon: string; title: string; sub: string; color: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ background: "#fff", borderRadius: 10, boxShadow: "0 1px 4px rgba(16,24,40,.07)", padding: 10 }}>
      <button className="row gap12" style={{ width: "100%", height: 52, padding: "0 12px", background: "#f2f5fa", borderRadius: 8, textAlign: "left" }} onClick={() => setOpen(!open)}>
        <span style={{ width: 34, height: 34, borderRadius: 8, background: color + "22", color, display: "grid", placeItems: "center" }}>
          <MI name={icon} outlined size={19} />
        </span>
        <span className="grow">
          <div style={{ fontWeight: 600, fontSize: 14 }}>{title}</div>
          <div className="small muted">{sub}</div>
        </span>
        <MI name={open ? "expand_less" : "expand_more"} size={22} style={{ color: "#6b7076" }} />
      </button>
      {open && <div style={{ padding: "6px 2px 2px" }}>{children}</div>}
    </div>
  );
}

export function ContactDetail() {
  const { id } = useParams();
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [sp] = useSearchParams();
  const isNew = !id || id === "new";
  const existing = db.contacts.find((c) => c.id === id);
  const [c, setC] = useState<Contact>(() => existing ?? blankContact({ type: sp.get("type") === "commercial" ? "commercial" : "residential", notes: getDB().settings.contactNotesTemplate }));
  const [quick, setQuick] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [addingAddr, setAddingAddr] = useState(isNew);
  const [tagInput, setTagInput] = useState<string | null>(null);
  const [newAddr, setNewAddr] = useState<SiteAddress | null>(null);
  const [person, setPerson] = useState<PersonRef | null>(null);
  const attachRef = useRef<HTMLInputElement>(null);
  const photoUrl = useFileUrl(c.photoId);

  if (!isNew && !existing) return <Empty title="Contact not found" />;

  const set = (p: Partial<Contact>) => setC((x) => ({ ...x, ...p }));
  // Files and lists are written through immediately so an upload is never lost if the page is closed.
  const setNow = (p: Partial<Contact>) => {
    set(p);
    if (!isNew) update((d) => void Object.assign(d.contacts.find((x) => x.id === c.id) ?? {}, p));
  };
  const setAddr = (p: Partial<Contact["address"]>) => setC((x) => ({ ...x, address: { ...x.address, ...p } }));
  const save = (silent = false) => {
    if (!c.firstName.trim()) {
      toast("First name is required");
      return false;
    }
    update((d) => {
      const i = d.contacts.findIndex((x) => x.id === c.id);
      if (i >= 0) d.contacts[i] = c;
      else d.contacts.unshift(c);
    });
    if (!silent) toast(isNew ? "Contact created" : "Contact saved");
    if (isNew) nav(`/crm/contacts/${c.id}`, { replace: true });
    return true;
  };

  const ests = db.estimates.filter((e) => e.contactId === c.id);
  const jobs = db.jobs.filter((j) => j.contactId === c.id && (j.start || j.scheduleLater));
  const invs = db.invoices.filter((i) => i.contactId === c.id);
  const toggles: [keyof Contact, string, string?][] = [
    ["addNoteToEvents", "Add Note To Scheduled Events", "Shows this note on all of this customer's events"],
    ["blacklisted", "Blacklist Contact"],
    ["emailSmsAutomation", "Send Email & SMS Automation"],
    ["agreedToMarketing", "Agreed to Marketing"],
    ["overrideTax", "Override Company Tax Rate"],
  ];

  return (
    <div className="fs">
      <div className={`fs-head ${scrolled ? "scrolled" : ""}`}>
        <button
          className="back"
          onClick={() => {
            if (!isNew) save(true);
            nav(-1);
          }}
          aria-label="Back"
        >
          <ChevronLeft size={24} />
        </button>
        <div className="fs-title" style={{ fontSize: 20, color: "#2e3a4c" }}>
          {isNew ? "Create Contact" : "Update Contact"}
        </div>
        {!isNew && (
          <div className="fs-actions">
            <button className="btn btn-navy btn-sm" style={{ height: 33, fontWeight: 700 }} onClick={() => save(true) && setQuick(true)}>
              <CirclePlus size={15} /> Create
            </button>
            <button className="btn btn-purple btn-sm" style={{ height: 33, fontWeight: 700 }} onClick={() => nav("/crm/client-portal")}>
              <MI name="link" size={16} /> Portal
            </button>
            <button className="btn btn-danger btn-sm" style={{ height: 33, fontWeight: 700 }} onClick={() => setConfirmDel(true)}>
              <Trash2 size={14} /> Delete
            </button>
          </div>
        )}
      </div>
      <div className="fs-body" onScroll={(e) => setScrolled((e.target as HTMLElement).scrollTop > 4)}>
        <div style={{ display: "flex", gap: 36, justifyContent: "center", padding: "20px 20px 110px", flexWrap: "wrap" }}>
          {/* left column */}
          <div style={{ width: 670, maxWidth: "100%" }}>
            {c.blacklisted && (
              <div className="row gap10" style={{ background: "#fde3e1", border: "1px solid #f6c1bb", color: "#a8261d", borderRadius: 8, padding: "10px 12px", marginBottom: 12, fontSize: 13 }}>
                <MI name="block" size={18} />
                <span>
                  <b>Blacklisted.</b> This contact is flagged in the contact list, customer pickers and send screens.
                </span>
              </div>
            )}
            <div className="row gap16" style={{ alignItems: "flex-start" }}>
              <label title="Upload a photo" style={{ width: 100, height: 100, borderRadius: 8, background: "#f1f3f6", display: "grid", placeItems: "center", position: "relative", marginTop: 26, flex: "none", cursor: "pointer", overflow: "hidden" }}>
                {photoUrl ? (
                  <img src={photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : c.firstName ? (
                  <span style={{ fontSize: 26, fontWeight: 700, color: "#2e3a4c" }}>{initials(`${c.firstName} ${c.lastName}`)}</span>
                ) : (
                  <MI name="account_circle" size={34} style={{ color: "#2d3340" }} />
                )}
                <span style={{ position: "absolute", right: 6, bottom: 6, width: 26, height: 26, borderRadius: "50%", background: "#1f2a44", display: "grid", placeItems: "center", color: "#fff" }}>
                  <MI name="edit" size={14} />
                </span>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const meta = await saveFile(f);
                    if (c.photoId) deleteFile(c.photoId);
                    setNow({ photoId: meta.id });
                  }}
                />
              </label>
              <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <FField icon="person" label="First Name" required>
                  <input value={c.firstName} onChange={(e) => set({ firstName: e.target.value })} />
                </FField>
                <FField icon="person" label="Last Name" required>
                  <input value={c.lastName} onChange={(e) => set({ lastName: e.target.value })} />
                </FField>
                <div className="ffield" style={{ height: 46, marginTop: 8 }}>
                  <MI name="person" size={20} />
                  <select value={c.prefix ?? ""} onChange={(e) => set({ prefix: e.target.value || undefined })} style={{ flex: 1, border: 0, background: "transparent", fontSize: 14, color: c.prefix ? "#3c4149" : "#5b6270" }}>
                    <option value="">Prefix (optional)</option>
                    {["Mr.", "Mrs.", "Ms.", "Dr."].map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
              <FField icon="email" label="Email Address">
                <input value={c.email} onChange={(e) => set({ email: e.target.value })} />
              </FField>
              <div className="ffield" style={{ marginTop: 8 }}>
                <svg width="22" height="15" viewBox="0 0 22 15" aria-hidden style={{ borderRadius: 2, flex: "none" }}>
                  {Array.from({ length: 7 }, (_, k) => (
                    <rect key={k} y={k * 2.14 * 1} width="22" height="1.07" fill="#b22234" transform={`translate(0 ${k * 0.0})`} />
                  ))}
                  <rect width="22" height="15" fill="url(#none)" opacity="0" />
                  {Array.from({ length: 6 }, (_, k) => (
                    <rect key={"w" + k} y={1.07 + k * 2.14} width="22" height="1.07" fill="#fff" />
                  ))}
                  <rect width="9.5" height="8" fill="#3c3b6e" />
                </svg>
                <MI name="public" size={16} style={{ marginLeft: -6 }} />
                <span style={{ width: 1, height: 20, background: "#9aa0a8" }} />
                <div className="ff-body">
                  <label>Phone Number</label>
                  <input value={c.phone} onChange={(e) => set({ phone: e.target.value })} />
                </div>
              </div>
              <div className="ffield" style={{ height: 40, marginTop: 6 }}>
                <MI name="trending_up" size={18} />
                <select value={c.leadSource} onChange={(e) => set({ leadSource: e.target.value })} style={{ flex: 1, border: 0, background: "transparent", fontSize: 14, fontWeight: 600, color: "#2c3036" }}>
                  {db.leadSources.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="ffield" style={{ height: 40, marginTop: 6 }}>
                <MI name="group" size={20} />
                <input value={c.company ?? ""} placeholder="Company Name" onChange={(e) => set({ company: e.target.value || undefined, type: e.target.value ? "commercial" : c.type })} style={{ fontSize: 14 }} />
              </div>
              <FField icon="sticky_note_2" label="Notes">
                <div className="row">
                  <textarea rows={1} value={c.notes} onChange={(e) => set({ notes: e.target.value })} />
                  <Sparkles size={18} color="#2b3fd8" fill="#2b3fd8" style={{ flex: "none" }} />
                </div>
              </FField>
            </div>

            <div style={{ background: "#f2f5fa", borderRadius: 8, padding: "10px 10px 12px", marginTop: 12, border: "1px solid #e6eaf1" }}>
              {toggles.map(([k, label, sub]) => (
                <div key={k}>
                  <div className="row" style={{ minHeight: 36 }}>
                    <div className="grow">
                      <div style={{ fontSize: 14, fontWeight: 600, color: "#2e3a4c" }}>{label}</div>
                      {sub && <div style={{ fontSize: 11.5, color: "#5b6270" }}>{sub}</div>}
                    </div>
                    <Toggle on={!!c[k]} onChange={(v) => set({ [k]: v } as Partial<Contact>)} />
                  </div>
                  {k === "agreedToMarketing" && (
                    <div style={{ fontSize: 11.5, color: "#3b3f45", margin: "6px 0 10px", lineHeight: 1.35 }}>
                      Turn on when the customer says yes to marketing texts and emails. Customers in Canada need this unless they've had a job, a paid invoice or an inquiry recently.
                    </div>
                  )}
                  {k === "overrideTax" && c.overrideTax && (
                    <div className="row gap8" style={{ margin: "4px 0 2px", fontSize: 13 }}>
                      <span className="grow" style={{ color: "#5b6270" }}>
                        Tax rate used on new estimates and invoices for this customer (company rate is {db.company.taxRate}%)
                      </span>
                      <input className="input" type="number" style={{ width: 90, height: 32 }} value={c.taxRate ?? db.company.taxRate} onChange={(e) => set({ taxRate: Number(e.target.value) })} />
                      <span>%</span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="row" style={{ margin: "14px 0 10px" }}>
              <span className="grow" style={{ fontSize: 16, fontWeight: 600, color: "#2e3a4c" }}>
                Tags
              </span>
              <button className="btn btn-xs" disabled={!c.tags.length} style={{ background: "#b7b9bd", color: "#fff", marginRight: 8, height: 26, fontWeight: 700, opacity: c.tags.length ? 1 : 0.9 }} onClick={() => set({ tags: [] })}>
                Manage
              </button>
              <button className="btn btn-xs btn-navy" style={{ height: 26, fontWeight: 700 }} onClick={() => setTagInput("")}>
                Add Custom Tag
              </button>
            </div>
            {(c.tags.length > 0 || tagInput !== null) && (
              <div className="row gap6" style={{ flexWrap: "wrap", marginBottom: 12 }}>
                {c.tags.map((t) => (
                  <span key={t} className="chip chip-gray" style={{ height: 26 }}>
                    {t}
                    <button onClick={() => set({ tags: c.tags.filter((x) => x !== t) })}>×</button>
                  </span>
                ))}
                {tagInput !== null && (
                  <input
                    autoFocus
                    className="input"
                    style={{ width: 160, height: 28 }}
                    value={tagInput}
                    placeholder="New tag"
                    onChange={(e) => setTagInput(e.target.value)}
                    onBlur={() => setTagInput(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && tagInput.trim()) {
                        set({ tags: [...new Set([...c.tags, tagInput.trim()])] });
                        setTagInput(null);
                      }
                    }}
                  />
                )}
              </div>
            )}

            <div style={{ background: "#f2f5fa", borderRadius: 8, padding: 10, border: "1px solid #e6eaf1", display: "flex", flexDirection: "column", gap: 10 }}>
              {c.address.street && !addingAddr ? (
                <AerialCard
                  label={`${c.type === "commercial" ? "Commercial" : "Residential"} · Primary`}
                  icon={c.type === "commercial" ? "corporate_fare" : "home"}
                  address={fullAddress(c.address)}
                  actions={
                    <>
                      <span title="Primary address" style={{ width: 32, height: 32, borderRadius: 6, background: "#fff", color: "#f5a524", display: "grid", placeItems: "center", marginLeft: 6 }}>
                        <MI name="star" size={20} />
                      </span>
                      <button onClick={() => setAddingAddr(true)} title="Edit" style={{ width: 32, height: 32, borderRadius: 6, background: "#fff", color: "#1f2a44", display: "grid", placeItems: "center", marginLeft: 6 }}>
                        <MI name="edit" size={16} />
                      </button>
                    </>
                  }
                />
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: 8 }}>
                  <input className="input" placeholder="Street" value={c.address.street} onChange={(e) => setAddr({ street: e.target.value })} />
                  <input className="input" placeholder="City" value={c.address.city} onChange={(e) => setAddr({ city: e.target.value })} />
                  <input className="input" placeholder="State" value={c.address.state} onChange={(e) => setAddr({ state: e.target.value })} />
                  <input className="input" placeholder="Zip" value={c.address.zip} onChange={(e) => setAddr({ zip: e.target.value })} />
                  <div className="row gap8" style={{ gridColumn: "span 4" }}>
                    <label className="row gap6 small">
                      <input type="radio" checked={c.type === "residential"} onChange={() => set({ type: "residential" })} /> Residential
                    </label>
                    <label className="row gap6 small">
                      <input type="radio" checked={c.type === "commercial"} onChange={() => set({ type: "commercial" })} /> Commercial
                    </label>
                    <span className="grow" />
                    {c.address.street && (
                      <button className="btn btn-navy btn-sm" onClick={() => setAddingAddr(false)}>
                        Done
                      </button>
                    )}
                  </div>
                </div>
              )}
              {(c.extraAddresses ?? []).map((a) => (
                <AerialCard
                  key={a.id}
                  label={a.type === "commercial" ? "Commercial" : "Residential"}
                  icon={a.type === "commercial" ? "corporate_fare" : "home"}
                  address={fullAddress(a)}
                  actions={
                    <>
                      <button
                        title="Make primary"
                        onClick={() => {
                          const old: SiteAddress = { id: "a" + uid(), type: c.type, ...c.address };
                          setNow({ address: { street: a.street, city: a.city, state: a.state, zip: a.zip, country: a.country }, type: a.type, extraAddresses: [...(c.extraAddresses ?? []).filter((x) => x.id !== a.id), ...(c.address.street ? [old] : [])] });
                          toast("Primary address updated");
                        }}
                        style={{ width: 32, height: 32, borderRadius: 6, background: "#fff", color: "#1f2a44", display: "grid", placeItems: "center", marginLeft: 6 }}
                      >
                        <MI name="star_outline" size={20} />
                      </button>
                      <button title="Delete" onClick={() => setNow({ extraAddresses: (c.extraAddresses ?? []).filter((x) => x.id !== a.id) })} style={{ width: 32, height: 32, borderRadius: 6, background: "#fff", color: "#1f2a44", display: "grid", placeItems: "center", marginLeft: 6 }}>
                        <MI name="delete" size={16} />
                      </button>
                    </>
                  }
                />
              ))}
              {newAddr && (
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: 8, background: "#fff", borderRadius: 6, padding: 10 }}>
                  <input className="input" autoFocus placeholder="Street" value={newAddr.street} onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })} />
                  <input className="input" placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} />
                  <input className="input" placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} />
                  <input className="input" placeholder="Zip" value={newAddr.zip} onChange={(e) => setNewAddr({ ...newAddr, zip: e.target.value })} />
                  <div className="row gap8" style={{ gridColumn: "span 4" }}>
                    <label className="row gap6 small">
                      <input type="radio" checked={newAddr.type === "residential"} onChange={() => setNewAddr({ ...newAddr, type: "residential" })} /> Residential
                    </label>
                    <label className="row gap6 small">
                      <input type="radio" checked={newAddr.type === "commercial"} onChange={() => setNewAddr({ ...newAddr, type: "commercial" })} /> Commercial
                    </label>
                    <span className="grow" />
                    <button className="btn btn-outline btn-sm" onClick={() => setNewAddr(null)}>
                      Cancel
                    </button>
                    <button
                      className="btn btn-navy btn-sm"
                      disabled={!newAddr.street.trim()}
                      onClick={() => {
                        if (!c.address.street) setNow({ address: { street: newAddr.street, city: newAddr.city, state: newAddr.state, zip: newAddr.zip, country: newAddr.country }, type: newAddr.type });
                        else setNow({ extraAddresses: [...(c.extraAddresses ?? []), newAddr] });
                        setNewAddr(null);
                      }}
                    >
                      Save Address
                    </button>
                  </div>
                </div>
              )}
              <button
                className="row gap12"
                style={{ height: 46, padding: "0 12px", width: "100%", background: "#fff", borderRadius: 6, fontWeight: 600, fontSize: 15, color: "#2e3a4c" }}
                onClick={() => (c.address.street ? setNewAddr({ id: "a" + uid(), type: "residential", street: "", city: "", state: c.address.state || "Pennsylvania", zip: "", country: "United States" }) : setAddingAddr(true))}
              >
                <CirclePlus size={20} strokeWidth={1.6} /> Add a new address
              </button>
            </div>

            <div style={{ background: "#f2f5fa", borderRadius: 8, marginTop: 20, border: "1px solid #e6eaf1", overflow: "hidden" }}>
              <div style={{ padding: "12px 12px 10px" }}>
                <div className="row gap8" style={{ fontSize: 16, fontWeight: 600, color: "#2e3a4c" }}>
                  <MI name="people_alt" outlined size={20} /> Additional Contacts
                  {(c.additional?.length ?? 0) > 0 && <span className="count">{c.additional!.length}</span>}
                </div>
                {(c.additional?.length ?? 0) === 0 && <div style={{ textAlign: "center", fontSize: 13, color: "#5b6270", marginTop: 6 }}>Other people at this customer — a property manager, a tenant, a spouse.</div>}
              </div>
              {(c.additional ?? []).map((p) => (
                <div key={p.id} className="row gap10" style={{ minHeight: 52, padding: "6px 12px", background: "#fff", borderTop: "1px solid #eceef2" }}>
                  <span style={{ width: 32, height: 32, borderRadius: "50%", background: "#d6d9df", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700 }}>{initials(p.name)}</span>
                  <span className="grow">
                    <div style={{ fontSize: 14, fontWeight: 600 }}>
                      {p.name} {p.role && <span className="chip chip-gray" style={{ height: 18, fontSize: 10.5 }}>{p.role}</span>}
                    </div>
                    <div className="tiny muted">{[p.phone, p.email].filter(Boolean).join(" · ")}</div>
                  </span>
                  <button onClick={() => setNow({ additional: (c.additional ?? []).filter((x) => x.id !== p.id) })} aria-label="Remove contact">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {person && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, background: "#fff", padding: 12, borderTop: "1px solid #eceef2" }}>
                  <input className="input" autoFocus placeholder="Full name" value={person.name} onChange={(e) => setPerson({ ...person, name: e.target.value })} />
                  <input className="input" placeholder="Role (e.g. Tenant, Spouse)" value={person.role} onChange={(e) => setPerson({ ...person, role: e.target.value })} />
                  <input className="input" placeholder="Phone" value={person.phone} onChange={(e) => setPerson({ ...person, phone: e.target.value })} />
                  <input className="input" placeholder="Email" value={person.email} onChange={(e) => setPerson({ ...person, email: e.target.value })} />
                  <div className="row gap8" style={{ gridColumn: "span 2", justifyContent: "flex-end" }}>
                    <button className="btn btn-outline btn-sm" onClick={() => setPerson(null)}>
                      Cancel
                    </button>
                    <button
                      className="btn btn-navy btn-sm"
                      disabled={!person.name.trim()}
                      onClick={() => {
                        setNow({ additional: [...(c.additional ?? []), person] });
                        setPerson(null);
                      }}
                    >
                      Save Contact
                    </button>
                  </div>
                </div>
              )}
              <button className="row gap12" style={{ height: 46, padding: "0 12px", width: "100%", background: "#fff", fontWeight: 600, fontSize: 15, color: "#2e3a4c", borderTop: "1px solid #eceef2" }} onClick={() => setPerson({ id: "p" + uid(), name: "", role: "", phone: "", email: "" })}>
                <CirclePlus size={20} strokeWidth={1.6} /> Add a new contact
              </button>
            </div>
          </div>

          {/* right column */}
          <div style={{ width: 456, maxWidth: "100%", display: "flex", flexDirection: "column", gap: 14, paddingTop: 16 }}>
            <div className="hcard">
              <div className="hcard-head" style={{ height: 44 }}>
                <MI name="attach_file" size={20} style={{ transform: "rotate(45deg)" }} />
                <span className="grow">Attachments</span>
                <button className="btn btn-navy btn-xs" style={{ height: 30, fontWeight: 700, fontSize: 13.5 }} onClick={() => attachRef.current?.click()}>
                  <MI name="attachment" size={17} /> Add Attachment
                </button>
                <input
                  ref={attachRef}
                  type="file"
                  multiple
                  hidden
                  onChange={async (e) => {
                    const files = [...(e.target.files ?? [])];
                    const metas = await Promise.all(files.map(saveFile));
                    setNow({ attachments: [...(c.attachments ?? []), ...metas] });
                    toast(`${metas.length} file${metas.length === 1 ? "" : "s"} attached`);
                    e.target.value = "";
                  }}
                />
              </div>
              <div className="hcard-body" style={{ padding: (c.attachments?.length ?? 0) ? "4px 10px" : "12px 14px", fontSize: 13 }}>
                {(c.attachments?.length ?? 0) === 0
                  ? "No attachments added"
                  : c.attachments!.map((f) => (
                      <div key={f.id} className="row gap10" style={{ height: 40, borderBottom: "1px solid #eceef2" }}>
                        <MI name={f.type.startsWith("image/") ? "image" : f.type === "application/pdf" ? "picture_as_pdf" : "description"} outlined size={18} />
                        <button className="grow ellipsis link" style={{ textAlign: "left" }} onClick={() => openFile(f.id)}>
                          {f.name}
                        </button>
                        <span className="tiny muted">{fileSize(f.size)}</span>
                        <button
                          onClick={() => {
                            deleteFile(f.id);
                            setNow({ attachments: c.attachments!.filter((x) => x.id !== f.id) });
                          }}
                          aria-label="Remove file"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
              </div>
            </div>
            <div className="hcard">
              <div className="hcard-head" style={{ height: 44 }}>
                <MI name="draw" outlined size={20} />
                <span className="grow">{BRAND} Sign</span>
              </div>
              <div className="hcard-body" style={{ padding: "22px 14px", fontSize: 13 }}>
                Nothing has been sent to this contact for signature.
              </div>
            </div>
            <Section icon="description" title="Estimates" sub="Quotes prepared for this customer" color="#3a82fa">
              {ests.length === 0 ? (
                <Empty icon={<MI name="description" outlined size={22} />} title="No Estimates Found" desc="Estimates for this customer will appear here" style={{ padding: "24px 10px" }} />
              ) : (
                ests.map((e) => (
                  <button key={e.id} className="row" style={{ width: "100%", height: 50, padding: "0 10px", borderBottom: "1px solid #eceef2", textAlign: "left" }} onClick={() => nav(`/crm/estimates/${e.id}/edit`)}>
                    <span className="grow">
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>EST #{e.number}</div>
                      <div className="tiny muted">{mdy(e.date)} · {estimateTab(e, db)}</div>
                    </span>
                    <b>{money(estimateTotal(e))}</b>
                  </button>
                ))
              )}
            </Section>
            <Section icon="work_outline" title="Jobs" sub="Scheduled work for this customer" color="#119b8a" defaultOpen={jobs.length > 0}>
              {jobs.length === 0 ? (
                <Empty title="No Jobs Found" desc="Jobs for this customer will appear here" style={{ padding: "24px 10px" }} />
              ) : (
                jobs.map((j) => (
                  <button key={j.id} className="row" style={{ width: "100%", height: 50, padding: "0 10px", borderBottom: "1px solid #eceef2", textAlign: "left" }} onClick={() => nav(`/crm/jobs?view=${j.id}`)}>
                    <span className="grow">
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>Job #{j.number} · {j.title}</div>
                      <div className="tiny muted">{j.start ? mdy(j.start) : "Schedule Later"} · {jobStatus(j, db)}</div>
                    </span>
                    <b>{money(jobTotal(j))}</b>
                  </button>
                ))
              )}
            </Section>
            <Section icon="receipt_long" title="Invoices" sub="Billing history for this customer" color="#e6a23c" defaultOpen={invs.length > 0}>
              {invs.length === 0 ? (
                <Empty title="No Invoices Found" desc="Invoices for this customer will appear here" style={{ padding: "24px 10px" }} />
              ) : (
                invs.map((i) => (
                  <button key={i.id} className="row" style={{ width: "100%", height: 50, padding: "0 10px", borderBottom: "1px solid #eceef2", textAlign: "left" }} onClick={() => nav(`/crm/invoices/${i.id}/preview`)}>
                    <span className="grow">
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>Invoice {i.number}</div>
                      <div className="tiny muted">{mdy(i.date)} · {invoiceStatus(i)}</div>
                    </span>
                    <b>{money(invoiceTotal(i))}</b>
                  </button>
                ))
              )}
            </Section>
          </div>
        </div>
      </div>
      <div style={{ position: "fixed", left: "50%", bottom: 16, transform: "translateX(-50%)", width: 420, maxWidth: "calc(100% - 32px)" }}>
        <button className="btn btn-navy btn-block btn-lg" style={{ height: 46, boxShadow: "var(--shadow-md)" }} onClick={() => save()}>
          {isNew ? <><Plus size={17} /> Create Contact</> : "Save Contact"}
        </button>
      </div>
      {quick && <QuickActionsDialog contactId={c.id} onClose={() => setQuick(false)} />}
      {confirmDel && (
        <Modal onClose={() => setConfirmDel(false)} width={400}>
          <div style={{ padding: 24 }}>
            <ModalClose onClose={() => setConfirmDel(false)} />
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Delete contact?</div>
            <div style={{ fontSize: 13.5, color: "#5b6270", marginBottom: 20 }}>
              {contactName(c)} will be removed. Their {getDB().jobs.filter((j) => j.contactId === c.id).length} jobs, estimates and invoices stay in your records.
            </div>
            <div className="row gap10">
              <button className="btn btn-outline grow" onClick={() => setConfirmDel(false)}>
                Cancel
              </button>
              <button
                className="btn btn-danger grow"
                onClick={() => {
                  update((d) => {
                    d.contacts = d.contacts.filter((x) => x.id !== c.id);
                  });
                  toast("Contact deleted");
                  nav("/crm/contacts");
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
