create table compass.plcs(id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 100),
 owner uuid not null references compass.teachers, invite uuid not null unique default gen_random_uuid(), created_at timestamptz not null default now());
create table compass.plc_members(plc_id uuid not null references compass.plcs, teacher_id uuid not null references compass.teachers,
 role text not null check(role in ('owner','editor','member')), primary key(plc_id,teacher_id));
create index plc_members_by_teacher on compass.plc_members(teacher_id);
create table compass.shares(id uuid primary key default gen_random_uuid(), publisher uuid not null references compass.teachers, version_id uuid not null,
 plc_id uuid references compass.plcs, created_at timestamptz not null default now(),
 foreign key(version_id,publisher) references compass.versions(id,owner));
create unique index share_school_once on compass.shares(version_id) where plc_id is null;
create unique index share_plc_once on compass.shares(version_id,plc_id) where plc_id is not null;
create index shares_scope on compass.shares(plc_id,created_at desc);
create table compass.copies(assessment_id uuid primary key references compass.assessments, source_share uuid not null references compass.shares);
create table compass.minutes(id uuid primary key default gen_random_uuid(),plc_id uuid not null references compass.plcs, writer uuid not null references compass.teachers,
 content jsonb not null check(octet_length(content::text)<20000),created_at timestamptz not null default now());
create index plc_minutes_scope on compass.minutes(plc_id,created_at desc);
alter table compass.plcs enable row level security;
alter table compass.plc_members enable row level security;
alter table compass.shares enable row level security;
alter table compass.copies enable row level security;
alter table compass.minutes enable row level security;

-- A collaboration copy is assembled only from approved curricular fields.
create function compass.shared_content(d jsonb) returns jsonb language sql immutable set search_path=pg_catalog,compass,pg_temp as $$
 select jsonb_build_object('title',left(d->>'title',126)||' (copy)','notes','','lesson',coalesce(d->>'lesson',''),'standard',coalesce(d->>'standard',''),'objective',coalesce(d->>'objective',''),'unit',coalesce(d->>'unit',''),'subject',coalesce(d->>'subject',''),'grade',coalesce(d->>'grade',''),'tags',coalesce(d->>'tags',''),
 'lower',d->'lower','upper',d->'upper','seconds',coalesce(d->'seconds','30'::jsonb),'questions',(select jsonb_agg(jsonb_build_object('prompt',q->>'prompt','seconds',q->'seconds','kind',q->>'kind','explanation',coalesce(q->>'explanation',''),'correct',q->'correct','shuffle',coalesce(q->'shuffle','false'::jsonb),'options',(select jsonb_agg(jsonb_build_object('text',opt->>'text','misconception',coalesce(opt->>'misconception','')) order by j) from jsonb_array_elements(q->'options') with ordinality o(opt,j))) order by i) from jsonb_array_elements(d->'questions') with ordinality a(q,i)));
$$;
revoke execute on function compass.shared_content(jsonb) from public,anon,authenticated,service_role;
create function compass.plc(p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
declare me uuid:=auth.uid(); op text:=p->>'op'; gid uuid:=nullif(p->>'group','')::uuid; g plcs; membership text; share shares; v versions; copied uuid; newrole text; note jsonb;
begin
 if not compass.approved(me) then raise exception 'Approved teacher required.';end if;
 if op='groups' then return coalesce((select jsonb_agg(jsonb_build_object('id',g1.id,'name',g1.name,'role',m.role) order by g1.name) from plcs g1 join plc_members m on m.plc_id=g1.id where m.teacher_id=me),'[]'::jsonb);end if;
 if op='create' then
  insert into plcs(name,owner) values(trim(p->>'name'),me) returning * into g;
  insert into plc_members values(g.id,me,'owner');return jsonb_build_object('id',g.id);
 elsif op='join' then
  select * into strict g from plcs where invite=(p->>'code')::uuid for share;
  insert into plc_members values(g.id,me,'member') on conflict do nothing;return jsonb_build_object('id',g.id);
 end if;
 if gid is not null then
  select * into strict g from plcs where id=gid for share;
  select role into membership from plc_members where plc_id=gid and teacher_id=me;
  if membership is null then raise exception 'PLC membership required.';end if;
 end if;
 if op='list' then
  return jsonb_build_object('shares',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'title',v0.content->>'title','lesson',v0.content->>'lesson','unit',v0.content->>'unit','subject',v0.content->>'subject','grade',v0.content->>'grade','standard',v0.content->>'standard','revision',v0.revision,'count',jsonb_array_length(v0.content->'questions')) order by h.created_at desc)
   from shares h join versions v0 on v0.id=h.version_id where h.plc_id is not distinct from gid),'[]'::jsonb),
   'invite',case when membership='owner' then g.invite end,
   'members',case when gid is not null then (select jsonb_agg(jsonb_build_object('id',m.teacher_id,'name',t.first_name||' '||t.last_name,'role',m.role) order by t.last_name) from plc_members m join teachers t on m.teacher_id=t.id where m.plc_id=gid) else '[]'::jsonb end,
   'notes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'at',created_at,'content',content) order by created_at desc) from minutes where plc_id=gid),'[]'::jsonb));
 elsif op='share' then
  if gid is not null and membership not in ('owner','editor') then raise exception 'PLC editor access required.';end if;
  select * into strict v from versions where owner=me and id=(p->>'version')::uuid;
  insert into shares(publisher,version_id,plc_id) values(me,v.id,gid) on conflict do nothing; return 'true';
 elsif op='copy' then
  select * into strict share from shares where id=(p->>'id')::uuid and plc_id is not distinct from gid;
  select * into strict v from versions where id=share.version_id;
  insert into assessments(owner,draft) values(me,compass.shared_content(v.content)) returning id into copied;
  insert into copies values(copied,share.id);return jsonb_build_object('id',copied);
 elsif gid is null then raise exception 'Choose a PLC.';
 elsif op='minutes' then
  if membership not in ('owner','editor') then raise exception 'PLC editor access required.';end if;
  note:=p->'content';
  if length(trim(coalesce(note->>'objective','')))=0 then raise exception 'Enter a learning objective.';end if;
  insert into minutes(plc_id,writer,content) values(gid,me,jsonb_build_object('objective',note->>'objective','evidence',note->>'evidence','reteach',note->>'reteach','extend',note->>'extend','action',note->>'action'));return 'true';
 elsif op='role' and membership='owner' then
  newrole:=p->>'role';if newrole not in ('member','editor') then raise exception 'Choose member or editor.';end if;
  update plc_members set role=newrole where plc_id=gid and teacher_id=(p->>'teacher')::uuid and role<>'owner';return 'true';
 elsif op='rotate' and membership='owner' then update plcs set invite=gen_random_uuid() where id=gid;return 'true';
 elsif op='leave' and membership<>'owner' then delete from plc_members where plc_id=gid and teacher_id=me;return 'true';
 end if;
 raise exception 'This PLC action is unavailable for your role.';
end $$;
create function public.mc_plc(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.plc(p)$$;
revoke all on function compass.plc(jsonb),public.mc_plc(jsonb) from public,anon,authenticated,service_role;
grant execute on function compass.plc(jsonb),public.mc_plc(jsonb) to authenticated;
