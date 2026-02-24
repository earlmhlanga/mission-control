require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { createClient } = require('@supabase/supabase-js');

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

(async () => {
  const { data: agent, error: aErr } = await sb.from('mc_agents').select('*').eq('handle', 'thoko').maybeSingle();
  if (aErr) throw aErr;
  if (!agent) {
    console.log('NO_AGENT');
    return;
  }

  const { data: tasks, error } = await sb
    .from('mc_tasks')
    .select('id,title,status,updated_at')
    .in('status', ['assigned', 'in_progress', 'review', 'blocked'])
    .contains('assigned_agent_ids', [agent.id])
    .order('updated_at', { ascending: false })
    .limit(5);
  if (error) throw error;

  if (!tasks || tasks.length === 0) {
    console.log('NO_TASKS');
    return;
  }

  for (const t of tasks) {
    console.log(`${t.id} | ${t.status} | ${t.title}`);
  }
})().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
