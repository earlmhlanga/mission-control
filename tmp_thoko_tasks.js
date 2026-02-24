require('dotenv').config({ path: require('path').join(__dirname,'mission-control','.env') });
const { createClient } = require('@supabase/supabase-js');
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

(async () => {
  const { data: agent, error: ae } = await sb.from('mc_agents').select('*').eq('handle', 'thoko').maybeSingle();
  if (ae) throw ae;
  const { data: tasks, error: te } = await sb
    .from('mc_tasks')
    .select('id,title,status,updated_at')
    .in('status', ['assigned', 'in_progress', 'review', 'blocked'])
    .contains('assigned_agent_ids', [agent.id])
    .order('updated_at', { ascending: false })
    .limit(5);
  if (te) throw te;
  console.log(JSON.stringify(tasks, null, 2));
})().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
