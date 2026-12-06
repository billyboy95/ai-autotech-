import test from 'node:test';
import assert from 'node:assert/strict';
import { authorized, probe, createBridge } from './local-engines.mjs';
const token = 'x'.repeat(40);
test('requires strong exact bearer token', () => {
  assert.equal(authorized('Bearer '+token,token),true);
  assert.equal(authorized('Bearer wrong',token),false);
  assert.throws(()=>createBridge('short'));
});
test('health probe fails closed', async () => {
  assert.equal(await probe('http://localhost',async()=>new Response('{"status":"ok"}')), 'healthy');
  assert.equal(await probe('http://localhost',async()=>new Response('{"status":"bad"}')), 'unavailable');
  assert.equal(await probe('http://localhost',async()=>{throw Error()}), 'unavailable');
});
test('bridge authenticates and rejects mutation', async () => {
  const server = createBridge(token,async()=>({executionEnabled:false}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url = 'http://127.0.0.1:'+server.address().port+'/health';
  try {
    assert.equal((await fetch(url)).status,401);
    const headers={authorization:'Bearer '+token};
    assert.equal((await fetch(url,{method:'POST',headers})).status,404);
    assert.deepEqual(await (await fetch(url,{headers})).json(),{executionEnabled:false});
  } finally { await new Promise(resolve=>server.close(resolve)); }
});
