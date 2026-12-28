-- Acres IQ · Phase 1: companies, logins, company data, file storage.
--
-- Every row belongs to a company. Row-level security lets a signed-in user
-- read and write only the companies they are a member of, so one painting
-- company can never see another's customers.
--
-- Records (contacts, jobs, estimates, …) are stored as JSON documents that
-- match src/lib/types.ts, one table per kind of record. A few fields are
-- copied into real columns (number, contact, job) for lookups and to stop
-- two estimates/invoices/jobs from getting the same number.

-- ───────────────────────── companies & logins ─────────────────────────

create table public.companies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  profile     jsonb not null default '{}'::jsonb,   -- address, phone, email, logo…
  plan        jsonb not null default '{"name":"Essentials","trial":true,"renews":""}'::jsonb,
  settings    jsonb not null default '{}'::jsonb,   -- terms, footer, templates, hours…
  setup       jsonb not null default '{}'::jsonb,   -- setup checklist flags
  lists       jsonb not null default '{}'::jsonb,   -- lead sources, expense types, categories
  counters    jsonb not null default '{"job":100,"estimate":100,"invoice":100}'::jsonb,
  created_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.memberships (
  company_id      uuid not null references public.companies(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  role            text not null default 'Owner' check (role in ('Owner', 'Admin', 'Office', 'Field Crew')),
  team_member_id  text,                               -- the team member this login belongs to
  created_at      timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

-- True when the signed-in user belongs to the company. SECURITY DEFINER so
-- policies can call it without recursing into the memberships policies.
create function public.is_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships where company_id = c and user_id = auth.uid());
$$;

-- Storage paths look like "<company id>/<file id>".
create function public.is_member_path(object_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memberships
    where company_id::text = split_part(object_name, '/', 1) and user_id = auth.uid()
  );
$$;

-- Creates a company with the signed-in user as its owner.
create function public.create_company(company_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
begin
  if auth.uid() is null then
    raise exception 'You need to be signed in to create a company';
  end if;
  if coalesce(trim(company_name), '') = '' then
    raise exception 'Company name is required';
  end if;
  insert into public.companies (name, created_by) values (trim(company_name), auth.uid()) returning id into cid;
  insert into public.memberships (company_id, user_id, role) values (cid, auth.uid(), 'Owner');
  return cid;
end $$;

revoke all on function public.create_company(text) from public, anon;
grant execute on function public.create_company(text) to authenticated;

-- Keeps updated_at current and never lets a document counter go backwards
-- (two devices saving at once could otherwise hand out the same number).
create function public.companies_before_update() returns trigger
language plpgsql as $$
declare
  k text;
begin
  new.updated_at := now();
  for k in select jsonb_object_keys(old.counters) loop
    if coalesce((new.counters ->> k)::int, 0) < (old.counters ->> k)::int then
      new.counters := jsonb_set(new.counters, array[k], old.counters -> k);
    end if;
  end loop;
  return new;
end $$;

create trigger companies_before_update before update on public.companies
  for each row execute function public.companies_before_update();

alter table public.companies enable row level security;
alter table public.memberships enable row level security;

create policy "members read their companies" on public.companies
  for select to authenticated using (public.is_member(id));
create policy "members update their companies" on public.companies
  for update to authenticated using (public.is_member(id)) with check (public.is_member(id));

create policy "see memberships of your companies" on public.memberships
  for select to authenticated using (user_id = auth.uid() or public.is_member(company_id));

-- ───────────────────────────── records ─────────────────────────────

create function public.touch_record() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  new.created_at := old.created_at;
  return new;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'contacts', 'services', 'packages', 'jobs', 'estimates', 'invoices',
    'expenses', 'events', 'notifications', 'team_members', 'crews'
  ] loop
    execute format($f$
      create table public.%1$I (
        company_id  uuid not null references public.companies(id) on delete cascade,
        id          text not null,
        data        jsonb not null,
        created_at  timestamptz not null default now(),
        updated_at  timestamptz not null default now(),
        updated_by  uuid default auth.uid(),
        primary key (company_id, id)
      );
      create index %1$s_order_idx on public.%1$I (company_id, created_at);
      alter table public.%1$I enable row level security;
      create policy "members read" on public.%1$I for select to authenticated using (public.is_member(company_id));
      create policy "members add" on public.%1$I for insert to authenticated with check (public.is_member(company_id));
      create policy "members change" on public.%1$I for update to authenticated using (public.is_member(company_id)) with check (public.is_member(company_id));
      create policy "members remove" on public.%1$I for delete to authenticated using (public.is_member(company_id));
      create trigger %1$s_touch before update on public.%1$I for each row execute function public.touch_record();
    $f$, t);
  end loop;
end $$;

-- Lookup columns copied out of the JSON.
alter table public.jobs      add column number int  generated always as ((data ->> 'number')::int) stored,
                             add column contact_id text generated always as (data ->> 'contactId') stored;
alter table public.estimates add column number int  generated always as ((data ->> 'number')::int) stored,
                             add column contact_id text generated always as (data ->> 'contactId') stored,
                             add column job_id text generated always as (data ->> 'jobId') stored;
alter table public.invoices  add column number int  generated always as ((data ->> 'number')::int) stored,
                             add column contact_id text generated always as (data ->> 'contactId') stored,
                             add column job_id text generated always as (data ->> 'jobId') stored;

create unique index jobs_number_key      on public.jobs (company_id, number);
create unique index estimates_number_key on public.estimates (company_id, number);
create unique index invoices_number_key  on public.invoices (company_id, number);
create index estimates_contact_idx on public.estimates (company_id, contact_id);
create index invoices_contact_idx  on public.invoices (company_id, contact_id);
create index jobs_contact_idx      on public.jobs (company_id, contact_id);

-- If a job/estimate/invoice arrives with a number another record already
-- has (two people created one at the same moment), give it the next free
-- number instead, and move the company's counter past it.
create function public.claim_free_number() returns trigger
language plpgsql as $$
declare
  wanted int := (new.data ->> 'number')::int;
  taken  boolean;
  kind   text := case tg_table_name when 'jobs' then 'job' when 'estimates' then 'estimate' else 'invoice' end;
begin
  if wanted is null then
    return new;
  end if;
  execute format('select exists (select 1 from public.%I where company_id = $1 and number = $2 and id <> $3)', tg_table_name)
    into taken using new.company_id, wanted, new.id;
  if taken then
    execute format('select coalesce(max(number), 0) + 1 from public.%I where company_id = $1', tg_table_name)
      into wanted using new.company_id;
    new.data := jsonb_set(new.data, '{number}', to_jsonb(wanted));
  end if;
  update public.companies
     set counters = jsonb_set(counters, array[kind], to_jsonb(greatest(coalesce((counters ->> kind)::int, 0), wanted + 1)))
   where id = new.company_id
     and coalesce((counters ->> kind)::int, 0) <= wanted;
  return new;
end $$;

create trigger jobs_free_number      before insert or update of data on public.jobs      for each row execute function public.claim_free_number();
create trigger estimates_free_number before insert or update of data on public.estimates for each row execute function public.claim_free_number();
create trigger invoices_free_number  before insert or update of data on public.invoices  for each row execute function public.claim_free_number();

-- ─────────────────────────── API access ───────────────────────────
-- Newer projects don't open new tables to the API automatically, so grant
-- exactly what signed-in users need. Row-level security still decides which
-- rows they reach; signed-out visitors (anon) get nothing.

grant usage on schema public to authenticated;
grant select, update on public.companies to authenticated;
grant select on public.memberships to authenticated;
grant select, insert, update, delete on
  public.contacts, public.services, public.packages, public.jobs, public.estimates,
  public.invoices, public.expenses, public.events, public.notifications,
  public.team_members, public.crews
  to authenticated;
revoke all on function public.is_member(uuid), public.is_member_path(text) from public, anon;
grant execute on function public.is_member(uuid), public.is_member_path(text) to authenticated;

-- ─────────────────────────── live updates ───────────────────────────

alter publication supabase_realtime add table
  public.companies, public.contacts, public.services, public.packages, public.jobs,
  public.estimates, public.invoices, public.expenses, public.events,
  public.notifications, public.team_members, public.crews;

-- ─────────────────────────── file storage ───────────────────────────

insert into storage.buckets (id, name, public)
values ('files', 'files', false)
on conflict (id) do nothing;

create policy "members read files" on storage.objects
  for select to authenticated using (bucket_id = 'files' and public.is_member_path(name));
create policy "members add files" on storage.objects
  for insert to authenticated with check (bucket_id = 'files' and public.is_member_path(name));
create policy "members change files" on storage.objects
  for update to authenticated using (bucket_id = 'files' and public.is_member_path(name));
create policy "members remove files" on storage.objects
  for delete to authenticated using (bucket_id = 'files' and public.is_member_path(name));
