# Checking a service's markers

For code mode on a component of kind `service`. Its handlers and its SQL name the contract items they implement with a `@spec(...)` marker, so anyone can go from an item to what implements it and back. The same rules hold for both.

A marker sits in a comment on the line above what it's about, or at the end of its line. A doc comment does. One comment can hold several:

```ts
/**
 * Confirms a hold.
 * @spec(schema.Mutation.confirmBooking)
 * @spec(entities.booking.lifecycles.status.transitions.confirm)
 */
const confirmBooking = async ({ tx, args }) => {
  // @spec(entities.booking.rules.not-started)
  if (booking.start <= now) throw declaredError('BookingStarted');
```

```sql
-- @spec(entities.booking)
CREATE TABLE booking (
  ...
  -- @spec(entities.booking.rules.valid-slot)
  CONSTRAINT booking_valid_slot
    CHECK (end_at > start_at AND end_at <= start_at + interval '1 day')
);
```

## What carries one

In the handlers, and any code they call:

| What | Marker |
| --- | --- |
| An operation's handler | `schema.Mutation.<operation>` or `schema.Query.<operation>` |
| The code that runs a transition. When operations share a helper that takes the state, each operation's handler | `entities.<entity>.lifecycles.<lifecycle>.transitions.<transition>` |
| The code that enforces a rule, such as a check, a condition in a query or a lock | `entities.<entity>.rules.<rule>`, `scalars.<scalar>.rules.<rule>` or `value-types.<value-type>.rules.<rule>`, with `<package>:` in front when the scalar or value type is another package's |
| The code that turns a clash with the identity into its declared error | `entities.<entity>.identity` |
| The code or query that works out a definition | `entities.<entity>.definitions.<definition>` |
| The code that works out a `calculated` property | `entities.<entity>.properties.<property>` |

In the migrations:

| What | Marker |
| --- | --- |
| An entity's table | `entities.<entity>` |
| The unique constraint or index for its identity | `entities.<entity>.identity` |
| A constraint, trigger or domain that enforces a rule | As for a rule in code |
| The allowed values of a lifecycle | `entities.<entity>.lifecycles.<lifecycle>` |
| The allowed values of a `one-of` property | `entities.<entity>.properties.<property>` |
| A generated column for a `calculated` property | `entities.<entity>.properties.<property>` |
| In a later migration, a statement that changes or drops one of these | The item it's changed for, or if the contract no longer has it, the nearest item above it that's still there |

Nothing else needs one. A rule is marked in each place that enforces it: one the database alone enforces has its marker in the migration and none in a handler. A query inside a handler is marked in the code's own comments, not inside the SQL string.

## How to check

A marker says where to look. It's the author's claim, not evidence: check what's under it against the item's own text. And find the code and SQL yourself: a missing marker never excuses you from another check.

Run these in the package root, with the [`spec-links`](https://github.com/clarabstract/spec-links) command (v0.3 or later). Without an install, `npx --yes github:clarabstract/spec-links#v0.3` stands in for it:

- `spec-links annotations src migrations` (the folders the code and SQL are in) lists each marked line with the items it claims.
- `spec-links references <item> --in src --in migrations` lists where one item is claimed. It lists claims on anything inside the item too, so read the reference on each line: `entities.booking.rules.valid-slot` doesn't mark the table.
- `spec-links coverage --in src --in migrations --requirements entities` prints a `dangling` line for each marker that names nothing. Ignore its `uncovered` lines and its count, which list every field of the entity specs.

A claim that `references` or `coverage` lists and `annotations` doesn't is inside a string, not a comment. Count it as a missing marker.

Go through the contract, not only the markers: for every operation, transition, rule, identity, definition and `calculated` property, something claims it, except an identity with `judgement`, which nothing enforces, and an item that only a migration from before this build implements. When nothing does, first find out whether it's implemented at all. If it isn't, that's a finding of its own, as harmful as the gap is, unless another finding already says so.

## What to report

Missing and dangling markers are one `low` finding of `kind: code` for the whole package, which cites each place. A marker that dangles counts once, as dangling. `breaks` is the item the first cited place implements. A marker on code that doesn't do what the item says isn't a marker problem: report what the code gets wrong.

**A migration from before this build is never at fault for a missing or dangling marker:** it can't be edited, not even its comments, so leave it out ([sql.md](sql.md#what-counts) says which those are). Handlers can always be edited, so an older one counts.
