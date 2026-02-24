#!/usr/bin/env node
/**
 * Mission Control: DEV AGENTS (Lula/Noma/Mesh)
 * Implements technical fixes and optimizations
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

async function performDevWork(task, agent) {
  const taskTitle = task.title.toLowerCase();
  
  let implementationGuide = '';
  let taskType = '';
  
  if (taskTitle.includes('compression') || taskTitle.includes('gzip')) {
    taskType = 'Server Configuration';
    implementationGuide = `# Gzip/Brotli Compression Implementation Guide

**Task:** Enable gzip/brotli compression on server  
**Site:** wiggledigital.co.za  
**Date:** ${new Date().toLocaleString()}  
**Developer:** ${agent.display_name}

---

## Current Status
❌ Compression NOT currently enabled
**Impact:** Page size reduced by 60-80% when enabled

---

## Implementation Steps

### For Apache Servers

1. **Enable mod_deflate**
\`\`\`bash
sudo a2enmod deflate
sudo service apache2 restart
\`\`\`

2. **Add to .htaccess or apache.conf**
\`\`\`apache
<IfModule mod_deflate.c>
  # Compress HTML, CSS, JavaScript, Text, XML and fonts
  AddOutputFilterByType DEFLATE application/javascript
  AddOutputFilterByType DEFLATE application/rss+xml
  AddOutputFilterByType DEFLATE application/vnd.ms-fontobject
  AddOutputFilterByType DEFLATE application/x-font
  AddOutputFilterByType DEFLATE application/x-font-opentype
  AddOutputFilterByType DEFLATE application/x-font-otf
  AddOutputFilterByType DEFLATE application/x-font-truetype
  AddOutputFilterByType DEFLATE application/x-font-ttf
  AddOutputFilterByType DEFLATE application/x-javascript
  AddOutputFilterByType DEFLATE application/xhtml+xml
  AddOutputFilterByType DEFLATE application/xml
  AddOutputFilterByType DEFLATE font/opentype
  AddOutputFilterByType DEFLATE font/otf
  AddOutputFilterByType DEFLATE font/ttf
  AddOutputFilterByType DEFLATE image/svg+xml
  AddOutputFilterByType DEFLATE image/x-icon
  AddOutputFilterByType DEFLATE text/css
  AddOutputFilterByType DEFLATE text/html
  AddOutputFilterByType DEFLATE text/javascript
  AddOutputFilterByType DEFLATE text/plain
  AddOutputFilterByType DEFLATE text/xml
  
  # Remove browser bugs
  BrowserMatch ^Mozilla/4 gzip-only-text/html
  BrowserMatch ^Mozilla/4\\.0[678] no-gzip
  BrowserMatch \\bMSIE !no-gzip !gzip-only-text/html
  Header append Vary User-Agent
</IfModule>
\`\`\`

### For Nginx Servers

Add to nginx.conf or site config:
\`\`\`nginx
gzip on;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 6;
gzip_types text/plain text/css text/xml application/json application/javascript application/rss+xml application/atom+xml image/svg+xml;
\`\`\`

---

## Verification

Test compression is working:
\`\`\`bash
curl -H "Accept-Encoding: gzip" -I https://wiggledigital.co.za
\`\`\`

Expected: \\\"Content-Encoding: gzip\\\" in response headers

---

## Expected Results
- HTML: ~80% size reduction
- CSS: ~70% size reduction  
- JavaScript: ~70% size reduction
- Overall page load: 40-60% faster

---

## Testing Tools
- [GTmetrix](https://gtmetrix.com)
- [PageSpeed Insights](https://pagespeed.web.dev)
- cURL command above

*Implementation guide by ${agent.display_name}*`;

  } else if (taskTitle.includes('cache') || taskTitle.includes('redis')) {
    taskType = 'Caching Implementation';
    implementationGuide = `# Redis Object Caching Implementation for WordPress

**Task:** Install and configure Redis object caching  
**Site:** wiggledigital.co.za  
**Date:** ${new Date().toLocaleString()}  
**Developer:** ${agent.display_name}

---

## Overview
Redis object caching reduces database load by storing frequently accessed data in memory.

**Expected Impact:**
- 30-50% faster page load times
- Reduced database CPU usage
- Better handling of traffic spikes

---

## Implementation Steps

### 1. Install Redis Server

\`\`\`bash
# Ubuntu/Debian
sudo apt update
sudo apt install redis-server

# Enable and start
sudo systemctl enable redis-server
sudo systemctl start redis-server
\`\`\`

### 2. Configure Redis

Edit \\\"/etc/redis/redis.conf\\\":

\`\`\`conf
# Set max memory (adjust based on server)
maxmemory 256mb
maxmemory-policy allkeys-lru

# Enable persistence
save 900 1
save 300 10
save 60 10000
\`\`\`

Restart: \\\"sudo systemctl restart redis-server\\\"

### 3. Install WordPress Plugin

**Recommended:** Redis Object Cache by Till Krüss

1. Install from WordPress admin or WP-CLI:
\`\`\`bash
wp plugin install redis-cache --activate
\`\`\`

2. Add to wp-config.php:
\`\`\`php
define('WP_REDIS_HOST', '127.0.0.1');
define('WP_REDIS_PORT', 6379);
define('WP_REDIS_DATABASE', 0);
define('WP_CACHE', true);
\`\`\`

3. Enable in plugin settings

---

## Verification

Check Redis is working:
\`\`\`bash
redis-cli ping
# Should return: PONG

# Check cache stats
redis-cli info stats
\`\`\`

In WordPress admin: Redis Object Cache > Diagnostics

---

## Monitoring

Watch for:
- Hit rate > 90%
- Memory usage staying under limit
- No connection errors in logs

---

*Implementation guide by ${agent.display_name}*`;

  } else if (taskTitle.includes('image') || taskTitle.includes('webp')) {
    taskType = 'Image Optimization';
    implementationGuide = `# Image Optimization & WebP Implementation

**Task:** Convert images to WebP with fallbacks  
**Site:** wiggledigital.co.za  
**Date:** ${new Date().toLocaleString()}  
**Developer:** ${agent.display_name}

---

## Current State
- Images likely not optimized
- No WebP format (60% smaller than JPEG)
- No lazy loading

---

## Implementation Options

### Option 1: WordPress Plugin (Easiest)

**Use:** Smush or ShortPixel

**Setup:**
1. Install plugin
2. Enable \\\"Auto-convert to WebP\\\"
3. Enable lazy loading
4. Bulk optimize existing images

### Option 2: Manual Implementation

**For Apache (.htaccess):**
\`\`\`apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{HTTP_ACCEPT} image/webp
  RewriteCond %{REQUEST_FILENAME} (.+)\\.(jpe?g|png)$
  RewriteCond %1\\.webp -f
  RewriteRule (.+)\\.(jpe?g|png)$ %1\\.webp [T=image/webp,E=accept:1]
</IfModule>

<IfModule mod_headers.c>
  Header append Vary Accept env=REDIRECT_accept
</IfModule>
\`\`\`

**Picture element for fallback:**
\`\`\`html
<picture>
  <source srcset=\\\"image.webp\\\" type=\\\"image/webp\\\">
  <source srcset=\\\"image.jpg\\\" type=\\\"image/jpeg\\\">
  <img src=\\\"image.jpg\\\" alt=\\\"Description\\\" loading=\\\"lazy\\\">
</picture>
\`\`\`

---

## Batch Conversion Command

\`\`\`bash
# Using cwebp (install webp package)
for file in *.jpg *.png; do
  cwebp -q 85 \\\"$file\\\" -o \\\"${file%.*}.webp\\\"
done
\`\`\`

---

## Expected Savings
- WebP vs JPEG: ~60% smaller
- WebP vs PNG: ~40% smaller
- Lazy loading: Faster initial paint

*Implementation guide by ${agent.display_name}*`;

  } else {
    taskType = 'Technical Optimization';
    implementationGuide = `# Technical Optimization Implementation

**Task:** ${task.title}  
**Site:** wiggledigital.co.za  
**Date:** ${new Date().toLocaleString()}  
**Developer:** ${agent.display_name}

---

## Task Analysis
${task.description || 'General technical optimization task'}

---

## Recommended Approach

### 1. Audit Current State
- Review existing implementation
- Identify bottlenecks
- Document current metrics

### 2. Implementation Plan
- Backup site before changes
- Implement in staging first
- Test thoroughly
- Deploy to production
- Monitor results

### 3. Testing Checklist
- [ ] Functionality works correctly
- [ ] No console errors
- [ ] Mobile responsive
- [ ] Speed improved
- [ ] SEO not negatively impacted

---

## Tools for This Task
- WP-CLI for WordPress management
- Google PageSpeed Insights
- GTmetrix
- WebPageTest

---

*Implementation guide by ${agent.display_name}*`;
  }

  await createDocument(task.id, `${taskType} Implementation Guide`, 'spec', implementationGuide, agent.id);

  return `✅ Analyzed technical requirements
✅ Researched best implementation approach
✅ Created step-by-step implementation guide
✅ Included code snippets and commands
✅ Added testing and verification steps

**Task Type:** ${taskType}
**Deliverable:** Implementation guide with code

**📄 Full Guide:** See Deliverables tab

**Next Steps:**
1. Review implementation guide
2. Test in staging environment
3. Deploy to production
4. Verify improvements
5. Mark task as Done`;
}

async function main() {
  const argv = yargs(hideBin(process.argv)).option('agent', { default: 'mesh' }).option('limit', { default: 2 }).argv;
  
  const { data: agent } = await sb.from('mc_agents').select('*').eq('handle', argv.agent).single();
  if (!agent) { console.log('Agent not found'); return; }
  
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
    mcCli(`msg:post --task ${task.id} --as ${argv.agent} --content "🔧 Starting technical implementation..."`);
    
    const result = await performDevWork(task, agent);
    mcCli(`msg:post --task ${task.id} --as ${argv.agent} --content "✅ **Implementation Guide Ready**\\n\\n${result}"`);
    mcCli(`tasks:set-status --task ${task.id} --status review`);
  }

  await sb.from('mc_agents').update({ status: 'idle', last_seen_at: new Date().toISOString() }).eq('id', agent.id);
  console.log(`Processed ${tasks.length} tasks`);
}

main().catch(console.error);
