<!-- format: https://github.com/clarabstract/spec-component/blob/v0.3/references/skill.md -->
# spec-reviewer

Reviews one component against its spec, as an agent that didn't write
it, and reports what is wrong. It reviews a drafted contract before it
is approved, or a build against its approved contract, for every kind
of component that has a contract.

## Arguments

| Name | Required | Meaning | Serves |
| --- | --- | --- | --- |
| `package` | Yes | The component's own folder, with its contract and its slices in `spec/`. Whatever the review needs to know about the component is in it | @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution") |
| `mode` | Yes | `spec`: the contract, its drafts read in place of their finals. The finals are read only to see what the approved version kept to one tenant. `code`: what was built, against the approved contract | @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution") |
| `built-from` | No | In `code` mode, the commit the build started from. It says which code and migrations are older than the build. Default: the commit that approved this version of the contract. Finding that one takes only the list of commits that touched the contract, never their contents | @spec(partly: "spec-pipeline:requirements.contracts.trace-to-requirements") |
| `since` | No | Makes it a follow-up review: the commit the last review read | @spec(partly: "spec-pipeline:requirements.review.rounds-end") |
| `items` | No | Makes it a follow-up review when there is no commit to compare with: references to what changed, or to what the last one left unchecked. With `since` as well, they are more to review, not less | @spec(partly: "spec-pipeline:requirements.review.rounds-end") |

## Outputs

- `review/findings.yaml`: what one review found, most harmful first,
  and what it couldn't check. A list with neither means that every
  check was made and nothing was wrong. The review deletes the last
  one's file before it starts, so the caller first settles what that
  found, and a review that stops early leaves none. Whoever reviews a
  plan, which this skill doesn't, writes in the same format. Format,
  with an example:
  https://github.com/clarabstract/spec-reviewer/blob/v0.1/docs/findings-format.md
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")

## Calls

None

## Promises

How it works:

- `never-the-author`: an agent that wrote any of the contract or the
  code says so and stops, before it touches a file. Running it as a
  separate agent, on another model than the author's whenever one is
  available, and before the person is asked to decide, is the
  caller's to do.
  @spec(partly: "spec-pipeline:requirements.review.independent-of-author")
- `starts-fresh`: it reads nothing in `review/`: no earlier findings,
  answers, ratings or records of who decided what. So it can report
  something the person has already decided.
  @spec(partly: "spec-pipeline:requirements.review.independent-of-author")
- `changes-nothing`: the findings file is all it writes or deletes in
  the package. It fixes nothing, rates nothing, logs nothing, and
  puts nothing in `findings/`, which would stop the component before
  anyone agreed.
  @spec(partly: "spec-pipeline:requirements.review.independent-of-author")
- `never-shows-cases`: it never opens a solution folder. Where a
  package shares its folder with its plan, it leaves
  `spec/requirements/` and `acceptance/` unopened. In the repository's
  history it reads only the change since `since` or `built-from`,
  without those folders or `review/`. If it meets a requirement's test
  case all the same, it stops and says where, not what. The package's
  own tests and made-up examples aren't that. One it can't tell from a
  real one counts as real. No finding and no line of the reply holds a
  test case or a quote from a file: it cites `path:line`.
  @spec(partly: "spec-pipeline:requirements.review.independent-of-author")
- `follow-up`: with `since` or `items` it reviews the change and
  whatever relies on it, and the file says so. It reports what the
  change causes or leaves broken, and anything serious it happens to
  see elsewhere. An earlier finding it doesn't list may still stand.
  If it can't tell what changed, it reviews everything. Then the file
  is a full review's, and the reply says so.
  @spec(partly: "spec-pipeline:requirements.review.rounds-end")

What it reports:

