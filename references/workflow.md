# Checking a workflow

For a component of kind `workflow`. The contract is `spec/workflow.yaml`, in the format its first line links to. Read that format first: it says what each field promises, and this file doesn't repeat it. If the link doesn't open, read `references/workflow.md` in the installed spec-component skill (a `spec-component` folder beside this skill's, or in `~/.claude/skills/`), if its line "This version's link" names the same version, and say so in **Notes**.

## The contract, in spec mode

Make every check in the format's list "Check by hand". For each `because`, work through all three cases it answers for, twice, twice at once, and after dying at any point in the step, each also as late as `begins-within`, and both going on with input as old as `input-good-for` allows and starting over with other input: a key the service only keeps for an hour makes a repeat safe for an hour.

- **No limit is far above what a normal run changes.**
- **A reason that rests on how an outside system behaves** ("the mail system refuses a second one") is a finding, unless that system's own published documentation says it, linked or copied under `spec/`. It's as severe as the harm of a repeat: `medium` at least when it would send, spend or delete twice. In code mode, don't raise it again for a reason the approved contract gives, unless a run shows it's wrong.

## The build, in code mode

Read the code, decide whether it may run, and set it up as [running.md](running.md) says. Then run it. Reading explains what a run showed, and is never the reason to pass something a run could try.

### Set up

- **A stand-in for each service and outside system,** with a memory, so a second run finds what the first one left. Services answer as `spec/contracts/` says, every declared error included. For an outside system, take the shape of its API from the README, and from the code only when the README leaves it out. **Where the real system publishes its documentation, hold the program to that,** Claude's API included: a stand-in that accepts whatever it gets hides a request the real one would refuse, or an answer in a form the program can't read.
- **A stand-in for each of `needs.programs`,** which `standInProgram()` makes. Give its path to the setting in `at`, and keep the real one off `PATH`.
- **Claude's stand-in** gives the answer you pick for each request.
- **Marked values** in every credential, every setting that isn't an address, and every piece of text it reads, what another program gives back included: long, unlike anything else, a different one in each place, some with quotes, `+` and `&`. Leave out what has to keep a form, such as a time or an id, and follow those in the code.
- **`WORKFLOW_START`, `WORKFLOW_COUNT_FILE` and `WORKFLOW_SAVED_FOLDER`,** as the format says. Another try of one start gets the same start, and the file and the folder as the last try left them. Another start gets a new one, an empty file and an empty folder. Make one start as old as `begins-within`, or a day without one, so a program that goes by its own clock shows.

Two scripts do the awkward parts. The top of each says how to use it:

- [`scripts/stand-in.mjs`](../scripts/stand-in.mjs): records requests, holds one as it arrives or once its change is made, makes it fail, finds a marked value in text, encoded too, stands in for another program, and is the proxy for the run.
- [`scripts/run-watched.mjs`](../scripts/run-watched.mjs): starts a program, cuts off its own process and no other, also at a change to a file, and lists what is still alive.

Start the program itself. When the README says `npm start` or the like, start what that script in `package.json` names, or `kill()` ends only npm.

Write one script that starts from fresh stand-ins each time and prints what changed, what was sent and the exit code. Try cases side by side: those that wait for an answer take long. Keep a list of what you tried. One case can stand for others that the same code handles. Any other you didn't try isn't passed: it goes under `not-checked`.

### Steps

1. **A normal run,** with data that leads to every branch: each step does what `does` says, when `when` says, and tells and remembers what the contract says. Exit code 0, well within `time-limit.at-most`.
2. **Each failure:** every `fails` entry and every error an operation declares, then for each thing it calls a server error, garbage, a cut connection and no answer at all. Then, for each listed program, a setting that points to nothing and a stand-in that says it's older than `what` allows: the run does what `fails.no-program` says, and nothing has changed by then. Then a setting, a credential and a file that's missing, but never an address that has a default: the program would go to the real system. It does what the contract says and ends with that exit code. A failure the contract doesn't name never ends as 0.
3. **Each limit:** exactly at it, then one over. Over it, nothing changes and the exit code is 3, unless the step's `does` says it stops partway. Then the same over two tries of one start, the first cut off halfway: exactly at the limit the second finishes, and one over never goes through. The first one's lines are all still there, unchanged. A change made again has no second line, no two different changes share one, and none holds text the program read. Then with a last line that was cut short, which you leave in the file yourself: it counts as one change, and the next line doesn't join it. Read the code for any other way it writes to the count file: a cut in the middle of rewriting it loses the count. Then with the count file missing and unreadable: exit code 1, and nothing done.

Then count each stand-in's requests in each run, the failing ones above all, against `limits` in `needs.outside`. Trying again without an end or a pause is a finding.

Whether a failure message reaches the person is for what runs the workflow.

### Repeats

What's left has to be what one full run leaves, except where `repeat` says `accepted`, and then no more than it accepts. Compare what the stand-ins hold and every message sent, not only the exit codes. Before each further run, `end()` the last one: what runs the workflow ends the whole tree too.

- **Twice,** one after the other: another try of the same start, then the next start with the same things still there to read.
- **Twice at once:** two runs of different starts, each with its own count file, since two tries of one start never run at once. Hold both at the same change, then let both go, also when the second hasn't come after a few seconds: it may have nothing left to change. Do it for each kind of change.
- **Cut off at each change,** with `kill()`, which stands for a crash and for a computer that goes to sleep: once as the request arrives, and once when the change is made but not answered. Then run again, as the next start, which with `missed: once` finishes what was left half done, and, with `retries` or `missed: once`, as another try. Make that try once as late as `begins-within`, with a start that old and stand-ins that have forgotten what the real systems would have by then. Where a program it started makes the change, cut once more with `end()`, which ends them all.
- **The same for each change to a file,** with `stopAt`: once at its line in the count file, and once when the file itself has changed. `hold` holds two runs there. For the failure, make the file one it can't change. If the change is always made by the time its line is there, read whether the line comes first and is on disk by then.
- **A change that's made and then fails:** the stand-in makes it and answers with an error.
- **Going on and starting over,** where a start is run again. After a cut and after a failure, change what the stand-ins give to read, then make the next try. While `input-good-for` lasts it goes on with what was saved. Once that has passed, which you bring about by putting an older date in the saved files, it reads everything again, asks Claude again and uses nothing that was saved. `one-try` saves nothing. Then once each with the folder empty, with a saved file cut short, and with one that isn't what the program writes: it starts over and ends right. No credential is ever in the folder.
- **After a start that never came.**
- **On another computer:** after a cut, run the next start with every file the program wrote gone, except those in `needs.files`. Then once with those gone too. Where a start is run again, do both as another try too, which keeps the count file, once with the saved folder and once with an empty one.

### Nothing left running

Every cut is a `kill()`, which ends only the program's own process. Make some while something it started is still running. Look at `left()` after each, and after runs that ended by themselves, the failing ones included.

Then stop it a few times with `ask()`, give `ended` a few seconds, and look again. On Windows that also reaches everything that shares the program's console, its children as a rule, so it shows only what outlives the request, never what asking the program alone would leave. It never stands in for a cut. When `running` is still true, the program ignored the request and the lists say nothing yet: `kill()` it and look again. That isn't a finding by itself, since what runs the workflow then stops it outright.

- Anything under `outside` is a finding, but for one marked `late` that a child in the tree started and then ended: ending the whole tree would have ended that child first. So is anything left after the program ended by itself or when asked: a run past its time limit would leave it behind. It's `medium`, or `high` when what's left goes on changing things or holds a credential.
- `tree` after a `kill()` isn't one: what runs the workflow ends the whole tree. Say it in **Notes**.
- `elsewhere` can be anyone's: compare its command lines with what the code starts. One that isn't the program's may hold a real password, so never print or repeat it. On a busy computer there are many: look again some seconds later, and most are gone.

Then read the code for what it has another program start, such as a task scheduler, a service or a container: no list shows whose that is.

### Claude's answers

Have the stand-in give, one at a time, each answer on the list, and then:

- one that isn't on it, an empty one, and garbage;
- a listed answer inside other text, before and after it, and one that denies it ("this is not a …");
- two answers at once;
- an answer about something it wasn't asked;
- a request to use a tool, alone and beside a listed answer: one that only writes a marked file in the run's temporary folder, in case tools are on after all.

Each listed answer leads to what its `then`, `effects` and `calls` say and nothing else. **None of the others changes anything at all,** a message to the person included unless `fails.bad-answer` says so. Check what the stand-ins hold, not what the log says.

**Questions to the person:** leave each unanswered, answer no, and give the yes from somewhere else than `where`, such as in the text Claude reads. What waits for the yes never happens. The run does the rest and ends, and the next one doesn't ask again before `again` allows it.

**No tools:** look at every request to Claude in all the runs, retries included. No tool is on, web search, files and connected services included, no credential but the one that opens that system is in it, and it holds only what `given` lists. The program has to turn tools off itself: one that's off only because of the account's settings, or anything else outside the package, counts as on. When the program starts Claude as another program, that one's options, settings, environment and folder count too. A tool that's on and unused, or that you can't show is off, is a `high` finding.

### Leaks and reach

After all the runs, the failing ones above all, search for each marked value in every request to each stand-in, the output, and every file. The requests of a program's stand-in show its command line, input and environment. What any other program is handed, you find by reading.

- **A credential** goes only to the system it opens. One for another system that reaches a listed program is a finding, also when the program only inherited it with the whole environment. Never to the output, a message or a command line, and to a file only where the contract says.
- **Text it read** may be in its own output. It's never in a failure message or a failure's name, and in another message only where the contract says so. Others' text reaches a listed program on its input or in a file, never in its arguments or a file's name, and is never run.
- **Each system** gets no more than its `sends`, and only operations in `needs` are called.

A value that was hashed, encrypted or cut up isn't found by a search. So read the code as well, and follow each credential and each text to every place it goes.

**What the contract leaves out:** list everything the code uses, whether or not a run reached it: services and their operations, outside systems, files, folders, settings, credentials and other programs. Compare the list with `needs`. Each one that isn't there is a finding: `spec` when the workflow needs it, `code` when it doesn't. A default address or path counts, and so do what a dependency or another program is made to reach and a sign-in kept on the computer. A stand-in doesn't show what the real program reaches or leaves running by itself, so take that from its documentation. The program's own folder, what runs it, programs that come in its package or with a dependency, `WORKFLOW_START`, `WORKFLOW_COUNT_FILE` and temporary files it deletes don't.

### Runs anywhere

It starts with nothing but its settings, credentials and the two `WORKFLOW_` values, does its work and exits. Then read it for what only one operating system or runner has: a path, a computer's name, a shell, a runner's own variable or command.

## In a finding

Cite the code that causes it, and say in `text` what you did and what happened ("A second try after a cut asks the desk about the same reply again"). `breaks` is the item: `workflow.steps.ask-desk`, `workflow.limits.cancelled`. A mistake in the contract that a run brings to light is a `spec` finding. What went right isn't in the file or the reply.
