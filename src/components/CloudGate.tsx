import type { Session, User } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BRAND } from "../lib/brand";
import { blankCompany, closeCompany, flushNow, openCompany, uploadCompany, useSyncStatus, type AppUser } from "../lib/cloud";
import { makeSeed } from "../lib/seed";
import { isCloud, readLocalData } from "../lib/store";
import { cloudConfigured, demoMode, openedFromPasswordReset, setDemoMode, supabase } from "../lib/supabase";
import type { DB } from "../lib/types";
import { CompanyLogo } from "./Shell";
import { MI } from "./ui";

// Decides what the app runs on before any page renders:
//  • demo mode (no Supabase keys, or the visitor chose the demo) → the app as-is
//  • cloud mode → sign in, pick/create the company, load it, then the app

const LAST_COMPANY = "acres-iq-company";

function errText(e: unknown) {
  const msg = e instanceof Error ? e.message : ((e as { message?: string })?.message ?? String(e));
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return "Can't reach the server. Check your internet connection and try again.";
  return msg;
}
const toAppUser = (u: User, role: string): AppUser => ({
  firstName: (u.user_metadata?.first_name as string) ?? "",
  lastName: (u.user_metadata?.last_name as string) ?? "",
  email: u.email ?? "",
  role,
});
const sb = () => supabase!;

export function CloudGate({ children }: { children: ReactNode }) {
  if (demoMode())
    return (
      <>
        {children}
        {cloudConfigured && <DemoPill />}
      </>
    );
  return <CloudSession>{children}</CloudSession>;
}

type Phase =
  | { kind: "checking" }
  | { kind: "signedOut" }
  | { kind: "recovery" }
  | { kind: "setup"; user: AppUser }
  | { kind: "loading"; msg: string }
  | { kind: "ready" }
  | { kind: "error"; msg: string };

function CloudSession({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });
  const openedFor = useRef<string | null>(null);
  const recovering = useRef(openedFromPasswordReset);

  const enter = useCallback(async (session: Session | null) => {
    if (recovering.current) return setPhase({ kind: "recovery" });
    if (!session) {
      openedFor.current = null;
      closeCompany();
      return setPhase({ kind: "signedOut" });
    }
    if (openedFor.current === session.user.id) return; // token refresh, second tab event, etc.
    openedFor.current = session.user.id;
    setPhase({ kind: "loading", msg: "Loading your company…" });
    try {
      const { data, error } = await sb().from("memberships").select("company_id, role").eq("user_id", session.user.id);
      if (error) throw error;
      if (!data.length) return setPhase({ kind: "setup", user: toAppUser(session.user, "Owner") });
      let last: string | null = null;
      try {
        last = localStorage.getItem(LAST_COMPANY);
      } catch {
        /* ignore */
      }
      const m = data.find((x) => x.company_id === last) ?? data[0];
      await openCompany(m.company_id, toAppUser(session.user, m.role));
      try {
        localStorage.setItem(LAST_COMPANY, m.company_id);
      } catch {
        /* ignore */
      }
      setPhase({ kind: "ready" });
    } catch (e) {
      openedFor.current = null;
      setPhase({ kind: "error", msg: errText(e) });
    }
  }, []);

  useEffect(() => {
    void sb()
      .auth.getSession()
      .then(({ data }) => enter(data.session));
    const { data: sub } = sb().auth.onAuthStateChange((event, session) => {
      // Supabase asks that other calls not run inside this callback, hence the timeout.
      if (event === "PASSWORD_RECOVERY") {
        recovering.current = true;
        setTimeout(() => setPhase({ kind: "recovery" }), 0);
      } else if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(() => void enter(session), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [enter]);

  switch (phase.kind) {
    case "ready":
      return <>{children}</>;
    case "checking":
      return <Splash msg="" />;
    case "loading":
      return <Splash msg={phase.msg} />;
    case "signedOut":
      return <AuthScreen />;
    case "recovery":
      return (
        <NewPassword
          onDone={async () => {
            recovering.current = false;
            history.replaceState(null, "", location.pathname);
            const { data } = await sb().auth.getSession();
            void enter(data.session);
          }}
        />
      );
    case "setup":
      return (
        <CompanySetup
          user={phase.user}
          onDone={async () => {
            openedFor.current = null;
            const { data } = await sb().auth.getSession();
            void enter(data.session);
          }}
        />
      );
    case "error":
      return (
        <Panel title="Couldn't load your company" sub={phase.msg}>
          <button className="btn btn-navy btn-lg btn-block" onClick={() => location.reload()}>
            Try again
          </button>
          <button className="btn btn-outline btn-lg btn-block" style={{ marginTop: 10 }} onClick={() => void sb().auth.signOut()}>
            Sign out
          </button>
        </Panel>
      );
  }
}

// ───────────────────────────── layout pieces ─────────────────────────────

function Panel({ title, sub, children, width = 420 }: { title: string; sub?: ReactNode; children: ReactNode; width?: number }) {
  return (
    <div style={{ minHeight: "100vh", background: "var(--panel)", display: "grid", placeItems: "center", padding: "32px 16px" }}>
      <div style={{ width: "100%", maxWidth: width }}>
        <div className="row gap10" style={{ justifyContent: "center", marginBottom: 18 }}>
          <CompanyLogo size={40} radius={8} />
          <span style={{ fontSize: 20, fontWeight: 700, color: "var(--navy)" }}>{BRAND}</span>
        </div>
        <div className="card" style={{ padding: "26px 26px 24px" }}>
          <div style={{ fontSize: 19, fontWeight: 700, color: "#1f2329" }}>{title}</div>
          {sub && (
            <div className="muted" style={{ fontSize: 13.5, marginTop: 6, lineHeight: 1.45 }}>
              {sub}
            </div>
          )}
          <div style={{ marginTop: 18 }}>{children}</div>
        </div>
      </div>
    </div>
  );
}

function Splash({ msg }: { msg: string }) {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--panel)" }}>
      <div style={{ textAlign: "center" }}>
        <CompanyLogo size={48} radius={10} />
        <div className="muted" style={{ marginTop: 14, fontSize: 13.5, minHeight: 18 }}>
          {msg}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: "block", marginBottom: 12 }}>
      <span className="small bold" style={{ display: "block", marginBottom: 5, color: "#3b3f45" }}>
        {label}
      </span>
      {children}
    </label>
  );
}

