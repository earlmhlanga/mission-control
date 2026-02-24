require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { createClient } = require('@supabase/supabase-js');

const taskId = process.argv[2] || '6a4869c0-bce0-49e5-a958-6eb1652b7bf7';

(async () => {
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Get task details
  const { data: task, error: terr } = await sb
    .from('mc_tasks')
    .select('id,title,description,status,priority,created_at,updated_at')
    .eq('id', taskId)
    .maybeSingle();
  if (terr) throw terr;
  if (!task) {
    console.log('Task not found');
    return;
  }

  console.log('═══════════════════════════════════════════════════════════');
  console.log(`📋 TASK: ${task.title}`);
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`ID: ${task.id}`);
  console.log(`Status: ${task.status}`);
  console.log(`Priority: ${task.priority}`);
  console.log(`Created: ${new Date(task.created_at).toLocaleString()}`);
  console.log(`Updated: ${new Date(task.updated_at).toLocaleString()}`);
  if (task.description) {
    console.log(`\nDescription:\n${task.description}`);
  }

  // Get messages
  const { data: messages, error: merr } = await sb
    .from('mc_task_messages')
    .select('id,author_type,content,created_at,agent:author_agent_id(display_name)')
    .eq('task_id', taskId)
    .order('created_at', { ascending: true });
  
  if (!merr && messages && messages.length > 0) {
    console.log('\n───────────────────────────────────────────────────────────');
    console.log(`💬 MESSAGES (${messages.length})`);
    console.log('───────────────────────────────────────────────────────────');
    messages.forEach(m => {
      const author = m.agent?.display_name || m.author_type;
      console.log(`\n[${new Date(m.created_at).toLocaleString()}] ${author}:`);
      console.log(m.content);
    });
  }

  // Get deliverables
  const { data: docs, error: derr } = await sb
    .from('mc_documents')
    .select('id,title,doc_type,content,created_at,agent:created_by_agent_id(display_name)')
    .eq('task_id', taskId)
    .eq('doc_type', 'deliverable')
    .order('created_at', { ascending: true });
  
  if (!derr && docs && docs.length > 0) {
    console.log('\n───────────────────────────────────────────────────────────');
    console.log(`📄 DELIVERABLES (${docs.length})`);
    console.log('───────────────────────────────────────────────────────────');
    docs.forEach((d, i) => {
      console.log(`\n--- Deliverable ${i + 1}: ${d.title} ---`);
      console.log(`By: ${d.agent?.display_name || 'Unknown'} on ${new Date(d.created_at).toLocaleString()}`);
      console.log('\nContent:\n');
      console.log(d.content);
    });
  }

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('End of Task');
  console.log('═══════════════════════════════════════════════════════════');
})().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
