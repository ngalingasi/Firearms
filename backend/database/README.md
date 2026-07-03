# Database

## `schema.sql`
The complete, current schema — the single source of truth for a **fresh install**.
Run once against an empty database:

```bash
mysql -u <user> -p <db_name> < database/schema.sql
# or: npm run db:init
```

It always reflects the *current* state of every table, including anything
added by migrations below — a new deployment never needs to run migrations,
only `schema.sql`.

## `migrations/`
Numbered, one-off scripts for bringing an **already-deployed** database up to
date after a schema change ships. Each migration:

- Is safe to re-run (uses `IF NOT EXISTS` / `IGNORE` / existence checks —
  see `001_add_regions.sql` for the pattern used when a construct isn't
  portable across MySQL/MariaDB versions).
- Is applied **once**, manually, in numeric order:

```bash
mysql -u <user> -p <db_name> < database/migrations/001_add_regions.sql
```

There's no automatic migration runner — for a project this size, running
each file by hand once and tracking it in version control is simpler and
more transparent than adding a migration-runner dependency.

## Adding a new schema change
1. Update `schema.sql` directly (it should always describe a fresh install
   correctly).
2. Add a new numbered file under `migrations/` with just the incremental
   change (`ALTER`/`CREATE`/seed data), for people who already deployed
   before your change.
3. Note the migration in your PR/commit so existing deployments know to run it.
