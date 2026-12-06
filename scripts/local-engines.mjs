import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
const exec = promisify(execFile);
const targets = {
  jarvis: 'http://127.0.0.1:8000/health',
  paperclip: 'http://127.0.0.1:3100/api/health',
  ollama: 'http://127.0.0.1:11434/api/tags'
};
export async function probe(url, request = fetch) {
  try {
    const response = await request(url, {signal: AbortSignal.timeout(4000), redirect: 'error'});
    if (!response.ok) return 'unavailable';
    const body = await response.json();
    return (body.status === 'ok' || Array.isArray(body.models)) ? 'healthy' : 'unavailable';
  } catch { return 'unavailable'; }
}
export async function health() {
  const entries = await Promise.all(Object.entries(targets).map(async ([key, url]) => [key, await probe(url)]));
  let hermes = 'unavailable';
  try {
    await exec(process.env.AIOS_HERMES_BIN || 'hermes', ['--version'], {timeout: 5000, windowsHide: true});
    hermes = 'cli-available';
  } catch {}
  return {node: process.platform, engines: {...Object.fromEntries(entries), hermes}, executionEnabled: false};
}
export function authorized(header, token) {
  const a = Buffer.from(header || '');
  const b = Buffer.from('Bearer ' + token);
  return token.length >= 32 && a.length === b.length && timingSafeEqual(a, b);
}
export function createBridge(token, getHealth = health) {
  if (!token || token.length < 32) throw new Error('AIOS_BRIDGE_TOKEN must be at least 32 characters');
  return createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    const reply = (code, body) => {res.statusCode = code; res.end(JSON.stringify(body));};
    if (!authorized(req.headers.authorization, token)) return reply(401, {error:'Unauthorized'});
    if (req.method !== 'GET' || req.url !== '/health') return reply(404, {error:'Not found'});
    try { return reply(200, await getHealth()); } catch { return reply(503, {error:'Unavailable'}); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--probe')) console.log(JSON.stringify(await health()));
  else createBridge(process.env.AIOS_BRIDGE_TOKEN || '').listen(8789, '127.0.0.1', () => console.log('AIOS bridge on loopback:8789'));
}
