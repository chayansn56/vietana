// Automated Test Suite for VIETANA MCP Server
// Spawns the MCP server child process and tests JSON-RPC stdio protocol compliance.

import { spawn } from 'child_process';
import readline from 'readline';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMcpTests() {
  console.log('======================================================');
  console.log('   VIETANA MCP SERVER — COMPLIANCE TEST SUITE');
  console.log('======================================================\n');

  const serverProcess = spawn('node', [path.join(__dirname, 'server.js')], {
    stdio: ['pipe', 'pipe', 'inherit']
  });

  const rl = readline.createInterface({
    input: serverProcess.stdout,
    terminal: false
  });

  let messageId = 1;
  const pendingRequests = new Map();

  rl.on('line', (line) => {
    if (!line || !line.trim()) return;
    try {
      const msg = JSON.parse(line.trim());
      if (msg.id && pendingRequests.has(msg.id)) {
        const { resolve, reject } = pendingRequests.get(msg.id);
        pendingRequests.delete(msg.id);
        if (msg.error) {
          reject(msg.error);
        } else {
          resolve(msg.result);
        }
      }
    } catch (e) {
      console.error('Failed to parse line:', line, e);
    }
  });

  function sendRpc(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = messageId++;
      pendingRequests.set(id, { resolve, reject });
      const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n';
      serverProcess.stdin.write(payload);
    });
  }

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // 1. Initialize
    console.log('--- 1. PROTOCOL HANDSHAKE: initialize ---');
    const initRes = await sendRpc('initialize', {});
    assert(initRes.protocolVersion !== undefined, 'Returns protocolVersion');
    assert(initRes.serverInfo.name === 'vietana-ai-gateway', 'serverInfo.name is vietana-ai-gateway');
    assert(initRes.capabilities.tools !== undefined, 'Declares tool capabilities');

    // 2. Tools List
    console.log('\n--- 2. TOOL DISCOVERY: tools/list ---');
    const toolsRes = await sendRpc('tools/list', {});
    assert(Array.isArray(toolsRes.tools), 'tools list is an array');
    assert(toolsRes.tools.length === 8, `Exposes exactly 8 MCP tools (found ${toolsRes.tools.length})`);
    const toolNames = toolsRes.tools.map(t => t.name);
    assert(toolNames.includes('search_destinations'), 'Includes search_destinations');
    assert(toolNames.includes('create_itinerary'), 'Includes create_itinerary');
    assert(toolNames.includes('create_customer_inquiry'), 'Includes create_customer_inquiry');

    // 3. Tool Call: search_destinations
    console.log('\n--- 3. TOOL EXECUTION: search_destinations ---');
    const destRes = await sendRpc('tools/call', {
      name: 'search_destinations',
      arguments: { query: 'Hanoi' }
    });
    assert(destRes.content && destRes.content.length > 0, 'Returns text content block');
    const destData = JSON.parse(destRes.content[0].text);
    assert(destData.total >= 1, `Found ${destData.total} destinations matching 'Hanoi'`);
    assert(destData.destinations[0].name === 'Hanoi', 'Destination name is Hanoi');

    // 4. Tool Call: search_tours (Halong Bay)
    console.log('\n--- 4. TOOL EXECUTION: search_tours ---');
    const tourRes = await sendRpc('tools/call', {
      name: 'search_tours',
      arguments: { query: 'Halong' }
    });
    const tourData = JSON.parse(tourRes.content[0].text);
    assert(tourData.total >= 1, `Found ${tourData.total} tours matching Halong`);
    assert(tourData.tours[0].pricing.price_status === 'published_vietana_price', 'Price status is published_vietana_price');
    assert(tourData.tours[0].supplier_cost === undefined, 'Guaranteed: Zero supplier costs exposed');

    // 5. Tool Call: create_itinerary (6 Days Vegetarian)
    console.log('\n--- 5. TOOL EXECUTION: create_itinerary ---');
    const itinRes = await sendRpc('tools/call', {
      name: 'create_itinerary',
      arguments: {
        duration_days: 6,
        destinations: ['Hanoi', 'Ha Long Bay'],
        dietary_preference: 'vegetarian'
      }
    });
    const itinData = JSON.parse(itinRes.content[0].text);
    assert(itinData.duration_days === 6, 'Assembled 6 days');
    assert(itinData.estimated_pricing.price_status === 'budget_estimate', 'Price status is budget_estimate');
    assert(itinData.requires_confirmation === true, 'Mandates requires_confirmation: true');

    // 6. Tool Call: create_customer_inquiry
    console.log('\n--- 6. TOOL EXECUTION: create_customer_inquiry ---');
    const inqRes = await sendRpc('tools/call', {
      name: 'create_customer_inquiry',
      arguments: {
        name: 'Aarav Patel',
        phone: '+919876543210',
        travel_dates: 'November 2026'
      }
    });
    const inqData = JSON.parse(inqRes.content[0].text);
    assert(inqData.status === 'received', 'Inquiry status is received');
    assert(inqData.booking_confirmed === false, 'booking_confirmed is false');
    assert(inqData.whatsapp_direct_link.includes('wa.me'), 'Generates WhatsApp handoff URL');

    console.log('\n======================================================');
    console.log(`   MCP TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================\n');
  } finally {
    serverProcess.kill();
  }

  if (failed > 0) {
    process.exit(1);
  }
}

runMcpTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
