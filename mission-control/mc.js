#!/usr/bin/env node

/**
 * Mission Control CLI (Supabase)
 *
 * Usage examples:
 *   node mc.js agents:list
 *   node mc.js tasks:create --title "Test" --description "..." --assign thoko,mesh
 *   node mc.js tasks:list --assigned thoko --status assigned,in_progress
 *   node mc.js msg:post --task <uuid> --as thoko --content "Update..."
 */

require('dotenv').config();
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');
const { createClient } = require('@supabase/supabase-js');

// Silence dotenv-expand or similar injection logs if they appear on stderr
const originalConsoleError = console.error;
console.error = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('[dotenv@')) return;
  originalConsoleError(...args);
};

const originalConsoleLog = console.log;
console.log = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('[dotenv@')) return;
  originalConsoleLog(...args);
};

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example -> .env and fill values from Supabase Project Settings.');
  process.exit(1);
}

const sb = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function must(data, error) {
  if (error) throw error;
  return data;
}

async function getAgentByHandle(handle) {
  const { data, error } = await sb.from('mc_agents').select('*').eq('handle', handle).maybeSingle();
  await must(data, error);
  if (!data) throw new Error(`Unknown agent handle: ${handle}`);
  return data;
}

function csv(v) {
  if (!v) return [];
  return String(v).split(',').map(s => s.trim()).filter(Boolean);
}

yargs(hideBin(process.argv))
  .command('agents:list', 'List agents', () => {}, async () => {
    const { data, error } = await sb.from('mc_agents').select('*').order('handle');
    await must(data, error);
    console.log(JSON.stringify(data, null, 2));
  })
  .command('tasks:create', 'Create a task', (y) => y
    .option('title', { type: 'string', demandOption: true })
    .option('description', { type: 'string' })
    .option('assign', { type: 'string', describe: 'comma handles: thoko,mesh' })
    .option('priority', { type: 'number', default: 0 })
    .option('project', { type: 'string', describe: 'project slug', default: 'wiggle-digital-wp-optimisation' })
  , async (argv) => {
    const handles = csv(argv.assign);
    let assignedIds = [];
    for (const h of handles) assignedIds.push((await getAgentByHandle(h)).id);

    // Get project id by slug
    const { data: project, error: pErr } = await sb.from('mc_projects').select('id').eq('slug', argv.project).single();
    if (pErr || !project) throw new Error(`Unknown project slug: ${argv.project}`);

    const { data: task, error } = await sb.from('mc_tasks')
      .insert({
        title: argv.title,
        description: argv.description || null,
        status: assignedIds.length ? 'assigned' : 'inbox',
        priority: argv.priority,
        assigned_agent_ids: assignedIds,
        project_id: project.id,
      })
      .select('*')
      .single();
    await must(task, error);

    console.log(JSON.stringify(task, null, 2));
  })
  .command('tasks:list', 'List tasks', (y) => y
    .option('status', { type: 'string', describe: 'csv statuses' })
    .option('assigned', { type: 'string', describe: 'agent handle' })
  , async (argv) => {
    let q = sb.from('mc_tasks').select('*').order('updated_at', { ascending: false });

    const statuses = csv(argv.status);
    if (statuses.length) q = q.in('status', statuses);

    if (argv.assigned) {
      const a = await getAgentByHandle(argv.assigned);
      // array contains
      q = q.contains('assigned_agent_ids', [a.id]);
    }

    const { data, error } = await q;
    await must(data, error);
    console.log(JSON.stringify(data, null, 2));
  })
  .command('tasks:set-status', 'Update task status', (y) => y
    .option('task', { type: 'string', demandOption: true })
    .option('status', { type: 'string', demandOption: true })
  , async (argv) => {
    const { data, error } = await sb.from('mc_tasks')
      .update({ status: argv.status })
      .eq('id', argv.task)
      .select('*')
      .single();
    await must(data, error);
    console.log(JSON.stringify(data, null, 2));
  })
  .command('msg:post', 'Post a message to a task thread as an agent', (y) => y
    .option('task', { type: 'string', demandOption: true })
    .option('as', { type: 'string', demandOption: true, describe: 'agent handle' })
    .option('content', { type: 'string', demandOption: true })
  , async (argv) => {
    const a = await getAgentByHandle(argv.as);
    const { data, error } = await sb.from('mc_task_messages')
      .insert({
        task_id: argv.task,
        author_type: 'agent',
        author_agent_id: a.id,
        content: argv.content,
      })
      .select('*')
      .single();
    await must(data, error);

    // Touch task updated_at by updating status to itself (cheap) or do nothing; updated_at trigger only runs on update.
    await sb.from('mc_tasks').update({ updated_at: new Date().toISOString() }).eq('id', argv.task);

    console.log(JSON.stringify(data, null, 2));
  })
  .demandCommand(1)
  .strict()
  .help()
  .parse();
