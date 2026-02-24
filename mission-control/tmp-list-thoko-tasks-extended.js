require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { createClient } = require('@supabase/supabase-js');

(async () => {
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: agent, error: aerr } = await sb
    .from('mc_agents')
    .select('id,display_name,handle')
    .eq('handle', 'thoko')
    .maybeSingle();
  if (aerr) throw aerr;
  if (!agent) {
    console.log('thoko agent not found');
    return;
  }

  const { data: tasks, error: terr } = await sb
    .from('mc_tasks')
    .select('id,title,status,updated_at')
    .contains('assigned_agent_ids', [agent.id])
    .order('updated_at', { ascending: false });
  if (terr) throw terr;

  if (!tasks || tasks.length === 0) {
    console.log('(none)');
    return;
  }

  for (const t of tasks) {
    console.log(`- [${t.id}] ${t.title} [${t.status}] (updated ${t.updated_at})`);
  }
})().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