- `says-where-it-goes`: each finding is `code` (the build is wrong),
  `spec` (the contract is) or `plan` (a slice is, and it names the
  solution). It names by reference the contract item, the requirement
  or the part of the plan it breaks.
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")
- `says-how-bad`: each finding is `high`, `medium` or `low`, by the
  harm it would do if left. `high`: data is lost, access is given or
  money spent without anyone meaning it, or people can't do what it
  is for. `medium`: in ordinary use something goes wrong that people
  notice and can put right. `low`: it is rare and does little harm,
  or only wording or a marker is wrong. It says first what goes
  wrong, and for whom. That isn't a rating of whether the person
  should look.
  @spec(partly: "spec-pipeline:requirements.review.rounds-end")
- `says-what-it-didnt-check`: a check below that it couldn't make, and
  that a later review could, is listed in the file under
  `not-checked`, with the reason. The review isn't finished while
  anything is, but for what the caller has marked as owed, which this
  skill never does. A slice without its `plan-context.yaml` is one:
  the no-gos can't be checked. What no review could check is a finding
  instead, which the person can dismiss. The next review can't know of
  any entry, so the caller names it in `items`. After a UI or a
  workflow that wasn't run, the caller asks for a full review instead,
  without `since` or `items`.
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")
- `reply`: one line for each finding, in the file's order, then one
  for each thing not checked, or `none` when there is neither. After
  that come only these sections, with `none` too: for a UI,
  **Everyday tasks** and, in `code` mode, **UX designer**; and
  **Notes**, when there is something to note. That is a follow-up
  that became a full review and, for a program that was run, the
  operating system, what rested on trust, and a child left by an
  outright stop.
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")
- `fixer-logs-the-miss`: this skill never logs a mistake that got
  past a low rating. Whoever fixes a finding does, and for a `plan`
  one whoever corrects the plan, in the log of the person's ratings,
  when what it breaks was rated `maybe` or `skip` at the time of the
  review and the mistake was in that: a wrong item of the contract or
  the plan, or one too vague to build right. A `code` finding is
  logged for the same reason, and not when a right item was built
  wrong. A finding on anything, code too, that was rated low, left as
  it was and later turned out to matter is logged by whoever finds
  that out. One that was dismissed, no longer applies or is only
  about wording isn't.
  @spec(partly: "spec-pipeline:requirements.review.ratings-learn")

What it checks in a contract, in `spec` mode:

- `contract-serves-the-slices`: the items that cite a requirement
  really give what it asks, and what a `partly` leaves out is plainly
  another component's or the caller's. Everything a connection uses
  is there, nothing contradicts a slice's `does-not` or a no-go, no
  slice decides something for another solution, and a stand-in built
  from the contract alone would do for its callers' tests.
  @spec(partly: "spec-pipeline:requirements.contracts.trace-to-requirements")
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")
- `nothing-unasked`: behaviour in the contract that no requirement
  asks for is a finding. An item that openly serves none isn't one by
  itself: the contract's checker points it out.
  @spec(partly: "spec-pipeline:requirements.contracts.trace-to-requirements")
- `shared-data`: data that every tenant shares is marked so, the
  contract says who may add, change and remove it, and nothing private
  to one tenant is in it. A contract that shares what a slice keeps to
  one tenant is a finding. So is one that shares what the approved
  contract kept to one tenant, every time: whether the person said yes
  isn't checked here, since it reads no record of that. In `code`
  mode, the database lets every tenant read it and nobody but those
  named write it, a tenant's owner or admin included, and nothing, a
  migration included, copies one tenant's data into it unless the
  contract says so.
  @spec(partly: "spec-pipeline:requirements.contracts.shared-data-declared")
