---
name: connectors
description: >
  Connect a Universal App to existing Fabric data sources: a Warehouse, SQL
  database, Lakehouse SQL analytics endpoint, Power BI semantic model, or
  Fabric Eventhouse KQL database (an Azure Data Explorer cluster is the
  separate `kusto` type). Use
  whenever the user says "connect to", names an existing Fabric item, asks to
  query data that already exists, or needs to discover available sources. This
  skill owns the Universal App pack, source routing, and the handoff to the
  installed Rayfin connector catalog and package docs. It does not cover
  app-owned CRUD data (use `data-modeling`) or arbitrary external APIs (use
  `functions-capability`).
---

# Connect to an existing Fabric data source

For a published Fabric Data Agent or its MCP endpoint, follow [Fabric Data Agent](../fabric-data-agent/SKILL.md) before applying this pack.
For an authorable source that needs app-side connector support, run:

```sh
npm run pack:add -- connectors
```

The `rayfin connector` command group is always available and requires no pack
or service flag.
This pack adds the frontend connector SDK and seeds
`packages/frontend/src/lib/connectors.ts` plus the composable Rayfin client.
It does not add `services.connectors` or declare a data source.
`rayfin connector add` owns the top-level `connectors:` configuration and the
per-source files under `rayfin/connectors/`.
Re-applying the pack is safe.
The client registers `connectorsService<AppConnectorsSchema>({ configs: connectorConfigs, runtime: connectorRuntimes })` from `@microsoft/rayfin-connectors` under `services.connectors` in `RayfinClient.create`.
Keep the other registered services and existing `browserSession` authentication.
The adapter defaults to standalone execution; pass an explicit `host` only when the integration requires it.

## Read the live connector contracts

Do not copy connector capabilities, operations, package versions, or client APIs
from this skill.
Read the installed, version-matched contracts before authoring:

1. Run `npx rayfin connector types --json` for the live type catalog.
2. Read
   `node_modules/@microsoft/rayfin-guide/assets/docs/cli/connectors/index.md`
   and the page for the command you are about to run.
3. After `connector add`, read the installed connector package's `package.json`,
   follow its `rayfinDocs.dir`, and use its category-specific client wiring and
   validation pages.

The guide routes Category A details to
`@microsoft/rayfin-connector-fabric-graphql`.
Its installed docs own `metadata.json`, entity generation, aggregate
`schema.ts`, authorization, typed queries, and mutation behavior.

## Route by source type

| User's source                                   | Connector type or route                                                       |
| ----------------------------------------------- | ----------------------------------------------------------------------------- |
| Fabric Warehouse                                | `fabric-warehouse`                                                            |
| Fabric SQL database                             | `fabric-sqldatabase`                                                          |
| Lakehouse SQL analytics endpoint                | `fabric-sqlanalytics`                                                         |
| Power BI semantic model                         | `npm run pack:add -- connectors`, then `npm run pack:add -- analytics`        |
| Fabric Eventhouse KQL database | `eventhouse` (Category B function bridge) |
| Azure Data Explorer (Kusto) cluster | `kusto`; stop and report the limitation if `connector types` does not list it |
| Published Fabric Data Agent or its MCP endpoint | `fabric-dataagent`; follow [Fabric Data Agent](../fabric-data-agent/SKILL.md) |
| External API or custom model endpoint           | `npm run pack:add -- functions`, then follow `functions-capability`           |

The Lakehouse route is its SQL analytics endpoint, not direct access to files.
Do not substitute a nearby source type or sample data when the requested type
is unavailable.
For Eventhouse, stop and report the limitation if `eventhouse` is absent from `npx rayfin connector types --json`, or if `rayfin up` or a call returns `FEATURE_NOT_ENABLED`.

## Discover before connecting

Set `<source-type>` to the exact value from the table and confirm it still
appears in `connector types --json`.
If the user named a source but did not provide explicit IDs, search for it:

```sh
npx rayfin connector search "<name>" --type <source-type> --all-workspaces --json
```

Before deployment there is no workspace scope to infer.
Use `--all-workspaces` for a tenant-wide scan, or replace it with
`--workspace-id <id>` when the workspace is known.
Both explicit scopes require `--type`.
Prefer `--json` so you can compare `displayName`, `workspaceName`,
`workspaceId`, `itemId`, and `connectorType` without parsing a table.
Each result also carries a ready-to-run `addCommand`; prefer that command over
reconstructing `connector add` flags by hand.

- One unambiguous match: use it.
- Several plausible matches: show the workspace names and ask which one.
- No match: say what you searched for and ask for a corrected name or explicit
  IDs.

Never guess a source.

## Add the connector

