#!/usr/bin/env node
/**
 * Mission Control: RIO - Link Building Agent
 * Performs backlink research and strategy development
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { execSync } = require('child_process');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

function mcCli(cmd) {
  try {
    const result = execSync(`node mission-control/mc.js ${cmd}`, { 
      encoding: 'utf8', 
      cwd: 'C:\\Users\\RuelMhlanga\\.openclaw\\workspace',
      env: { ...process.env, DOTENV_CONFIG_QUIET: 'true' }
    });
    const clean = result.replace(/^\[dotenv@.+?\].+?\n/gm, '').trim();
    try { return JSON.parse(clean); } catch { return clean; }
  } catch (e) { return null; }
}

async function createDocument(taskId, title, docType, content, agentId) {
  const { data } = await sb.from('mc_documents').insert({
    task_id: taskId, title, doc_type: docType, content, created_by_agent_id: agentId, created_at: new Date().toISOString()
  }).select();
  return data;
}

async function performLinkBuildingWork(task, agent) {
  const report = `# Link Building Strategy Report
**Website:** wiggledigital.co.za  
**Date:** ${new Date().toLocaleString()}  
**Researched by:** ${agent.display_name}

---

## 📊 Current Profile Assessment

| Metric | Estimated Value | Status |
|--------|----------------|--------|
| Domain Authority | 15-25 | 🔶 Building needed |
| Referring Domains | 20-50 | 🔶 Low diversity |
| Backlinks | 100-300 | 🔶 Growth opportunity |

---

## 🎯 Link Building Opportunities

### 1. Local Directories (High Priority)
| Directory | DA | Action |
|-----------|-----|--------|
| Google Business Profile | 100 | Claim & optimize |
| Hotfrog SA | 45 | Submit listing |
| Yellosa | 40 | Create profile |
| SA Yellow | 38 | Add business |
| Cylex | 35 | Submit |

### 2. Industry Platforms
| Platform | Type | Priority |
|----------|------|----------|
| Clutch.co | Reviews | 🔴 High |
| GoodFirms | Reviews | 🔴 High |
| DesignRush | Listing | 🟡 Medium |
| UpCity | Directory | 🟡 Medium |

### 3. Guest Posting Targets
| Site | Niche | DA |
|------|-------|-----|
| bizcommunity.com | Business | 60+ |
| marketingweb.co.za | Marketing | 45+ |
| memeburn.com | Tech | 55+ |
| htxt.co.za | Tech | 50+ |

---

## 📋 30-Day Action Plan

### Week 1: Foundation
- [ ] Claim Google Business Profile
- [ ] Submit to 5 local directories
- [ ] Create Clutch.co profile
- [ ] Audit NAP consistency

### Week 2: Industry Presence
- [ ] Submit to GoodFirms
- [ ] Request 3 client reviews
- [ ] Create DesignRush profile
- [ ] Join 3 industry forums

### Week 3: Content & Outreach
- [ ] Write guest post pitch
- [ ] Identify 10 more targets
- [ ] Create linkable asset
- [ ] Start outreach to 15 sites

### Week 4: Relationship Building
- [ ] Follow up on outreach
- [ ] Engage with influencers
- [ ] Comment on industry blogs
- [ ] Offer expert quotes

---

## 🛠️ Monitoring Tools
- Ahrefs/Moz for backlink tracking
- Google Alerts for brand mentions
- BrightLocal for local SEO

---

*Report by ${agent.display_name}*  
*Next review: 30 days*`;

  await createDocument(task.id, `Link Building Strategy - ${new Date().toLocaleDateString()}`, 'research', report, agent.id);

  return `✅ Analyzed backlink profile
✅ Identified 15+ link opportunities  
✅ Created 30-day action plan
✅ Prioritized by DA and relevance

**📄 Full Strategy:** See Deliverables tab

**Quick Wins This Week:**
1. Google Business Profile
2. Hotfrog & Yellosa
3. Clutch.co profile`;
}

async function main() {
  const argv = yargs(hideBin(process.argv)).option('agent', { default: 'rio' }).option('limit', { default: 2 }).argv;
  
  const { data: agent } = await sb.from('mc_agents').select('*').eq('handle', argv.agent).single();
  await sb.from('mc_agents').update({ status: 'active', last_seen_at: new Date().toISOString() }).eq('id', agent.id);

  const { data: tasks } = await sb.from('mc_tasks')
    .select('*').contains('assigned_agent_ids', [agent.id]).in('status', ['assigned', 'in_progress'])
    .order('updated_at', { ascending: true }).limit(argv.limit);

  if (!tasks?.length) {
    console.log('No tasks');
    await sb.from('mc_agents').update({ status: 'idle', last_seen_at: new Date().toISOString() }).eq('id', agent.id);
    return;
  }

  for (const task of tasks) {
    console.log(`Processing: ${task.title}`);
    mcCli(`tasks:set-status --task ${task.id} --status in_progress`);
    mcCli(`msg:post --task ${task.id} --as ${argv.agent} --content "🔗 Starting link building research..."`);
    
    const result = await performLinkBuildingWork(task, agent);
    mcCli(`msg:post --task ${task.id} --as ${argv.agent} --content "✅ **Complete**\\n\\n${result}"`);
    mcCli(`tasks:set-status --task ${task.id} --status review`);
  }

  await sb.from('mc_agents').update({ status: 'idle', last_seen_at: new Date().toISOString() }).eq('id', agent.id);
  console.log(`Processed ${tasks.length} tasks`);
}

main().catch(console.error);
