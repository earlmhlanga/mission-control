#!/usr/bin/env node

/**
 * Agent heartbeat worker.
 * - Polls Supabase for tasks assigned to the given agent handle.
 * - If tasks exist, posts a short message to each task thread.
 *
 * This is intentionally conservative (doesn't change task status) so we can
 * iterate safely.
 */

require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { createClient } = require('@supabase/supabase-js');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in mission-control/.env');
  process.exit(1);
}

const sb = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function must(data, error) {
  if (error) throw error;
  return data;
}

async function main() {
  const argv = yargs(hideBin(process.argv))
    .option('agent', { type: 'string', demandOption: true, describe: 'agent handle (boss|thoko|mesh)' })
    .option('limit', { type: 'number', default: 5 })
    .parse();

  const handle = argv.agent;

  const agent = await must(
    ...(await (async () => {
      const r = await sb.from('mc_agents').select('*').eq('handle', handle).maybeSingle();
      return [r.data, r.error];
    })())
  );
  if (!agent) throw new Error(`Unknown agent handle: ${handle}`);

  // Mark agent as active + last seen
  await sb.from('mc_agents').update({ last_seen_at: new Date().toISOString(), status: 'active' }).eq('id', agent.id);

  const { data: tasks, error: tasksErr } = await sb
    .from('mc_tasks')
    .select('id,title,status,updated_at')
    .in('status', ['assigned', 'in_progress', 'review', 'blocked'])
    .contains('assigned_agent_ids', [agent.id])
    .order('updated_at', { ascending: false })
    .limit(argv.limit);
  await must(tasks, tasksErr);

  if (!tasks || tasks.length === 0) {
    await sb.from('mc_agents').update({ status: 'idle', last_seen_at: new Date().toISOString() }).eq('id', agent.id);
    console.log(`[${handle}] HEARTBEAT_OK (no assigned tasks)`);
    return;
  }

  for (const t of tasks) {
    const content = `HEARTBEAT: ${agent.display_name} is awake. I see task **${t.title}** (status: ${t.status}). Reply with what you want me to do next on this task.`;
    const { error: msgErr } = await sb.from('mc_task_messages').insert({
      task_id: t.id,
      author_type: 'agent',
      author_agent_id: agent.id,
      content,
    });
    if (msgErr) throw msgErr;
  }

  await sb.from('mc_agents').update({ status: 'idle', last_seen_at: new Date().toISOString() }).eq('id', agent.id);
  console.log(`[${handle}] posted heartbeat messages to ${tasks.length} task(s)`);
}

main().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
