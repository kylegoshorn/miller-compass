-- A verified OAuth identity and a password identity share one auth.users UUID.
alter table compass.teachers add column profile_complete boolean not null default true;
alter table compass.teachers add constraint approved_profile_complete check (status <> 'approved' or profile_complete);
create or replace function compass.create_profile() returns trigger language plpgsql security definer
set search_path=pg_catalog,compass,pg_temp as $$
declare m jsonb:=coalesce(new.raw_user_meta_data,'{}'); full_name text:=trim(coalesce(m->>'full_name',m->>'name',''));
 given text; family text; department_name text:=nullif(trim(m->>'department'),'');
begin
 given:=coalesce(nullif(trim(m->>'first_name'),''),nullif(trim(m->>'given_name'),''),nullif(split_part(full_name,' ',1),''));
 family:=coalesce(nullif(trim(m->>'last_name'),''),nullif(trim(m->>'family_name'),''),nullif(trim(substr(full_name,length(split_part(full_name,' ',1))+1)),''));
 insert into teachers(id,email,first_name,last_name,department,grades,profile_complete)
 values(new.id,lower(new.email),left(coalesce(given,'Teacher'),60),left(coalesce(family,'—'),60),
 left(coalesce(department_name,'Unspecified'),100),left(coalesce(m->>'grades',''),80),given is not null and family is not null and department_name is not null);
 return new;
end $$;

create function compass.complete_profile(p jsonb) returns boolean language plpgsql security definer
set search_path=pg_catalog,compass,pg_temp as $$
begin
 update teachers t set first_name=trim(p->>'first_name'),last_name=trim(p->>'last_name'),department=trim(p->>'department'),
 grades=left(coalesce(p->>'grades',''),80),profile_complete=true
 from auth.users u where t.id=auth.uid() and u.id=t.id and u.email_confirmed_at is not null
 and t.email=lower(u.email) and not t.profile_complete and t.status='pending';
 if not found then raise exception 'Verified pending teacher profile required.'; end if;
 return true;
end $$;
create function public.mc_profile(p jsonb) returns boolean language sql security invoker set search_path='' as $$ select compass.complete_profile(p) $$;
revoke all on function public.mc_profile(jsonb),compass.complete_profile(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.mc_profile(jsonb),compass.complete_profile(jsonb) to authenticated;
