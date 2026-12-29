# Findings file format

Status: agreed 2026-12-04. Built the same day: SKILL.md writes this file, review-viewer v0.3.1 has the `finding:` address, Dismiss and Approve list (the List approved box since v0.22.0), and spec-component's review page shows the findings. Attention ratings on findings, and those rated Skip going ahead on their own, were built 2026-12-15. What the thread that works on the findings does is in spec-component's SKILL.md ("A reviewer's findings"), and how plan findings are routed is in project-orchestrator's ("Agreed findings").

spec-reviewer writes every finding of one review to one YAML file, so the [review viewer](https://github.com/clarabstract/review-viewer) can show each finding and the reviewer can agree with it or dismiss it. The reply still says what it says today (one line per finding, or "none"); the file is what the viewer, the orchestrator and the threads that act on findings read.

## Where it lives

`review/findings.yaml` in the package root, beside `review/answers.yaml` and spec-component's `review/provenance.yaml`. It is a working file: gitignored, like the answers, and replaced whole by each review run (spec-component's `scripts/commit-records.mjs` adds the ignore lines to a package that lacks them). A file that can't be read whole (not YAML, no `findings` list, a finding with no text or kind, a bad, missing or repeated `id`) stops everything: nothing in it goes ahead until it's put right. A run with no findings still writes the file, with `findings: []`, so the viewer can tell "reviewed, nothing found" from "not reviewed". What the run couldn't check is in `not-checked`, never left for the reader to guess.

It is not `findings/`. That folder blocks spec-component and the checker while it holds anything, so a finding nobody has looked at yet must not land there. A plan finding reaches `findings/` only once it's agreed: by the reviewer, or by being rated Skip (see [After the review](#after-the-review)).

## Example

[examples/findings.yaml](examples/findings.yaml), a code-mode review of spec-component's `room-booking-service` example (two of its four findings):

```yaml
format: https://github.com/clarabstract/spec-reviewer/blob/v0.1/docs/findings-format.md
package: room-booking-service
mode: code
reviewed:
  commit: 4e1c9a7
  dirty: false
  date: 2026-12-04
not-checked: []
findings:
  - id: confirm-cancelled
    kind: code
    severity: high
    text: >
      `confirmBooking` confirms a cancelled booking: it sets the
      status without checking the current state.
    cite:
      - src/operations/confirm-booking.ts:31
    breaks: entities.booking.lifecycles.status.transitions.confirm
  - id: hold-then-plan-no-chat
    kind: plan
    severity: low
    solution: room-booking
    text: >
      The slice asks for holds made in chat to show in the day plan,
      but no incoming connection uses `holdRoom` from chat.
    cite:
      - spec/plan/room-booking/spec/requirements.yaml:21
    breaks: room-booking:requirements.integrations.hold-then-plan
    suggest: >
      Add the chat surface's connection to this component, or drop
      the requirement from this slice.
```

Same layout rules as spec-component's YAML files: `format` first, lines within 70 columns, longer text as a folded block.

## The file

| Field | Required | Holds |
| --- | --- | --- |
| `format` | Yes | This document's URL, at the tag the file was written for. A file from before the first tag links to `main` |
| `package` | Yes | The package's `name` from its `package.json`. Without one, the `name` in a skill's `SKILL.md`, and otherwise the component's key in its slice. For a review of a plan, the solution's name |
| `mode` | Yes | `spec` (a drafted contract) or `code` (a build against its approved contract), as in SKILL.md |
| `reviewed.commit` | When there is one | The commit the review read, short hash. Left out when the folder isn't in git or has no commit yet |
| `reviewed.dirty` | Yes | `true` when uncommitted changes were read as well, and always without a commit |
| `reviewed.date` | Yes | The day of the run |
| `reviewed.since` | Only for a follow-up review of a commit | The commit the last review read. What didn't change since wasn't reviewed again, so `findings: []` says only that the change is fine |
| `reviewed.items` | Only for a follow-up review of listed items | The same, when there was no commit to compare with: the references the brief gave. A review that covered everything has neither field, whatever it was asked for |
| `not-checked` | Yes | What the review should have checked and couldn't ([below](#what-wasnt-checked)), `[]` when there is nothing. A file from before this field lacks it, which says nothing either way |
| `findings` | Yes | The findings, most harmful first. The order is the ranking; `severity` only groups them |

