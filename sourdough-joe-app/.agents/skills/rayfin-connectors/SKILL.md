---
name: rayfin-connectors
description: "Connect existing Fabric data sources (Lakehouse, Warehouse, SQL Database, semantic model, KQL Database/Eventhouse) to Rayfin apps; not app-owned data models. Includes Fabric IQ/fabriciqmcp, chat with Power BI data, and Fabric Data Agent routing. Use for connector discovery, setup, entity generation, authorization, SDK wiring, inspecting rows, invoking queries, and troubleshooting. Triggers: rayfin connector (add/search/types/inspect/invoke), rayfin up connector apply, connectors:, fabric-sqlanalytics, fabric-warehouse, fabric-sqldatabase, fabric-semanticmodel, eventhouse/KQL, DAX EVALUATE, rayfin/connectors/, metadata.json, AppConnectorsSchema, ConnectorsSchema, connectorsService, client.connectors, connectorConfig, GraphQLBackedConnector, schema.ts, @role, claims.sub, executeQuery, executeCommand, resultSetRowCountLimit, queryServiceUri, databaseName, EventhouseConnectorConfig. Includes connector entity imports/maps causing a blank page after deploy, Uncaught SyntaxError, or Invalid or unexpected token."
metadata:
  author: microsoft
  version: 0.7.7
rayfin-managed: true
---
# Rayfin Connectors

For Rayfin 2.x, register `connectors: connectorsService<AppConnectorsSchema>({ configs: connectorConfigs, runtime: connectorRuntimes })` in the existing `RayfinClient.create` services map.
Import the factory and connector types from `@microsoft/rayfin-connectors`, not the client package.
The adapter defaults to standalone execution; preserve explicit CLI or embedded host settings when required.
Keep the existing authentication adapter and other service registrations.

Bring an existing Fabric data source into a Rayfin app.

Two contracts govern connectors, and this file is neither of them:

- **The versioned behavioral contract** — the category guides shipped in `@microsoft/rayfin-guide`.
  Workflow, generation rules, authorization semantics, per-dialect behavior, error handling.
- **The live catalog contract** — `rayfin connector types --json`.
  Current types, categories, allowed operations, auth modes, required config, adapter versions, and the packages plus versions to install.

**Read the matching category guide for workflow and semantics.
Read `rayfin connector types --json` for current types, capabilities, package names, and versions.**
Answer neither from memory, and never copy either into code or prose — a copied catalog goes stale within days.

This file is the router: whether a connector applies, which category you are in, and where to read next.

## Fabric chat routing

Resolve the backend before following the category tables or add workflow.
Fabric IQ and Fabric Data Agent are distinct backends; both can use MCP.
MCP alone is not a routing signal.

| User intent                                                                                       | Route                                                                        |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Fabric IQ, chat with Power BI data, or natural-language questions over a Power BI model or report | Read the available version-matched Fabric IQ package docs before authoring   |
| Explicit Fabric Data Agent or a published data-agent MCP endpoint                                 | Use the delegated `fabric-dataagent` connector; check `connector types` first (below) |
| "Chat with my data", `chat-with-my-data`, or governed-data chat without a clear backend           | Ask which backend the user intends before choosing either route              |

Dashboards, charts, and DAX queries remain on the analytics route.
Never substitute Data Agent, its endpoint, a custom UDF, or analytics-only queries for Fabric IQ or chat with Power BI data.

Read the installed `@microsoft/rayfin-connector-fabric-iq-mcp` package metadata and follow `rayfinDocs` to its version-matched guide.
If the package, guide, or permitted authoring path is unavailable, report the limitation and stop without bypassing it.

**Add `fabriciqmcp` with `connector add` only when `connector types` lists it.**
`connector search` does not discover this itemless connector.
Follow the package guide rather than copying SDK APIs or substituting Data Agent code or a custom MCP transport.
Neither package presence nor authoring support proves live service availability.

## When to Use a Connector

Use a connector when the user wants the app to read or write **existing** data already living in a Fabric workspace.

Do **not** use a connector when the user is creating a brand-new data model owned by the Rayfin app — those entities go under `rayfin/data/` and are managed via `rayfin up db apply`, not `rayfin connector add`.

**Routing note:** `@role` and `@entity` also appear in the base `rayfin` skill for owned `rayfin/data/` models.
This skill applies only when those decorators are used inside `rayfin/connectors/` files.

