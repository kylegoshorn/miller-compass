-- Refresh notifications contain no classroom records.
create function compass.notify_room(s compass.sessions, audience text) returns void language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
begin
 perform realtime.send('{}'::jsonb,'changed','mc:t:'||s.teacher_signal,true);
 if audience='all' then perform realtime.send('{}'::jsonb,'changed','mc:s:'||s.signal,true); end if;
end $$;
create function compass.listen(topic text) returns boolean language sql stable security definer set search_path=pg_catalog,compass,pg_temp as $$
 select exists(select 1 from sessions s where s.ended is null and s.expires>now() and compass.approved(s.owner)
  and (topic='mc:s:'||s.signal or (topic='mc:t:'||s.teacher_signal and s.owner=auth.uid())));
$$;
grant usage on schema compass to anon;
revoke all on function compass.listen(text) from public;
grant execute on function compass.listen(text) to anon,authenticated;
create policy mc_receive_signals on realtime.messages for select to anon,authenticated using(extension='broadcast' and compass.listen((select realtime.topic())));

create function compass.question_view(q jsonb, attempt uuid, shuffle_seed text default '') returns jsonb language sql immutable set search_path=pg_catalog,compass,pg_temp as $$
 select jsonb_build_object('prompt',q->>'prompt','kind',q->>'kind','options',
  (select jsonb_agg(jsonb_build_object('id',idx-1,'text',o->>'text') order by case when coalesce((q->>'shuffle')::boolean,false) and shuffle_seed<>'' then md5(shuffle_seed||attempt::text||idx::text) else lpad(idx::text,2,'0') end)
   from jsonb_array_elements(q->'options') with ordinality as choices(o,idx)));
$$;
create function compass.outcome(a compass.attempts, d jsonb) returns jsonb language plpgsql stable set search_path=pg_catalog,compass,pg_temp as $$
declare q jsonb:=d->'questions'->a.question_index; n int; hits int; present_count int; missed int; dist jsonb; most jsonb; pct numeric; act text;
begin
 select count(*),count(*) filter(where correct) into n,hits from responses where attempt_id=a.id;
 select count(*) filter(where status='present') into present_count from opportunities where attempt_id=a.id;
 if n>0 and not a.skipped then
  pct:=100::numeric*hits/n;
  act:=case when pct < (d->>'lower')::int then 'Reteach' when pct < (d->>'upper')::int then 'Quick Check' else 'Move On' end;
 end if;
 select jsonb_agg(jsonb_build_object('id',idx-1,'text',o->>'text','count',ct,'correct',is_key,'misconception',case when not is_key and ct>0 then nullif(o->>'misconception','') end) order by idx) into dist
 from (select o,idx,(q->'correct') @> jsonb_build_array(idx-1) as is_key,
   (select count(*) from responses r where attempt_id=a.id and (idx-1)::int=any(r.choices)) ct
   from jsonb_array_elements(q->'options') with ordinality as opts(o,idx)) counted;
 select max((e->>'count')::int) into missed from jsonb_array_elements(dist) e where not (e->>'correct')::boolean;
 select coalesce(jsonb_agg(e->>'text'),'[]'::jsonb) into most from jsonb_array_elements(dist) e where not (e->>'correct')::boolean and missed>0 and (e->>'count')::int=missed;
 return jsonb_build_object('present',present_count,'responses',n,'correct',hits,'incorrect',n-hits,'unanswered',greatest(0,present_count-n),
   'accuracy',round(pct,1),'incorrect_pct',case when pct is not null then round(100-pct,1) end,
   'participation',case when present_count>0 then round(100::numeric*n/present_count,1) end,
   'low_participation',(present_count>0 and n*100 < 70*present_count),'recommendation',act,'override',a.action_override,
   'distribution',dist,'most_missed',most,'explanation',q->>'explanation');