function Notice({ tone, children }: { tone: "error" | "info"; children: ReactNode }) {
  const err = tone === "error";
  return (
    <div style={{ background: err ? "#fdecea" : "#eef4fe", color: err ? "#b3261e" : "#1f4f9c", borderRadius: 8, padding: "9px 12px", fontSize: 13, marginBottom: 12, lineHeight: 1.4 }}>
      {children}
    </div>
  );
}

// ───────────────────────────── sign in / sign up ─────────────────────────────

function AuthScreen() {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (mode === "in") {
        const { error: err } = await sb().auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
      } else if (mode === "up") {
        const { data, error: err } = await sb().auth.signUp({
          email: email.trim(),
          password,
          options: { data: { first_name: first.trim(), last_name: last.trim() }, emailRedirectTo: location.origin },
        });
        if (err) throw err;
        if (!data.session) {
          setInfo(`We sent a confirmation link to ${email.trim()}. Open it, then sign in here.`);
          setMode("in");
        }
      } else {
        const { error: err } = await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin });
        if (err) throw err;
        setInfo(`If ${email.trim()} has an account, a password reset link is on its way.`);
        setMode("in");
      }
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "in" ? "Sign in" : mode === "up" ? "Create your account" : "Reset your password";
  const sub = mode === "in" ? "Welcome back. Your estimates, jobs and invoices are waiting." : mode === "up" ? "Free to start. You'll set up your company next." : "Enter your email and we'll send you a reset link.";

  return (
    <Panel title={title} sub={sub}>
      <form onSubmit={submit}>
        {error && <Notice tone="error">{error}</Notice>}
        {info && <Notice tone="info">{info}</Notice>}
        {mode === "up" && (
          <div className="row gap10">
            <div className="grow">
              <Field label="First name">
                <input className="input" required autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} />
              </Field>
            </div>
            <div className="grow">
              <Field label="Last name">
                <input className="input" autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} />
              </Field>
            </div>
          </div>
        )}
        <Field label="Email">
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        {mode !== "forgot" && (
          <Field label="Password">
            <input
              className="input"
              type="password"
              required
              minLength={mode === "up" ? 8 : undefined}
              autoComplete={mode === "up" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        )}
        {mode === "in" && (
          <div style={{ textAlign: "right", marginTop: -4, marginBottom: 12 }}>
            <button type="button" className="small" style={{ color: "var(--link)" }} onClick={() => (setMode("forgot"), setError(""))}>
              Forgot password?
            </button>
          </div>
        )}
        <button className="btn btn-navy btn-lg btn-block" disabled={busy}>
          {busy ? "Please wait…" : mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}
        </button>
      </form>
      <div className="small muted" style={{ textAlign: "center", marginTop: 16 }}>
        {mode === "in" ? (
          <>
            New to {BRAND}?{" "}
            <button className="bold" style={{ color: "var(--link)" }} onClick={() => (setMode("up"), setError(""), setInfo(""))}>
              Create an account
            </button>
          </>
        ) : (
          <button className="bold" style={{ color: "var(--link)" }} onClick={() => (setMode("in"), setError(""))}>
            Back to sign in
          </button>
        )}
      </div>
      <div style={{ borderTop: "1px solid var(--divider)", marginTop: 18, paddingTop: 14, textAlign: "center" }}>
        <button
          className="small"
          style={{ color: "#4b5563" }}
          onClick={() => {
            setDemoMode(true);
            location.reload();
          }}
        >
          <MI name="play_circle" outlined size={15} style={{ verticalAlign: -3, marginRight: 4 }} />
          Explore the demo with sample data instead
        </button>
      </div>
    </Panel>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Panel title="Choose a new password">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const { error: err } = await sb().auth.updateUser({ password });
          setBusy(false);
          if (err) setError(err.message);
          else onDone();
        }}
      >
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="New password">
          <input className="input" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <button className="btn btn-navy btn-lg btn-block" disabled={busy}>
          {busy ? "Saving…" : "Save password"}
        </button>
      </form>
    </Panel>
  );
}

