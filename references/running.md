# Running a program under review

For code mode on a UI or a workflow. Reviewing one means running code nobody has read yet, on this computer, as the person. **So read it first, and give it nothing real.**

## Read it first

Read the program's own code and README, with its `package.json` scripts and settings files such as `.npmrc`. Do the same for each dependency its lock file takes from a folder (`file:`), git or a URL. All of these have to be true of them, and packages from the registry with an `integrity` hash are trusted:

- The address of every service and outside system, Claude included, comes from a setting. For a UI, a browser that answers the page's requests does as well.
- Each credential is asked for by name, from what it is handed.
- Each file it reads, writes or deletes is in its own folder, in the home or temporary folder the environment names, or where a setting or `WORKFLOW_SAVED_FOLDER` says.
- Each program it starts is the one that runs it, is in its own folder, or is named by a setting or the README, as a system tool found on the path can be. Read what it has that program do like its own code.
- It changes nothing else on this computer, such as a schedule, a service, the registry or a system setting, and ends no process it didn't start.
- Anything it installs is named by its lock file, and the same goes for each folder on this computer that a lock file points to. What installs nothing needs none.
- The README says how to start it.

**If one isn't true, or you can't tell, don't run it.** That's a `high` finding, and what a run would have shown goes under `not-checked`.

When only this computer can't run it, there's no finding, only `not-checked`. When its contract has it use or change something real that no setting can replace, such as Windows' credential store or a schedule, look hard for a safe way before you call it untestable:

1. **Run the rest.** Usually one step touches the real thing. Everything else is run as usual, up to that step and with its result made up.
2. **A made-up one of the same kind,** under a name made for this run, which you first check isn't there: an entry, a key or a list that you create with a made-up value, look at, remove, and then check is gone. Only for something that holds data and does nothing by itself: never a scheduled task, a service, a start-up entry or anything else that starts a program or gives a right. Only where you can show from the code that it reaches nothing but that name, without listing or reading the others, and only with the rights you have, never raised ones. If you can't remove it, say so first in your reply, with its name.
3. **A place that's thrown away:** a new container or sandbox that you start for this run, with software already installed and working here, from an image already here, with no folder, sign-in or socket of this computer inside and only the stand-ins to reach, and that you remove afterwards. Never one that was already there, never install or switch on such software, and never change a system setting for it.
4. **A fake account** that the brief gives you for this. Never open an account yourself, and never use the person's.

Say in **Notes** which way you used. When a way would work but needs something you don't have, such as a fake account, it's `not-checked`, with what it needs in `why`. When a small change would make it testable, such as a setting for the name it uses, that's a finding, which suggests the change. Only when none of these can work is it something that only real use can show. That's no finding, because the component is still wanted: it goes under `not-checked`, with "No safe way to try it" and the ways you tried or looked at in `why`. Read the code more closely there for what a run would have shown, and never try it with anything the person uses. Don't build a test plan of its own for it.

## What it runs in

- **A copy,** in a new temporary folder outside the package, made from the files you read. Never copy what git ignores, as a `.env` can hold real passwords: take what `git ls-files -co --exclude-standard` lists. That folder doesn't count as another folder your brief keeps you out of.
- **An install without scripts,** of only what the lock file names: `npm ci --ignore-scripts --no-audit --no-fund`, or the same in another language. Skip it when there's nothing to install. If the program can't start without a dependency's install script, read that script, run it alone (`npm rebuild <package>`) and name it in **Notes**.
- **Each folder on this computer that a lock file points to** (`file:../x`), and those that one's points to: copy it too, without what git ignores, `spec/requirements/`, `acceptance/` or `review/`. Keep the folders in the same places relative to each other, or the install leaves a dead link. Install each from its own lock file, also with `--ignore-scripts`, the ones it depends on first.
- **A dependency's `prepare` script,** which builds it, only when the program can't start without that build. Read the script and what it runs, then run it by itself in that copy, and name it in **Notes**. For a dependency from git, the copy is a clone at the commit the lock file names, installed the same way, and the built package replaces the one in `node_modules`: `npm rebuild` doesn't build it.
- **An install that fails for one of these reasons is no fault of the package.** If you can't put it right, it's `not-checked`.
- **An environment you make,** with only what the program needs: never pass on your own. The home folder and the temporary folder are empty ones in your temporary folder (`HOME`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `TEMP`, `TMP`, `TMPDIR`), for the install too. No credential or token of yours, no config file with one.
- **Made-up data and credentials,** in everything it reads, the stand-ins' answers included. Never copy the person's own, not even a sample.
- **The same for everything else of the package's that you start,** its stand-ins, build and tests included. Never import its code into your own script: that has your environment.
- **A proxy that lets nothing through,** `noWayOut()` in [`scripts/stand-in.mjs`](../scripts/stand-in.mjs), for the run but not the install: `HTTP_PROXY` and `HTTPS_PROXY` as its address, `NO_PROXY` as `localhost,127.0.0.1,::1`, and `NODE_USE_ENV_PROXY=1` (Node 22.21 or 24.5 on; older ones ignore it). Set the first three in small letters too, except on Windows. In a program that follows these, a forgotten address then fails instead of reaching the real system. Each host in its `asked` is one no setting led to: a finding, also when the run ended well (a browser asks for some of its own). What ignores the proxy, or calls this computer, only reading finds.
- **Stand-ins at every address,** the settings with a default included: a default is often the real system. Check the package's own stand-ins against `spec/contracts/` before you use them: one that's wrong the same way as the program hides the fault.
- **For a UI, a browser profile made for the run,** never one that holds the person's sign-ins, with that same proxy and bypass list. Requests your script answers itself still work.

Never put a workflow on a schedule, never sign in as a person, and never call real Claude. At the end, stop everything you started and delete the folder, with something that doesn't follow links out of it, such as Node's `rm`. End a process that `left()` lists under `elsewhere` only when you can show the program started it.

## What rests on trust

Nothing really blocks the network, and the program runs as the person. Something malicious in what it depends on could read, change or send whatever they can reach, saved sign-ins included, and leave something behind. So say in the reply's **Notes** that you trusted what it depends on, any install script you ran, and whatever ignores the environment, such as Windows' credential store.
