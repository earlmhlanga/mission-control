require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { createClient } = require('@supabase/supabase-js');
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

(async () => {
  const { data: agents, error } = await sb.from('mc_agents').select('id,handle,display_name,role,status').order('display_name');
  if (error) throw error;
  console.log('AGENTS:');
  agents.forEach(a => console.log(`- ${a.display_name} (@${a.handle}) - ${a.role} [${a.status}] ID: ${a.id}`));
})();
