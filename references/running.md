# Running a program under review

For code mode on a UI or a workflow. Reviewing one means running code nobody has read yet, on this computer, as the person. **So read it first, and give it nothing real.**

## Read it first

Read the program's own code and README, with its `package.json` scripts and settings files such as `.npmrc`. All of these have to be true of it (not of what it depends on):

- The address of every service and outside system, Claude included, comes from a setting. For a UI, a browser that answers the page's requests does as well.
- Each credential is asked for by name, from what it is handed.
- Each file it reads, writes or deletes is in its own folder, in the home or temporary folder the environment names, or where a setting or `WORKFLOW_COUNT_FILE` says.
- Each program it starts is the one that runs it, is in its own folder, or is named by a setting or the README, as a system tool found on the path can be. Read what it has that program do like its own code.
- It changes nothing else on this computer, such as a schedule, a service, the registry or a system setting, and ends no process it didn't start.
- Anything it installs is named by its lock file. A program that installs nothing needs none.
- The README says how to start it.

**If one isn't true, or you can't tell, don't run it.** That's a `high` finding, and what a run would have shown goes under `not-checked`.

There's no finding, only `not-checked`, in two cases: this computer can't run it, or its contract has it use or change something real that no setting can replace, such as Windows' credential store or a schedule. Never try it anyway with the real thing.

## What it runs in

- **A copy,** in a new temporary folder outside the package, made from the files you read. Never copy what git ignores: a `.env` can hold real passwords. That folder doesn't count as another folder your brief keeps you out of.
- **An install without scripts,** of only what the lock file names: `npm ci --ignore-scripts --no-audit --no-fund`, or the same in another language. Skip it when there's nothing to install. If the program can't start without a dependency's install script, read that script, run it alone (`npm rebuild <package>`) and name it in **Notes**.
- **What it depends on in a folder beside it** (`file:../x`), and what that depends on in the same way: copy each to the same place relative to the program's copy, without what git ignores, `review/`, `spec/requirements/` or `acceptance/`. Otherwise the install leaves a dead link.
- **A dependency that is built only by its `prepare` script,** one in such a folder or from git, comes without its build. Read the script and what it runs, then run it in a copy of that package, after the same install there from its own lock file, the ones it depends on first, and name it in **Notes**. For one from git, the copy is a clone at the commit the lock file names, and the built package replaces the one in `node_modules`: `npm rebuild` doesn't build it.
- **An install that fails for one of these reasons is no fault of the package.** If you can't put it right, it's `not-checked`.
- **An environment you make,** with only what the program needs: never pass on your own. The home folder and the temporary folder are empty ones in your temporary folder (`HOME`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `TEMP`, `TMP`, `TMPDIR`), for the install too. No credential or token of yours, no config file with one.
- **The same for everything else of the package's that you start,** its stand-ins, build and tests included. Never import its code into your own script: that has your environment.
- **A proxy that isn't there,** for the run but not the install: `HTTP_PROXY` and `HTTPS_PROXY` as `http://127.0.0.1:9`, `NO_PROXY` as `localhost,127.0.0.1,::1`, and `NODE_USE_ENV_PROXY=1` (Node 22.21 or 24.5 on; older ones ignore it). Set the first three in small letters too, except on Windows. A forgotten address then fails instead of reaching the real system, in a program that follows these.
- **Stand-ins at every address,** the settings with a default included: a default is often the real system. Check the package's own stand-ins against `spec/contracts/` before you use them: one that's wrong the same way as the program hides the fault.
- **For a UI, a browser profile made for the run,** never one that holds the person's sign-ins, with that same proxy and bypass list. Requests your script answers itself still work.

Never put a workflow on a schedule, never sign in as a person, and never call real Claude. At the end, stop everything you started and delete the folder, with something that doesn't follow links out of it, such as Node's `rm`. End a process that `left()` lists under `elsewhere` only when you can show the program started it.

## What rests on trust

Nothing really blocks the network, and the program runs as the person. Something malicious in what it depends on could read, change or send whatever they can reach, saved sign-ins included, and leave something behind. So say in the reply's **Notes** that you trusted what it depends on, any install script you ran, and whatever ignores the environment, such as Windows' credential store.
