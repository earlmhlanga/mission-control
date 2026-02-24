const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function checkDeliverables() {
  const taskId = process.argv[2] || '6a4869c0-bce0-49e5-a958-6eb1652b7bf7';
  
  console.log('Checking deliverables for task:', taskId);
  console.log('');
  
  const { data, error } = await sb.from('mc_documents')
    .select('id, title, doc_type, content, created_at, agent:created_by_agent_id(display_name)')
    .eq('task_id', taskId)
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('Error:', error);
    process.exit(1);
  }
  
  if (!data || data.length === 0) {
    console.log('No deliverables found for this task.');
    return;
  }
  
  console.log(`Found ${data.length} deliverable(s):\n`);
  
  data.forEach((doc, i) => {
    console.log(`${i + 1}. ${doc.title}`);
    console.log(`   Type: ${doc.doc_type}`);
    console.log(`   Created: ${new Date(doc.created_at).toLocaleString()}`);
    console.log(`   By: ${doc.agent?.display_name || 'Unknown'}`);
    console.log(`   Content preview: ${doc.content.substring(0, 150)}...`);
    console.log('');
  });
}

checkDeliverables();
