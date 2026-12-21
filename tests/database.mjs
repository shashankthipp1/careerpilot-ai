import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
test('owner isolation, private tokens, duplicate claims, scheduled dates and reply cancellation', async()=>{
const db=new PGlite()
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002'
await db.exec(`create role authenticated; create role anon; create role service_role bypassrls;
create schema auth; grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;`)
await db.exec(readFileSync('supabase/migrations/202612210001_workspace.sql','utf8'))
await db.exec(`set app.uid='${a}';set role authenticated;
insert into recruiters(data) values('{"Email":"a@example.org"}');
insert into linkedin_outreach(data) values('{"Status":"Sent","Recruiter":"A","Last contacted":"2026-01-01"}');
update linkedin_outreach set data=data;`)
assert.deepEqual((await db.query("select data->>'Due' d from follow_up_tasks order by d")).rows.map(r=>r.d),['2026-01-04','2026-01-08','2026-01-15'])
await db.exec(`update linkedin_outreach set data=data||'{"Status":"Replied"}'`)
assert.equal((await db.query("select * from follow_up_tasks where data->>'Status'='Pending'")).rows.length,0)
await assert.rejects(db.exec(`insert into recruiters(data) values('{"Email":"A@example.org"}')`),/duplicate/)
await db.exec(`set app.uid='${b}'`)
assert.equal((await db.query('select * from recruiters')).rows.length,0)
await assert.rejects(db.exec('select * from integration_accounts'),/permission/)
await db.exec(`reset role;insert into send_claims(data) values('{"key":"once"}')`)
await assert.rejects(db.exec(`insert into send_claims(data) values('{"key":"once"}')`),/duplicate/)
await db.close()
})
