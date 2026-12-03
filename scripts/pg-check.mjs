import pg from 'pg';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
for (const t of ['users','categories','people','activity_logs','notifications']) {
  const r = await c.query(`select count(*)::int as n from ${t}`);
  console.log(t.padEnd(16), r.rows[0].n);
}
const a = await c.query("select action, entity_type, created_at from activity_logs order by created_at desc limit 8");
console.log('latest activity:', a.rows);
const p = await c.query("select id, full_name, created_at from people order by id desc limit 5");
console.log('latest people:', p.rows);
await c.end();
