// A stand-in for a service or an outside system that speaks HTTP. For a
// review: a script of yours says what it answers, and this records what came
// in, holds the program where you want it, and makes it fail.
//
//   const s = await standIn(async (req, change) => {
//     if (req.path === '/v1/cancel') {
//       return change('cancel', () => { cancelled.push(req.json.id); return { json: { ok: true } }; });
//     }
//     return { json: { items } };
//   });
//   s.url                  // what the program's setting gets
//   s.requests             // {method, path, headers, body, json, time}, in order
//   s.at = async (point, req, n) => {}
//   await s.close()
//
// The answer is {status, headers, body}, {json} or one of these words:
//
//   'fail'     answered with a 500
//   'garbage'  answered with a 200 that makes no sense
//   'drop'     the connection is cut without an answer
//   'hang'     no answer, ever
//
// `change` is for whatever changes something. `at` is called around it, and what it does decides how
// that request goes:
//
//   'arrived'  as the request comes in, before the change
//   'changed'  the change is made and not yet answered
//
//   wait for something of yours    the program is held there
//   return one of those words      that is the answer
//
// `n` counts this stand-in's changes from 1, so the same run can be cut at
// each in turn. With several stand-ins, count across them in your own `at`.
//
// noWayOut() is the proxy for a run: it lets nothing through, and keeps who
// was asked for.
//
//   const out = await noWayOut();
//   out.url                // what HTTP_PROXY and HTTPS_PROXY get
//   out.asked              // host:port of each request, in order
//   await out.close()

import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';

const WORDS = {
  fail: { status: 500, body: 'stand-in: failed on purpose' },
  garbage: { headers: { 'content-type': 'application/json' }, body: '\u0000{"<html>' },
};

export async function standIn(answer) {
  let changes = 0;
  const self = { requests: [], at: async () => {} };
  const server = createServer(async (incoming, outgoing) => {
    const drop = () => incoming.socket.destroy();
    try {
      const parts = [];
      for await (const p of incoming) parts.push(p);
      const body = Buffer.concat(parts).toString('utf8');
      const url = new URL(incoming.url, 'http://stand-in');
      const req = { method: incoming.method, path: url.pathname, query: url.searchParams, url: incoming.url, headers: incoming.headers, body, time: Date.now() };
      try { req.json = JSON.parse(body); } catch { /* not JSON */ }
      self.requests.push(req);
      const change = async (name, make) => {
        const n = ++changes;
        req.change = name;
        const first = await self.at('arrived', req, n);
        if (first) return first;
        const made = await make();
        return (await self.at('changed', req, n)) || made;
      };
      const a = await answer(req, change);
      if (a === 'drop') return drop();
      if (a === 'hang') return;
      const { status = 200, headers = {}, body: text = '', json } = WORDS[a] ?? a ?? { status: 404 };
      outgoing.writeHead(status, json === undefined ? headers : { 'content-type': 'application/json', ...headers });
      outgoing.end(json === undefined ? text : JSON.stringify(json));
    } catch (e) {
      // the review's own script is wrong, not the program: say so
      console.error('stand-in:', e);
      drop();
    }
  });
  return listen(server, self);
}

export async function noWayOut() {
  const self = { asked: [] };
  const server = createServer((incoming) => {
    try { const u = new URL(incoming.url); self.asked.push(`${u.hostname}:${u.port || 80}`); } catch { self.asked.push(incoming.headers.host ?? '?'); }
    incoming.socket.destroy();
  });
  server.on('connect', (incoming, socket) => { self.asked.push(incoming.url); socket.destroy(); });
  return listen(server, self);
}

async function listen(server, self) {
  await new Promise((ok, no) => server.once('error', no).listen(0, '127.0.0.1', ok));
  self.url = `http://127.0.0.1:${server.address().port}`;
  self.close = () => { server.closeAllConnections(); return new Promise((ok) => server.close(ok)); };
  return self;
}

// Where a marked value turns up in `text`, in the usual encodings. A value
// that was hashed, encrypted or cut up isn't found: read the code for those.
export function findMark(mark, text) {
  const bytes = Buffer.from(mark, 'utf8');
  const forms = {
    plain: mark,
    json: JSON.stringify(mark).slice(1, -1),
    url: encodeURIComponent(mark),
    form: new URLSearchParams({ a: mark }).toString().slice(2),
    html: mark.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    hex: bytes.toString('hex'),
    utf16: bytes.toString('utf8').split('').join('\0'),
  };
  // base64 depends on what comes before, so each of the three places, less
  // the characters at either end that its neighbours change
  for (const lead of [0, 1, 2]) {
    const whole = Buffer.concat([Buffer.alloc(lead), bytes]).toString('base64').replace(/=+$/, '');
    const inner = whole.slice(lead && lead + 1, (lead + bytes.length) % 3 ? -1 : undefined);
    if (inner.length >= 8) {
      forms[`base64+${lead}`] = inner;
      forms[`base64url+${lead}`] = inner.replaceAll('+', '-').replaceAll('/', '_');
    }
  }
  const low = text.toLowerCase();
  // mail wraps base64 over several lines, which JSON writes as \r\n
  const joined = text.replace(/[\r\n]|\\[rn]/g, '');
  return Object.entries(forms).filter(([k, f]) => (k === 'hex' ? low : text).includes(f) || (k.startsWith('base64') && joined.includes(f))).map(([k]) => k);
}