end $$;
create function compass.current_view(s compass.sessions, d jsonb, audience text, seat compass.seats default null) returns jsonb language plpgsql stable set search_path=pg_catalog,compass,pg_temp as $$
declare a attempts; q jsonb; closed_now boolean; stats jsonb; answer int[]; base jsonb;
begin
 select * into a from attempts where session_id=s.id order by ordinal desc limit 1;
 base:=jsonb_build_object('title',d->>'title','code',s.code,'locked',s.locked,'ended',s.ended is not null or s.expires<=clock_timestamp(),'server_now',clock_timestamp(),'signal',case when audience='teacher' then 'mc:t:'||s.teacher_signal else 'mc:s:'||s.signal end,'total',jsonb_array_length(d->'questions'));
 if audience='student' then base:=base||jsonb_build_object('seat_state',seat.state,'name',seat.first_name||' '||seat.initial||'.'); end if;
 if a.id is null or (audience='student' and seat.state<>'joined') then return base; end if;
 q:=d->'questions'->a.question_index;
 closed_now:=a.closed is not null or (a.pause_ms is null and a.deadline<=clock_timestamp()) or s.ended is not null or s.expires<=clock_timestamp();
 base:=base||jsonb_build_object('attempt',a.id,'ordinal',a.ordinal,'index',a.question_index,'closed',closed_now,'deadline',a.deadline,'pause_ms',a.pause_ms,
 'released',a.released,'skipped',a.skipped,'question',compass.question_view(q,a.id,case when audience='student' then seat.id::text else '' end));
 if audience in ('teacher','projector') then
  base:=base||jsonb_build_object('responses',(select count(*) from responses where attempt_id=a.id),'present',(select count(*) from opportunities where attempt_id=a.id and status='present'));
 end if;
 if audience='student' then
  select choices into answer from responses where attempt_id=a.id and student_id=seat.student_id;
  base:=base||jsonb_build_object('submitted',answer is not null,'own_choices',answer);
 end if;
 if closed_now and not a.skipped and (audience='teacher' or a.released) then
  stats:=compass.outcome(a,d);
  if audience<>'teacher' then
   stats:=jsonb_build_object('distribution',(select jsonb_agg(e-'misconception') from jsonb_array_elements(stats->'distribution') e),
    'explanation',stats->>'explanation','recommendation',case when audience='projector' and s.show_action then coalesce(stats->>'override',stats->>'recommendation') end);
  end if;
  base:=base||jsonb_build_object('result',stats);
 end if; return base;
end $$;

