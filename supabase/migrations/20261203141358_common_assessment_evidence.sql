create table compass.contributions(
 share_id uuid not null references compass.shares, session_id uuid not null references compass.sessions,
 primary key(share_id,session_id)
);
alter table compass.contributions enable row level security;
revoke all on compass.contributions from public,anon,authenticated,service_role;
create function compass.common(p jsonb) returns jsonb language plpgsql security definer
set search_path=pg_catalog,compass,pg_temp as $$
declare me uuid:=auth.uid(); h shares; original versions; taught versions; s sessions; items jsonb; act text:=p->>'op';
begin
 select * into strict h from shares where id=(p->>'share')::uuid;
 if not compass.approved(me) or h.plc_id is null or not exists(select from plc_members where teacher_id=me and plc_id=h.plc_id) then raise exception 'PLC membership required.'; end if;
 select * into strict original from versions where id=h.version_id;
 if act='material' then return compass.shared_content(original.content); end if;
 if act in ('include','withdraw') then
  select * into strict s from sessions where id=(p->>'session')::uuid and owner=me and ended is not null;
  if act='withdraw' then delete from contributions where share_id=h.id and session_id=s.id;return 'true';end if;
  select * into strict taught from versions where id=s.version_id;
  if taught.id<>original.id and not exists(select from copies where assessment_id=taught.assessment_id and source_share=h.id) then raise exception 'Use the original version or its PLC copy.'; end if;
  if taught.content->'questions' is distinct from original.content->'questions' or coalesce(taught.content->>'standard','')<>coalesce(original.content->>'standard','') then raise exception 'This version differs from the common assessment.'; end if;
  insert into contributions values(h.id,s.id) on conflict do nothing;return 'true';
 end if;
 if act<>'summary' then raise exception 'Unknown common assessment action.';end if;
 with eligible as (
  select ss.* from contributions c join sessions ss on ss.id=c.session_id
  join plc_members pm on pm.plc_id=h.plc_id and pm.teacher_id=ss.owner
  where c.share_id=h.id and compass.approved(ss.owner) and ss.ended is not null
 ), first_attempts as (
  select distinct on (a.session_id,a.question_index) a.id,a.question_index,e.owner,e.class_id,a.session_id
  from eligible e join attempts a on a.session_id=e.id where not a.skipped and a.closed is not null order by a.session_id,a.question_index,a.ordinal
 ), per_class as (
  select a.owner,a.class_id,a.question_index,a.session_id,count(r.student_id) as answers,
  count(*) filter(where r.correct) as hits,count(*) filter(where o.status='present') as present
  from first_attempts a join opportunities o on o.attempt_id=a.id left join responses r on r.attempt_id=a.id and r.student_id=o.student_id
  group by a.owner,a.class_id,a.question_index,a.session_id having count(r.student_id)>=5
 ), totals as (
  select question_index as index,count(distinct owner) as teachers,count(distinct class_id) as classes,
  sum(answers) as answers,sum(hits) as correct,sum(present) as present from per_class group by question_index
  having count(distinct owner)>=3 and sum(answers)>=10
 )
 select coalesce(jsonb_agg(to_jsonb(t) order by t.index),'[]'::jsonb) into items from totals t;
 return jsonb_build_object('questions',items,'version',original.revision);
end $$;
create function public.mc_common(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.common(p)$$;
revoke all on function compass.common(jsonb),public.mc_common(jsonb) from public,anon,authenticated,service_role;
grant execute on function compass.common(jsonb),public.mc_common(jsonb) to authenticated;