Connectors are cloud-only on day one.
`rayfin dev` parses the `connectors:` block but does not wire it; verifying connector behavior requires `rayfin up`.

`fabric-sqlanalytics` means the Lakehouse SQL analytics endpoint, not full Lakehouse access.
It can read SQL-visible tables and views only; it cannot directly open PDFs, images, or other files in the Lakehouse `Files` area.
Do not describe it as generic Lakehouse support.

## Connector Commands

`rayfin connector ...` is always registered; no opt-in is required.

## Two Categories — Decide First

|                                                          | Category A — GraphQL entities                                   | Category B — function bridge                                                                         |
| -------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Types                                                    | `fabric-sqlanalytics`, `fabric-warehouse`, `fabric-sqldatabase` | `fabric-semanticmodel`; `fabriciqmcp`; experimental `fabric-dataagent` and `eventhouse` |
| App surface                                              | Generated entity files with typed CRUD                          | Named operations carrying a query or protocol payload                                                |
| Entity files, `@role` policies, `metadata.json` entities | Yes                                                             | No                                                                                                   |
| Read next                                                | `cli/connectors/category-a-entities.md`                         | `cli/connectors/category-b-function-bridge.md`                                                       |

Category membership is stable enough to route on.
For an authorable type, allowed operations, auth modes, required config, adapter version, and packages to install come from `rayfin connector types --json`, including types added after this file was written.
Fabric IQ is Category B, but requires its own version-matched package guide rather than the generic item-based add workflow.
For a type absent from that catalog, use the Fabric chat routing above to check availability before authoring.

**Only the types `rayfin connector types` lists can be added with this CLI version.**
Other recognized types are absent from `connector types` and `connector search`, and rejected by `connector add`.
If the user asks to add a type that `connector types` does not list, explain that this CLI version cannot add it and stop; do not substitute another source, hand-author YAML, write a custom function, or call the MCP endpoint directly as a workaround.
A project that already declares such a connector stays valid — it validates, deploys, and answers calls from the deployed app — so the guidance below applies to it.
For an existing Data Agent declaration, follow “Calling a Data Agent connector” in the installed `@microsoft/rayfin-guide` page `cli/connectors/category-b-function-bridge.md`; do not promise live operation without the backend adapter.

Do not read both category docs.
Category A's entity-generation contract does not apply to `fabric-semanticmodel`, `fabriciqmcp`, experimental `fabric-dataagent`, or experimental `eventhouse`, and Category B's function-bridge contract does not apply to the SQL types.

## Reading the Connector Guides

These guides are published with the Rayfin guide package. Resolve them from disk when you need the version installed in the app:

`node_modules/@microsoft/rayfin-guide/assets/docs/<path>`.

This skill can load before `@microsoft/rayfin-guide` is installed, or against a different package version than the one it was written for.
If the guide path is unavailable, say it is unavailable and fall back to `rayfin connector types --json` and `rayfin connector <command> --help`.
Do not reconstruct the contract from memory.

### Eventhouse runs only saved queries

The experimental Eventhouse (`eventhouse`) connector reads large, append-only time-series data from a Fabric Eventhouse KQL Database; for small relational lookups or CRUD, use a Category A SQL type instead.
It runs every query as the app identity, so the app runs only the queries saved in `rayfin.yml`:

- Save each query as a named template under the connector's `additionalPayload.queries`.
- App code calls a template by its `queryId` and sends only typed `parameters` — never KQL text, the cluster, or the database.
- Never write code that sends caller-supplied KQL. If the user asks for free-text queries, offer parameterized templates instead.
- One invalid template makes every query of the connector fail, so test every template after each `rayfin up` (Workflow step 5).

Add the connector with `rayfin connector add --type eventhouse` (Workflow step 1), with the KQL Database item ID as `--item-id`.
It writes `additionalPayload` with the cluster's `queryServiceUri`, the same KQL Database ID in `database`, and an empty `queries` map: add the templates under `queries`, and keep the other two values.

Before you write a template or the code that calls it, read `node_modules/@microsoft/rayfin-connector-eventhouse/assets/docs/index.md`.
It has the template format, the parameter types, the KQL rules and limits that the connector function enforces, the error codes, and the test page.
Do not write them from memory.

If `connector types` does not list `eventhouse`, `connector add` does not create the connector's files or print its install command: for a project that already declares one, set them up by hand as the package doc's "When `connector add` cannot add `eventhouse`" section shows.
If `node_modules/@microsoft/rayfin-connector-eventhouse` is missing, first install `@microsoft/rayfin-connector-eventhouse` and `@microsoft/rayfin-connectors` at the exact version of the project's `@microsoft/rayfin-cli`.