// ───────────────────────────── company setup ─────────────────────────────

type Source = "local" | "sample" | "blank";

function counts(d: DB) {
  const parts: [number, string][] = [
    [d.contacts.length, "contacts"],
    [d.estimates.length, "estimates"],
    [d.jobs.length, "jobs"],
    [d.invoices.length, "invoices"],
    [d.expenses.length, "expenses"],
  ];
  return parts
    .filter(([n]) => n > 0)
    .map(([n, l]) => `${n} ${l}`)
    .join(", ");
}

function CompanySetup({ user, onDone }: { user: AppUser; onDone: () => void }) {
  const local = useMemo(() => readLocalData(), []);
  const [name, setName] = useState(local?.company.name ?? "");
  const [source, setSource] = useState<Source>("blank");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const companyId = useRef<string | null>(null);

  const options: { k: Source; title: string; desc: string; show: boolean }[] = [
    { k: "blank", title: "Start fresh", desc: "The painting price book, settings and message templates, with no customers or jobs yet.", show: true },
    { k: "local", title: "Bring over the data in this browser", desc: local ? `Everything from demo mode here: ${counts(local) || "settings only"}, plus photos and files.` : "", show: !!local },
    { k: "sample", title: "Start with sample data", desc: "Made-up customers, estimates, jobs and invoices to try things out. You can't remove them all at once later.", show: true },
  ];

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (!companyId.current) {
        setProgress("Creating your company…");
        const { data, error: err } = await sb().rpc("create_company", { company_name: name.trim() });
        if (err) throw err;
        companyId.current = data as string;
      }
      const d = source === "local" && local ? structuredClone(local) : source === "sample" ? makeSeed() : blankCompany(name.trim(), user);
      const oldName = d.company.name;
      d.company.name = name.trim();
      d.user = user;
      if (oldName && oldName !== d.company.name) d.settings.pdfFooter = d.settings.pdfFooter.split(oldName).join(d.company.name);
      await uploadCompany(companyId.current, d, setProgress);
      try {
        localStorage.setItem(LAST_COMPANY, companyId.current);
      } catch {
        /* ignore */
      }
      onDone();
    } catch (err) {
      setError(`${errText(err)}. Your company was created; press the button again to finish setting it up.`);
      setBusy(false);
    }
  };

  return (
    <Panel title="Set up your company" sub={`Signed in as ${user.email}. This is the business your estimates, jobs and invoices belong to.`} width={480}>
      <form onSubmit={create}>
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="Company name">
          <input className="input" required autoFocus placeholder="e.g. Acres Painting" value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
        </Field>
        <div className="small bold" style={{ margin: "4px 0 8px", color: "#3b3f45" }}>
          What should it start with?
        </div>
        {options
          .filter((o) => o.show)
          .map((o) => (
            <button
              type="button"
              key={o.k}
              disabled={busy}
              onClick={() => setSource(o.k)}
              className="row gap12"
              style={{ width: "100%", textAlign: "left", alignItems: "flex-start", border: `1.5px solid ${source === o.k ? "var(--navy)" : "var(--border)"}`, background: source === o.k ? "#f5f7fb" : "#fff", borderRadius: 8, padding: "11px 12px", marginBottom: 8 }}
            >
              <MI name={source === o.k ? "radio_button_checked" : "radio_button_unchecked"} size={20} style={{ color: source === o.k ? "var(--navy)" : "#9aa0a8", marginTop: 1 }} />
              <span>
                <div className="bold" style={{ fontSize: 14 }}>
                  {o.title}
                </div>
                <div className="small muted" style={{ marginTop: 2, lineHeight: 1.4 }}>
                  {o.desc}
                </div>
              </span>
            </button>
          ))}
        <button className="btn btn-navy btn-lg btn-block" style={{ marginTop: 8 }} disabled={busy || !name.trim()}>
          {busy ? progress || "Working…" : "Create company"}
        </button>
      </form>
      <div style={{ textAlign: "center", marginTop: 14 }}>
        <button className="small muted" onClick={() => void sb().auth.signOut()} disabled={busy}>
          Sign out
        </button>
      </div>
    </Panel>
  );
}