create function compass.teacher_room(p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
declare s sessions; d jsonb; a attempts; rr seats; sid uuid; st students; op text:=p->>'op'; idx int; out_doc jsonb; members jsonb; pend jsonb; ttl int;
begin
 if not compass.approved(auth.uid()) then raise exception 'Approved teacher required.'; end if;
 if op='view' then select * into strict s from sessions where owner=auth.uid() and id=(p->>'id')::uuid;
 else select * into strict s from sessions where owner=auth.uid() and id=(p->>'id')::uuid for update; end if;
 select content into d from versions where id=s.version_id;
 select * into a from attempts where session_id=s.id order by ordinal desc limit 1;
 if op='view' then
  select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',u.first_name||' '||u.initial||'.','state',case when se.state='joined' and se.last_seen<clock_timestamp()-interval '65 seconds' then 'disconnected' else coalesce(se.state,'not joined') end,'duplicate',coalesce(se.duplicate,false),
   'responded',res.student_id is not null,'choices',res.choices,'correct',res.correct) order by u.first_name,u.initial,u.id),'[]'::jsonb) into members
   from students u left join seats se on se.student_id=u.id and se.session_id=s.id left join responses res on res.student_id=u.id and res.attempt_id=a.id where u.class_id=s.class_id and not u.archived;
  select coalesce(jsonb_agg(jsonb_build_object('id',se.id,'name',first_name||' '||initial||'.') order by se.last_seen),'[]'::jsonb) into pend from seats se where se.session_id=s.id and se.state='pending';
  out_doc:=compass.current_view(s,d,'teacher')||jsonb_build_object('members',members,'pending',pend,'projector',s.projector,'class_name',(select name from classes where id=s.class_id),'expected',(select expected from classes where id=s.class_id),'show_action',s.show_action);
  if s.ended is not null or s.expires<=clock_timestamp() then
   out_doc:=out_doc||jsonb_build_object('history',coalesce((select jsonb_agg(jsonb_build_object('ordinal',h.ordinal,'index',h.question_index,'prompt',d->'questions'->h.question_index->>'prompt','skipped',h.skipped,'result',compass.outcome(h,d),
     'students',coalesce((select jsonb_agg(jsonb_build_object('id',st1.id,'name',st1.first_name||' '||st1.initial||'.','status',case when h.skipped then 'Skipped' when r.student_id is not null then case when r.correct then 'Correct' else 'Incorrect' end when oo.status='present' then 'Unanswered' when oo.status='absent' then 'Absent' else 'Attendance unconfirmed' end,'choices',r.choices) order by st1.first_name,st1.initial)
      from opportunities oo join students st1 on st1.id=oo.student_id left join responses r on r.attempt_id=h.id and r.student_id=oo.student_id where oo.attempt_id=h.id),'[]'::jsonb)) order by h.ordinal) from attempts h where h.session_id=s.id),'[]'::jsonb));
  end if; return out_doc;
 end if;
 if s.ended is not null or s.expires<=clock_timestamp() then raise exception 'Session ended.'; end if;
 if a.id is not null and a.closed is null and a.pause_ms is null and a.deadline<=clock_timestamp() then update attempts set closed=deadline where id=a.id returning * into a; end if;
 if op in ('next','repeat','pause','resume','extend','close','skip','release','override') and (p->>'attempt')::uuid is distinct from a.id then raise exception 'The question changed. Refresh the session.'; end if;
 if op in ('approve','reject') then
  for sid in select value::uuid from jsonb_array_elements_text(p->'ids') loop
   select * into rr from seats where id=sid and session_id=s.id and state='pending' for update;
   if not found then continue; end if;
   if op='reject' then update seats set state='removed',token_hash=null where id=sid;
   else
    insert into students(class_id,first_name,initial) values(s.class_id,rr.first_name,rr.initial) returning * into st;
    update seats set state='joined',student_id=st.id,last_seen=clock_timestamp() where id=sid;
    if a.id is not null and a.closed is null then insert into opportunities values(a.id,st.id,'present') on conflict do nothing; end if;
   end if;
  end loop;
 elsif op in ('absent','reset','present') then
  select * into strict st from students where class_id=s.class_id and id=(p->>'student_id')::uuid and not archived;
  insert into seats(session_id,class_id,student_id,first_name,initial,state) values(s.id,s.class_id,st.id,st.first_name,st.initial,case op when 'absent' then 'absent' when 'present' then 'present' else 'removed' end)
   on conflict(session_id,student_id) do update set state=excluded.state,token_hash=null,duplicate=false;
  if a.id is not null and a.closed is null and not exists(select from responses where attempt_id=a.id and student_id=st.id) then
   insert into opportunities values(a.id,st.id,case op when 'absent' then 'absent' when 'present' then 'present' else 'unknown' end) on conflict(attempt_id,student_id) do update set status=excluded.status;
  end if;
 elsif op='lock' then update sessions set locked=(p->>'value')::boolean where id=s.id;
 elsif op='show_action' then update sessions set show_action=(p->>'value')::boolean where id=s.id;
 elsif op in ('next','repeat') then
  if a.id is not null and a.closed is null then raise exception 'Close the current question first.'; end if;
  idx:=case when op='repeat' then a.question_index else s.last_index+1 end;
  if idx is null or idx<0 or idx>=jsonb_array_length(d->'questions') then raise exception 'No more questions. Finish this session.'; end if;
  ttl:=(d->'questions'->idx->>'seconds')::int;
  insert into attempts(session_id,ordinal,question_index,deadline) values(s.id,coalesce(a.ordinal,0)+1,idx,clock_timestamp()+make_interval(secs=>ttl)) returning * into a;
  insert into opportunities(attempt_id,student_id,status) select a.id,u.id,case when se.state in ('joined','present') then 'present' when se.state='absent' then 'absent' else 'unknown' end
   from students u left join seats se on se.session_id=s.id and se.student_id=u.id where u.class_id=s.class_id and not u.archived;
  update sessions set last_index=greatest(last_index,idx) where id=s.id;
 elsif op in ('close','skip') and a.id is not null then
  update attempts set closed=coalesce(closed,clock_timestamp()),pause_ms=null,skipped=(op='skip'),released=case when op='skip' then false else released end where id=a.id and not released;
 elsif op='pause' and a.closed is null and a.pause_ms is null and a.id is not null then
  update attempts set pause_ms=greatest(1,ceil(extract(epoch from deadline-clock_timestamp())*1000)::int) where id=a.id;
 elsif op='resume' and a.pause_ms is not null then update attempts set deadline=clock_timestamp()+a.pause_ms*interval '1 millisecond',pause_ms=null where id=a.id;
 elsif op='extend' and a.closed is null and a.id is not null then
  update attempts set deadline=deadline+interval '15 seconds',pause_ms=pause_ms+15000 where id=a.id;
 elsif op='release' and a.closed is not null and not a.skipped then update attempts set released=true where id=a.id;
 elsif op='override' and a.closed is not null then update attempts set action_override=nullif(p->>'action','') where id=a.id;
 elsif op='end' then
  update attempts set closed=coalesce(closed,clock_timestamp()),pause_ms=null where id=a.id;
  update sessions set ended=clock_timestamp(),locked=true where id=s.id;
  update seats set token_hash=null where session_id=s.id;
 else raise exception 'That action is unavailable in this session state.'; end if;
 perform compass.notify_room(s,'all'); return 'true';
