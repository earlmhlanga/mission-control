require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { createClient } = require('@supabase/supabase-js');

(async () => {
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: agent, error: aerr } = await sb
    .from('mc_agents')
    .select('id')
    .eq('handle', 'thoko')
    .maybeSingle();
  if (aerr) throw aerr;
  if (!agent) throw new Error('thoko agent not found');

  const { data: tasks, error: terr } = await sb
    .from('mc_tasks')
    .select('id,title,status')
    .contains('assigned_agent_ids', [agent.id])
    .eq('status', 'review')
    .limit(2);
  if (terr) throw terr;

  if (!tasks || tasks.length === 0) {
    console.log('No "review" tasks found for Thoko.');
    return;
  }

  for (const t of tasks) {
    console.log(`Resetting: ${t.title} (${t.id})`);
    const { error: uerr } = await sb
      .from('mc_tasks')
      .update({ status: 'assigned' })
      .eq('id', t.id);
    if (uerr) throw uerr;
  }
  console.log('Reset complete.');
})().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
