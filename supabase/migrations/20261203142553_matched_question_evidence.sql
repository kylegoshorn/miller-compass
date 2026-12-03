create or replace function compass.insights(p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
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
  'rubric',encode(sha256(convert_to(jsonb_build_object('prompt',v.content->'questions'->a.question_index->'prompt','kind',v.content->'questions'->a.question_index->'kind','correct',v.content->'questions'->a.question_index->'correct','options',(select jsonb_agg(option->'text' order by pos) from jsonb_array_elements(v.content->'questions'->a.question_index->'options') with ordinality x(option,pos)))::text,'UTF8')),'hex'),'prompt',v.content->'questions'->a.question_index->>'prompt','index',a.question_index,'ordinal',a.ordinal,'presence',o.status,'correct',r.correct,'skipped',a.skipped) order by s.started,a.ordinal),'[]'::jsonb) into items
 from sessions s join versions v on v.id=s.version_id join attempts a on a.session_id=s.id join opportunities o on o.attempt_id=a.id left join responses r on r.attempt_id=o.attempt_id and r.student_id=o.student_id
 where s.owner=me and s.class_id=cid and (s.ended is not null or s.expires<=clock_timestamp()) and (uid is null or uid=o.student_id)
 and (lo is null or s.started>=lo::timestamp at time zone 'America/Indiana/Indianapolis') and (hi is null or s.started<(hi+1)::timestamp at time zone 'America/Indiana/Indianapolis');
 return jsonb_build_object('header',(select jsonb_build_object('class_name',c.name,'year',y.name,'teacher',t.first_name||' '||t.last_name) from classes c join years y on y.id=c.year_id join teachers t on t.id=c.owner where c.id=cid and c.owner=me),'rows',items,'students',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',first_name||' '||initial||'.') order by first_name,initial,id) from students where class_id=cid and (uid is null or id=uid)),'[]'::jsonb),
  'notes',case when op='report' then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(n) order by created_at desc) from intervention_notes n where owner=me and class_id=cid),'[]'::jsonb) end,
  'templates',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'settings',settings) order by name) from report_templates where owner=me),'[]'::jsonb));
end $$;
