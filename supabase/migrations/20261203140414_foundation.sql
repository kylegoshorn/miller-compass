create schema compass;
revoke all on schema compass from public, anon, authenticated;
-- Limit existing and future routines explicitly, independent of Supabase's public defaults.
alter default privileges in schema compass revoke execute on functions from public;

create table compass.domains(domain text primary key check (domain = lower(domain)));
create table compass.invites(email text primary key check(email = lower(email)), created_at timestamptz not null default now());
create table compass.teachers(
  id uuid primary key references auth.users(id) on delete restrict, email text not null unique,
  first_name text not null check(length(first_name) between 1 and 60),
  last_name text not null check(length(last_name) between 1 and 60),
  department text not null check(length(department) between 1 and 100), grades text not null default '',
  status text not null default 'pending' check(status in ('pending','approved','disabled')),
  is_admin boolean not null default false, lower_bound int not null default 70, upper_bound int not null default 85,
  check(0 <= lower_bound and lower_bound < upper_bound and upper_bound <= 100)
);
create table compass.audit(id bigint generated always as identity primary key, actor uuid, action text not null, target uuid, at timestamptz not null default now());
create table compass.years(id uuid primary key default gen_random_uuid(), owner uuid not null references compass.teachers,
 name text not null check(length(btrim(name)) between 1 and 80), archived boolean not null default false, unique(owner,name), unique(id,owner));
create table compass.classes(id uuid primary key default gen_random_uuid(), owner uuid not null references compass.teachers,
 year_id uuid not null, name text not null check(length(btrim(name)) between 1 and 100), subject text not null default '', grades text not null default '',
 expected int check(expected between 1 and 500), position int not null default 0, archived boolean not null default false,
 unique(id,owner), foreign key(year_id,owner) references compass.years(id,owner));
create table compass.students(id uuid primary key default gen_random_uuid(), class_id uuid not null references compass.classes,
 first_name text not null check(length(btrim(first_name)) between 1 and 48), initial text not null check(char_length(initial)=1), archived boolean not null default false, unique(id,class_id));
create index students_class_name on compass.students(class_id,lower(first_name));
create table compass.assessments(id uuid primary key default gen_random_uuid(), owner uuid not null references compass.teachers, draft jsonb not null,
 updated_at timestamptz not null default now(), unique(id,owner));
create index assessments_owner on compass.assessments(owner,updated_at desc);
create table compass.versions(id uuid primary key default gen_random_uuid(), assessment_id uuid not null, owner uuid not null, revision int not null,
 content jsonb not null, created_at timestamptz not null default now(), unique(assessment_id, revision), unique(id,owner),
 foreign key(assessment_id,owner) references compass.assessments(id,owner));
create table compass.sessions(id uuid primary key default gen_random_uuid(), owner uuid not null references compass.teachers,
 class_id uuid not null, version_id uuid not null, code text not null check(code ~ '^[0-9]{6}$'), signal uuid not null default gen_random_uuid(),
 teacher_signal uuid not null default gen_random_uuid(), projector uuid not null default gen_random_uuid(),
 started timestamptz not null default now(), expires timestamptz not null default now()+interval '4 hours', ended timestamptz,
 locked boolean not null default false, show_action boolean not null default false, last_index int not null default -1, unique(id,class_id),
 foreign key(class_id,owner) references compass.classes(id,owner), foreign key(version_id,owner) references compass.versions(id,owner));
create unique index sessions_code_open on compass.sessions(code) where ended is null;
create unique index sessions_class_open on compass.sessions(class_id) where ended is null;
create index sessions_owner on compass.sessions(owner,started desc);
create index sessions_version on compass.sessions(version_id);
create table compass.seats(id uuid primary key default gen_random_uuid(), session_id uuid not null, class_id uuid not null,
 student_id uuid, first_name text not null check(length(btrim(first_name)) between 1 and 48), initial text not null check(char_length(initial)=1),
 token_hash text unique check(token_hash ~ '^[a-f0-9]{64}$'), state text not null check(state in ('pending','joined','absent','removed','present')),
 last_seen timestamptz not null default now(), duplicate boolean not null default false,
 foreign key(session_id,class_id) references compass.sessions(id,class_id), foreign key(student_id,class_id) references compass.students(id,class_id),
 unique(session_id, student_id), unique(id,session_id));
