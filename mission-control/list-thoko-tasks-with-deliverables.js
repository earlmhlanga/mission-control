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
  if (!agent) {
    console.log('Thoko agent not found');
    return;
  }

  // Get all tasks assigned to Thoko
  const { data: tasks, error: terr } = await sb
    .from('mc_tasks')
    .select('id,title,status')
    .contains('assigned_agent_ids', [agent.id])
    .order('updated_at', { ascending: false });
  if (terr) throw terr;

  // Check each task for deliverables
  for (const task of tasks) {
    const { data: docs, error: derr } = await sb
      .from('mc_documents')
      .select('id,title,doc_type,created_at')
      .eq('task_id', task.id)
      .eq('doc_type', 'deliverable');
    
    if (derr) continue;
    
    if (docs && docs.length > 0) {
      console.log(`\n📋 TASK: ${task.title}`);
      console.log(`   ID: ${task.id}`);
      console.log(`   Status: ${task.status}`);
      console.log(`   📄 Deliverables (${docs.length}):`);
      docs.forEach(d => {
        console.log(`      - ${d.title} (${new Date(d.created_at).toLocaleString()})`);
      });
    }
  }
})().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
