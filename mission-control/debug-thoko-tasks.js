require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { createClient } = require('@supabase/supabase-js');

(async () => {
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: agents, error: aerr } = await sb
    .from('mc_agents')
    .select('id,display_name,handle');
  if (aerr) throw aerr;
  
  console.log('--- AGENTS ---');
  agents.forEach(a => console.log(`- ${a.display_name} (@${a.handle}) ID: ${a.id}`));

  const thoko = agents.find(a => a.handle === 'thoko');
  if (!thoko) {
    console.log('\nThoko agent not found by handle "thoko".');
    return;
  }

  const { data: tasks, error: terr } = await sb
    .from('mc_tasks')
    .select('id,title,status,assigned_agent_ids,updated_at')
    .contains('assigned_agent_ids', [thoko.id]);
  if (terr) throw terr;

  console.log(`\n--- TASKS FOR THOKO (${thoko.id}) ---`);
  if (!tasks || tasks.length === 0) {
    console.log('(none)');
  } else {
    for (const t of tasks) {
      console.log(`- ${t.title} [${t.status}] ID: ${t.id} (updated ${t.updated_at})`);
    }
  }
})().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