## Workflow

1. **Add.** `rayfin connector add --type <type> --workspace-id <ws> --item-id <item> [--name <name>] [--operations <ops>]`
   Verifies the Fabric item, writes the `rayfin.yml` entry, and scaffolds `rayfin/connectors/<name>/` — plus `metadata.json` for Category A.
   It **installs nothing**, but it prints the exact version-pinned `npm install` command — run that verbatim.
   Never install these packages unversioned: their npm tags lag the published release, so `npm install <pkg>` pulls an older connector and a second, mismatched copy of `@microsoft/rayfin-data`.
   See `cli/connectors/add.md`.
2. **Scope.** Without `--operations`, `add` writes every operation the catalog allows.
   Confirm what the user actually needs and narrow to it: read-only → `read`; append-only → `read`, `create`; edit-but-not-add → `read`, `update`; full CRUD → all four.
   Ask when the intent is ambiguous; for Category A also ask whether rows are scoped per user.
   You can narrow below the catalog default, never widen above it.
   `fabric-sqlanalytics` is read-only, so it accepts only `--operations read`; any other operation fails validation before anything is written.
3. **Generate connector entities with the CLI.**
   Run `rayfin connector generate --name <exact-name> --all`, or `--tables schema.table,...` for the user's selection.
   The examples printed by `connector add` are alternatives; replace placeholders with exact SQL names and choose the user's requested scope.
   Use repeatable `--columns "schema.table=column1,column2"` for column subsets.
   If metadata has no primary key, generation fails with non-nullable candidates: ask the user to verify a unique, stable logical key and supply `--key "schema.table=column1,column2"`.
   Never choose a key because its name looks like an ID, and never treat `--yes` as a key choice.
   Review generated authenticated-read grants and row-level access recommendations, then run the app's type-check/build.
   Read and surface both `diagnostics` and `recommendations` from JSON output.
   Differing files require `--force`, which replaces selected entity customizations, including roles and policies; do not pass it without the user's approval to overwrite.
   `--yes` alone does not permit overwrites, and `--force` never chooses keys or bypasses checks.
   There is no generation `--dry-run` flag; preserve customizations in version control before regeneration.
   Generation uses saved metadata offline and rejects Category B connectors and unknown names.
   Its internal consistency checks do not run during deployment or connector apply; existing apply validation is unchanged.
   Successful generation means files were authored, not that attachment works.
   Do not report the connector as verified until the deployment/apply and sample-query steps below succeed.
   See `cli/connectors/generate.md`; use the installed package guide for policies and manual customizations, not to recreate CLI generation by hand.
   Category B continues to install a marker package and call a named operation.
   For Category A, check what `add` reported for `src/lib/connectors.ts` (with `--json`, `wiring.action`).
   For `written`, `unchanged`, or `discovered`, text output prints `🔌 Wired N connector(s)`, a line saying the file discovers connectors, or nothing; the app already picks up the starter's `connectorConfig` and `<Name>Schema`, so populating `schema.ts` is all the app needs, and you must not hand-edit that file to add a connector.
   For `manual`, merge the printed maps into that Builder-owned file; for `absent`, register the connector where the app builds its client.
   For Eventhouse, save the templates in `additionalPayload.queries` before step 4: while `queries` is empty, every call fails.
