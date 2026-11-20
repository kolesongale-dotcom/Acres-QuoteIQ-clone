# Connecting Acres IQ to Supabase

Without these steps the app runs in **demo mode**: everything stays in the
browser, as before. With them, you sign in, your data lives in the cloud, and
the same account works on any computer or phone.

## 1. Create the project (about 5 minutes)

1. Sign up at [supabase.com](https://supabase.com) and click **New project**.
2. Name it (e.g. `acres-iq`), choose a database password (keep it in your
   password manager), and pick the region closest to you (e.g. East US).

## 2. Create the tables

1. In the project, open **SQL Editor** → **New query**.
2. Paste everything from
   [`migrations/20261120000000_phase1_foundation.sql`](migrations/20261120000000_phase1_foundation.sql)
   and click **Run**. It should finish with "Success. No rows returned".

## 3. Point sign-up emails back at the app

**Authentication → URL Configuration**: set **Site URL** to
`http://localhost:5180` (change it to the real web address once the app is
hosted).

## 4. Give the app the project's address and public key

1. Open **Project Settings → API Keys** (or **Settings → API** on older
   dashboards).
2. Copy the **Project URL** and the **anon / public** key. If you see both
   "Publishable" and "Legacy" keys, use the legacy **anon** key.
3. In the project folder, copy `.env.example` to `.env.local` and paste the
   two values after the `=` signs. `.env.local` is never committed to git.
4. Restart the dev server (`npm run dev`).

The anon key is meant to be public. What each person can see is enforced by
the database's row-level security, not by keeping this key secret. Never put
the **service_role / secret** key in the app.

## 5. First sign-in

Open the app → **Create an account** → confirm the email → sign in →
**Set up your company**. You can start fresh, start with sample data, or bring
over the data saved in this browser's demo mode (including photos and files).

## Good to know

- Supabase's built-in email sender only sends a few emails per hour. That's
  fine for testing; Phase 2 switches to a proper email service.
- Free projects pause after about a week without use. Restore them from the
  dashboard; nothing is lost.
- "Explore the demo" on the sign-in screen still opens demo mode with sample
  data, which is useful for showing the app to someone.
