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
  
  for (const agent of agents) {
    const { data: tasks, error: terr } = await sb
      .from('mc_tasks')
      .select('id,title,status,updated_at')
      .in('status', ['assigned', 'in_progress', 'review', 'blocked'])
      .contains('assigned_agent_ids', [agent.id])
      .order('updated_at', { ascending: false })
      .limit(5);
    if (terr) throw terr;

    console.log(`\nAgent: ${agent.display_name} (@${agent.handle})`);
    if (!tasks || tasks.length === 0) {
      console.log(' (no active tasks)');
    } else {
      for (const t of tasks) {
        console.log(` - ${t.title} [${t.status}]`);
      }
    }
  }
})().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
