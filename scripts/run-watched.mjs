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
//   await r.list()       // what the program has running now, itself included
//   await r.left()       // what is still alive, see below
//   await r.end()        // ends all of it, but for what is in `elsewhere`.
//                        // Always call this last, and before the next run
//
// To stop it at a change to a file, give run() one of these as well:
//
//   stopAt: { path }             when the file there is made, changed or gone
//   stopAt: { path, lines: 3 }   when that file has 3 whole lines, for one that
//                                gets a line at each change
//   await r.stopped      // true once it's cut there as kill() does, or false
//                        // when it ended without getting there. Never comes if
//                        // it hangs before that: race it with a timer, then end()
//
// Only the first change to `path` counts: for a later one, use `lines`
// where the file gets one for each. With `hold: true` it's held there instead, until r.go(). The program goes on
// for a moment before it stops, so look at what it had already done, and run
// it again when that was too much.
//
// `env` is all the environment it gets, but for what Windows itself needs to
// start a program. `command` is the full path of a program, never a .cmd or
// .bat: in an argument to one of those, `&` starts another command.
//
// left() gives `running`, whether the program itself still is, and three lists
// of {pid, parent, name, command, late}, `late` when it began after kill():
//
//   tree       had a live chain of parents back to the program when it was
//              killed, or was started since by one that had: what ends the
//              whole tree ends it too
//   outside    the program started it, and it is in no such chain. One
//              started after the kill whose parent is gone is here too:
//              see if a child in `tree` started it before it ended
//   elsewhere  began during the run, and either its parent is gone or the
//              system started it, as it does what a task scheduler is given.
//              It can be anyone's, so look at each, but never print this
//              list whole: another program's command line can hold a password
//
// After an end that wasn't kill(), `tree` is empty: there was none to end.
//
// On Windows the program runs in a job. Ctrl+Break goes to everything that
// shares the program's console, except a child started detached or with a
// console or group of its own.
//
// This has only been run on Windows. The rest is written from the manuals: on
// Linux and macOS the program runs in a process group, and a child that leaves
// the group is in `elsewhere`.

import { spawn, execFileSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const windows = process.platform === 'win32';

// How far two readings of one process's start can differ. `ps` gives whole
// seconds, which it works out anew each time.
const SLACK = windows ? 0n : 1n;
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
      if (!found.has(p.pid) && up && found.has(p.parent) && up.start <= p.start + SLACK) grew = Boolean(found.add(p.pid));
    }
  }
  found.delete(root);
  return found;
}

async function onWindows(o, files) {
  const host = spawn(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', fileURLToPath(new URL('run-in-job.ps1', import.meta.url))], { windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] });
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
  let started;
  try {
    started = await say(JSON.stringify({ exe: o.command, args: o.args ?? [], cwd: o.cwd, env: { ...system, ...o.env }, out: files[0], err: files[1], stopAt: o.stopAt }));
  } catch (e) {
    host.stdin.end(); // or it keeps your script waiting
    throw e;
  }
  const look = ({ job, all }) => ({ ours: new Set(job), all: parse(all) });
  return {
    pid: started.pid,
    before: parse(started.before),
    state: async () => (await say('state')).code,
    list: async () => look(await say('list')),
    kill: async () => look(await say('kill')),
    stopped: async () => { const s = await say('stopped'); return s.stopped === null ? null : { stopped: s.stopped, ...(s.stopped && !o.stopAt.hold ? look(s) : {}) }; },
    go: () => say('go'),
    ask: () => say('ask'),
    commands: async (ids) => new Map((ids.length ? (await say(`commands ${ids.join(' ')}`)).of : []).map((c) => [c.pid, c.command])),
    end: async () => { await say('end'); host.stdin.end(); },
  };
}

function elsewhere(o, files) {
  const list = () => {
    const ours = new Set();
    const all = new Map(execFileSync('ps', ['-A', ...['pid=', 'ppid=', 'pgid=', 'stat=', 'lstart=', 'comm='].flatMap((c) => ['-o', c])], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } }).trim().split('\n').map((l) => {
      // lstart is five words, such as Mon Jan  4 05:30:00 2027
      const [pid, parent, group, stat, , month, day, time, year, ...name] = l.trim().split(/\s+/);
      if (Number(group) === child?.pid && !stat.startsWith('Z')) ours.add(Number(pid));
      return [Number(pid), { pid: Number(pid), parent: Number(parent), start: BigInt(Date.parse(`${month} ${day} ${year} ${time}`) / 1000), name: name.join(' ') }];
    }));
    return { ours, all };
  };
  let child;
  const before = list().all;
  const met = o.stopAt && reached(o.stopAt);
  const out = files.map((f) => openSync(f, 'a'));
  child = spawn(o.command, o.args ?? [], { cwd: o.cwd, env: o.env, detached: true, stdio: ['ignore', ...out] });
  out.forEach(closeSync);
  const signal = (id, s) => { try { process.kill(id, s); } catch { /* already gone */ } };
  let failed;
  child.on('error', (e) => { failed = e; });
  const endGroup = () => { if (child.pid) signal(-child.pid, 'SIGKILL'); };
  process.once('exit', endGroup); // when your script fails before end()
  const over = () => failed || child.exitCode !== null || child.signalCode !== null;
  let hit = null;
  const watch = () => {
    if (over()) hit = { stopped: false };
    else if (!met()) setImmediate(watch);
    else {
      child.kill('SIGSTOP');
      hit = { stopped: true, ...(o.stopAt.hold ? {} : list()) };
      if (!o.stopAt.hold) child.kill('SIGKILL');
    }
  };
  if (met) watch();
  return {
    pid: child.pid,
    before,
    state: async () => { if (failed) throw failed; return child.exitCode ?? (child.signalCode ? -1 : null); },
    list: async () => list(),
    kill: async () => { child.kill('SIGSTOP'); const seen = list(); child.kill('SIGKILL'); return seen; },
    stopped: async () => hit,
    go: async () => { child.kill('SIGCONT'); },
    ask: async () => { child.kill('SIGTERM'); },
    commands: async (ids) => new Map(ids.map((id) => { try { return [id, execFileSync('ps', ['-o', 'args=', '-p', String(id)], { encoding: 'utf8' }).trim()]; } catch { return [id, '']; } })),
    end: async () => { process.off('exit', endGroup); endGroup(); },
  };
}