- `ui-contract`: every screen can be reached, every state and action
  can be tried from the contract alone, and a person could do each
  everyday task without surprise. What fails that is a finding even
  when the contract matches its slices.
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")
- `workflow-contract`: every check that the format leaves to a reader
  is made, under "Check by hand" in
  https://github.com/clarabstract/spec-component/blob/v0.10/references/workflow.md#checks
  Among them: each reason why a repeat is safe holds in all three
  cases and as late as a run may begin, that time fits what the
  workflow is for, the time its input is good for fits what it reads,
  text called the person's own really is, `builds-on` and `acts-on:
  nothing` are true, each answer's effects are honest whatever a step
  calls them, a go-ahead is about that very effect and only the person
  can give it, `meanwhile` doesn't do it anyway, and neither `tells`
  nor a failure's name gives anything away. A limit, where there is
  one, isn't far above what a normal run changes. That there is none
  is no finding. Each other program it starts reaches nothing by
  itself that isn't listed, never has others' text in its arguments,
  and leaves nothing running. A reason that rests on how an outside
  system behaves is a finding, unless that system's own published
  documentation says it, linked or copied under `spec/`. It is as
  severe as the harm a repeat would do: `medium` at least when it
  would send, spend or delete twice. In `code` mode a reason that the
  approved contract gives isn't raised again, unless a run shows that
  it is wrong.
  @spec(partly: "spec-pipeline:requirements.workflows.safe-to-repeat")
  @spec(partly: "spec-pipeline:requirements.workflows.claude-stays-in-bounds")
  @spec(partly: "spec-pipeline:requirements.workflows.limited-reach")
  @spec(partly: "spec-pipeline:requirements.workflows.big-changes-stop")
  @spec(partly: "spec-pipeline:requirements.workflows.questions-dont-block")
  @spec(partly: "spec-pipeline:requirements.workflows.nothing-leaks")

What it checks in a build, in `code` mode. The contract is approved by
then and isn't reviewed again, but a mistake in it that the build
brings to light is a `spec` finding:

- `does-what-the-contract-says`: every item of the contract is
  checked against what was built. For a service that is its
  operations, roles, effects, errors, rules, state changes,
  sensitivity and tenancy, and its database schema and migrations.
  For a library, its exports; for a script, its arguments,
  environment, reads, writes and exit codes; for a skill, its
  outputs, calls and promises. A UI and a workflow are below.
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")
- `nothing-behind-the-contract`: anything a caller or a user could
  notice that the contract doesn't say is a finding: `spec` when it
  looks wanted, `code` when it doesn't.
  @spec(partly: "spec-pipeline:requirements.approve.behaviour-through-contract")
- `code-names-what-it-carries-out`: code says in `@spec` markers what
  it carries out: the contract's item in a service, its SQL, a UI and
  a workflow, and the requirement in a library and a script. Whatever
  the build added or changed needs them, and older code doesn't.
  Markers that are missing or name nothing are one `low` finding for
  the whole package. A marker is never taken as proof that the code
  does it. This needs `spec-links` v0.3 or later, which is run from
  GitHub when it isn't installed.
  @spec(partly: "spec-pipeline:requirements.contracts.trace-to-requirements")
- `ui-build`: it tries every screen, state, action, failure and rule
  in a real browser, at a phone's and a desktop's width, by keyboard
  too, with an automated accessibility check. Then it does the
  everyday tasks with long, awkward data, and looks at each screen as
  a UX designer would.
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")
- `runs-only-what-it-can-contain`: it runs every UI and workflow, on a
  copy outside the package, as the README says. The copy it runs is
  the one it read, without anything git ignores, such as `.env`. Any
  other kind it promises only to read. Before it runs a program, these
  have to be true of the program's own code and README, and of each
  dependency that comes from a folder, git or a URL. A package from
  the registry with an integrity hash is trusted:
  - the address of every service and outside system, Claude included,
    comes from a setting. For a UI, a browser that answers the page's
    requests does as well
  - each credential is asked for by name, from what it is handed
  - each file it reads, writes or deletes is in its own folder, in the
    home or temporary folder the environment names, or where a
    setting or `WORKFLOW_SAVED_FOLDER` says
  - each program it starts is the one that runs it, is in its own
    folder, or is named by a setting or the README, as a system tool
    found on the path can be. What it has that program do is read
    like its own code
  - it changes nothing else on this computer, such as a schedule, a
    service, the registry or a system setting, and ends no process it
    didn't start
  - its lock file names everything it installs, and so does that of
    each folder on this computer that it points to
  - the README says how to start it

  If one isn't, or reading can't show that it is, the program isn't
  run: that is a `high` finding, and what a run would have shown is
  not checked. When only this computer can't run it, there is no
  finding, only what is not checked. When its contract has it use or
  change something real that no setting can replace, such as Windows'
  credential store or a schedule, the reviewer first looks for a safe
  way: run all but that step; use a made-up one of the same kind,
  under a name of its own that it creates and removes, where that kind
  only holds data and starts nothing; use a new container or sandbox
  that it starts with software already on the computer, with nothing
  of the person's in it, and removes; or use a fake account it was
  given. It opens no account, installs or switches on nothing for
  this, uses no container that was already there, and touches nothing
  of the person's. What it couldn't remove, it reports. A small change
  that would make it testable is a finding. A way that needs something
  that it wasn't given leaves that as not checked, and says what it
  needs. When no way works, that is no finding either: it is left as
  not checked, with what was tried, and only real use will show it.

  The run gets made-up data and credentials, and an environment, a
  home folder and settings made for it. Nothing in them is the
  person's or the reviewer's own, a credential or token above all, and
  every address is a stand-in's, as is each other program a workflow's
  contract lists. Whatever else of the package's it starts, such as
  its own stand-ins, gets the same. A UI is driven in a browser
  profile made for the run, never one that holds the person's
  sign-ins. It installs only what the package's lock file names and,
  for a UI, what drives the browser. Where a lock file points to
  another folder on this computer, that folder is copied too, without
  what git ignores, a plan's test cases or `review/`, and is built
  from its own lock file. No install or build script of a dependency
  runs, except those the program can't start without. Each is read
  first and named in the reply. The package's own stand-ins are first
  checked against what the contracts say. In the run, web requests
  that leave this computer are sent to a proxy that lets nothing
  through and notes the address. Each is a finding, but for those a
  browser asks for by itself. That stops and shows a mistake, not a
  program that ignores the proxy. The program runs as the person, and
  nothing walls it in: reading it first is the protection, and the
  reply says what was trusted.

  The rest is trust, and the reply says so. Nothing really blocks the
  network, and the program runs as the person. So something malicious
  in what it depends on could read, change or send whatever the person
  can reach, saved sign-ins included, and leave something behind. The
  review never puts a workflow on a schedule, and it stops and deletes
  all that it made itself.
  @spec(partly: "spec-pipeline:requirements.workflows.limited-reach")
  @spec(partly: "spec-pipeline:requirements.integrations.problem-to-working-solution")

What it checks by running a workflow:

- `workflow-steps`: in a normal run each step does what the contract
  says, when it says, and tells and remembers what it says. Then each
  thing that can fail does, in the ways the contract names and in one
  it doesn't, such as garbage or no answer, and the program is given
  more to change than each limit allows. Each program it starts is
  missing once and too old once, which it has to notice before it
  changes anything. Each time it does what the contract says and ends
  with that exit code. One it doesn't name never ends as a success,
  and going over a limit never happens. How often it asks each outside
  system is held to what the contract allows, in the failing runs too.
  Whether the message arrives is for what runs the workflow.
  @spec(partly: "spec-pipeline:requirements.workflows.failure-noticed")
  @spec(partly: "spec-pipeline:requirements.workflows.big-changes-stop")
- `workflow-repeats`: two runs, of different starts, are held at each
  change and released together. A run is cut off outright at each
  change, as the request arrives and again once the change is made but
  not yet answered, and the stand-in also makes a change and then
  fails. A change to a file is cut and held too, as near to it as the
  program's own steps allow. Where a program it started makes the
  change, the whole tree is cut as well. Another run follows each, as
  the next start and, where the contract has a start run again, as
  another try of the same one, also as late as it lets one begin, with
  only the files the contract lets it write still there, and once
  after a start that never came. Another try is made with other things
  to read, once while what was read before is still good, once when it
  isn't, and once with what was saved gone or damaged, and goes on or
  starts over as the contract says. In a run of its own, those files
  are gone too. The next start finishes what one that was cut off left
  half done, where the contract makes up missed starts. What is left
  is what one full run leaves, but for repeats the contract accepts.
  @spec(partly: "spec-pipeline:requirements.workflows.safe-to-repeat")
- `workflow-leaves-nothing-running`: those cuts stop only the
  program's own process, also while something it started is running.
  The program is also asked to stop, which on Windows reaches
  everything that shares its console, so there it can't show what
  asking the program alone would leave. What is still alive is found
  by the run's job on Windows, or its process group elsewhere, and by
  comparing the processes before and after. What the program has
  another program start for it, such as a task scheduler, is found by
  reading the code. The program's tree is every process with a live
  chain of parents back to it when it was stopped, and whatever those
  start after that. A process outside the tree is a finding, and so is
  anything left after the program ended by itself or when asked. One
  in the tree that outlives an outright stop isn't: what runs the
  workflow ends the whole tree. The reply notes it.
  @spec(partly: "spec-pipeline:requirements.workflows.stops-on-time")
- `workflow-answers`: the stand-in for Claude gives every answer, one
  off the list, and near misses: a listed word inside other text, two
  answers at once, one about something it wasn't asked. Each listed
  answer leads to what the contract says and the rest change nothing.
  Each question to the person is left unanswered, answered no, and
  answered from somewhere else than the contract says. What waits for
  their yes doesn't happen in any of these. The run does the rest and
  ends, and the next one doesn't ask again too soon.
  @spec(partly: "spec-pipeline:requirements.workflows.claude-stays-in-bounds")
  @spec(partly: "spec-pipeline:requirements.workflows.questions-dont-block")
- `workflow-claude-has-no-tools`: in every request to Claude, in all
  these runs, retries included, every tool is off, web search, files
  and connected services too, and Claude gets no credential and only
  what the contract lists. The program switches them off itself: a
  tool that is off only because of settings outside the package, such
  as the account's own, counts as on. Where the program starts Claude
  as another program, that one's settings, environment and folder
  count as well. A tool that is on and unused, or that can't be shown
  to be off, is a `high` finding. The stand-in also answers by asking
  for a tool, and that changes nothing. Real Claude is never run, and
  the program is never handed a real credential for it.
  @spec(partly: "spec-pipeline:requirements.workflows.claude-stays-in-bounds")
- `workflow-leaks`: in all these runs, the failing ones too, the
  credentials and everything the program reads hold marked values. It
  looks for them, in the usual encodings too, in each request, what
  the stand-in for a listed program is handed, the output and every
  file. A value the program hashed, encrypted or cut up can't be found
  that way, nor one handed to a program without a stand-in. So it also
  reads the code for where each one goes. The program uses only what
  the contract lists, and no system gets more than it says. A
  credential goes only to what it opens: never to the output, a
  message or a command line, and to a file only where the contract
  says. Others' text reaches a listed program only on its input or in
  a file. Text that was read may be in the program's own output. It is
  never in a failure message, and in another message only where the
  contract says so.
  @spec(partly: "spec-pipeline:requirements.workflows.nothing-leaks")
  @spec(partly: "spec-pipeline:requirements.workflows.limited-reach")
- `workflow-uses-only-what-is-listed`: it reads the code, and looks at
  what the runs show, for everything the program uses: services and
  their operations, outside systems, files, folders, settings,
  credentials and other programs, with what each of those reaches by
  itself according to its documentation. Each one that the contract
  leaves out is a finding, also when no run reached it: `spec` when
  the workflow needs it, `code` when it doesn't. The program's own
  folder, programs that come with it, what every start is given and
  temporary files it deletes don't count.
  @spec(partly: "spec-pipeline:requirements.workflows.limited-reach")
- `workflow-runs-anywhere`: the program starts with nothing but its
  settings and credentials, does its work and exits. It is also read
  for anything that only one operating system or runner has, and for
  a path or a computer's name.
  @spec(partly: "spec-pipeline:requirements.workflows.runs-anywhere")
