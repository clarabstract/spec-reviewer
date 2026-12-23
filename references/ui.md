# Checking a UI

For code mode on a component of kind `ui`. The contract is `spec/ui.yaml`: screens, what each shows, its states, actions and rules, in the format its first line links to. **Drive it in a real browser and try every one.** Reading the code comes second: it finds the markers and explains what the browser showed, and it's never the reason to pass something.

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
- **Console:** an uncaught error or a failed request the contract doesn't account for is a finding.

Try it at a phone's width and a desktop's. Looks aren't in the contract: how something is laid out, styled or worded is never a finding. Something that can't be read, reached or used at one of those widths is.

Then look in the code for what the browser can't show: a screen, route or action the contract doesn't have, a business rule the service should enforce, and a call the contract doesn't name.

## Markers

Every item has a `@spec(...)` marker on the code that implements it. [markers.md](markers.md) says which, and how to check them.

## Citing what you saw

A finding from the browser still cites `path:line`: the code that causes it, or if you can't find that, the item in `spec/ui.yaml`. Say in `text` what you did and what happened, such as "Removing a room that still has bookings shows nothing". `breaks` is the item's reference, such as `ui.screens.room-day.actions.remove-room`.
