// Runs a program and says what it leaves running. For a review: a script of
// yours imports this, starts the program under review with it, cuts it off
// where a stand-in holds it, and looks at what is still alive.
//
//   const r = await run({ command, args, cwd, env, out: '<a folder>' });
//   await r.ended        // {code, output, errors}: its exit code and what it wrote.
//                        // Never comes if it hangs: race it with a timer, then kill()
//   await r.kill()       // ends the program's own process outright, no other:
//                        // use this for every cut
//   await r.ask()        // asks it to stop: SIGTERM to the program alone, or on
//                        // Windows Ctrl+Break, which reaches its children too
//   await r.left()       // what is still alive, see below
//   await r.end()        // ends all of it. Always call this last
//
// `env` is all the environment it gets, but for what Windows itself needs to
// start a program. left() gives three lists of {pid, parent, name, command}:
//
//   tree       had a live chain of parents back to the program when it was
//              killed, so what ends the whole tree ends it too
//   outside    the program started it, and it is in no such chain
//   elsewhere  began during the run, and either its parent is gone or the
//              system started it, as it does what a task scheduler is given.
//              It can be anyone's, so look at each
//
// After an end that wasn't kill(), `tree` is empty: there was none to end.
//
// On Windows the program runs in a job. Ctrl+Break goes to everything that
// shares the program's console, except a child started detached or with a
// console or group of its own.
// Elsewhere it runs in a process group, and a child that leaves the group is
// in `elsewhere`.

