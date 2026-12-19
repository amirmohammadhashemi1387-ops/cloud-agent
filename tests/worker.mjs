import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import worker from '../cloudflare/worker.js';
const env = {AGENT_API_URL:'https://api.example.org', AGENT_SHARED_SECRET:randomUUID()};
const run = (path,headers={}) => worker.fetch(new Request('https://unit.example.org/api/'+path,{headers}),env);
globalThis.fetch = async (url,init) => {
  assert.equal(url.href,env.AGENT_API_URL+'/api/health');
  assert.equal(init.headers.has('cookie'),false);
  assert.ok(init.headers.get('authorization') === `Bearer ${env.AGENT_SHARED_SECRET}`);
  return Response.json({status:'ok'});
};
assert.equal((await run('health?x=1',{cookie:'test'})).headers.get('cache-control'),'no-store');
assert.equal((await run('missing')).status,404);
assert.equal((await run('chat')).status,405);
assert.equal((await run('health',{origin:'https://wrong.example.org'})).status,403);
console.log('Worker contract passed');