4. **Deploy.** `rayfin up`, or `rayfin up connector apply` to re-apply DAB config alone.
5. **Preflight — prove data comes back before you build anything on it.**
   For Eventhouse, run every saved template once, with its declared operation and sample parameters; for other connectors, run exactly one query.
   Stop if any run fails. This is a gate, not a suggestion: a connector that cannot return data fails the same way after a dashboard is built on top of it, only an hour later and with the cause buried.

   | Category                   | How to run it                                                                     |
   | -------------------------- | --------------------------------------------------------------------------------- |
   | A                          | `rayfin connector inspect --name <name> --entity <entity> --rows 1`               |
   | B — `fabric-semanticmodel` | `rayfin connector invoke <name> executeQuery --file ./probe.query.json`           |
   | B — `eventhouse`           | A test page in the deployed app — see "Test every saved query" in the package doc |

   `fabric-semanticmodel` is the one you can run **before** step 4: from the CLI it calls Power BI directly under your identity, so it needs no deployment. Use that to fail fast. Everything else reads through the deployed app and needs step 4 first.

   **A CLI probe does not prove the deployed app works.**
   For `fabric-semanticmodel` the CLI takes the direct Power BI route under _your_ identity by default; the deployed app instead goes through the platform's user-data function, which re-authorises as the signed-in user.
   Those are different transports with different permissions, and the second can fail with `Unauthorized` after the first has passed.
   **Verify the deployed bridge by signing in to the deployed app, executing the same operation, and rendering real rows in the browser.**
   Re-running `rayfin connector invoke` after `rayfin up` still uses the CLI-direct path for semantic models.
   Do not use `--transport deployed` as a normal CLI verification step: it requires an explicitly supplied Rayfin app-session token in `RAYFIN_TOKEN` and exits locally before authentication or HTTP without one.
   A normal `rayfin login` supplies a Fabric token, not an app session.
   If a valid app-session token is already available, scope `RAYFIN_TOKEN` to that invocation only; use `--transport auto` for a CLI-direct semantic-model query.

   `--file` takes a **JSON payload**, not a raw `.dax` file — it is `JSON.parse`d, so a bare query fails before the connector is ever reached. For a semantic model, write the DAX into the operation's input envelope:

   ```json
   { "query": "EVALUATE TOPN(1, Sales)" }
   ```

   Prefer that over `--input '<json>'` for anything you or a model composed: DAX is full of quotes and brackets a shell reads as syntax, and one apostrophe in a string literal is enough to corrupt the command. The path is resolved against the project root and must stay inside it.

   A failure here is a connector, permission, or platform-enablement problem. Report it and stop — do not scaffold UI, and do not work around it in app code. For `FEATURE_NOT_ENABLED`, read the message: "Connector type '<type>' is not available for your tenant yet" means that connector is not released to the tenant, so remove it from `rayfin.yml` (or ask the connector owner when it will be). Any other `FEATURE_NOT_ENABLED` message means connector functions are disabled on the service side; retry later or escalate.

## Commands

| Command                                      | What it does                                                        | Doc path                     |
| -------------------------------------------- | ------------------------------------------------------------------- | ---------------------------- |
| `rayfin connector types [--json]`            | Emit the live catalog.                                              | —                            |
| `rayfin connector search [query]`            | Discover addable Fabric sources before you know workspace/item IDs. | `cli/connectors/search.md`   |
| `rayfin connector add`                       | Declare a connector and scaffold it.                                | `cli/connectors/add.md`      |
| `rayfin connector generate`                  | Generate connector entities from saved metadata.                   | `cli/connectors/generate.md` |
| `rayfin connector list` / `remove`           | List connectors; remove the entry **and** its directory.            | `cli/connectors/index.md`    |
| `rayfin connector inspect`                   | Run one read-only sample query against a source.                    | `cli/connectors/inspect.md`  |
| `rayfin connector invoke <name> <operation>` | Run one named operation — the loop for Category B.                  | `cli/connectors/invoke.md`   |

Flags, output shapes, and error catalogs live in those docs and in `--help`.
Read one before answering a detailed question; do not guess.

Two behaviors worth knowing before you pick a command:

- `connector inspect` does not support experimental `eventhouse` — test its saved templates from the deployed app (Workflow step 5).
- `connector invoke` on `fabric-semanticmodel` runs under the developer's identity and works without `rayfin up`; every other type POSTs to the deployed item and requires a prior `rayfin up`.

## Rules and Anti-Patterns

- The `rayfin.yml` `connectors:` block is an **array** of entries with `name` and `type` fields. Never write the legacy map shape.
- **Never name an entity after a reserved GraphQL type.**
  Entity names become GraphQL type names, so built-in scalars, the operation root types, and any name starting with `__` are rejected at `rayfin up`.
  Matching is case-sensitive and exact — `TaskDate` is fine.
  The authoritative list is the "Reserved entity names" section of `@microsoft/rayfin-core/assets/docs/decorators.md` — read it there, never from memory.
  Rename the entity and keep `Source({ table: '...' })` pointed at the original table.
