export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    if (url.pathname === '/api/feedback') {
      const { results } = await env.feedback_db.prepare(
        'SELECT * FROM feedback ORDER BY priority_score DESC'
      ).all();
      
      return new Response(JSON.stringify(results), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (url.pathname === '/api/stats') {
      const { results } = await env.feedback_db.prepare('SELECT * FROM feedback').all();
      
      const stats = {
        total: results.length,
        high: results.filter(f => f.priority_level === 'HIGH').length,
        mediumHigh: results.filter(f => f.priority_level === 'MEDIUM-HIGH').length,
        medium: results.filter(f => f.priority_level === 'MEDIUM').length,
        top5: results.slice(0, 5)
      };
      
      return new Response(JSON.stringify(stats), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
if (url.pathname === '/api/analyze' && request.method === 'POST') {
      const { results } = await env.feedback_db.prepare('SELECT * FROM feedback').all();
      
      const prompt = `Analyze this customer feedback data and provide insights:

${results.map(f => `- ${f.title} (${f.category}, Priority: ${f.priority_score})`).join('\n')}

Provide:
1. Top 3 themes/patterns
2. Sentiment breakdown
3. Critical issues needing immediate attention
4. Recommendations for the PM team

Keep it concise and actionable.`;

      const ai = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
        messages: [{ role: 'user', content: prompt }]
      });
      
      return new Response(JSON.stringify({ analysis: ai.response }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(getHTML(), {
      headers: { 'Content-Type': 'text/html' }
    });
  }
};

function getHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Feedback Insights Dashboard</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-50">
  <div class="container mx-auto px-4 py-8">
    <header class="mb-8">
      <h1 class="text-4xl font-bold text-gray-900 mb-2">Feedback Insights Dashboard</h1>
      <p class="text-gray-600">Cloudflare PM Internship Assignment</p>
    </header>

    <div id="stats" class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
      <div class="bg-white rounded-lg shadow p-6">
        <div class="text-sm text-gray-500">Total Feedback</div>
        <div id="total" class="text-3xl font-bold text-gray-900">--</div>
      </div>
      <div class="bg-red-50 rounded-lg shadow p-6">
        <div class="text-sm text-red-600">High Priority</div>
        <div id="high" class="text-3xl font-bold text-red-600">--</div>
      </div>
      <div class="bg-orange-50 rounded-lg shadow p-6">
        <div class="text-sm text-orange-600">Medium-High</div>
        <div id="mediumHigh" class="text-3xl font-bold text-orange-600">--</div>
      </div>
      <div class="bg-yellow-50 rounded-lg shadow p-6">
        <div class="text-sm text-yellow-600">Medium</div>
        <div id="medium" class="text-3xl font-bold text-yellow-600">--</div>
      </div>
    </div>

    <div class="bg-white rounded-lg shadow mb-8 p-6">
      <div class="flex justify-between items-center mb-4">
        <h2 class="text-2xl font-bold text-gray-900">Top Issues</h2>
        <button onclick="analyzeWithAI()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded">
<div id="feedbackTable" class="overflow-x-auto">
        <table class="min-w-full">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Title</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Channel</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Priority</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Score</th>
            </tr>
          </thead>
          <tbody id="tableBody" class="bg-white divide-y divide-gray-200"></tbody>
        </table>
      </div>
    </div>
  </div>

  <script>
    async function loadData() {
      const stats = await fetch('/api/stats').then(r => r.json());
      document.getElementById('total').textContent = stats.total;
      document.getElementById('high').textContent = stats.high;
      document.getElementById('mediumHigh').textContent = stats.mediumHigh;
      document.getElementById('medium').textContent = stats.medium;

      const feedback = await fetch('/api/feedback').then(r => r.json());
      const tbody = document.getElementById('tableBody');
      tbody.innerHTML = feedback.map(f => \`
        <tr>
          <td class="px-6 py-4 text-sm font-medium text-gray-900">\${f.title}</td>
          <td class="px-6 py-4 text-sm text-gray-500">\${f.category}</td>
          <td class="px-6 py-4 text-sm text-gray-500">\${f.channel}</td>
          <td class="px-6 py-4 text-sm">
            <span class="px-2 py-1 text-xs rounded \${
              f.priority_level === 'HIGH' ? 'bg-red-100 text-red-800' :
              f.priority_level === 'MEDIUM-HIGH' ? 'bg-orange-100 text-orange-800' :
              'bg-yellow-100 text-yellow-800'
            }">\${f.priority_level}</span>
          </td>
          <td class="px-6 py-4 text-sm text-gray-900">\${f.priority_score}</td>
        </tr>
      \`).join('');
    }

    async function analyzeWithAI() {
      const btn = event.target;
      btn.disabled = true;
      btn.textContent = 'Analyzing...';
      
      try {
        const result = await fetch('/api/analyze', { method: 'POST' }).then(r => r.json());
        document.getElementById('aiResults').classList.remove('hidden');
        document.getElementById('aiContent').textContent = result.analysis;
      } catch (e) {
        alert('AI analysis failed: ' + e.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Generate AI Insights';
      }
    }

    loadData();
  </script>
</body>
</html>`;
}

