import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import worker from '../cloudflare/worker.js';

const env = {
  AGENT_API_URL: 'https://api.example.org',
  AGENT_SHARED_SECRET: randomUUID(),
  AGENT_LIMITER: { limit: async () => ({ success: true }) },
  LOGS_LIMITER: { limit: async () => ({ success: true }) },
  ASSETS: { fetch: async () => new Response("<!doctype html>", {headers: {"content-type": "text/html; charset=utf-8"}}) },
};
const run = (path, headers={}) => worker.fetch(new Request('https://unit.example.org/api/'+path,{headers}),env);
globalThis.fetch = async (url,init) => {
  assert.equal(url.href,env.AGENT_API_URL+'/api/health');
  assert.equal(init.headers.has('cookie'),false);
  assert.ok(init.headers.get('authorization') === `Bearer ${env.AGENT_SHARED_SECRET}`);
  return Response.json({status:'ok'});
};

assert.equal((await run('health?x=1',{cookie:'test'})).headers.get('cache-control'),'no-store');
const pageResponse = await worker.fetch(new Request("https://unit.example.org/"), env);
assert.equal(pageResponse.status, 200);
assert.equal(pageResponse.headers.get("cache-control"), "public, max-age=0, must-revalidate");
assert.match(pageResponse.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
assert.equal(pageResponse.headers.get("x-content-type-options"), "nosniff");
assert.equal((await run('missing')).status,404);
assert.equal((await run('chat')).status,405);
assert.equal((await run('health',{origin:'https://wrong.example.org'})).status,403);

// Expensive Browser stays closed until a separate sandboxed service is deployed.
assert.equal((await run('browser/task')).status,503);

// Logs fail closed unless a signed Cloudflare Access assertion and audience are configured.
assert.equal((await run('logs')).status,403);

// A missing rate-limit binding must never silently disable API protection.
const noLimiterEnv = { AGENT_API_URL: env.AGENT_API_URL, AGENT_SHARED_SECRET: env.AGENT_SHARED_SECRET };
const noLimiterRequest = new Request('https://unit.example.org/api/models', {
  method:'POST', headers:{'content-length':'0'}
});
assert.equal((await worker.fetch(noLimiterRequest,noLimiterEnv)).status,503);

// A rejected rate-limit decision must stop the request before upstream fetch.
const blockedEnv = {...env, AGENT_LIMITER:{limit:async()=>({success:false})}};
const blockedRequest = new Request('https://unit.example.org/api/models', {
  method:'POST', headers:{'content-length':'0'}
});
assert.equal((await worker.fetch(blockedRequest,blockedEnv)).status,429);

console.log('Worker security contract passed');
