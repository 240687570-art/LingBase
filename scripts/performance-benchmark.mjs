#!/usr/bin/env node
/**
 * LingBase Performance Benchmark Script
 *
 * Usage:
 *   node scripts/performance-benchmark.mjs
 *   node scripts/performance-benchmark.mjs --concurrency 50 --duration 30
 *   node scripts/performance-benchmark.mjs --endpoint /health
 *
 * Environment:
 *   API_URL          - API base URL (default: http://localhost:4300)
 *   API_KEY          - API key for authenticated tests
 *   BENCH_PROJECT_ID - Project ID for project-scoped tests
 */

const API_URL = process.env.API_URL || 'http://localhost:4300';
const API_KEY = process.env.API_KEY || '';
const PROJECT_ID = process.env.BENCH_PROJECT_ID || '';

const args = process.argv.slice(2);
function getArg(name, def) { const i = args.indexOf('--' + name); return i >= 0 && args[i+1] ? args[i+1] : def; }
const CONCURRENCY = parseInt(getArg('concurrency', '10'), 10);
const DURATION = parseInt(getArg('duration', '10'), 10);
const ENDPOINT = getArg('endpoint', '/health');

const results = {
  timestamp: new Date().toISOString(),
  config: { apiUrl: API_URL, concurrency: CONCURRENCY, duration: DURATION, endpoint: ENDPOINT },
  tests: [],
};

async function timedRequest(url, options) {
  const start = performance.now();
  try {
    const res = await fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
    const elapsed = performance.now() - start;
    await res.text();
    return { status: res.status, elapsed, ok: res.ok };
  } catch (e) {
    return { status: 0, elapsed: performance.now() - start, ok: false, error: e.message };
  }
}

async function runLoadTest(name, url, options, concurrency, durationSec) {
  console.log('\n--- ' + name + ' ---');
  console.log('URL: ' + url + '  Concurrency: ' + concurrency + '  Duration: ' + durationSec + 's');

  const latencies = [];
  const statusCounts = {};
  let totalRequests = 0;
  let errors = 0;
  const startTime = Date.now();
  const endTime = startTime + durationSec * 1000;

  async function worker() {
    while (Date.now() < endTime) {
      const r = await timedRequest(url, options);
      totalRequests++;
      if (r.ok) latencies.push(r.elapsed);
      else errors++;
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    }
  }

  const workers = Array.from({ length: concurrency }, () => worker());
  await Promise.all(workers);

  latencies.sort((a, b) => a - b);
  const actualDuration = (Date.now() - startTime) / 1000;
  const rps = totalRequests / actualDuration;

  const p50 = latencies[Math.floor(latencies.length * 0.50)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] || 0;
  const avg = latencies.length > 0 ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0;
  const min = latencies[0] || 0;
  const max = latencies[latencies.length - 1] || 0;

  console.log('  RPS: ' + rps.toFixed(1));
  console.log('  Total: ' + totalRequests + '  Errors: ' + errors);
  console.log('  Latency - avg: ' + avg.toFixed(1) + 'ms  p50: ' + p50.toFixed(1) + 'ms  p95: ' + p95.toFixed(1) + 'ms  p99: ' + p99.toFixed(1) + 'ms');
  console.log('  Range: ' + min.toFixed(1) + 'ms - ' + max.toFixed(1) + 'ms');
  console.log('  Status: ' + JSON.stringify(statusCounts));

  const testResult = {
    name, url, concurrency, duration: actualDuration,
    totalRequests, errors, rps,
    latency: { avg: +avg.toFixed(2), min: +min.toFixed(2), max: +max.toFixed(2), p50: +p50.toFixed(2), p95: +p95.toFixed(2), p99: +p99.toFixed(2) },
    statusCounts,
  };
  results.tests.push(testResult);
  return testResult;
}

function buildHeaders() {
  const h = { "Content-Type": "application/json" };
  if (API_KEY) h['Authorization'] = 'Bearer ' + API_KEY;
  if (PROJECT_ID) h['X-Project-Id'] = PROJECT_ID;
  return h;
}

async function main() {
  console.log('\n=== LingBase Performance Benchmark ===');
  console.log('Target: ' + API_URL);
  console.log('Time: ' + new Date().toISOString() + '\n');

  const headers = buildHeaders();

  // Test 1: Health check (lightweight)
  await runLoadTest('Health Check', API_URL + '/health', { headers }, CONCURRENCY, DURATION);

  // Test 2: API key validation (medium weight)
  await runLoadTest('API Key Validate', API_URL + '/v1/auth/session', { headers }, Math.max(1, Math.floor(CONCURRENCY / 2)), Math.floor(DURATION / 2));

  // Test 3: Project list (database query)
  await runLoadTest('Project List', API_URL + '/v1/projects', { headers }, Math.max(1, Math.floor(CONCURRENCY / 2)), Math.floor(DURATION / 2));

  // Test 4: Burst test (high concurrency, short duration)
  await runLoadTest('Burst Test', API_URL + '/health', { headers }, CONCURRENCY * 5, 5);

  // Summary
  console.log('\n=== Summary ===\n');
  console.log('Test'.padEnd(25) + 'RPS'.padStart(10) + 'Avg(ms)'.padStart(10) + 'P95(ms)'.padStart(10) + 'P99(ms)'.padStart(10) + 'Errors'.padStart(10));
  console.log('-'.repeat(75));
  for (const t of results.tests) {
    console.log(t.name.padEnd(25) + String(t.rps.toFixed(1)).padStart(10) + String(t.latency.avg).padStart(10) + String(t.latency.p95).padStart(10) + String(t.latency.p99).padStart(10) + String(t.errors).padStart(10));
  }

  console.log('\n' + JSON.stringify(results, null, 2));

  const healthTest = results.tests.find(t => t.name === "Health Check");
  if (healthTest) {
    if (healthTest.latency.p95 > 1000) { console.log('\nWARNING: P95 latency > 1s'); process.exit(1); }
    if (healthTest.errors > healthTest.totalRequests * 0.01) { console.log('\nWARNING: Error rate > 1%'); process.exit(1); }
    console.log('\nRESULT: PASS');
  }
}

main().catch(e => { console.error('Error:', e); process.exit(2); });
