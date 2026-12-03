create unique index sessions_projector_key on compass.sessions(projector);
create index sessions_open_signal on compass.sessions(signal) where ended is null;
create table compass.folders(id uuid primary key default gen_random_uuid(), owner uuid not null references compass.teachers, parent_id uuid,
 name text not null check(length(trim(name)) between 1 and 100), position int not null default 0, archived boolean not null default false,
 unique(id,owner), foreign key(parent_id,owner) references compass.folders(id,owner));
create index folders_parent on compass.folders(owner,parent_id,position);
create table compass.filing(assessment_id uuid primary key, owner uuid not null, folder_id uuid,
 foreign key(assessment_id,owner) references compass.assessments(id,owner), foreign key(folder_id,owner) references compass.folders(id,owner));
create table compass.intervention_notes(id uuid primary key default gen_random_uuid(),owner uuid not null, class_id uuid not null,student_ids uuid[] not null,
 name text not null check(length(trim(name)) between 1 and 120),note text not null check(length(note) between 1 and 2000),created_at timestamptz not null default now(),
 foreign key(class_id,owner) references compass.classes(id,owner));
create table compass.report_templates(id uuid primary key default gen_random_uuid(),owner uuid not null references compass.teachers,name text not null check(length(trim(name)) between 1 and 100),settings jsonb not null check(octet_length(settings::text)<5000));
alter table compass.folders enable row level security;
alter table compass.filing enable row level security;
alter table compass.intervention_notes enable row level security;
alter table compass.report_templates enable row level security;
create index intervention_owner_class on compass.intervention_notes(owner,class_id);
create index templates_owner on compass.report_templates(owner);
create function compass.materials(p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
declare me uuid:=auth.uid(); op text:=p->>'op'; dest uuid:=nullif(p->>'parent','')::uuid; f folders; aid uuid; subject_id uuid; q jsonb; source assessments; target assessments;
begin
 if not compass.approved(me) then raise exception 'Approved teacher required.'; end if;
 if op='list' then return jsonb_build_object('folders',coalesce((select jsonb_agg(to_jsonb(f0) order by position,name) from folders f0 where owner=me and not archived),'[]'::jsonb),'filing',coalesce((select jsonb_agg(to_jsonb(k)) from filing k where owner=me),'[]'::jsonb)); end if;
 if op='bank' then return coalesce((select jsonb_agg(jsonb_build_object('question',e.q,'source',a.draft->>'title','id',a.id,'index',e.i-1,'standard',a.draft->>'standard','subject',a.draft->>'subject','grade',a.draft->>'grade','tags',a.draft->>'tags') order by a.updated_at desc,e.i)
  from assessments a cross join lateral jsonb_array_elements(a.draft->'questions') with ordinality e(q,i) where a.owner=me),'[]'::jsonb); end if;
 perform 1 from teachers where id=me for update;
 if dest is not null and not exists(select from folders where id=dest and owner=me and not archived) then raise exception 'Choose a folder in your workspace.'; end if;
 if op='create' then insert into folders(owner,parent_id,name,position) values(me,dest,p->>'name',(select count(*) from folders where owner=me and parent_id is not distinct from dest)) returning * into f;return to_jsonb(f);
 elsif op='file' then
  select id into strict aid from assessments where owner=me and id=(p->>'id')::uuid;
  insert into filing values(aid,me,dest) on conflict(assessment_id) do update set folder_id=excluded.folder_id;return 'true';
 elsif op='import_question' then
  select * into strict source from assessments where id=(p->>'source')::uuid and owner=me;
  select * into strict target from assessments where id=(p->>'target')::uuid and owner=me for update;
  q:=source.draft->'questions'->((p->>'index')::int);
  if q is null or jsonb_array_length(target.draft->'questions')>=50 then raise exception 'Choose a valid question and a draft with space.'; end if;
  update assessments set draft=jsonb_set(draft,'{questions}',(draft->'questions')||jsonb_build_array(q)),updated_at=clock_timestamp() where id=target.id;return 'true';
 end if;
 select * into strict f from folders where owner=me and id=(p->>'id')::uuid and not archived for update;
 if op='rename' then update folders set name=trim(p->>'name') where id=f.id;
 elsif op='move' then
  if exists(with recursive parents as (select id,parent_id from folders where id=dest union all select f2.id,f2.parent_id from folders f2 join parents x on x.parent_id=f2.id) select from parents where id=f.id) then raise exception 'A folder cannot contain itself.';end if;
  update folders set parent_id=dest,position=coalesce((p->>'position')::int,position) where id=f.id;
 elsif op='archive' then
  with recursive branch as (select f.id as id union all select k.id from folders k join branch b on k.parent_id=b.id)
  update folders set archived=true where id in(select id from branch);
 else raise exception 'Unknown folder action.';end if;return 'true';
end $$;
create function compass.insights(p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
declare me uuid:=auth.uid(); cid uuid:=(p->>'class_id')::uuid; uid uuid:=nullif(p->>'student_id','')::uuid; op text:=p->>'op'; items jsonb; kid uuid; kids uuid[]; lo date:=nullif(p->>'from','')::date; hi date:=nullif(p->>'to','')::date;
begin
 if not compass.approved(me) or not exists(select from classes where id=cid and owner=me) then raise exception 'This class is unavailable.';end if;
 if uid is not null and not exists(select from students where id=uid and class_id=cid) then raise exception 'This student is unavailable.';end if;
 if lo>hi then raise exception 'Choose an ending date after the starting date.';end if;
 if op='record' then
  select array_agg(distinct value::uuid) into kids from jsonb_array_elements_text(p->'students');
  if kids is null or exists(select from unnest(kids) x where not exists(select from students where class_id=cid and id=x)) then raise exception 'Choose students from this class.';end if;
  insert into intervention_notes(owner,class_id,student_ids,name,note) values(me,cid,kids,trim(p->>'name'),trim(p->>'note')); return 'true';
 elsif op='template' then
  insert into report_templates(owner,name,settings) values(me,p->>'name',p->'settings');return 'true';
 elsif op not in ('summary','report') then raise exception 'Unknown analytics action.';end if;
 if op='report' and uid is null then raise exception 'Choose one student for this report.';end if;
 select coalesce(jsonb_agg(jsonb_build_object('student',o.student_id,'at',s.started,'attempt',a.id,'session',s.id,'version',v.id,'title',v.content->>'title','lesson',v.content->>'lesson','standard',v.content->>'standard','unit',coalesce(v.content->>'unit',''),
  'prompt',v.content->'questions'->a.question_index->>'prompt','index',a.question_index,'ordinal',a.ordinal,'presence',o.status,'correct',r.correct,'skipped',a.skipped) order by s.started,a.ordinal),'[]'::jsonb) into items
 from sessions s join versions v on v.id=s.version_id join attempts a on a.session_id=s.id join opportunities o on o.attempt_id=a.id left join responses r on r.attempt_id=o.attempt_id and r.student_id=o.student_id
 where s.owner=me and s.class_id=cid and (s.ended is not null or s.expires<=clock_timestamp()) and (uid is null or uid=o.student_id)
 and (lo is null or s.started>=lo::timestamp at time zone 'America/Indiana/Indianapolis') and (hi is null or s.started<(hi+1)::timestamp at time zone 'America/Indiana/Indianapolis');
 return jsonb_build_object('header',(select jsonb_build_object('class_name',c.name,'year',y.name,'teacher',t.first_name||' '||t.last_name) from classes c join years y on y.id=c.year_id join teachers t on t.id=c.owner where c.id=cid and c.owner=me),'rows',items,'students',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',first_name||' '||initial||'.') order by first_name,initial,id) from students where class_id=cid and (uid is null or id=uid)),'[]'::jsonb),
  'notes',case when op='report' then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(n) order by created_at desc) from intervention_notes n where owner=me and class_id=cid),'[]'::jsonb) end,
  'templates',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'settings',settings) order by name) from report_templates where owner=me),'[]'::jsonb));
end $$;
create function public.mc_materials(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.materials(p)$$;
create function public.mc_insights(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.insights(p)$$;
revoke all on function compass.materials(jsonb),compass.insights(jsonb),public.mc_materials(jsonb),public.mc_insights(jsonb) from public,anon,authenticated,service_role;
grant execute on function compass.materials(jsonb),compass.insights(jsonb),public.mc_materials(jsonb),public.mc_insights(jsonb) to authenticated;