```sh
npx rayfin connector add --type <source-type> \
  --workspace-id <workspaceId> --item-id <itemId> --name <alias>
```

Use a short lower-camel-case alias such as `salesWarehouse`.
`add` records the connection in `rayfin/rayfin.yml`, creates a typed starter `rayfin/connectors/<alias>/schema.ts`, reports the app wiring result, and prints version-pinned package specifications.
For Category A, it also creates `metadata.json` when schema discovery succeeds.
For `fabric-sqlanalytics`, pass `--operations read` or omit the flag; the
Lakehouse SQL analytics endpoint is read-only and rejects any other operation.
Install those exact versions into the frontend workspace from the app root:

```sh
npm install -w @rayfin-app/frontend <printed-packages-and-versions>
```

Do not install them at the workspace root or create a nested lockfile.

## Wire Eventhouse through the installed guidance

For `eventhouse`, follow the installed `rayfin-connectors` skill and the `@microsoft/rayfin-connector-eventhouse` package's `rayfinDocs` guide.
They own authentication, saved-query setup and validation through the deployed app.
Use their Category B client-wiring contract in `packages/frontend/src/lib/connectors.ts`, including `AppConnectorsSchema`, `connectorConfigs`, and `connectorRuntimes`.
Keep the existing client, its authentication adapter and its other services.
The Category A entity-generation and `connector inspect` steps below do not apply to Eventhouse.

## Generate and wire Category A entities

Use the installed CLI's `connector generate --help` and guide `cli/connectors/generate.md` for entity authoring.
Run `npx rayfin connector generate --name <canonical-name> --tables <schema.table>` for the selected tables, or `--all` only when the user requested every table.
Repeat `--columns "schema.table=column1,column2"` for column subsets, retaining all primary-key columns.
Missing discovered keys require an explicit user-confirmed logical key through `--key`; never guess one.
Use `--force` only with permission to replace selected entity files and their custom policies.
Generated files do not prove attachment: build, deploy/apply, and verify a source query before building UI.

`connector add` discovers metadata but does not emit the entity files.
Use `rayfin/connectors/<alias>/metadata.json` only through the installed
package's generation contract.
Follow the installed
`@microsoft/rayfin-connector-fabric-graphql` docs to generate only the entities
the app needs.
Do not recreate those package-owned contracts from memory.

The starter `schema.ts` already exports `connectorConfig` (with
`entities: {}`) and `<Name>Schema`.
Populate the starter `schema.ts` in place: add each generated entity to
`connectorConfig.entities` and to the `<Name>Schema` type map, and keep both
export names.

`connector add` already wired those exports into the CLI-generated
`packages/frontend/src/lib/connectors.ts`, which carries this ownership marker:

```ts
// @generated by `rayfin connector add` — do not edit below this line.
```

Do not hand-edit that file or delete the marker to register the connector;
populating `schema.ts` is enough, because the wiring imports `connectorConfig`
and `<Name>Schema` by name into `AppConnectorsSchema` and `connectorConfigs`.
Category A needs no `connectorRuntimes` entry.

Registering `connectorConfig` puts decorated entity classes in the browser
bundle.
The template's `packages/frontend/vite.config.ts` enables SWC's TC39 decorator
support for this; if the app's `react()` call lacks
`useAtYourOwnRisk_mutateSwcOptions`, add it as shown in the installed
connector package's overview before building.
Do not add a custom TypeScript pre-transform or switch to
`experimentalDecorators`.
Rerunning `rayfin connector add`, even with `--yes`, never overwrites an edited
Category A `schema.ts`; when one lacks the exports above, the CLI prints the
exact code to add.
If the CLI reports manual wiring, merge its printed maps into the
Builder-owned file instead of restoring the generated marker.

## Sample the source before building UI

List the real entities, then sample one through the read-only inspection path:

```sh
npx rayfin connector inspect --name <alias>
npx rayfin connector inspect --name <alias> --entity <entity> --rows 1
```

Use the typed client surface documented by the installed connector package for
application reads and writes.
That is the generated `client.connectors.<alias>.<Entity>` surface, not a raw
query operation invented in application code.
Category A SQL connectors do not use `connector invoke` as their authoring
workflow.
This CLI sample proves source access and shape only.
It does not replace deployed browser validation from
[`app-validation`](../app-validation/SKILL.md).
Treat connector errors as configuration, permissions, or query errors to fix,
not warnings to bypass.

After wiring application code, run the normal project gates from the workspace
root:

```sh
npm run typecheck
npm run build
npm run lint
npm test
```

Before browser validation, follow the connector deployment-outcome invariant in
[`app-deployment`](../app-deployment/SKILL.md).
Do not treat overall `rayfin up` success as proof that a required connector was
generated and applied.
