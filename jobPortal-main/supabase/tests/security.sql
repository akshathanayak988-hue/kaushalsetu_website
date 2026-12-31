-- Run in the SQL editor. Everything is rolled back. Expected output: applied/hi, shortlisted/hi, false, C, Mine.
begin;
insert into auth.users (id, email, aud, role, instance_id) values
 ('aaaaaaaa-0000-0000-0000-000000000001','cand@t.test','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('aaaaaaaa-0000-0000-0000-000000000002','comp@t.test','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('aaaaaaaa-0000-0000-0000-000000000003','train@t.test','authenticated','authenticated','00000000-0000-0000-0000-000000000000');
update public.profiles set role='company' where id='aaaaaaaa-0000-0000-0000-000000000002';
update public.profiles set role='trainer' where id='aaaaaaaa-0000-0000-0000-000000000003';
insert into public.companies (id, owner_id, company_name) values ('bbbbbbbb-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000002','TestCo');
insert into public.jobs (id, company_id, title, description) values ('cccccccc-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001','J','desc');
insert into public.applications (id, job_id, candidate_id) values ('dddddddd-0000-0000-0000-000000000001','cccccccc-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001');
insert into public.courses (id, title, description, trainer_id) values ('eeeeeeee-0000-0000-0000-000000000001','C','d','aaaaaaaa-0000-0000-0000-000000000003');
create temp table res(k text, v text); grant all on res to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}',true);
update public.applications set status='hired', cover_note='hi' where id='dddddddd-0000-0000-0000-000000000001';
insert into res select 'candidate cannot self-hire', status||'/'||coalesce(cover_note,'') from public.applications;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}',true);
update public.applications set status='shortlisted', cover_note='HACK' where id='dddddddd-0000-0000-0000-000000000001';
insert into res select 'employer changes status only', status||'/'||coalesce(cover_note,'') from public.applications;
update public.companies set is_approved=true where id='bbbbbbbb-0000-0000-0000-000000000001';
insert into res select 'company cannot self-approve', is_approved::text from public.companies where id='bbbbbbbb-0000-0000-0000-000000000001';
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}',true);
update public.courses set title='HACKED' where id='eeeeeeee-0000-0000-0000-000000000001';
insert into res select 'other user cannot edit course', title from public.courses where id='eeeeeeee-0000-0000-0000-000000000001';
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}',true);
update public.courses set title='Mine' where id='eeeeeeee-0000-0000-0000-000000000001';
insert into res select 'owner can edit course', title from public.courses where id='eeeeeeee-0000-0000-0000-000000000001';
select * from res;
rollback;
