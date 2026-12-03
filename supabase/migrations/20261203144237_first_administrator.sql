-- The operator provisions one exact mailbox out of band. No address belongs in source control.
create table compass.first_admin (
 singleton boolean primary key default true check(singleton),
 invited_email text not null references compass.invites(email),
 activated_user uuid unique references compass.teachers(id),
 activated_at timestamptz,
 check((activated_user is null)=(activated_at is null))
);
alter table compass.first_admin enable row level security;
revoke all on compass.first_admin from public,anon,authenticated,service_role;

create function compass.activate_first_admin() returns trigger language plpgsql security definer
set search_path=pg_catalog,compass,pg_temp as $$
declare activated uuid;
begin
 update first_admin b set activated_user=t.id,activated_at=clock_timestamp()
 from teachers t join auth.users u on u.id=t.id and lower(u.email)=t.email
 where b.activated_user is null and b.invited_email=t.email and t.id=new.id and u.email_confirmed_at is not null
 and t.profile_complete and t.status='pending'
 and exists(select from domains d where d.domain=split_part(t.email,'@',2))
 returning t.id into activated;
 if activated is not null then
  update teachers set is_admin=true,status='approved' where id=activated;
  insert into audit(actor,action,target) values(null,'verified_first_administrator',activated);
 end if;
 return new;
end $$;
revoke all on function compass.activate_first_admin() from public,anon,authenticated,service_role;
create trigger mc_first_admin_email after update of email_confirmed_at on auth.users
 for each row execute function compass.activate_first_admin();
create trigger mc_first_admin_profile after insert or update of profile_complete on compass.teachers
 for each row execute function compass.activate_first_admin();
