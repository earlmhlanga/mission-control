require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { createClient } = require('@supabase/supabase-js');
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const parentTaskId = '6a4869c0-bce0-49e5-a958-6eb1652b7bf7';

(async () => {
  // Get the parent task to find the project_id
  const { data: parentTask, error: parentError } = await sb
    .from('mc_tasks')
    .select('project_id')
    .eq('id', parentTaskId)
    .maybeSingle();
  
  if (parentError || !parentTask) {
    console.log('Could not find parent task:', parentError?.message || 'Not found');
    return;
  }
  
  const projectId = parentTask.project_id;
  console.log(`Using project_id: ${projectId}\n`);

  const tasksToCreate = [
    // Mesh (Developer/Builder) - Critical & High Priority Technical Tasks
    {
      title: 'Enable gzip/brotli compression on wiggledigital.co.za',
      description: 'Based on Thoko\'s audit: Compression is currently NOT enabled. Enable gzip or brotli compression via server config (Apache/nginx) or Cloudflare settings. Target: reduce transfer size by 60-80%.',
      assigned_agent_ids: ['5b98f50c-0a65-4ec9-b3ea-c5d7e0da72b8'],
      priority: 10,
      due_at: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      title: 'Configure and optimize caching strategy',
      description: 'Based on Thoko\'s audit: Review current caching setup (WP Rocket + Super Page Cache for Cloudflare detected). Choose ONE primary caching strategy, eliminate conflicts, optimize cache policies. Ensure HTML edge caching is working properly.',
      assigned_agent_ids: ['5b98f50c-0a65-4ec9-b3ea-c5d7e0da72b8'],
      priority: 9,
      due_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      title: 'Implement CSS and JavaScript minification',
      description: 'Based on Thoko\'s audit: Minify CSS and JavaScript files. Use WP Rocket or Autoptimize plugin. Ensure no breaking changes after minification. Target: reduce render-blocking resources.',
      assigned_agent_ids: ['5b98f50c-0a65-4ec9-b3ea-c5d7e0da72b8'],
      priority: 8,
      due_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      title: 'Set up image CDN and lazy loading',
      description: 'Based on Thoko\'s audit: Configure image CDN (Cloudflare Images or similar). Implement lazy loading for images below the fold. Target: improve LCP and overall page speed.',
      assigned_agent_ids: ['5b98f50c-0a65-4ec9-b3ea-c5d7e0da72b8'],
      priority: 6,
      due_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    },
    
    // Profv2 (Visual Artist/Designer) - Image Optimization
    {
      title: 'Optimize homepage and key page images',
      description: 'Based on Thoko\'s audit: Compress and optimize all images on homepage and key landing pages. Use WebP format where possible. Ensure images are properly sized (not serving 2000px images in 500px containers). Target: 60% file size reduction.',
      assigned_agent_ids: ['f8403e98-708e-42a4-a3a0-d42088df28b8'],
      priority: 8,
      due_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    },
    
    // Noma (SEO Strategist) - SEO Tasks
    {
      title: 'Create and submit XML sitemap',
      description: 'Based on Thoko\'s audit: Generate XML sitemap including all important pages. Submit to Google Search Console and Bing Webmaster Tools. Ensure sitemap is referenced in robots.txt.',
      assigned_agent_ids: ['75fe98ee-f29a-4f89-a37a-b0ad6525c53e'],
      priority: 6,
      due_at: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      title: 'Set up Google Search Console and submit site',
      description: 'Based on Thoko\'s audit: Verify site ownership in Google Search Console. Submit sitemap. Check for indexing issues, mobile usability errors, and Core Web Vitals reports.',
      assigned_agent_ids: ['75fe98ee-f29a-4f89-a37a-b0ad6525c53e'],
      priority: 7,
      due_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
    
    // Sasha (Content Writer) - Content Strategy
    {
      title: 'Develop content strategy based on audit findings',
      description: 'Based on Thoko\'s audit recommendations: Create dedicated service pages, develop pillar content (3000+ word guides), plan blog strategy with regular technical/industry content, outline case studies for showcase.',
      assigned_agent_ids: ['a81f7288-f230-4a5d-921f-0b4d58e9cc02'],
      priority: 5,
      due_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];

  console.log('Creating tasks based on Thoko\'s recommendations...\n');
  
  for (const task of tasksToCreate) {
    const { data, error } = await sb.from('mc_tasks').insert({
      title: task.title,
      description: task.description,
      status: 'assigned',
      priority: task.priority,
      assigned_agent_ids: task.assigned_agent_ids,
      due_at: task.due_at,
      project_id: projectId,
    }).select('id,title,status,priority').single();
    
    if (error) {
      console.log(`❌ Error creating "${task.title}":`, error.message);
    } else {
      console.log(`✅ Created: "${data.title}"`);
      console.log(`   ID: ${data.id}`);
      console.log(`   Priority: ${data.priority} | Status: ${data.status}\n`);
    }
  }
  
  console.log('Done!');
})();
