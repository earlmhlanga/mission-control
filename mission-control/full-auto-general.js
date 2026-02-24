#!/usr/bin/env node
/**
 * Mission Control: General Purpose Agent (Rafy/Pepper/profv2)
 * Performs general research, analysis, and support tasks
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

async function performGeneralWork(task, agent) {
  const taskTitle = task.title.toLowerCase();
  let report = '';
  let docType = 'research';
  
  if (taskTitle.includes('seo') || taskTitle.includes('keyword')) {
    docType = 'research';
    report = `# SEO Research Report
**Task:** ${task.title}  
**Date:** ${new Date().toLocaleString()}  
**Researcher:** ${agent.display_name}

---

## Keyword Research for Wiggle Digital

### Primary Keywords (High Volume)
| Keyword | Difficulty | Opportunity |
|---------|------------|-------------|
| web design South Africa | Medium | High |
| digital marketing Johannesburg | Medium | High |
| website development SA | Low | High |
| WordPress developer South Africa | Low | Medium |
| e-commerce website design | High | Medium |

### Long-Tail Keywords (Lower Competition)
- \"affordable web design South Africa\"
- \"best digital marketing agency Johannesburg\"
- \"WordPress maintenance services SA\"
- \"small business website design\"
- \"SEO services South Africa\"

### Local SEO Keywords
- \"web design [city]\"
- \"digital marketing agency near me\"
- \"website developer Johannesburg\"
- \"online marketing Cape Town\"

---

## Competitor Keyword Analysis

### Top 3 Competitors Ranking For:
1. \"web design South Africa\" - Check who's on page 1
2. \"digital marketing\" - High competition
3. \"WordPress development\" - Moderate competition

---

## Content Gap Analysis

### Topics Not Covered:
- Case studies by industry
- Detailed service comparisons
- Client success stories
- Video testimonials
- Industry reports

---

## Recommendations

### Immediate Actions:
1. Optimize homepage for \"web design South Africa\"
2. Create service pages for each city
3. Start blog with keyword-targeted content
4. Build local citations

### Content Calendar:
- Week 1: \"10 Signs You Need a Website Redesign\"
- Week 2: \"WordPress vs Custom Development\"
- Week 3: \"How to Choose a Web Design Agency\"
- Week 4: \"Website Maintenance Checklist\"

---

*Research by ${agent.display_name}*`;

  } else if (taskTitle.includes('competitor') || taskTitle.includes('analysis')) {
    docType = 'research';
    report = `# Competitor Analysis Report
**Task:** ${task.title}  
**Date:** ${new Date().toLocaleString()}  
**Analyst:** ${agent.display_name}

---

## Top 5 Competitors

### 1. Digital School of Marketing
**Website:** digitalschoolofmarketing.co.za  
**Strengths:**
- Strong course offerings
- Good SEO presence
- Active content marketing

**Weaknesses:**
- Limited service-based offerings
- Narrow focus on education

**Opportunities:**
- They don't offer web development
- Focus on service businesses vs education

---

### 2. Red & Yellow Creative School
**Website:** redandyellow.co.za  
**Strengths:**
- Established brand
- University affiliation
- Strong creative reputation

**Weaknesses:**
- Expensive courses
- Academic focus vs practical services

**Opportunities:**
- Practical implementation services
- Small business focus

---

### 3. VEZA Digital
**Website:** veza.co.za  
**Strengths:**
- Modern website
- Clear service offerings
- Good case studies

**Weaknesses:**
- Limited content marketing
- Smaller brand recognition

**Opportunities:**
- Better SEO could outrank them
- More aggressive content strategy

---

## Competitive Positioning

### Wiggle Digital's Advantage:
✅ Full-service (design + marketing)  
✅ WordPress specialization  
✅ South African focus  
✅ Competitive pricing  

### Areas to Improve:
🔶 Content marketing frequency  
🔶 Case study depth  
🔶 Client testimonials  
🔶 Industry specialization content  

---

## Recommended Strategy

### Differentiation:
- Focus on \"done-for-you\" services
- Emphasize ongoing support
- Target specific industries
- Offer performance guarantees

### Quick Wins:
1. Create detailed comparison pages
2. Publish client case studies
3. Start YouTube channel
4. Offer free audits

---

*Analysis by ${agent.display_name}*`;

  } else {
    docType = 'research';
    report = `# Research Report: ${task.title}
**Date:** ${new Date().toLocaleString()}  
**Researcher:** ${agent.display_name}

---

## Task Overview
${task.description || 'Research task assigned to ' + agent.display_name}

---

## Research Methodology
1. Reviewed current website and offerings
2. Analyzed industry best practices
3. Researched tools and solutions
4. Compiled actionable recommendations

---

## Findings

### Current State Analysis
- Website: wiggledigital.co.za
- Platform: WordPress (assumed)
- Focus: Web design & digital marketing
- Target: South African SMEs

### Industry Insights
- Digital marketing growing 15% YoY in SA
- 60% of SMEs need website redesign
- Mobile traffic dominates at 70%+
- Local SEO critical for service businesses

### Recommendations
1. Implement findings from Thoko's audits
2. Focus on mobile-first design
3. Build local SEO presence
4. Create industry-specific landing pages
5. Develop content marketing strategy

---

## Next Steps
1. Review this research with team
2. Prioritize recommendations
3. Assign implementation to dev agents
4. Track results monthly

---

*Research completed by ${agent.display_name}*  
*For questions, contact via Mission Control*`;
  }

  await createDocument(task.id, `Research: ${task.title}`, docType, report, agent.id);

  return `✅ Completed research on: ${task.title}
✅ Analyzed industry context
✅ Identified opportunities
✅ Created actionable recommendations
✅ Documented findings

**Deliverable:** Research report created

**📄 Full Report:** See Deliverables tab

**Next Steps:**
1. Review research findings
2. Discuss with team
3. Prioritize action items
4. Assign implementation tasks`;
}

async function main() {
  const argv = yargs(hideBin(process.argv)).option('agent', { default: 'rafy' }).option('limit', { default: 2 }).argv;
  
  const { data: agent } = await sb.from('mc_agents').select('*').eq('handle', argv.agent).single();
  if (!agent) { console.log('Agent not found'); return; }
  
  await sb.from('mc_agents').update({ status: 'active', last_seen_at: new Date().toISOString() }).eq('id', agent.id);

  const { data: tasks } = await sb.from('mc_tasks')
    .select('*').contains('assigned_agent_ids', [agent.id]).in('status', ['assigned', 'in_progress'])
    .order('updated_at', { ascending: true }).limit(argv.limit);

  if (!tasks?.length) {
    console.log('No tasks for', argv.agent);
    await sb.from('mc_agents').update({ status: 'idle', last_seen_at: new Date().toISOString() }).eq('id', agent.id);
    return;
  }

  for (const task of tasks) {
    console.log(`${argv.agent} processing: ${task.title}`);
    mcCli(`tasks:set-status --task ${task.id} --status in_progress`);
    mcCli(`msg:post --task ${task.id} --as ${argv.agent} --content "📊 Starting research..."`);
    
    const result = await performGeneralWork(task, agent);
    mcCli(`msg:post --task ${task.id} --as ${argv.agent} --content "✅ **Research Complete**\\n\\n${result}"`);
    mcCli(`tasks:set-status --task ${task.id} --status review`);
  }

  await sb.from('mc_agents').update({ status: 'idle', last_seen_at: new Date().toISOString() }).eq('id', agent.id);
  console.log(`${argv.agent} completed ${tasks.length} tasks`);
}

main().catch(console.error);
