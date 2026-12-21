begin;
create function public.cp_touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now();return new;end $$;
do $$
declare t text;
begin
foreach t in array array['profiles','companies','recruiters','job_opportunities','applications','email_outreach','linkedin_outreach','follow_up_tasks','interview_records','automation_logs','user_preferences','integration_accounts','resumes','messages','send_claims','request_limits'] loop
execute format('create table public.%I(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,data jsonb not null check(jsonb_typeof(data)=''object'' and octet_length(data::text)<200000),created_at timestamptz not null default now(),updated_at timestamptz not null default now())',t);
execute format('create index on public.%I(user_id,created_at desc)',t);
execute format('create trigger touch before update on public.%I for each row execute function public.cp_touch()',t);
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from public,anon,authenticated',t);
execute format('grant all on public.%I to service_role',t);
if t not in ('integration_accounts','send_claims','request_limits') then
execute format('create policy owner on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
execute format('grant select on public.%I to authenticated',t);
if t not in ('automation_logs','email_outreach') then
execute format('grant insert(data),update(data),delete on public.%I to authenticated',t);
end if;
end if;
end loop;end $$;
create unique index profile_owner on profiles(user_id);
create unique index preference_owner on user_preferences(user_id);
create unique index gmail_owner on integration_accounts(user_id);
create unique index recruiter_email on recruiters(user_id,lower(nullif(trim(data->>'Email'),'')));
create unique index recruiter_link on recruiters(user_id,lower(nullif(rtrim(data->>'LinkedIn','/'),'')));
create unique index task_source on follow_up_tasks(user_id,(data->>'key'));
create unique index message_once on send_claims(user_id,(data->>'key'));
create unique index rate_slot on request_limits(user_id,(data->>'key'));
create index task_due on follow_up_tasks(user_id,(data->>'Status'),(data->>'Due'));
create function public.cp_schedule() returns trigger language plpgsql security definer set search_path='' as $$
declare d int; start_day date; tz text; label text; v jsonb; src text;
begin
src=old.id::text;
if tg_op='DELETE' then
update public.follow_up_tasks set data=data||'{"Status":"Closed"}' where user_id=old.user_id and data->>'source'=src and data->>'Status'='Pending';return old;
end if;
src=new.id::text;v=new.data;
if v->>'Status' in ('Closed','Replied','Rejected','Withdrawn','Offer') then
update public.follow_up_tasks set data=data||'{"Status":"Closed"}' where user_id=new.user_id and data->>'source'=src and data->>'Status'='Pending';return new;
end if;
select name into tz from pg_catalog.pg_timezone_names where name=(select data->>'Timezone' from public.user_preferences where user_id=new.user_id);
label=coalesce(nullif(v->>'Recruiter',''),v->>'Email',v->>'Job',v->>'Name');
if v->>'Status'='Sent' and tg_table_name in ('email_outreach','linkedin_outreach') then
start_day=coalesce(nullif(v->>'Last contacted','')::date,(coalesce((v->>'sent')::timestamptz,now()) at time zone coalesce(tz,'Asia/Kolkata'))::date);
foreach d in array array[3,7,14] loop
insert into public.follow_up_tasks(user_id,data) values(new.user_id,jsonb_build_object('Task','Follow up · '||label,'Due',start_day+d,'Status','Pending','source',src,'key',src||':'||d)) on conflict do nothing;
end loop; end if;
start_day=nullif(coalesce(v->>'Reminder',v->>'Next follow-up',v->>'Deadline'),'')::date;
if start_day is not null then
insert into public.follow_up_tasks(user_id,data) values(new.user_id,jsonb_build_object('Task',case when tg_table_name='job_opportunities' then 'Deadline · ' else 'Check in · ' end||label,'Due',start_day,'Status','Pending','source',src,'key',src||':manual')) on conflict(user_id,(data->>'key')) do update set data=excluded.data where follow_up_tasks.data->>'Due'<>excluded.data->>'Due';
else
update public.follow_up_tasks set data=data||'{"Status":"Closed"}' where user_id=new.user_id and data->>'key'=src||':manual' and data->>'Status'='Pending';
end if;return new;end $$;
create trigger schedule after insert or update or delete on applications for each row execute function cp_schedule();
create trigger schedule after insert or update or delete on recruiters for each row execute function cp_schedule();
create trigger schedule after insert or update or delete on email_outreach for each row execute function cp_schedule();
create trigger schedule after insert or update or delete on linkedin_outreach for each row execute function cp_schedule();
create trigger schedule after insert or update or delete on job_opportunities for each row execute function cp_schedule();
commit;