end $$;

create function compass.guest(p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,compass,pg_temp as $$
declare op text:=p->>'op'; s sessions; se seats; st students; a attempts; d jsonb; q jsonb; result jsonb; picks int[]; key int[]; ct int; named text; ini text; h text:=p->>'hash';
begin
 if op in ('lookup','search','register','claim') then
  if op in ('register','claim') then select * into s from sessions where code=p->>'code' and ended is null and expires>clock_timestamp() for update;
  else select * into s from sessions where code=p->>'code' and ended is null and expires>clock_timestamp(); end if;
 else
  select ss.* into s from sessions ss join seats e on e.session_id=ss.id where e.token_hash=h and ss.ended is null and ss.expires>clock_timestamp() for share of ss;
 end if;
 if s.id is null or not compass.approved(s.owner) then raise exception 'Session unavailable. Ask your teacher for the current code.'; end if;
 select content into d from versions where id=s.version_id;
 if op='lookup' then return jsonb_build_object('title',d->>'title','locked',s.locked); end if;
 if op in ('search','register','claim') and s.locked then raise exception 'The lobby is locked. Ask your teacher to let you in.'; end if;
 if op='search' then
  named:=lower(trim(p->>'query'));
  if char_length(named)<2 then return '[]'; end if;
  select coalesce(jsonb_agg(to_jsonb(m)),'[]'::jsonb) into result from (select id,first_name||' '||initial||'.' as name from students where class_id=s.class_id and not archived
      and left(lower(first_name||' '||initial),length(named))=named order by first_name,initial,id limit 5) m;
  return result;
 end if;
 if coalesce(h,'') !~ '^[0-9a-f]{64}$' then raise exception 'Invalid device credential.'; end if;
 select * into se from seats where session_id=s.id and token_hash=h;
 if op in ('register','claim') and se.id is not null then return jsonb_build_object('accepted',true); end if;
 if op='register' then
  named:=trim(p->>'first_name'); ini:=upper(trim(p->>'initial'));
  if coalesce(named,'')='' or length(named)>48 or coalesce(ini,'') !~ '^[[:alpha:]]$' then raise exception 'Enter your first name and one last initial.'; end if;
  insert into seats(session_id,class_id,first_name,initial,token_hash,state) values(s.id,s.class_id,named,ini,h,'pending');
  perform compass.notify_room(s,'teacher'); return jsonb_build_object('accepted',true);
 elsif op='claim' then
  select * into strict st from students where id=(p->>'student_id')::uuid and class_id=s.class_id and not archived;
  select * into se from seats where session_id=s.id and student_id=st.id for update;
  if se.state in ('joined','absent') then
   update seats set duplicate=true where id=se.id; perform compass.notify_room(s,'teacher'); return jsonb_build_object('issue','Ask your teacher to check this name before you join.');
  end if;
  insert into seats(session_id,class_id,student_id,first_name,initial,token_hash,state) values(s.id,s.class_id,st.id,st.first_name,st.initial,h,'joined')
   on conflict(session_id,student_id) do update set token_hash=excluded.token_hash,state='joined',last_seen=clock_timestamp(),duplicate=false;
  select * into a from attempts where session_id=s.id order by ordinal desc limit 1;
  if a.id is not null and a.closed is null and (a.pause_ms is not null or a.deadline>clock_timestamp()) then
    insert into opportunities values(a.id,st.id,'present') on conflict(attempt_id,student_id) do update set status='present';
  end if;
  perform compass.notify_room(s,'teacher'); return jsonb_build_object('accepted',true);
 end if;
 if se.id is null or se.state not in ('pending','joined') then raise exception 'Ask your teacher to rejoin.'; end if;
 if op='state' then
  if se.last_seen < clock_timestamp()-interval '18 seconds' then update seats set last_seen=clock_timestamp() where id=se.id; end if;
  return compass.current_view(s,d,'student',se);
 end if;
 if op<>'answer' or se.state<>'joined' then raise exception 'Teacher approval required.'; end if;
 select * into strict a from attempts where session_id=s.id and id=(p->>'attempt')::uuid for share;
 q:=d->'questions'->a.question_index;
 select array_agg(distinct value::int order by value::int),count(*) into picks,ct from jsonb_array_elements_text(p->'choices');
 if ct=0 or cardinality(picks)<>ct or picks[1]<0 or picks[ct]>=jsonb_array_length(q->'options') or (q->>'kind'<>'multi' and ct<>1) then raise exception 'Choose a valid answer.'; end if;
 if exists(select from responses where attempt_id=a.id and student_id=se.student_id and choices=picks) then return jsonb_build_object('submitted',true); end if;
 if a.closed is not null or a.pause_ms is not null or a.deadline<=clock_timestamp() then raise exception 'The response window has closed.'; end if;
 select array_agg(value::int order by value::int) into key from jsonb_array_elements_text(q->'correct');
 insert into responses(attempt_id,student_id,choices,correct) values(a.id,se.student_id,picks,picks=key) on conflict do nothing;
 if not found and not exists(select from responses where attempt_id=a.id and student_id=se.student_id and choices=picks) then raise exception 'An answer is already recorded.'; end if;
 perform compass.notify_room(s,'teacher'); return jsonb_build_object('submitted',true);
end $$;

create function compass.screen(p jsonb) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,compass,pg_temp as $$
declare s sessions; d jsonb;
begin
 select * into s from sessions where projector=(p->>'token')::uuid and ended is null and expires>clock_timestamp();
 if s.id is null or not compass.approved(s.owner) then raise exception 'Projector session ended.'; end if;
 select content into d from versions where id=s.version_id; return compass.current_view(s,d,'projector');
end $$;
create function public.mc_room(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.teacher_room(p)$$;
create function public.mc_guest(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.guest(p)$$;
create function public.mc_screen(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select compass.screen(p)$$;
revoke execute on all functions in schema compass from public;
revoke all on function public.mc_room(jsonb),public.mc_guest(jsonb),public.mc_screen(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.mc_room(jsonb),compass.teacher_room(jsonb) to authenticated;
grant execute on function public.mc_guest(jsonb),public.mc_screen(jsonb),compass.guest(jsonb),compass.screen(jsonb) to service_role;