// ───────────────────────────── in-app pieces ─────────────────────────────

function DemoPill() {
  return (
    <div
      className="row gap10"
      style={{ position: "fixed", left: "50%", bottom: 14, transform: "translateX(-50%)", zIndex: 900, background: "#1f2329", color: "#fff", borderRadius: 999, padding: "6px 6px 6px 14px", fontSize: 12.5, boxShadow: "0 4px 14px rgba(0,0,0,.18)" }}
    >
      <span>Demo mode · data stays in this browser</span>
      <button
        className="btn btn-sm"
        style={{ background: "#fff", color: "#1f2329", height: 26, borderRadius: 999 }}
        onClick={() => {
          setDemoMode(false);
          location.reload();
        }}
      >
        Sign in
      </button>
    </div>
  );
}

/** Small "Saved / Saving… / Not saved" indicator for the top bar (cloud mode only). */
export function SaveStatus() {
  const s = useSyncStatus();
  if (!isCloud()) return null;
  const look = {
    saved: { icon: "cloud_done", text: "Saved", color: "#6b7280" },
    saving: { icon: "sync", text: "Saving…", color: "#6b7280" },
    error: { icon: "cloud_off", text: "Not saved, retrying", color: "#d23b2f" },
  }[s];
  return (
    <span className="row gap4" title={s === "error" ? "Can't reach the server. Your changes are kept and will be saved when the connection is back." : "All changes are saved to the cloud"} style={{ color: look.color, fontSize: 12, marginRight: 4, whiteSpace: "nowrap" }}>
      <MI name={look.icon} outlined size={17} />
      {look.text}
    </span>
  );
}

/** Signs out of cloud mode (saving anything still queued first), or leaves demo mode. */
export async function signOutEverywhere() {
  if (isCloud()) {
    await flushNow();
    closeCompany();
    await sb().auth.signOut();
  } else if (cloudConfigured) {
    setDemoMode(false);
  }
  location.href = "/";
}