// Whether a file has changed since now, or has so many lines.
export function reached({ path, lines }) {
  const look = () => { try { const s = statSync(path); return s.isDirectory() ? 'folder' : `${s.size}|${s.mtimeMs}|${s.ino}`; } catch { return ''; } };
  const count = () => { try { return readFileSync(path, 'latin1').split('\n').length - 1; } catch { return 0; } };
  const before = look();
  return () => (lines ? count() >= lines : look() !== before);
}

export async function run(o) {
  for (const k of ['command', 'cwd', 'env', 'out']) if (!o[k]) throw new Error(`run: ${k} is missing`);
  mkdirSync(o.out, { recursive: true });
  const n = ++runs;
  const files = ['out', 'err'].map((k) => join(o.out, `run-${process.pid}-${n}.${k}.txt`));
  const at = windows ? await onWindows(o, files) : elsewhere(o, files);
  let killed = null;
  let atKill = null;
  let over = false;
  const cutAt = (seen) => { atKill = seen.all; killed = [...treeOf(seen.all, at.pid)].map((id) => seen.all.get(id)); };
  const unlessOver = (e) => { if (!over) throw e; return null; };
  const stopped = o.stopAt && (async () => {
    for (;;) {
      const s = await at.stopped().catch(unlessOver);
      if (over) return false;
      if (s?.all) cutAt(s);
      if (s) return s.stopped;
      await sleep(20);
    }
  })();
  stopped?.catch(() => {});
  const ended = (async () => {
    for (;;) {
      const code = over ? null : await at.state().catch(unlessOver);
      if (over) return null;
      if (code !== null) {
        await stopped;
        return { code, output: readFileSync(files[0], 'utf8'), errors: readFileSync(files[1], 'utf8') };
      }
      await sleep(50);
    }
  })();
  ended.catch(() => {});
  return {
    pid: at.pid,
    ended,
    stopped,
    go: () => at.go(),
    async list() {
      const { ours, all } = await at.list();
      const command = await at.commands([...ours].filter((id) => all.has(id)));
      return [...command].map(([pid, c]) => ({ pid, parent: all.get(pid).parent, name: all.get(pid).name, command: c }));
    },
    async kill() { cutAt(await at.kill()); await ended; },
    ask: () => at.ask(),
    async left() {
      await sleep(500); // a child that ends with its parent takes a moment
      const { ours, all } = await at.list();
      const running = (await at.state()) === null;
      ours.delete(at.pid);
      const same = (p, q) => p && p.start - q.start <= SLACK && q.start - p.start <= SLACK;
      const tree = new Set();
      for (const k of killed ?? []) {
        if (same(all.get(k.pid), k)) for (const id of [k.pid, ...treeOf(all, k.pid)]) tree.add(id);
      }
      const isNew = (p) => { const was = at.before.get(p.pid); return !(was && same(was, p)) && p.pid !== at.pid && p.pid !== process.pid; };
      const nobodys = (p) => {
        for (let q = p, i = 0; i < 100; i++) {
          const up = all.get(q.parent);
          if (!up || up.pid === q.pid || up.start > q.start + SLACK) return true;
          if (!isNew(up)) return up.pid === 1 || STARTERS.test(up.name);
          q = up;
        }
        return false;
      };
      const lists = { tree: [], outside: [], elsewhere: [] };
      for (const p of all.values()) {
        if (tree.has(p.pid)) lists.tree.push(p);
        else if (ours.has(p.pid)) lists.outside.push(p);
        else if (isNew(p) && nobodys(p)) lists.elsewhere.push(p);
      }
      const command = await at.commands(Object.values(lists).flat().map((p) => p.pid));
      return { running, ...Object.fromEntries(Object.entries(lists).map(([k, ps]) => [k, ps.map((p) => ({ pid: p.pid, parent: p.parent, name: p.name, command: command.get(p.pid) ?? '', late: Boolean(atKill) && !same(atKill.get(p.pid), p) }))])) };
    },
    async end() { over = true; await at.end(); await sleep(100); },
  };
}
