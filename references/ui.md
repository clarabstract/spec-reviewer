# Checking a UI

For a component of kind `ui`. [Everyday tasks](#everyday-tasks) is for both modes, and the rest is for code mode, [the UX designer's pass](#ux-designer) included. The contract is `spec/ui.yaml`: screens, what each shows, its states, actions and rules, in the format its first line links to. **Drive it in a real browser and try every one.** Reading the code comes second: it finds the markers and explains what the browser showed, and it's never the reason to pass something.

## Run it

1. Start the UI the way the package's README says, on this machine. It must not reach a real service: what it calls is faked, from `spec/contracts/`. Use the fake the package brings, if its README names one, after checking its answers and errors against `spec/contracts/`: a fake that's wrong the same way as the UI hides the fault. Otherwise answer its requests in the browser, as below. Never sign in with a person's account, and never point it at live data.
2. Use a browser you control by script, because most states only come about when you decide what the service answers. With Playwright, `page.route` answers, delays or fails any request. If it isn't installed, install it in a temporary folder outside the package, and use a browser that's already on the machine. A browser tool that can only click is enough only if the package's own fake can bring about every state.
3. Keep your scripts and screenshots out of the package, in a new temporary folder you make for this run and delete after. That folder doesn't count as another folder your brief keeps you out of. You write nothing there but `review/findings.yaml`. Stop every server you started.

**If you can't run it,** say so first in your reply, with what stopped you, and never answer "none". When the package is why (it doesn't start as its README says, or the README doesn't say), that's a `high` finding too. When it's this machine, it isn't a finding: ask for what's missing.

## What to try

Go through the contract item by item, and keep a list of what you tried and what happened. An item you didn't try isn't passed: name it in your reply.

- **Screens:** open each `url` directly, not only by clicking there, with its parameters present, missing and wrong. Reload it. Go back and forward. Open a screen without a URL through each `opened-by`.
- **What it shows:** answer the query with data you'd recognise, and check that every part named is there, in the order given, and nothing the contract says is left out. Try long text, many records and more than one page.
- **States:** bring about each `when`. Hold the answer back for `loading`, answer with nothing for `empty`, and for `error` try both a failed request and an answer that is an error. Check the way out of it, such as trying again, works.
- **Actions:** do each one, and check the request it sends, its variables included, and then what the person sees. Do it twice quickly: nothing should be sent twice that the person meant once. Where it isn't offered, check it isn't.
- **Failures:** answer each error in `fails` by name, then a declared error that isn't named, a server error and no connection for `otherwise`. Check that what was typed is kept as the contract says, and that a change shown before the answer is put back.
- **Rules,** those under `everywhere` on every screen: try to break each one.
- **Keyboard and names:** do every action with the keyboard alone, and find every control by its role and name. One you can't reach or name is a finding, `medium` or lower, that breaks the action.
- **Semantic HTML and basic accessibility:** the aim is that the page gets what the browser gives for free, not full WCAG compliance. Run axe once on each screen, with its WCAG A and AA rules, and once with a dialog or menu open if there is one. Then look through the code for a control that isn't native where HTML has one that does the job, such as a calendar widget in place of `<input type="date">`, and for one built by hand where a maintained React component does it. Either is a finding unless the contract asks for something the other can't do. Report those and axe's `serious` and `critical` results, one finding per cause however many places it shows in, `medium` or lower unless it stops someone finishing a task. Leave the rest, and don't audit against WCAG by hand.
- **Console:** an uncaught error or a failed request the contract doesn't account for is a finding.

Try it at a phone's width and a desktop's. Looks aren't in the contract, so how something is laid out, styled or worded isn't a finding here: [the UX designer's pass](#ux-designer) says when it is one. Something that can't be read, reached or used at one of those widths is.

Then look in the code for what the browser can't show: a screen, route or action the contract doesn't have, a business rule the service should enforce, and a call the contract doesn't name.

## Everyday tasks

In both modes, after checking the contract item by item. A contract can match its slices in every line and still describe a page that surprises or blocks the people using it. So this pass has one question: **can a person see, read, reach and do everything the page is for, without surprise, at several widths and with long, awkward data?** Use it as someone who has used pages like it but hasn't read the contract, and take each thing they'd do with it from start to finish. For example, an edit form should open with the record's current values, and a very large number in a table cell should still be readable in full.

In code mode, do it in the browser. In spec mode, follow the contract's words and work out what the person has in front of them at each step.

Report it in its own section of your reply, headed **Everyday tasks**, every time, after the findings. Say what you walked through, at which widths and with what data, one line per task, with the ids of the findings it gave, or "as expected". In spec mode there are no widths or data to name. The section is there even when there are no findings.

**A step that differs from what people would expect is a finding, even when the contract matches the plan.** So is one the contract leaves open, but only when what it does say leads a builder to the wrong thing, such as an edit screen with no `from` for the record's current values. Silence on what a builder would do the expected way anyway, such as cancel changing nothing, isn't a finding. Say in `text` what the person would expect and what they'd get instead. `breaks` is the action, state or screen where it happens, or the requirement when a slice asks for it.

- **Spec,** when the contract says it, or its silence leads there, in code mode too.
- **Plan,** when a slice asks for it, or when no operation in the callee's contract gives what the screen would need, such as a record's current values. Name the solution.
- **Code,** when the contract has it right, or says nothing, and the UI doesn't.

It's `high` when they could lose or change something without meaning to, or can't finish the task. Otherwise it's `medium` or `low`.

It isn't a finding that a task, or an extra such as undo, search or sorting, isn't there, unless one that is there can't be finished without it. Nor is how it looks or is worded, which is for [the UX designer's pass](#ux-designer), or another way of doing a task that works: report only what would stop most people or make them get it wrong. Anything cut off or out of reach does, so it's a finding here, not a matter of looks. What a contract says in order to meet these expectations isn't behaviour no requirement asks for.

## UX designer

In code mode, for every built UI, after the everyday tasks and in the same browser. Put the contract aside and look at each screen as an experienced UX designer would, at a phone's width and a desktop's, with everyday data and in its empty, loading and error states. The question is: **is this page clear and well laid out for the people who use it?** For example, the main action on a screen should stand out from the ones beside it, and things that belong together should look like it.

Judge layout, hierarchy, consistency and clarity, wording included, and not taste. Report only what most designers would call a problem, not everything that could be better: `text` says what a person would miss, misread or be slowed down by. "I'd have used another colour" isn't a finding. Nor is a feature the page doesn't have, or a problem you've already reported. `breaks` is the screen, or the item on it.

- **Code,** when the UI could put it right within the contract, which is most of them.
- **Spec,** when the contract asks for what causes it, such as the order it shows things in.
- **Plan,** when a slice asks for it. Name the solution.

It's `high` only when most people would do the wrong thing or give up. Otherwise it's `medium` or `low`.

Report it in its own section of your reply, headed **UX designer**, every time, after **Everyday tasks**: the screens, states and widths you looked at, then one line per problem with the finding's id, or "no problems". The review isn't finished without it.

## Markers

Every item has a `@spec(...)` marker on the code that implements it. [markers.md](markers.md) says which, and how to check them.

## Citing what you saw

A finding from the browser still cites `path:line`: the code that causes it, or if you can't find that, the item in `spec/ui.yaml`. Say in `text` what you did and what happened, such as "Removing a room that still has bookings shows nothing". `breaks` is the item's reference, such as `ui.screens.room-day.actions.remove-room`.
