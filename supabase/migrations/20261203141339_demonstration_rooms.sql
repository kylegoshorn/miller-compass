-- The public rehearsal never creates a teacher, a student or a production session.
create schema compass_demo;
revoke all on schema compass_demo from public,anon,authenticated,service_role;
create table compass_demo.rooms(
 code text primary key check(code ~ '^[0-9]{6}$'), revision integer not null default 0,
 expires timestamptz not null default clock_timestamp()+interval '45 minutes',
 state jsonb not null check(octet_length(state::text)<90000)
);
create index demo_rooms_expiry on compass_demo.rooms(expires);
alter table compass_demo.rooms enable row level security;
create table compass.gateway_keys(digest text primary key check(digest ~ '^[a-f0-9]{64}$'));
alter table compass.gateway_keys enable row level security;
revoke all on compass_demo.rooms, compass.gateway_keys from public,anon,authenticated,service_role;

create function compass_demo.room(p jsonb) returns jsonb language plpgsql security definer
set search_path=pg_catalog,compass_demo,pg_temp as $$
declare r rooms; keycode text:=p->>'code'; action text:=p->>'method'; new_code text; stamp timestamptz;
begin
 if action='create' then
  -- Serialize only admission, so parallel opens cannot exceed the global cap.
  perform pg_advisory_xact_lock(685627410);
  delete from rooms where expires<=clock_timestamp();
  if (select count(*) from rooms)>=80 then raise exception 'The faculty demo is full. Try the simulated classroom.'; end if;
  loop
   new_code:=lpad(((('x'||substr(replace(gen_random_uuid()::text,'-',''),1,7))::bit(28)::int % 1000000))::text,6,'0');
   insert into rooms(code,state) values(new_code,p->'state') on conflict do nothing returning * into r;
   exit when found;
  end loop;
 elsif action='read' then select * into r from rooms where code=keycode and expires>clock_timestamp();
 else
  select * into r from rooms where code=keycode and expires>clock_timestamp() for update;
  if not found then raise exception 'This demonstration has expired.'; end if;
  if r.revision<>(p->>'revision')::int then return jsonb_build_object('conflict',true); end if;
  stamp:=clock_timestamp();
  if action='answer' and (r.state->>'phase'<>'question' or (r.state->>'deadline')::bigint<=extract(epoch from stamp)*1000) then raise exception 'This question has closed.'; end if;
  if action='reset' then delete from rooms where code=keycode; return jsonb_build_object('reset',true); end if;
  if action not in ('save','answer') then raise exception 'Unavailable demonstration action.'; end if;
  update rooms set state=p->'state',revision=revision+1 where code=keycode returning * into r;
 end if;
 if r.code is null then raise exception 'This demonstration has expired.'; end if;
 return to_jsonb(r)||jsonb_build_object('now',floor(extract(epoch from clock_timestamp())*1000)::bigint);
end $$;
revoke all on function compass_demo.room(jsonb) from public,anon,authenticated,service_role;
grant usage on schema compass_demo to service_role;
grant execute on function compass_demo.room(jsonb) to service_role;
create function public.mc_demo(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass_demo.room(p)$$;
revoke all on function public.mc_demo(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.mc_demo(jsonb) to service_role;

-- A server capability scoped to four specific routines replaces a project-wide service key.
create function compass.gateway(p jsonb) returns jsonb language plpgsql security definer
set search_path=pg_catalog,compass,pg_temp as $$
declare secret text:=current_setting('request.headers',true)::jsonb->>'x-compass-gateway';
begin
 if secret is null or length(secret)<>64 or not exists(select from gateway_keys k where k.digest=encode(sha256(convert_to(secret,'UTF8')),'hex')) then
  raise insufficient_privilege using message='Server credentials required.';
 end if;
 case p->>'operation'
 when 'mc_demo' then return compass_demo.room(p->'data');
 when 'mc_limit' then return to_jsonb(compass.rate_limit(p->'data'));
 when 'mc_guest' then return compass.guest(p->'data');
 when 'mc_screen' then return compass.screen(p->'data');
 else raise insufficient_privilege using message='Operation unavailable.';
 end case;
end $$;
create function public.mc_gateway(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.gateway(p)$$;
revoke all on function public.mc_gateway(jsonb),compass.gateway(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.mc_gateway(jsonb),compass.gateway(jsonb) to anon;
