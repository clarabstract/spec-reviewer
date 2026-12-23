# Checking a service's SQL

For code mode on a component of kind `service`. The database schema and its migrations are part of the build, so they're checked against the approved contract like the handlers are.

## What counts

What the migrations add up to is the schema. Read every migration in the order they run, work out what exists at the end, check that, then check each migration on its own ([Migrations](#migrations)). Migrations are the `.sql` files directly in `migrations/`, in byte order of their names, so `10-x.sql` runs before `9-x.sql`. A service with its SQL somewhere else, or inside code, still gets this whole check, and one finding that the deploy won't find it.

A file that describes the schema without being a migration, such as `db/generated.sql` or `db/rules.sql`, is never evidence that something is enforced. If it says something the migrations don't add up to, that's a finding.

The framework's `idempotency_key` table isn't in the contract, and the deployment creates it. A migration that creates it is a finding.

**Before this build:** a migration is from before this build if it was already in the commit the build started from. The brief gives that commit. Without one, use the commit that approved this version of the contract (`git log -- spec`).

## Markers

SQL names the contract item it implements with the same `@spec(...)` marker as everything else, in a comment on the line above the statement, column or constraint, or at the end of its line:

```sql
-- @spec(entities.booking)
CREATE TABLE booking (
  ...
  -- @spec(entities.booking.rules.valid-slot)
  CONSTRAINT booking_valid_slot
    CHECK (end_at > start_at AND end_at <= start_at + interval '1 day')
);
```

These carry one, in the place that implements them:

| What | Marker |
| --- | --- |
| An entity's table | `entities.<entity>` |
| The unique constraint or index for its identity | `entities.<entity>.identity` |
| A constraint, trigger or domain that enforces a rule | `entities.<entity>.rules.<rule>`, `scalars.<scalar>.rules.<rule>` or `value-types.<value-type>.rules.<rule>` |
| The allowed values of a lifecycle | `entities.<entity>.lifecycles.<lifecycle>` |
| The allowed values of a `one-of` property | `entities.<entity>.properties.<property>` |
| In a later migration, a statement that changes or drops one of these | The item it's changed for, or if the contract no longer has it, the nearest item above it that's still there |

Other columns, keys and policies need no marker of their own: the table's covers them.

A marker says where to look. It's the author's claim, not evidence: check the SQL under it against the item's own text. And find the SQL yourself: a missing marker never excuses you from a check below.

Run these in the package root, with the [`spec-links`](https://github.com/clarabstract/spec-links) command (v0.3 or later). Without an install, `npx --yes github:clarabstract/spec-links#v0.3` stands in for it:

- `spec-links annotations migrations` lists each marked statement, column or constraint with the items it claims.
- `spec-links references <item> --in migrations` lists where one item is claimed. It lists claims on anything inside the item too, so read the reference on each line: `entities.booking.rules.valid-slot` doesn't mark the table.
- `spec-links coverage` prints a `dangling` line for each marker that names nothing. Its other lines are about requirements, not this. It needs a slice in `spec/plan/`, and exits 2 without one.

Report a dangling marker, and SQL in the table above with no marker, as one `low` finding for the whole package that cites each place. A marker that dangles counts once, as dangling. **A migration from before this build is never at fault for a missing or dangling marker:** it can't be edited, not even its comments, so leave it out.

## The schema

- **Entities:** each has a table. Every property is stored, or worked out where it's read if it's `calculated`. The column's type can hold every value the property allows and no other kind.
- **Required, default, changeable:** `required: true` is `NOT NULL`, and so is a lifecycle's property, which is always required without saying so. A property a caller may leave out isn't. A `default` is the same value. A property with `changeable: false` can't be changed by any operation.
- **Allowed values:** a `one-of` property or lifecycle takes exactly the contract's values, spelled the same way everywhere they're written and read. A new record starts in the lifecycle's `starts` state.
- **Limits and value rules:** `limits`, scalar rules and value type rules hold for every write, with the same edges: inclusive or not, empty text, the longest and the shortest value. If the scalar is another package's and that package isn't in reach, skip its rules.
- **Identity:** a unique constraint or index over exactly what `same-when` names, within the tenant, that compares the way it says, case and spaces included. An identity with `judgement` has none.
- **Rules:** each is enforced by the database or by every handler that could break it. An identity, or a rule with `scope: records` or `entities`, has to hold when two calls run at the same moment. A handler that reads and then writes doesn't do that unless a constraint, a lock or the isolation level backs it. A rule with `strictness: warning` is the other way round: a write that breaks it is accepted and reported, so a constraint that refuses it is a finding. One with `certainty: judgement` can't be a constraint.
- **Links:** a link is a foreign key that includes the tenant, so it can't reach another tenant's record. A part is deleted with its whole; any other link blocks the delete.
- **Framework columns:** each table has the id, the created and updated timestamps and the tenant that every entity gets.
- **Tenancy,** for every table of an entity that isn't `global`:
  - `tenant_id` is a `uuid`, `NOT NULL`, and in the primary key and every unique constraint and unique index. Every exclusion constraint compares it with `=`.
  - Row-level security is enabled and forced.
  - A restrictive policy for all commands and all roles has `USING (tenant_id = current_setting('app.tenant_id')::uuid)`, and a `WITH CHECK` that's absent or the same. At least one permissive policy sits beside it, or no row is visible.
  - A view over it has `security_invoker`. No materialized view reads it.
- **Global entities** (`belongs-to: global`) have no `tenant_id`, and none of the tenant parts of these checks apply. A tenant's table links to one with a plain foreign key. A global table never references a tenant's.
- **Sensitivity:** a `secret` is stored encrypted, with the key outside the database. No `personal`, `sensitive`, `confidential` or `secret` value is copied into another table, an index expression or an error message that the contract doesn't account for.
- **History:** a history of changes and a retention limit exist when the entity's `history` asks for them, and not otherwise.
- **Nothing extra:** no table, column, constraint or trigger that neither the contract nor the framework accounts for. A constraint stricter than the contract refuses something it accepts, so that's a finding too. Indexes that only serve speed are fine.

Handlers and SQL have to agree with each other as well: the names and values a handler writes, and the constraint it turns into each declared error.

## Migrations

- They run in order from an empty database without an error.
- Those from before this build are all still there, unchanged, comments included, and every new one sorts after them. A database that already ran one won't run it again, and the deploy refuses one that was changed, renamed or removed, or a new one that sorts before it.
- Each runs inside a transaction of its own that the deploy opens. So none begins or ends one, and none holds a statement that can't run in one, such as `CREATE INDEX CONCURRENTLY`.
- None grants a right, changes default rights, makes a login's membership, makes a `SECURITY DEFINER` function or copies from the client. The deploy sets up logins and grants itself and refuses these, so missing grants are no finding.
- One that runs on a table with data leaves that data valid. A new required column, or a stricter constraint, comes with a value or a fix for the rows already there.
- Nothing is lost that the contract still has. A renamed property or state is renamed, with its data, not dropped and added. A drop is only for something the contract no longer has.

How long a migration locks a live table is a linter's job, not this review's.

## In a finding

Cite the SQL by `path:line`, and the handler as well when the two disagree. `breaks` names the contract item: `entities.booking.rules.no-overlap`, or the nearest item there is. That's the entity for tenancy, framework columns and anything extra on its table, and the entity the first cited place belongs to for markers and for a migration that breaks a deploy rule. SQL that's wrong is `kind: code`. If the contract can't be stored as written, or two of its items can't both hold, it's one finding of `kind: spec`, with no second one against the SQL.
