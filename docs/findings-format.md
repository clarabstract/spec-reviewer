# Findings file format

Status: agreed 2026-12-04. Built the same day: SKILL.md writes this file, review-viewer v0.3.1 has the `finding:` address, Dismiss and Approve list, and spec-component's review page shows the findings. Writing agreed plan findings to `findings/` is now a step in project-orchestrator's SKILL.md ("Agreed plan findings"): plain instructions for the thread that applies the answers, no script. Not built yet: attention ratings on findings (so a Skip finding doesn't yet go ahead on its own).

spec-reviewer writes every finding of one review to one YAML file, so the [review viewer](https://github.com/clarabstract/review-viewer) can show each finding and the reviewer can agree with it or dismiss it. The reply still says what it says today (one line per finding, or "none"); the file is what the viewer, the orchestrator and the threads that act on findings read.

## Where it lives

`review/findings.yaml` in the package root, beside `review/answers.yaml` and spec-component's `review/provenance.yaml`. It is a working file: gitignored, like the answers, and replaced whole by each review run (spec-component's `scripts/commit-records.mjs` adds the ignore lines to a package that lacks them). A run with no findings still writes the file, with `findings: []`, so the viewer can tell "reviewed, nothing found" from "not reviewed".

It is not `findings/`. That folder blocks spec-component and the checker while it holds anything, so a finding nobody has looked at yet must not land there. A plan finding reaches `findings/` only once it's agreed: by the reviewer, or by being rated Skip (see [After the review](#after-the-review)).

## Example

[examples/findings.yaml](examples/findings.yaml), a code-mode review of spec-component's `room-booking-service` example (two of its four findings):

```yaml
format: https://github.com/clarabstract/spec-reviewer/blob/main/docs/findings-format.md
package: room-booking-service
mode: code
reviewed:
  commit: 4e1c9a7
  dirty: false
  date: 2026-12-04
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
| `format` | Yes | This document's URL |
| `package` | Yes | The package's `name` from its `package.json` |
| `mode` | Yes | `spec` (a drafted contract) or `code` (a build against its approved contract), as in SKILL.md |
| `reviewed.commit` | Yes | The commit the review read, short hash |
| `reviewed.dirty` | Yes | `true` when uncommitted changes were read as well |
| `reviewed.date` | Yes | The day of the run |
| `findings` | Yes | The findings, most harmful first. The order is the ranking; `severity` only groups them |

## A finding

| Field | Required | Holds |
| --- | --- | --- |
| `id` | Yes | Kebab-case, unique in the file, made from what's wrong rather than a counter, so a rerun that finds the same problem tends to give it the same id and the reviewer's verdict on it still applies |
| `kind` | Yes | `code` (goes back to the build), `spec` (goes back to spec-component) or `plan` (a slice is wrong) |
| `severity` | Yes | `high`, `medium` or `low`: how much harm it would do if left |
| `text` | Yes | What's wrong, in one or two sentences, in the reviewer's own words. Restricted prose, as in the viewer: backticks and `{references}` only, no HTML, no Markdown beyond that |
| `cite` | Yes | One or more `path:line` or `path:line-line`, relative to the package root. Never outside the package |
| `breaks` | Yes | The contract item or requirement it breaks, as one reference (below) |
| `solution` | For `plan` | The solution whose slice it is about. Must match the name before the colon in `breaks` when `breaks` is a requirement |
| `suggest` | No | A suggested change, one or two sentences. Mostly for `plan` findings, because `findings/` asks for one. spec-reviewer still fixes nothing |

### References

`breaks` and every `{reference}` in `text` are spec-links references, the one way items are named everywhere else:

- A contract item: `entities.booking.rules.no-overlap`, `entities.booking.lifecycles.status.transitions.confirm`, `schema.Mutation.cancelBooking`. For a library, the export name as the contract writes it.
- A requirement of a solution: `room-booking:requirements.book.confirm`. Only the key crosses the plan/package line, never the requirement's cases.

These are the same keys `review/provenance.yaml` and the attention-rater use, so a finding can be joined to an item's rating and origin without either file copying the other.

### What a finding never holds

- **Case text.** No Given/When/Then, no example values taken from a case, no paraphrase of one. A package holds no cases, so spec-reviewer shouldn't see any; if it does, it stops (SKILL.md), and nothing it saw goes in this file.
- **Quotes from files.** A finding cites by `path:line` and names items by reference. The viewer shows the cited lines from the files themselves, so the file can't drift from what it points at, and nothing quoted can carry text it shouldn't.
- **Praise, or a finding that says nothing is wrong.**

## In the viewer

Findings show on the package's one review page, the same page as the contract: each finding sits on the item it breaks, the way the planner's page shows notes on the plan. Each finding is one target, with a new address form, `finding: <id>`, beside `note`, `on` and `at`. It accepts `verdict` and `comment`.

**Nothing blocks per finding.** The whole review runs first and writes every finding. Then the reviewer looks at the list once and approves it, by exception:

- The attention-rater rates each finding like any other item. A finding rated Skip is folded into a count and goes ahead without the reviewer. If every finding is Skip, nothing waits for the reviewer at all.
- The reviewer reads the rest and **dismisses** the ones that aren't real problems. A comment on any finding (dismissed or not) is passed to whoever fixes it.
- **Approve list** then agrees with every finding the reviewer didn't dismiss, in one click.

| Action | Stored as | Means |
| --- | --- | --- |
| Dismiss | `verdict: overrule` on the finding | Not a problem. A comment saying why is optional |
| Comment | `comment` on the finding | Passed on with it: "fix it this way", or why it was dismissed |
| Approve list | `verdict: accept` at `at: findings` | Every finding without its own verdict is agreed |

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
```

What the page shows for a finding, all worked out by the adapter, none of it stored:

- Its kind, severity, text and suggestion.
- The cited lines, read from the package at the reviewed commit, and a mark when the cited file has changed since `reviewed.commit`.
- The item it breaks, shown as that item, so the reviewer sees the contract text beside the complaint. In a spec-component page, the finding sits on that item.
- When `review/provenance.yaml` has an entry for that item, its origin, and for `told` the reviewer's quoted words. A finding against something the reviewer decided is the one most worth reading.
- The finding's own attention level, and the level of the item it breaks.

An answer whose finding is gone after a rerun is kept and listed, as the viewer already does for any target that's gone.

## Reruns

A rerun of spec-reviewer starts fresh: it doesn't read the previous findings file or the answers, so neither can sway it. Fixing is someone else's job. The spec thread (spec-component) or the build thread reads the agreed findings and the reviewer's comments, makes the changes, and writes an outcome on each. Then spec-reviewer runs again on the result. Ids are made from what's wrong, so a problem found again usually keeps its id, and a verdict given on it before still shows.

## After the review

Agreed findings include those rated Skip, and those upheld by a specialist the reviewer's profile says decides alone (such as a security agent). Both go ahead without the reviewer.

- **Agreed code and spec findings** go to the build or spec thread, which writes an outcome on the entry with the viewer's `outcome` command when it has dealt with it ("fixed in a1b2c3d"), with `--status`: `fixed`, `moot` when the finding no longer applies, or `not-fixed` when the thread disagrees or leaves it to the reviewer (the text says why). The viewer takes a finding off the reviewer's list only for `fixed` or `moot`; with `not-fixed`, or an outcome written without a status, it still waits for the reviewer. It never reads the outcome's text to decide.
- **Agreed plan findings** are written to `findings/<id>.md` in the shape the planner and spec-component already use: the component (this package), what was found with its citations, the part of the plan by reference (`breaks`), and `suggest`. Whoever applies the answers writes it (the spec thread after a spec-mode review, the build thread after a code-mode one), adding the reviewer's comment on the finding if there is one, then it's routed as today. project-orchestrator's SKILL.md has the steps.
- **Dismissed findings** go nowhere. They stay in the answers until the answers are applied.
- **An agreed finding on an item rated below Review** is a miss for the attention-rater's calibration log: the item reference, never the finding's text beyond one line. The thread that applies the answers writes it with the viewer's `calibrate` command, as for any other miss.

## Left out of v0

- A log of dismissed findings to measure the reviewer's own precision.
- Breaking-change and "which sites need a look" findings from the later design (the spec-reviewer note in the ideas vault). They would be new `kind`s in this same file.
