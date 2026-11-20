import { Mail, MessageSquare } from "lucide-react";
import { useState } from "react";
import { contactPerson, fillTemplate } from "../lib/derive";
import { useDB } from "../lib/store";
import type { TemplateKey } from "../lib/types";
import { MI, Modal, ModalClose, useToast } from "./ui";

const TITLES: Record<TemplateKey, string> = {
  estimate: "Send Estimate",
  invoice: "Send Invoice",
  reminder: "Send Payment Reminder",
  onTheWay: "Send On-the-way Message",
  confirmation: "Send Appointment Confirmation",
  portal: "Send Portal Link",
};

/** Composes a message from the company's templates. Sending is logged only until an email/SMS provider is connected. */
export function SendDialog({
  template,
  contactId,
  vars,
  channel: initial = "Email",
  onSent,
  onClose,
}: {
  template: TemplateKey;
  contactId: string;
  vars: Record<string, string>;
  channel?: "Email" | "Text";
  onSent: (channel: "Email" | "Text", to: string) => void;
  onClose: () => void;
}) {
  const db = useDB();
  const toast = useToast();
  const c = db.contacts.find((x) => x.id === contactId);
  const tpl = db.settings.templates[template];
  const all = { name: c?.firstName ?? "there", company: db.company.name, ...vars };
  const [channel, setChannel] = useState<"Email" | "Text">(initial);
  const [subject, setSubject] = useState(fillTemplate(tpl.subject, all));
  const [body, setBody] = useState(fillTemplate(tpl.body, all));
  const [sms, setSms] = useState(fillTemplate(tpl.sms, all));
  const recipients = [
    { id: "primary", label: contactPerson(c), email: c?.email ?? "", phone: c?.phone ?? "" },
    ...(c?.additional ?? []).map((p) => ({ id: p.id, label: `${p.name}${p.role ? ` (${p.role})` : ""}`, email: p.email, phone: p.phone })),
  ];
  const [to, setTo] = useState<string[]>(["primary"]);
  const chosen = recipients.filter((r) => to.includes(r.id));
  const addr = chosen.map((r) => (channel === "Email" ? r.email : r.phone)).filter(Boolean);

  return (
    <Modal onClose={onClose} width={560}>
      <div style={{ padding: 22 }}>
        <ModalClose onClose={onClose} />
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 14 }}>{TITLES[template]}</div>
        <div className="seg-soft" style={{ marginBottom: 14 }}>
          {(["Email", "Text"] as const).map((ch) => (
            <button key={ch} className={channel === ch ? "on" : ""} onClick={() => setChannel(ch)}>
              {ch === "Email" ? <Mail size={13} style={{ verticalAlign: -2, marginRight: 6 }} /> : <MessageSquare size={13} style={{ verticalAlign: -2, marginRight: 6 }} />}
              {ch}
            </button>
          ))}
        </div>
        {c?.blacklisted && (
          <div className="small" style={{ background: "#fde3e1", color: "#a8261d", borderRadius: 6, padding: "8px 10px", marginBottom: 12 }}>
            <b>Blacklisted contact.</b> Double-check before sending anything to {contactPerson(c)}.
          </div>
        )}
        <div className="small bold" style={{ marginBottom: 6 }}>
          To
        </div>
        <div style={{ border: "1px solid #e3e5ea", borderRadius: 8, marginBottom: 12 }}>
          {recipients.map((r) => (
            <label key={r.id} className="row gap10" style={{ height: 38, padding: "0 10px", borderBottom: "1px solid #f0f1f4", fontSize: 13 }}>
              <input type="checkbox" checked={to.includes(r.id)} onChange={() => setTo(to.includes(r.id) ? to.filter((x) => x !== r.id) : [...to, r.id])} />
              <span className="grow">{r.label}</span>
              <span className="muted">{channel === "Email" ? r.email || "no email" : r.phone || "no phone"}</span>
            </label>
          ))}
        </div>
        {channel === "Email" ? (
          <>
            <label className="small bold">
              Subject
              <input className="input" style={{ margin: "6px 0 10px" }} value={subject} onChange={(e) => setSubject(e.target.value)} />
            </label>
            <textarea className="textarea" style={{ minHeight: 150 }} value={body} onChange={(e) => setBody(e.target.value)} />
          </>
        ) : (
          <>
            <textarea className="textarea" style={{ minHeight: 90 }} value={sms} onChange={(e) => setSms(e.target.value)} />
            <div className="tiny muted" style={{ textAlign: "right" }}>
              {sms.length} characters
            </div>
          </>
        )}
        <div className="row gap6 tiny muted" style={{ margin: "10px 0 14px" }}>
          <MI name="info" outlined size={14} /> No email/SMS service is connected yet, so this is recorded in the activity log instead of delivered.
        </div>
        <div className="row gap10">
          <button className="btn btn-outline grow" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-navy grow"
            disabled={addr.length === 0}
            onClick={() => {
              onSent(channel, addr.join(", "));
              toast(`${channel === "Email" ? "Email" : "Text"} logged for ${addr.join(", ")}`);
              onClose();
            }}
          >
            Send {channel === "Email" ? "Email" : "Text"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
