create function compass.clean_assessment(d jsonb, publishing boolean, lo int, hi int) returns jsonb
 language plpgsql set search_path=pg_catalog,compass,pg_temp as $$
declare q jsonb; opts jsonb; keys jsonb; key_count int; question_count int;
begin
 if jsonb_typeof(d) is distinct from 'object' or octet_length(d::text)>200000 or length(trim(coalesce(d->>'title',''))) not between 1 and 140 then raise exception 'Give the assessment a title.'; end if;
 if jsonb_typeof(d->'questions') is distinct from 'array' then raise exception 'Questions must be a list.'; end if;
 question_count:=jsonb_array_length(d->'questions');
 if question_count>50 or (publishing and question_count=0) then raise exception 'Publish between 1 and 50 questions.'; end if;
 if d ? 'lower' and d->>'lower' is not null then lo:=(d->>'lower')::int; end if;
 if d ? 'upper' and d->>'upper' is not null then hi:=(d->>'upper')::int; end if;
 if lo<0 or hi>100 or lo>=hi then raise exception 'Choose increasing thresholds between 0 and 100.'; end if;
 for q in select value from jsonb_array_elements(d->'questions') loop
   if coalesce(q->>'kind','') not in ('choice','boolean','multi') or coalesce((q->>'seconds')::int,0) not between 5 and 600 then raise exception 'Each question needs a type and a timer from 5 to 600 seconds.'; end if;
   if not publishing then continue; end if;
   opts:=q->'options'; keys:=q->'correct';
   if length(trim(coalesce(q->>'prompt',''))) not between 1 and 2000 or jsonb_typeof(opts) is distinct from 'array' or jsonb_typeof(keys) is distinct from 'array' then raise exception 'Complete the question, choices and answer key.'; end if;
   if jsonb_array_length(opts) not between 2 and 8 or exists(select from jsonb_array_elements(opts) o where length(trim(coalesce(o->>'text',''))) not between 1 and 500) then raise exception 'Complete every answer choice.'; end if;
   if (q->>'kind')='boolean' and (jsonb_array_length(opts)<>2 or opts->0->>'text' is distinct from 'True' or opts->1->>'text' is distinct from 'False') then raise exception 'True or false questions require both choices.'; end if;
   select count(distinct value) into key_count from jsonb_array_elements_text(keys);
   if key_count=0 or key_count<>jsonb_array_length(keys) or (q->>'kind'<>'multi' and key_count<>1) or exists(select from jsonb_array_elements_text(keys) k where k::int not between 0 and jsonb_array_length(opts)-1) then raise exception 'Select the correct answer or answers.'; end if;
 end loop;
 if publishing then return d || jsonb_build_object('lower',lo,'upper',hi); end if;
 return d;
end $$;