import { spawn, execFileSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const windows = process.platform === 'win32';
let runs = 0;

// What starts programs for others: on Windows by name, elsewhere process 1.
const STARTERS = /^(services|svchost|wmiprvse|dllhost|taskeng|taskhostw|explorer)\.exe$/i;

const parse = (all) => new Map(all.map((l) => {
  const [pid, parent, start, ...name] = l.split('|');
  return [Number(pid), { pid: Number(pid), parent: Number(parent), start: BigInt(start), name: name.join('|') }];
}));

// The processes in `all` with a live chain of parents to `root`. A parent
// that started after its child is another process that got the same id.
export function treeOf(all, root) {
  const found = new Set([root]);
  for (let grew = true; grew;) {
    grew = false;
    for (const p of all.values()) {
      const up = all.get(p.parent);
      if (!found.has(p.pid) && up && found.has(p.parent) && up.start <= p.start) grew = Boolean(found.add(p.pid));
    }
  }
  found.delete(root);
  return found;
}

async function onWindows(o, files) {
  const host = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', fileURLToPath(new URL('run-in-job.ps1', import.meta.url))], { windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: host.stdout })[Symbol.asyncIterator]();
  let turn = Promise.resolve();
  const say = (text) => (turn = turn.catch(() => {}).then(async () => {
    host.stdin.write(text + '\n');
    const { value, done } = await lines.next();
    if (done) throw new Error('run-in-job.ps1 stopped');
    const reply = JSON.parse(value);
    if (reply.error) throw new Error(reply.error);
    return reply;
  }));
  const system = Object.fromEntries(['SystemRoot', 'SystemDrive', 'ComSpec', 'PATHEXT'].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
  const started = await say(JSON.stringify({ exe: o.command, args: o.args ?? [], cwd: o.cwd, env: { ...system, ...o.env }, out: files[0], err: files[1] }));
  const look = ({ job, all }) => ({ ours: new Set(job), all: parse(all) });
  return {
    pid: started.pid,
    before: parse(started.before),
    state: async () => (await say('state')).code,
    list: async () => look(await say('list')),
    kill: async () => look(await say('kill')),
    ask: () => say('ask'),
    commands: async (ids) => new Map((ids.length ? (await say(`commands ${ids.join(' ')}`)).of : []).map((c) => [c.pid, c.command])),
    end: async () => { await say('end'); host.stdin.end(); },
  };
}

function elsewhere(o, files) {
  const list = () => {
    const now = BigInt(Math.floor(Date.now() / 1000));
    const ours = new Set();
    const all = new Map(execFileSync('ps', ['-A', '-o', 'pid=,ppid=,pgid=,etimes=,stat=,comm='], { encoding: 'utf8' }).trim().split('\n').map((l) => {
      const [pid, parent, group, age, stat, ...name] = l.trim().split(/\s+/);
      if (Number(group) === child?.pid && !stat.startsWith('Z')) ours.add(Number(pid));
      return [Number(pid), { pid: Number(pid), parent: Number(parent), start: now - BigInt(age), name: name.join(' ') }];
    }));
    return { ours, all };
  };
  let child;
  const before = list().all;
  const out = files.map((f) => openSync(f, 'a'));
  child = spawn(o.command, o.args ?? [], { cwd: o.cwd, env: o.env, detached: true, stdio: ['ignore', ...out] });
  out.forEach(closeSync);
  const signal = (id, s) => { try { process.kill(id, s); } catch { /* already gone */ } };
  let failed;
  child.on('error', (e) => { failed = e; });
  return {
    pid: child.pid,
    before,
    state: async () => { if (failed) throw failed; return child.exitCode ?? (child.signalCode ? -1 : null); },
    list: async () => list(),
    kill: async () => { signal(child.pid, 'SIGSTOP'); const seen = list(); signal(child.pid, 'SIGKILL'); return seen; },
    ask: async () => signal(child.pid, 'SIGTERM'),
    commands: async (ids) => new Map(ids.map((id) => { try { return [id, execFileSync('ps', ['-o', 'args=', '-p', String(id)], { encoding: 'utf8' }).trim()]; } catch { return [id, '']; } })),
    end: async () => signal(-child.pid, 'SIGKILL'),
  };
}

export async function run(o) {
  mkdirSync(o.out, { recursive: true });
  const n = ++runs;
  const files = ['out', 'err'].map((k) => join(o.out, `run-${process.pid}-${n}.${k}.txt`));
  const at = windows ? await onWindows(o, files) : elsewhere(o, files);
  let killed = null;
  let over = false;
  const ended = (async () => {
    for (;;) {
      if (over) return null;
      const code = await at.state();
      if (code !== null) return { code, output: readFileSync(files[0], 'utf8'), errors: readFileSync(files[1], 'utf8') };
      await sleep(50);
    }
  })();
  ended.catch(() => {});
  return {
    pid: at.pid,
    ended,
    async list() {
      const { ours, all } = await at.list();
      const command = await at.commands([...ours].filter((id) => all.has(id)));
      return [...command].map(([pid, c]) => ({ pid, parent: all.get(pid).parent, name: all.get(pid).name, command: c }));
    },
    async kill() { const seen = await at.kill(); killed = treeOf(seen.all, at.pid); await ended; },
    ask: () => at.ask(),
    async left() {
      await sleep(500); // a child that ends with its parent takes a moment
      const { ours, all } = await at.list();
      ours.delete(at.pid);
      const isNew = (p) => { const was = at.before.get(p.pid); return (!was || was.start !== p.start) && p.pid !== at.pid && p.pid !== process.pid; };
      const nobodys = (p) => {
        for (let q = p, i = 0; i < 100; i++) {
          const up = all.get(q.parent);
          if (!up || up.pid === q.pid || up.start > q.start) return true;
          if (!isNew(up)) return up.pid === 1 || STARTERS.test(up.name);
          q = up;
        }
        return false;
      };
      const lists = { tree: [], outside: [], elsewhere: [] };
      for (const p of all.values()) {
        const own = ours.has(p.pid) || killed?.has(p.pid);
        if (own) lists[killed?.has(p.pid) ? 'tree' : 'outside'].push(p);
        else if (isNew(p) && nobodys(p)) lists.elsewhere.push(p);
      }
      const command = await at.commands(Object.values(lists).flat().map((p) => p.pid));
      return Object.fromEntries(Object.entries(lists).map(([k, ps]) => [k, ps.map((p) => ({ pid: p.pid, parent: p.parent, name: p.name, command: command.get(p.pid) ?? '' }))]));
    },
    async end() { await at.end(); await sleep(100); over = true; },
  };
}
