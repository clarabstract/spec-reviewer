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
//
// standInProgram() makes a program that asks a stand-in what to do, so it can
// be recorded, held and failed like any request:
//
//   const git = standInProgram('<a folder>', 'git', s.url);   // its full path
//
// Each start of it is a request to /git, with {args, input, env} as its json.
// It waits for the end of its input once some has come. When none has after
// 300 ms and it's still open, it goes on without, and the json has `open: true`:
// read the code for what would have come later.
// The answer's json is {output, errors, code}. Anything but a 200 ends it with
// exit code 1. Only the Windows one has been run.

import { createServer, request } from 'node:http';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

const here = fileURLToPath(import.meta.url);

export function standInProgram(folder, name, url) {
  const start = [here, '--program', `${url}/${encodeURIComponent(name)}`];
  if (process.platform !== 'win32') {
    const quote = (t) => `'${t.replaceAll("'", "'\\''")}'`;
    const path = join(folder, name);
    writeFileSync(path, `#!/bin/sh\nexec ${[process.execPath, ...start].map(quote).join(' ')} "$@"\n`, { mode: 0o755 });
    return path;
  }
  // an .exe: a program can't start a .cmd or a script without a shell
  const path = join(folder, `${name}.exe`);
  const text = (t) => `@"${t.replaceAll('"', '""')}"`;
  const code = `using System; using System.Diagnostics;
class P { static int Main() {
  string line = Environment.CommandLine; bool quoted = false; int i = 0;
  for (; i < line.Length && (quoted || line[i] != ' '); i++) if (line[i] == '"') quoted = !quoted;
  var s = new ProcessStartInfo(${text(process.execPath)}, ${text(start.map((t) => `"${t}"`).join(' '))} + line.Substring(i)) { UseShellExecute = false };
  using (var p = Process.Start(s)) { p.WaitForExit(); return p.ExitCode; }
} }`;
  const shell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  execFileSync(shell, ['-NoProfile', '-NonInteractive', '-Command', 'Add-Type -TypeDefinition $env:CODE -OutputAssembly $env:EXE -OutputType ConsoleApplication'], { env: { ...process.env, CODE: code, EXE: path }, windowsHide: true });
  return path;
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

// What standInProgram() made runs this file.
if (process.argv[1] === here && process.argv[2] === '--program') {
  const [url, ...args] = process.argv.slice(3);
  let input = '';
  // whoever starts it may leave its input open and send nothing
  process.stdin.setEncoding('utf8');
  const open = await new Promise((ok) => {
    const none = setTimeout(ok, 300, true);
    const done = () => { clearTimeout(none); ok(undefined); };
    process.stdin.on('data', (d) => { clearTimeout(none); input += d; }).on('end', done).on('error', done);
  });
  const answer = await new Promise((ok, no) => {
    const r = request(url, { method: 'POST', agent: false }, async (res) => {
      let text = '';
      for await (const d of res) text += d;
      if (res.statusCode === 200) ok(text); else no(new Error(text));
    });
    r.on('error', no).end(JSON.stringify({ args, input, open, env: process.env }));
  }).then(JSON.parse).catch((e) => ({ errors: `${e.message}\n`, code: 1 }));
  process.stdout.write(answer.output ?? '');
  process.stderr.write(answer.errors ?? '');
  process.exitCode = answer.code ?? 0;
  process.stdin.destroy();
}