create function compass.workspace(p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
declare me uuid:=auth.uid(); op text:=p->>'op'; t teachers; c classes; a assessments; y years; v versions; s sessions;
 dest uuid; result jsonb; item jsonb; code_candidate text; candidate text; retry_count int:=0;
begin
 select t0.* into t from teachers t0 join auth.users u on u.id=t0.id and lower(u.email)=t0.email where t0.id=me and u.email_confirmed_at is not null;
 if not found then raise exception 'Verified teacher sign-in required.'; end if;
 if op='me' then return to_jsonb(t); end if;
 if t.status<>'approved' then raise exception 'Administrator approval required.'; end if;
 if op='dashboard' then
   return jsonb_build_object('me',to_jsonb(t),
    'years',coalesce((select jsonb_agg(to_jsonb(y1) order by y1.name desc) from years y1 where owner=me),'[]'::jsonb),
    'classes',coalesce((select jsonb_agg(to_jsonb(k)||jsonb_build_object('size',(select count(*) from students z where z.class_id=k.id and not z.archived)) order by k.position,k.name) from classes k where k.owner=me),'[]'::jsonb),
    'assessments',coalesce((select jsonb_agg(jsonb_build_object('id',a1.id,'title',a1.draft->>'title','lesson',a1.draft->>'lesson','count',jsonb_array_length(a1.draft->'questions'),'updated_at',a1.updated_at,'version',u.id,'revision',u.revision) order by a1.updated_at desc) from assessments a1 left join lateral (select * from versions vv where vv.assessment_id=a1.id order by revision desc limit 1) u on true where a1.owner=me),'[]'::jsonb),
    'sessions',coalesce((select jsonb_agg(row_to_json(r) order by r.started desc) from (select ss.id,ss.started,ss.ended,ss.expires,cc.name as class_name,vs.content->>'title' as title,ss.class_id,
      (select count(*) from responses r1 join attempts a2 on a2.id=r1.attempt_id where a2.session_id=ss.id and not a2.skipped) as answers,
      (select count(*) from responses r1 join attempts a2 on a2.id=r1.attempt_id where a2.session_id=ss.id and not a2.skipped and r1.correct) as correct
      from sessions ss join classes cc on cc.id=ss.class_id join versions vs on vs.id=ss.version_id where ss.owner=me order by ss.started desc limit 80) r),'[]'::jsonb));
 elsif op='settings' then
   update teachers set first_name=trim(p->>'first_name'),last_name=trim(p->>'last_name'),department=trim(p->>'department'),grades=left(coalesce(p->>'grades',''),80),
    lower_bound=(p->>'lower')::int,upper_bound=(p->>'upper')::int where id=me; return 'true';
 elsif op='year' then
   insert into years(owner,name) values(me,trim(p->>'name')) returning * into y; return to_jsonb(y);
 elsif op='archive_year' then
   select * into strict y from years where owner=me and id=(p->>'id')::uuid for update;
   if exists(select from sessions ss join classes cc on cc.id=ss.class_id where cc.year_id=y.id and ss.ended is null and ss.expires>now()) then raise exception 'End active sessions before archiving the year.'; end if;
   update years set archived=true where id=y.id; update classes set archived=true where year_id=y.id; return 'true';
 elsif op in ('class','classes') then
   select * into strict y from years where owner=me and id=(p->>'year_id')::uuid and not archived for update;
   for item in select value from jsonb_array_elements(case when op='classes' then p->'classes' else jsonb_build_array(p) end) loop
    if length(coalesce(item->>'subject',''))>100 or length(coalesce(item->>'grades',''))>80 then raise exception 'Shorten the subject or grade label.'; end if;
    if item->>'id' is null then
      insert into classes(owner,year_id,name,subject,grades,expected,position) values(me,y.id,trim(item->>'name'),coalesce(item->>'subject',''),coalesce(item->>'grades',''),nullif(item->>'expected','')::int,
       (select coalesce(max(position)+1,0) from classes k where k.year_id=y.id)) returning * into c;
    else
      update classes set name=trim(item->>'name'),subject=coalesce(item->>'subject',''),grades=coalesce(item->>'grades',''),expected=nullif(item->>'expected','')::int,position=coalesce((item->>'position')::int,position)
       where owner=me and id=(item->>'id')::uuid and year_id=y.id returning * into strict c;
    end if;
   end loop; return to_jsonb(c);
 elsif op in ('archive_class','remove_class','roster','add_student') then
   select * into strict c from classes where owner=me and id=(p->>'class_id')::uuid for update;
   if op='roster' then return coalesce((select jsonb_agg(to_jsonb(r) order by r.first_name,r.initial) from students r where class_id=c.id and not archived),'[]'::jsonb); end if;
   if op='add_student' then
    if c.archived or coalesce(p->>'initial','') !~ '^[[:alpha:]]$' then raise exception 'Use an active class and one last initial.'; end if;
    insert into students(class_id,first_name,initial) values(c.id,trim(p->>'first_name'),upper(p->>'initial')); return 'true';
   end if;
   if op='remove_class' then
    if exists(select from sessions where class_id=c.id) or exists(select from students where class_id=c.id) then raise exception 'Archive this class to preserve its records.'; end if;
    delete from classes where id=c.id;
   else
    if exists(select from sessions where class_id=c.id and ended is null and expires>now()) then raise exception 'End the active session first.'; end if;
    update classes set archived=true where id=c.id;
   end if; return 'true';
 elsif op in ('assessment','save','publish','duplicate') then
   if p->>'id' is not null then select * into strict a from assessments where owner=me and id=(p->>'id')::uuid for update; end if;
   if op='assessment' then return to_jsonb(a); end if;
   if op='duplicate' then
    insert into assessments(owner,draft) values(me,jsonb_set(a.draft,'{title}',to_jsonb(left(a.draft->>'title',130)||' (copy)'))) returning * into a;
   else
    result:=compass.clean_assessment(p->'draft',op='publish',t.lower_bound,t.upper_bound);
    if a.id is null then insert into assessments(owner,draft) values(me,p->'draft') returning * into a;
    else
     if p->>'updated_at' is null or (p->>'updated_at')::timestamptz<>a.updated_at then raise exception 'Another edit was saved. Reopen this assessment to review it.'; end if;
     update assessments set draft=p->'draft',updated_at=clock_timestamp() where id=a.id returning * into a;
    end if;
    if op='publish' then
     insert into versions(assessment_id,owner,revision,content) values(a.id,me,(select coalesce(max(revision),0)+1 from versions where assessment_id=a.id),result) returning * into v;
    end if;
   end if; return jsonb_build_object('id',a.id,'updated_at',a.updated_at,'version',v.id);
 elsif op='open' then
   select * into strict c from classes where owner=me and id=(p->>'class_id')::uuid and not archived for update;
   select * into strict v from versions where owner=me and id=(p->>'version_id')::uuid;
   update sessions set ended=expires where class_id=c.id and ended is null and expires<=now();
   select * into s from sessions where class_id=c.id and ended is null;
   if found then
    if s.version_id<>v.id then raise exception 'This class already has a live session.'; end if;
    return jsonb_build_object('id',s.id);
   end if;
   loop
    code_candidate:=lpad(((('x'||substr(replace(gen_random_uuid()::text,'-',''),1,7))::bit(28)::int % 1000000))::text,6,'0');
    insert into sessions(owner,class_id,version_id,code) values(me,c.id,v.id,code_candidate) on conflict do nothing returning * into s;
    exit when s.id is not null; retry_count:=retry_count+1; if retry_count>12 then raise exception 'Try opening the lobby again.'; end if;
   end loop; return jsonb_build_object('id',s.id);
 elsif op like 'admin_%' then
   if not t.is_admin then raise exception 'Administrator access required.'; end if;
   if op='admin_list' then return jsonb_build_object('teachers',(select jsonb_agg(jsonb_build_object('id',te.id,'email',te.email,'name',te.first_name||' '||te.last_name,'department',te.department,'status',te.status,'verified',u.email_confirmed_at is not null) order by te.last_name) from teachers te join auth.users u on u.id=te.id),
    'active',(select count(*) from sessions where ended is null and expires>now()),'classes',(select count(*) from classes where not archived)); end if;
   if op='admin_invite' then
    candidate:=lower(trim(p->>'email'));
    if candidate !~ '^[^@[:space:]]+@[^@[:space:]]+$' or not exists(select from domains where domain=split_part(candidate,'@',2)) then raise exception 'Use an approved staff email domain.'; end if;
    insert into invites(email) values(candidate) on conflict do nothing;
   elsif op='admin_status' then
    dest:=(p->>'id')::uuid;
    if dest=me or p->>'status' not in ('approved','disabled','pending') then raise exception 'Invalid account change.'; end if;
    if p->>'status'='approved' and not exists(select from auth.users where id=dest and email_confirmed_at is not null) then raise exception 'Verify the email first.'; end if;
    update teachers set status=p->>'status' where id=dest and not is_admin; if not found then raise exception 'Account cannot be changed here.'; end if;
   else raise exception 'Unknown action.'; end if;
   insert into audit(actor,action,target) values(me,op||coalesce('/'||(p->>'status'),''),dest); return 'true';
 end if;
 raise exception 'Unknown workspace action.';
end $$;
create function public.mc_workspace(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.workspace(p)$$;
revoke all on function compass.clean_assessment(jsonb,boolean,int,int),compass.workspace(jsonb),public.mc_workspace(jsonb) from public,anon,authenticated,service_role;
grant execute on function compass.workspace(jsonb),public.mc_workspace(jsonb) to authenticated;