- `rayfin connector add` discovers schema only when `workspaceId` and `itemId` are literal strings — `${VAR}` placeholders are rejected.
- Default to the **narrowest** operations the user described — do not assume full CRUD for a read-only ask.
- To limit who can call a Category B connector, add `policy: claims.<name>.eq('<text>')` to its `rayfin.yml` entry (see the Category B guide). It gates the caller; it doesn't filter rows.
- Never hand-edit a file that carries a `// @generated — do not edit.` banner — re-add the connector to regenerate it. This covers the Category B `schema.ts`. The Category A `schema.ts` ships **without** that banner: it is a typed starter that already exports `connectorConfig` (with `entities: {}`) and `<Name>Schema`.
  Populate both exports in place and keep their names, because the app wiring imports them.
  `connector add` never overwrites an edited Category A `schema.ts`, even with `--yes`; if one lacks those exports, it prints the exact code to add.
- In a Category A `schema.ts`, import and re-export the generated entity **classes** as values, and list those classes in `connectorConfig.entities` (e.g. `entities: { Order, Customer }`). The client reads each class for the default column selection and relationship cardinality.
  Browser code imports `connectorConfig`, so the frontend bundler must compile TC39 decorators; see "Let the bundler compile entity decorators" in `node_modules/@microsoft/rayfin-connector-fabric-graphql/assets/docs/index.md`.
  Otherwise `rayfin up` refuses the bundle with `The built bundle is not parseable JavaScript`.
  When the app selects no relationships, you can instead `import type` the entity classes and list scalar field names (`entities: { Order: ['orderId', 'total'] }`), which keeps decorators out of the bundle; relationship selections require the class form.
- The relationship options `sourceFields` / `targetFields` (on `@one()` / `@many()`) declare a custom foreign key and are **connector entities only** — they are rejected on the data path.
- Connectors do not run under `rayfin dev` — test via `rayfin up` and `rayfin up connector apply` against a deployed environment.
- **Never build UI on an unproven connector.** Run the Workflow step 5 preflight first; for Eventhouse, the test page is the only UI you add before it passes. Rendering a component against a connector that has never returned a row means the eventual failure looks like a UI bug and is debugged in the wrong place.
- Pass model- or user-authored DAX to `invoke` with `--file`, and remember it takes a **JSON payload** (`{"query":"…"}`), not a raw `.dax` file — a bare query is `JSON.parse`d and fails before the connector is reached.
  An inline `--input` goes through a shell that treats quotes and brackets as syntax, so a query containing an apostrophe is silently mangled rather than rejected.
- Do not load both category reference docs, and do not restate a guide's contents instead of reading it.

## Troubleshooting

| Symptom                                                            | Fix                                                                                                                                                                                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rayfin up` fails with "does not support operation"                | The YAML `operations:` list exceeds the type's allowlist. Check `rayfin connector types --json` and narrow it.                                                                                                            |
| `rayfin up` reports "Reserved GraphQL type names detected"         | An entity is named after a built-in scalar or root type (for example `Date`). Rename the class and keep `Source({ table: '...' })` on the original table.                                                                 |
| `connector add` errors with "literal IDs required"                 | `--workspace-id` or `--item-id` was a `${VAR}` placeholder. Pass literal values.                                                                                                                                          |
| The scaffolded `rayfin/connectors/<name>/` does not compile        | Its imports are not installed. Run the pinned `npm install` command `connector add` printed.                                                                                                                              |
| Type errors between connector and client code                      | An unversioned install pulled a stale connector, so two `@microsoft/rayfin-data` copies exist. Reinstall pinned.                                                                                                          |
| A query chain throws `SELECTION_REQUIRED`                          | `.where()` / `.orderBy()` / `.first()` never inherit the default selection. Add `.select([...])` to the chain.                                                                                                            |
| `findMany` / `findFirst` / `findByKey` throws `SELECTION_REQUIRED` | `connectorConfig.entities` is missing. Add the entity class to it, or pass an explicit selection.                                                                                                                         |
| Local `rayfin dev` ignores the connector                           | Expected — connectors are cloud-only. Exercise via `rayfin up`.                                                                                                                                                           |
| `FEATURE_NOT_ENABLED` / 404 saying "Connector type '<type>' is not available for your tenant yet" | The connector type is not released to this tenant. Remove it from `rayfin.yml`, or ask the connector owner when it will be released. |
| Any other `FEATURE_NOT_ENABLED` / 404 from `/connector-invoke/<name>` | Not app config — connector functions are disabled on the service side. Retry later or escalate; do not edit the app to work around it. |

Everything else belongs to a guide: entity generation and authorization in `cli/connectors/category-a-entities.md`, connector config fields in `cli/connectors/category-b-function-bridge.md`, per-command error catalogs in the command docs above, and Eventhouse error codes in the `@microsoft/rayfin-connector-eventhouse` package doc.
