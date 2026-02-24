#!/usr/bin/env node

/**
 * Mission Control Auto-Work
 * 
 * Takes an agent handle, finds tasks, and spawns sub-agents to work on them.
 * 
 * Usage:
 *   node mission-control/auto-work.js --agent thoko
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { execSync } = require('child_process');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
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

/**
 * Runs the mc.js CLI for task updates to maintain pattern consistency
 */
function mcCli(command) {
  try {
    const result = execSync(`node mc.js ${command}`, { encoding: 'utf8', env: { ...process.env, DOTENV_CONFIG_SILENT: 'true' } });
    // Remove potential dotenv noise if SILENT doesn't work
    const cleanResult = result.replace(/\[dotenv@[\s\S]*?\][\s\S]*?\n/, '').trim();
    try {
      return JSON.parse(cleanResult);
    } catch (e) {
      // If still not JSON, return the raw string if it's not empty
      return cleanResult;
    }
  } catch (e) {
    console.error(`CLI error: ${command}`, e.message);
    return null;
  }
}

async function main() {
  const argv = yargs(hideBin(process.argv))
    .option('agent', { type: 'string', demandOption: true, describe: 'Agent handle to work for' })
    .help()
    .argv;

  const agentHandle = argv.agent;
  const agent = await getAgentByHandle(agentHandle);

  console.log(`Checking tasks for ${agentHandle} (ID: ${agent.id})...`);

  // Query tasks assigned to this agent with status 'assigned' or 'in_progress'
  const { data: tasks, error } = await sb.from('mc_tasks')
    .select('*')
    .contains('assigned_agent_ids', [agent.id])
    .in('status', ['assigned', 'in_progress']);

  await must(tasks, error);

  if (!tasks.length) {
    console.log('No tasks found.');
    return;
  }

  console.log(`Found ${tasks.length} tasks. Spawning sub-agents...`);

  for (const task of tasks) {
    console.log(`\n--- Working on Task: ${task.title} (${task.id}) ---`);

    // 1. Mark as in_progress if it was just assigned
    if (task.status === 'assigned') {
      mcCli(`tasks:set-status --task ${task.id} --status in_progress`);
      mcCli(`msg:post --task ${task.id} --as ${agentHandle} --content "Starting work on this task..."`);
    } else {
      mcCli(`msg:post --task ${task.id} --as ${agentHandle} --content "Resuming work..."`);
    }

    // 2. Prepare sub-agent prompt
    const subAgentPrompt = `
      You are working as agent "${agentHandle}" on Mission Control Task: "${task.title}".
      
      TASK DESCRIPTION:
      ${task.description || 'No description provided.'}
      
      YOUR GOAL:
      Complete the task as described. If it requires research, perform it. If it requires code, write it. 
      Update the task thread periodically if the work is long, but for now, aim to complete the request.
      
      When finished, provide a concise summary of what you did.
    `.trim();

    // 3. Dispatch the work
    // In OpenClaw, spawning usually happens via a tool call. 
    // This script will output the work block which the parent agent will see.
    
    console.log(`\nMISSION_CONTROL_WORK_START`);
    console.log(`TASK_ID: ${task.id}`);
    console.log(`AGENT: ${agentHandle}`);
    console.log(`TITLE: ${task.title}`);
    console.log(`DESCRIPTION: ${task.description}`);
    console.log(`MISSION_CONTROL_WORK_END\n`);

    mcCli(`msg:post --task ${task.id} --as ${agentHandle} --content "Auto-work system initiated for this task. Processing..."`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