Whoever works on the findings may add fields of its own, to the file or to a finding, and a reader ignores those it doesn't know. Adding one changes the file, so ratings made from it before that no longer count.

## What wasn't checked

It lists only what a later review could check. The review is unfinished while it lists anything, with or without findings, so whoever needs a finished review waits. In a package's review, an entry marked as owed, with what it waits for, no longer counts: spec-component's `scripts/owed-checks.mjs` marks one, outside this file, and says who may let it wait. The reviewer lists every entry all the same, and never marks one. Each entry has:

| Field | Required | Holds |
| --- | --- | --- |
| `what` | Yes | What wasn't checked, in a few words |
| `on` | No | The contract items or requirements it's about, as a list of [references](#references). Left out when it's about the whole component |
| `why` | Yes | What stopped it, and what would let it be checked |

```yaml
not-checked:
  - what: Whether the contract goes against a no-go of the plan
    why: >
      The slice has no plan-context.yaml. Have it copied in again.
  - what: Anything that running the program would have shown
    on: [workflow.steps, workflow.limits]
    why: >
      It needs a program this computer doesn't have. Install it, or
      review it on one that has it.
```

An entry isn't a finding: nobody rates it, agrees with it or dismisses it. It goes when a later review makes the check. What no review could check is a finding instead, as severe as the harm it could do, because a finding can be dismissed: a repeat that is safe only because the mail system refuses it, say, when that system's own published documentation doesn't say that it does. When the component is what stopped the check, such as a program that won't start as its README says, there is a finding as well. An entry never holds what [a finding never holds](#what-a-finding-never-holds).

## A finding

| Field | Required | Holds |
| --- | --- | --- |
| `id` | Yes | Kebab-case, unique in the file, made from what's wrong rather than a counter, so a rerun that finds the same problem tends to give it the same id, and the reviewer's verdict still applies when the text is the same too |
| `kind` | Yes | `code` (goes back to the build), `spec` (goes back to spec-component) or `plan` (a slice is wrong) |
| `severity` | Yes | `high`, `medium` or `low`: how much harm it would do if left |
| `text` | Yes | What's wrong, in one or two sentences, in the reviewer's own words, starting with what goes wrong for the people or callers it happens to, and how often when that matters. When fixing it costs them something, `suggest` says what. Restricted prose, as in the viewer: backticks and `{references}` only, no HTML, no Markdown beyond that |
| `cite` | Yes | One or more `path:line` or `path:line-line`, relative to the package root. Never outside the package |
| `breaks` | Yes | The contract item, the requirement or the part of the plan it breaks, as one reference (below) |
| `solution` | For `plan` | The solution whose slice it is about. Must match the name before the colon in `breaks` when `breaks` is a requirement or a part of the plan |
| `suggest` | No | A suggested change, one or two sentences. Mostly for `plan` findings, because `findings/` asks for one. spec-reviewer still fixes nothing |

### References

`breaks`, `on` and every `{reference}` in `text` are references, the one way items are named everywhere else:

- A contract item: `entities.booking.rules.no-overlap`, `entities.booking.lifecycles.status.transitions.confirm`, `schema.Mutation.cancelBooking`. For a library, the export name as the contract writes it. For a UI or a workflow, the item with `ui.` or `workflow.` in front: `ui.screens.rooms.actions.remove-room`, `workflow.steps.judge-reply.claude.answers.not-needed`. For a script or a skill, `<section>.<name>`, as its provenance record has it: `exit-codes.2`, `promises.confirms-title`.
- A requirement of a solution: `room-booking:requirements.book.confirm`. Only the key crosses the plan/package line, never the requirement's cases.
- A part of the plan, for a `plan` finding that no requirement covers: `room-booking:solution-spec.components.room-booking-service.owns`, or `room-booking:solution-spec.connections.<connection>`.

When a finding is about something no item covers, such as behaviour the contract doesn't have or a README that doesn't say how to start the program, `breaks` is the nearest item, or else the requirement it keeps from being met.

spec-links looks all of these up, except an export of a library and an item of a script or a skill: those are keys, not paths.

These are the same keys `review/provenance.yaml` and the attention-rater use, so a finding can be joined to an item's rating and origin without either file copying the other.

### What a finding never holds

- **Case text.** No Given/When/Then, no example values taken from a case, no paraphrase of one. A package holds no cases, so spec-reviewer shouldn't see any; if it does, it stops (SKILL.md), and nothing it saw goes in this file.
- **Quotes from files.** A finding cites by `path:line` and names items by reference. The viewer shows the cited lines from the files themselves, so the file can't drift from what it points at, and nothing quoted can carry text it shouldn't.
- **Praise, or a finding that says nothing is wrong.**

## In the viewer

Findings show on the package's one review page, the same page as the contract: each finding sits on the item it breaks, the way the planner's page shows notes on the plan. Each finding is one target, with a new address form, `finding: <id>`, beside `note`, `on` and `at`. It accepts `verdict` and `comment`.

**Nothing blocks per finding.** The whole review runs first and writes every finding. Then the reviewer looks at the list once and approves it, by exception:

- The attention-rater rates each finding like any other item, right after the run and before anyone acts on one. The ratings are in `review/findings-attention.json`, keyed `finding:<id>`. A finding rated Skip is folded into a count and goes ahead without the reviewer, at once, unless they commented or asked something on it that has no answer yet: then it's answered first. If every finding is Skip, nothing waits for the reviewer at all. One nobody has rated waits.
- The findings are in groups by `kind`, each headed by what it is about and where an agreed one goes.
- The reviewer reads the rest and **dismisses** the ones that aren't real problems. A comment on a finding goes to whoever works on it, who answers it before doing anything else there.
- The **List approved** box then agrees with every finding the reviewer didn't dismiss, in one click. It is a state, not a button: ticked while the approval covers every finding listed now, half-ticked while an earlier approval misses findings that came or changed since, empty when there is none. Unticking it takes the approval back.

| Action | Stored as | Means |
| --- | --- | --- |
| Dismiss | `verdict: overrule` on the finding | Not a problem. A comment saying why is optional. It can be dismissed while it's being fixed or after: whoever works on it takes back what was done |
| Correct a rating | `factors` on the finding | Its level is worked out again at once, so it may start or stop waiting |
| Comment | `comment` on the finding | Answered before anything else is done on the finding: with a plain answer it stays where it stood, and one that can't be followed, or asks for something else than the finding, is handed back, a finished one too. The answer names the comment it's for (the `outcome` command's `--answers`, with the sum the `findings` command prints), so one written or edited since still needs an answer. On a dismissed finding it says why, and needs no answer |
| List approved | `verdict: accept` at `at: findings`, with `verdict-at`, when it was approved (written by the server) | Every finding in the list as it reads now, without its own verdict, is agreed. Not one that comes later, changes, or is handed back after, and not one a specialist has |

Stored in `review/answers.yaml` like every other answer:

```yaml
answers:
  - finding: cancel-destructive
    verdict: overrule
    comment: Destructive is right; cancelling frees the slot for good.
  - finding: confirm-cancelled
    comment: Check the state in the database, not in memory.
  - at: findings
    verdict: accept
    verdict-at: 2026-12-04T18:12:03.512Z
```

What the page shows for a finding, all worked out by the adapter, none of it stored:

- Its kind, severity, text and suggestion.
- The cited lines, read from the package at the reviewed commit, and a mark when the cited file has changed since `reviewed.commit`.
- The item it breaks, shown as that item, so the reviewer sees the contract text beside the complaint. In a spec-component page, the finding sits on that item.
- When `review/provenance.yaml` has an entry for that item, its origin, and for `told` the reviewer's quoted words. A finding against something the reviewer decided is the one most worth reading.
- The finding's own attention level, and the level of the item it breaks.

An answer whose finding is gone after a rerun is kept and listed, as the viewer already does for any target that's gone.

## Reruns

A run replaces the file whole, so it starts only when nothing in the last one is still open: the `findings` command shows none waiting, for the reviewer, a specialist or an answer, none to fix, and none handed back. Most reruns are a follow-up review, of the change and what relies on it (SKILL.md, "A follow-up review"). project-orchestrator's "How many reviews" says when there is one.

A rerun of spec-reviewer starts fresh: it doesn't read the previous findings file or the answers, so neither can sway it. Fixing is someone else's job. The spec thread (spec-component) or the build thread reads the agreed findings and the reviewer's comments, makes the changes, and writes an outcome on each. Then spec-reviewer runs again on the result. Ids are made from what's wrong, so a problem found again usually keeps its id. What's on record for an id counts only for what it was given on: an approval, a dismissal, a corrected rating or a specialist's decision for that wording of `kind` and `text`, and an outcome for that run. So a finding agreed or dismissed before stays so when it comes back in the same words, one with new words waits again (its card says it was dismissed or decided in an earlier wording), and a fixed one that's listed again isn't fixed.

Ratings don't carry over. They name the findings file they were made from, so once a run replaces it they count for nothing, and every finding waits until the new list has been rated whole. A finding that stayed is rated again, because the same id may say something else now. What the reviewer corrected stays while the wording does, like their verdict. A finding that went loses its rating with the rest, and the decision on record for it is removed.

## After the review

Which findings are agreed, and go ahead, is the rule in spec-component's SKILL.md ("A reviewer's findings"); review-viewer's `findings` command prints it for each. Who decided a finding, what and why is recorded under `finding:<id>` (the attention-rater skill's provenance format) in `review/findings-provenance.yaml`, where the rater and the page read it. The entry names the wording it's about (`of`). Git ignores the file. Once the outcome is `fixed` or `moot`, spec-component's `commit-records.mjs` moves the entry to `review/provenance.yaml` and commits it.

- **Agreed code and spec findings** go to the build or spec thread, which writes an outcome on the entry with the viewer's `outcome` command when it has dealt with it: what changed, where, and what is left, in a sentence or two ("`confirmBooking` now refuses a cancelled booking, in a1b2c3d"), and nothing about who decided or whether a reviewer confirmed it. It goes with `--status`: `fixed`, `moot` when the finding no longer applies, `logged` when it's left as it is because it does little harm (only one of `low` severity, rated Skip with low impact), or `not-fixed` when the thread disagrees or leaves it to the reviewer (the text says why). The viewer takes a finding off the reviewer's list only for `fixed`, `moot` or such a `logged`; with `not-fixed` it still waits for the reviewer, and so it does with an outcome without a status, unless there is a comment of theirs to answer (`--answers`, with the comment's sum): then the finding stays where it stood. It never reads the outcome's text to decide, and it doesn't mark as new an outcome on a finding that needed nothing from the reviewer and that they said nothing on. A contract change that needs the reviewer's agreement is never asked for in an outcome: it is a choice on the changed item.
- **Agreed plan findings** are written to `findings/<id>.md` in the shape the planner and spec-component already use: the component (this package), what was found with its citations, the part of the plan by reference (`breaks`), and `suggest`. Whoever applies the answers writes it (the spec thread after a spec-mode review, the build thread after a code-mode one), adding the reviewer's comment on the finding if there is one, then it's routed as today. project-orchestrator's SKILL.md has the steps. The finding's id and package stay in the plan's provenance record, on each item it changed.
- **Dismissed findings** go nowhere. They stay in the answers until the answers are applied.
- **A miss for the attention-rater's calibration log** is an agreed finding, of any kind, on an item that was rated below Review at the time of the review, when the mistake was in that item: it was wrong, or too vague to build right. A right item that was built wrong isn't one, nor is a finding that is moot or only about wording. A finding that was itself rated low, left as it was and later turned out to matter is one too. Whoever fixes the finding logs it, for a plan finding whoever corrects the plan, and for one that was left whoever finds out that it mattered, with the attention-rater's `calibration-log.mjs miss`: the item reference, and never the finding's text beyond one line.

- **Logged findings** are kept in `review/logged-findings.yaml`, which the `outcome` command writes and git ignores, because the next run replaces the findings. Nothing waits on them.

## Left out of v0

- A log of dismissed findings to measure the reviewer's own precision.
- Breaking-change and "which sites need a look" findings from the later design (the spec-reviewer note in the ideas vault). They would be new `kind`s in this same file.