create index seats_session_state on compass.seats(session_id,state);
create table compass.attempts(id uuid primary key default gen_random_uuid(), session_id uuid not null references compass.sessions,
 ordinal int not null, question_index int not null, starts timestamptz not null default clock_timestamp(), deadline timestamptz not null,
 pause_ms int, closed timestamptz, released boolean not null default false, skipped boolean not null default false,
 action_override text check(action_override in ('Reteach','Quick Check','Move On')), unique(session_id,ordinal), unique(id,session_id));
create table compass.opportunities(attempt_id uuid not null references compass.attempts, student_id uuid not null references compass.students,
 status text not null check(status in ('present','absent','unknown')), primary key(attempt_id,student_id));
create table compass.responses(attempt_id uuid not null, student_id uuid not null, choices int[] not null, correct boolean not null,
 at timestamptz not null default clock_timestamp(), primary key(attempt_id,student_id),
 foreign key(attempt_id,student_id) references compass.opportunities(attempt_id,student_id));
create index responses_student on compass.responses(student_id,attempt_id);
create table compass.rate_buckets(bucket text not null, window_start timestamptz not null, hits int not null, primary key(bucket,window_start));
create index rate_bucket_expiry on compass.rate_buckets(window_start);

do $guard$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='compass' loop
   execute format('alter table compass.%I enable row level security',t);
 end loop;
end $guard$;

create function compass.approved(who uuid) returns boolean language sql stable security definer set search_path=pg_catalog,compass,pg_temp as $$
 select exists(select 1 from teachers t join auth.users u on u.id=t.id and lower(u.email)=t.email
               where t.id=who and u.email_confirmed_at is not null and t.status='approved');
$$;
create function compass.owned(who uuid) returns boolean language sql stable security definer set search_path=pg_catalog,compass,pg_temp as $$
 select who=auth.uid() and compass.approved(auth.uid());
$$;
create policy my_years on compass.years for select to authenticated using(compass.owned(owner));
create policy my_classes on compass.classes for select to authenticated using(compass.owned(owner));
create policy my_assessments on compass.assessments for select to authenticated using(compass.owned(owner));
create policy my_versions on compass.versions for select to authenticated using(compass.owned(owner));
create policy my_sessions on compass.sessions for select to authenticated using(compass.owned(owner));
-- Operational RPCs also check the actor. There are no client table privileges.
create function compass.admit() returns trigger language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
begin
 if not exists(select 1 from invites where email=lower(new.email)) or not exists(select 1 from domains where domain=split_part(lower(new.email),'@',2)) then
   raise exception 'Registration requires a staff invitation.';
 end if;
 if tg_op='UPDATE' and lower(new.email) is distinct from lower(old.email) then raise exception 'An administrator must review staff email changes.'; end if;
 return new;
end $$;
create trigger mc_invitation before insert or update of email on auth.users for each row execute function compass.admit();
create function compass.create_profile() returns trigger language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
begin
 insert into teachers(id,email,first_name,last_name,department,grades) values(new.id,lower(new.email),
   trim(new.raw_user_meta_data->>'first_name'),trim(new.raw_user_meta_data->>'last_name'),trim(new.raw_user_meta_data->>'department'),left(coalesce(new.raw_user_meta_data->>'grades',''),80));
 return new;
end $$;
create trigger mc_profile after insert on auth.users for each row execute function compass.create_profile();

create function compass.rate_limit(p jsonb) returns boolean language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
declare n int; w timestamptz := date_trunc('minute',clock_timestamp());
begin
 insert into rate_buckets values(p->>'bucket',w,1) on conflict(bucket,window_start) do update set hits=rate_buckets.hits+1 returning hits into n;
 if random()<0.01 then delete from rate_buckets where window_start < w - interval '5 minutes'; end if;
 return n <= (p->>'limit')::int;
end $$;
create function public.mc_limit(p jsonb) returns boolean language sql security invoker set search_path='' as $$select compass.rate_limit(p)$$;
revoke all on function public.mc_limit(jsonb) from public,anon,authenticated;
grant usage on schema compass to service_role,authenticated;
grant execute on function compass.rate_limit(jsonb), public.mc_limit(jsonb) to service_role;
revoke all on all tables in schema compass from public,anon,authenticated,service_role;
revoke execute on function compass.admit(),compass.create_profile(),compass.approved(uuid),compass.owned(uuid),compass.rate_limit(jsonb) from public,anon,authenticated;
grant execute on function compass.owned(uuid) to authenticated;
