# Checking a service's SQL

For code mode on a component of kind `service`. The database schema and its migrations are part of the build, so they're checked against the approved contract like the handlers are.

## What counts

What the migrations add up to is the schema. Read every migration in the order they run, work out what exists at the end, check that, then check each migration on its own ([Migrations](#migrations)). Migrations are the `.sql` files directly in `migrations/`, in byte order of their names, so `10-x.sql` runs before `9-x.sql`. A service with its SQL somewhere else, or inside code, still gets this whole check, and one finding that the deploy won't find it.

A file that describes the schema without being a migration, such as `db/generated.sql` or `db/rules.sql`, is never evidence that something is enforced. If it says something the migrations don't add up to, that's a finding.

The framework's `idempotency_key` table isn't in the contract, and the deployment creates it. A migration that creates it is a finding.

**Before this build:** a migration is from before this build if it was already in the commit the build started from. The brief gives that commit. Without one, use the commit that approved this version of the contract. Find it from the list of commits alone (`git log --oneline -- spec/entities spec/schema.graphql`), never from what they hold.

## Markers

SQL carries `@spec(...)` markers like the handlers do: [markers.md](markers.md) says which, and how to check them. A marker is the author's claim, not evidence, so check the SQL under it against the item's own text.

## The schema

- **Entities:** each has a table. Every property is stored, or worked out where it's read if it's `calculated`. The column's type can hold every value the property allows and no other kind.
- **Required, default, changeable:** `required: true` is `NOT NULL`, and so is a lifecycle's property, which is always required without saying so. A property a caller may leave out isn't. A `default` is the same value. A property with `changeable: false` can't be changed by any operation.
- **Allowed values:** a `one-of` property or lifecycle takes exactly the contract's values, spelled the same way everywhere they're written and read. A new record starts in the lifecycle's `starts` state.
- **Limits and value rules:** `limits`, scalar rules and value type rules hold for every write, with the same edges: inclusive or not, empty text, the longest and the shortest value. If the scalar is another package's and that package isn't in reach, skip its rules.
- **Identity:** a unique constraint or index over exactly what `same-when` names, within the tenant, that compares the way it says, case and spaces included. An identity with `judgement` has none.
- **Rules:** each is enforced by the database or by every handler that could break it. An identity, or a rule with `scope: records` or `entities`, has to hold when two calls run at the same moment. A handler that reads and then writes doesn't do that unless a constraint, a lock or the isolation level backs it. A rule with `strictness: warning` is the other way round: a write that breaks it is accepted and reported, so a constraint that refuses it is a finding. One with `certainty: judgement` can't be a constraint.
- **Links:** a link between two tenant tables is a foreign key that includes the tenant, so it can't reach another tenant's record. One to a global or shared table is a plain foreign key. A part is deleted with its whole; any other link blocks the delete.
- **Framework columns:** each table has the id, the created and updated timestamps and, unless its entity is `global` or `every-tenant`, the tenant.
- **Tenancy,** for every table of an entity that isn't `global` or `every-tenant`:
  - `tenant_id` is a `uuid`, `NOT NULL`, and in the primary key and every unique constraint and unique index. Every exclusion constraint compares it with `=`.
  - Row-level security is enabled and forced.
  - A restrictive policy for all commands and all roles has `USING (tenant_id = current_setting('app.tenant_id')::uuid)`, and a `WITH CHECK` that's absent or the same. At least one permissive policy sits beside it, or no row is visible.
  - A view over it has `security_invoker`. No materialized view reads it.
- **Global entities** (`belongs-to: global`) have no `tenant_id`, and none of the tenant parts of these checks apply. A tenant's table links to one with a plain foreign key. A global table never references a tenant's.
- **Shared entities** (`belongs-to: every-tenant`) have no `tenant_id` either. Their row-level security is enabled and forced, `using (true)` lets every row be read, and the policies for insert, update and delete let through exactly the roles `written-by` names for `add`, `change` and `remove`: anyone for `everyone`, and no policy for `nobody`. All are permissive and to `PUBLIC`, with no others. The table isn't partitioned or inherited. Unique constraints hold across all tenants. A foreign key to one, from any table, has no action on delete or update. A shared table references only shared ones. Nothing, a migration included, copies one tenant's data into one unless the contract says so.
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

Cite the SQL by `path:line`, and the handler as well when the two disagree. `breaks` names the contract item: `entities.booking.rules.no-overlap`, or the nearest item there is. That's the entity for tenancy, framework columns and anything extra on its table, and the entity the first cited place belongs to for a migration that breaks a deploy rule. SQL that's wrong is `kind: code`. If the contract can't be stored as written, or two of its items can't both hold, it's one finding of `kind: spec`, with no second one against the SQL.
