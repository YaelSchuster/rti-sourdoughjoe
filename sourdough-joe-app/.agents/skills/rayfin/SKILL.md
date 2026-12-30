---
name: rayfin
description: "Use for ANY Rayfin task: scaffolding, data models, decorators, auth, storage, deployment, CLI commands, client setup, deep linking, or Observability. Triggers: rayfin, rayfin init, rayfin up, rayfin login, rayfin up db apply, RayfinClient, rayfin.yml, schema.ts, @entity, @text, @int, @email, @one, @many, @blob, StorageObject, @role, @anonymous, @authenticated, DAB, Data API Builder, publishableKey, signIn, signOut, sendMagicLink, ensureSignedInWithFabric, Fabric SSO, Entra ID, OpaqueSession, onSessionChange, GraphQL queries and mutations, findById, executePaginated, RLS policy, row-level security, claims.sub, claims.email, TC39 decorators, mssql, postgresql, deep link, shareable URL, app state, createFabricAppStateClient, createFabricRouteSync, getLaunchStateSync, replaceState, onStateChange, fabricAppState, application telemetry, Application Insights, OpenTelemetry, custom events, spans, rayfin telemetry"
metadata:
  author: microsoft
  version: 0.7.1
rayfin-managed: true
---
# Rayfin

For Rayfin 2.x client wiring, use the named `RayfinClient.create` export.
Select `browserSession` from `@microsoft/rayfin-auth` for an interactive session, or `suppliedToken` from `@microsoft/rayfin-client` for server or worker authentication without a session API.
Register `dataService`, `functionsService`, `connectorsService`, and `storageService` only as needed, importing each from its owning package.
Infer application aliases with `ReturnType<typeof createClient>` from a synchronous local factory.
Do not use client subclasses, default imports, fake schema objects, or protected transport access.

## Rayfin Docs — read them from `node_modules` first

Rayfin packages that **declare a `rayfinDocs` field in their `package.json`**
ship their documentation **inside the installed package**. It describes the
exact versions this project has, which this skill cannot — decorators, field
options, client methods, and platform constraints all move between releases.
Read the docs from disk before you write Rayfin code, and before you reach for
a documentation lookup tool.

1. Read `node_modules/@microsoft/<package>/package.json` and check for a
   `rayfinDocs` field. If it is there, take the docs root from `rayfinDocs.dir`
   (today, always `assets/docs`).
2. Read `<docs-root>/index.md` and follow its links.
3. Read the file that answers the question.

| Your question is about…                                                                                    | Read                                              |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Decorators, field options, entity and permission metadata                                                  | `@microsoft/rayfin-core/assets/docs/`             |
| Client queries, mutations, paging, field nullability                                                       | `@microsoft/rayfin-data/assets/docs/`             |
| Guides, data modelling, permissions, auth, CLI workflows                                                   | `@microsoft/rayfin-guide/assets/docs/`            |
| Client composition and configuration                                                                       | `@microsoft/rayfin-client/assets/docs/`           |
| Blob folders, uploads, downloads, listing, and deletion                                                    | `@microsoft/rayfin-storage/assets/docs/`          |
| Vite local routing and Rayfin CLI-backed local authentication                                              | `@microsoft/rayfin-local-dev/assets/docs/`        |
| Server-side functions (UDFs) — authoring, invoking, connections, CLI                                       | `@microsoft/rayfin-guide/assets/docs/functions/`  |
| Deep-link app state — shareable URLs for apps embedded in the Fabric portal                                | `@microsoft/rayfin-app-state-fabric/assets/docs/` |
| Observability — enablement, Application Insights, browser instrumentation, telemetry queries and debugging | `@microsoft/rayfin-telemetry/assets/docs/`        |

Not every installed package carries docs. `@microsoft/rayfin-cli` has no
`rayfinDocs` field — questions about the CLI, its commands, or deployment
workflows are answered by `@microsoft/rayfin-guide`. Do not stop because a
package has no docs root of its own; go to the guide.

**Do not answer a Rayfin question from this skill when a package doc covers it.**
This skill owns workflow, guardrails, and the CLI surface. The packages own their
own behaviour.

Only two things justify a tool call, because a file read cannot do them. Reach
for the CLI first — it is always available in a Rayfin project:

- **Ranked search**, when the index files do not tell you which file to open —
  `rayfin docs search '<topic>'`, or `search_docs(query, module)` via MCP (if
  already installed).
- **Finding a package you do not have** — `rayfin docs discover '<topic>'`, or
  `discover_packages(query)` via MCP (if already installed).

Run either from the project root so the project's own `node_modules` wins. If
`rayfin` is not on `PATH`, use `npx -y @microsoft/rayfin-cli docs ...`.

**Before creating entities or writing queries, read known limitations.** It is
short, and it is where the platform states what it will not do:

```text
node_modules/@microsoft/rayfin-guide/assets/docs/known-limitations.md
```

## Rules

### Platform

- Rayfin uses TC39 Stage 3 decorators — never enable `experimentalDecorators` or `emitDecoratorMetadata`. This is an invariant, not a version detail; tsconfig specifics are in the guide's project-structure doc.
- Prefer `npm create @microsoft/rayfin@latest` for new projects — it generates correct tsconfig and schema boilerplate.
- Rayfin Storage is remote-only. The default Fabric-backed `rayfin dev` applies enabled Storage automatically; use `rayfin dev storage apply` to retry it. Use `rayfin up` or `rayfin up storage apply` for deployment, and never create a local emulator workflow or use Storage with `--provider docker`.
- An app embedded in the Fabric portal cannot reach the portal address bar on its own. If the user can change what they see (a page, a filter, a selection), it needs deep linking. See **Deep Linking** below, and treat it as part of building the app rather than a later addition.

### Security

- **Every entity must carry an explicit permission decorator.** Omitting one silently grants full CRUD to any signed-in user, which is almost never what production data wants. The decorators, the row-level policy DSL, and field visibility options are documented in `rayfin-core/assets/docs/permissions.md` and the guide's `data/permissions.md` — read them rather than recalling them.
- **Anonymous data access needs a Fabric tenant setting.** `@anonymous(...)` and `@role('anonymous', ...)` deploy only when a tenant admin has turned on **Enable anonymous data access for Fabric Apps (Preview)** for the app owner; otherwise applying the schema fails with HTTP 403 (`ANONYMOUS_DATA_ACCESS_BLOCKED_BY_TENANT_ADMIN`).
  Default to `@authenticated(...)`, and use anonymous permissions only when the user wants public data and confirms the setting is on; the guide's `data/permissions.md` has the details.
- Publishable keys (`pk-*`) are safe for client-side code — never expose service secrets or privileged connection strings.
- Keep `allowedRedirectUris` in `rayfin.yml` tightly scoped to your app's origin.
- Email/password auth is local development only — deployed Fabric apps support Fabric SSO (Entra ID) exclusively.
- Fabric-hosted apps can be embedded, protected standalone, or public standalone. Keep the application auth gate in every posture; public static hosting does not make backend APIs or data anonymous.
- Vite local development may establish a Rayfin session through `@microsoft/rayfin-local-dev`, which reuses `rayfin login`, the configured tenant, and the CLI token cache. Do not add Azure CLI auth or another MSAL cache.
- Keep local auto-login behind a DEV-only dynamic import, and keep `services.auth.fabric.externalEntraExchange: true` enabled when that flow is used.
- Local auto-login does not exercise the deployed public signed-out screen. Validate public signed-out, protected/restored, embedded, and local failure/recovery paths separately.
- **Always surface sign-in errors.** Catch errors from every sign-in call that can reject — `ensureSignedInWithFabric`, whether on load or on click — store them in UI state, and display `error.message` (user-safe and localized) on the sign-in screen. Never swallow them with an empty `catch` or `.catch(() => setUser(null))`; users otherwise see no reason why sign-in failed (for example, `ACCESS_DENIED` or a closed sign-in window). `initEmbeddedAuth` is best-effort and resolves to `null` instead of rejecting, so when it returns `null` show the sign-in button and let the click report the error. Clear the stored error when sign-in succeeds.

### Project Layout

- Entities live in `rayfin/data/`, one file per entity, and every one is registered in `rayfin/data/schema.ts`. An entity that is not registered does not exist as far as the client is concerned.
- Configuration lives in `rayfin/rayfin.yml`. Enabling the data service requires a dialect.
- **The decorator surface, field options, relationships, and the client query API are package-owned.** Read `rayfin-core/assets/docs/decorators.md`, the guide's `data/overview.md`, and `data/graphql.md`. Do not write entities or queries from memory — the option names and constraints have changed between releases, and the doc in `node_modules` is the version this project has.

### Schema

- **For Fabric:** `rayfin up` is the canonical command for "deploy this change," "apply this schema change," or "push my entity update" — it deploys the app and applies pending schema migrations in a single step. Recommend it on every deploy, including incremental schema changes after the initial deploy.
- `rayfin up db apply` is a narrow advanced subcommand that applies schema-only without touching the static build — only recommend it when the user explicitly asks to skip the static deploy step.
- `--force` permits destructive changes (drop table, drop column, alter type) — never use without review.
- `--gen-config-only` generates the underlying API config without applying — use to inspect before applying.
- **Never name an entity after a reserved GraphQL type.**
  Entity names become GraphQL type names, so built-in scalars, the operation root types, and any name starting with `__` are rejected before the schema is applied — on `rayfin/data/` entities as well as connector entities.
  Matching is case-sensitive and exact — `TaskDate` is fine.
  The authoritative list is the "Reserved entity names" section of `@microsoft/rayfin-core/assets/docs/decorators.md` — read it there, never from memory.
  Read it there, never from memory, then rename the class or pass an explicit name to `@entity('...')`.

### Deployment

- For Pro workspace commands, read the installed guide's `cli/workspace.md`.
  No CLI feature flag is required; do not assume automatic license selection or that server-side Pro support is enabled.
  Pro requires PostgreSQL for enabled data, no user Functions or Rayfin Storage, no anonymous data grants, and protected or embedded-only hosting.
  `--exclude-services`, `--yes`, and `--force` never bypass those restrictions.
  If the CLI reports `PRO_NOT_AVAILABLE`, preserve the saved IDs and retry once support is available; never assign capacity or change license type automatically.
- Preserve `rayfin/.deployments.json` after provisioning failures and retry using its saved IDs.
  Workspace-only checkpoints are not deployed apps.
  If creation has no saved server-returned ID, stop for reconciliation; never recreate blindly, adopt by name, or switch license type.
- When the user asks to "build and deploy," "make it live," or "deploy this change" (including schema-only changes like adding a column), execute the full workflow — do not present steps as instructions for the user to run manually.
- Workflow: `rayfin login` → `rayfin up` → `rayfin up status`. `rayfin up` builds the static app, deploys it, and applies any pending schema migrations.
- `rayfin up` exits non-zero when the deployment completes but a connector configuration could not be generated or applied.
  The `--json` result reports `"status": "partial"` for a deployment that completed but is not ready; read `readiness.blockers[]`, fix each blocker from source, and re-run `rayfin up`, which is the only command that reports readiness.
  Readiness covers connector configuration only; check `components` for other `warning` states.
  Never pass `--allow-partial` to silence this error.
- `rayfin up status` checks endpoint health — run after deployment to verify.
- Deployment metadata is written to `rayfin/.deployments.json` (per-workspace record: `fabricItemId`, `hostingUrl`, `publishableKey`, etc.). The deploy also appends the live hosting URL to `allowedRedirectUris` in `rayfin.yml`.

### Observability

- **For requests to enable App Telemetry or populate frontend metrics, complete both service enablement and browser integration.**
  Enabling telemetry and deploying do not automatically instrument the frontend.
  Read the telemetry package's setup and frontend integration guides before implementing; do not stop at `rayfin telemetry enable` and `rayfin up`.
- Read the installed `@microsoft/rayfin-telemetry/package.json`, follow `rayfinDocs.dir` to `index.md`, then open the setup, connection-string, frontend, troubleshooting, `querying-and-debugging.md`, or `platform-metrics.md` page needed for the task.
  If the package is missing, determine the installed Rayfin CLI version and install the matching telemetry release from the project's configured feed, following the project's dependency-change approval policy.
  Report an unpublished release rather than silently selecting a different version.
- The package owns the browser initializer and SDK dependency versions; follow its integration guide and the matching [Microsoft browser distribution reference](https://github.com/microsoft/opentelemetry-distro-browser).
  Use `rayfin telemetry enable`, `rayfin telemetry query`, and `rayfin telemetry disable`; read the installed guides for syntax and prerequisites rather than inventing commands, environment mappings, or SDK APIs.
- Use the app's existing client and resolved runtime configuration, preserve its authentication flow, and initialize browser telemetry once after any required consent.
  Install dependencies in the owning frontend package using the project's package-manager/workspace conventions.
- Inspect existing instrumentation and wire `initTelemetry` from `@microsoft/rayfin-telemetry/browser` if missing.
  Check collection coverage for every requested metric, including sessions, initial and SPA page views, initial page-load duration, JavaScript errors, and browser request failures when requested.
  Do not assume the initializer collects every signal; add only supported instrumentation, avoid duplicate collection, and report unsupported signals or missing integration guidance.
- Follow the installed collection defaults and sampling guidance; do not add Fetch/XHR collection or dependency spans without an explicit volume-budget decision.
  Make missing configuration and initialization failures visible without exposing credentials.
  The Application Insights ingestion connection string is browser configuration, not a query or administration credential; never expose tokens or privileged secrets.
- Follow the setup guide for Fabric service-side availability.
  `rayfin telemetry enable` and `rayfin telemetry disable` change local configuration; `rayfin up` applies it to the deployed app.
  Require explicit approval before running `rayfin telemetry disable` followed by deployment because that deployment deletes the telemetry resource and historical data access.
- Query the app's allocated Application Insights resource, not its backing Log Analytics workspace or an arbitrary KQL data source.
  Follow `querying-and-debugging.md` for resource-scoped queries, collection coverage, and correlation; report evidence and collection gaps separately.
  Validate ingestion with a deliberate signal; a build, deployment, or empty error query is not proof of collection or application health.
  Before reporting completion, summarize frontend wiring, collection coverage, and ingestion evidence for the requested metrics.
  If authentication, permissions, ingestion delay, or another blocker prevents verification, state what remains unverified rather than claiming the metrics work.
- For platform metrics (sign-ins, app loads, query errors, storage requests, function or connector invocations, and their error rates or durations), follow `platform-metrics.md`.
  Fabric emits these as `BaaSIncomingRequest` in `customMetrics`; answer with `rayfin telemetry query` using its question-to-metric table, and return the KQL when the user asks for it.

### Deep Linking

- Shareable, bookmarkable URLs for an app embedded in the Fabric portal come from `@microsoft/rayfin-app-state-fabric`. Installing it is not enough, because the app must read launch state and write state back. Read the package docs before wiring it: the reader choice, `setState` vs `replaceState`, the size limit, and `targetOrigin` are all package-owned.
- **Wire deep linking by default for an app embedded in the Fabric portal that has state worth returning to.** That is the current page or view, and equally a filter, a date range, a selected record, a map viewport, or a chart drill-down. If the user can change what they see and would reasonably want to share or bookmark it, it belongs in the URL. Do not wait to be asked — without it the portal URL never changes. Say in your summary that you added it, and why.
- **Do not restructure an app to create state to share.** Do not introduce routing where there is none purely to enable this; wire the state the app already has. An app with no user-selectable state at all, such as a static welcome page, needs nothing.
- **Sync a router with `createFabricRouteSync()` from the same package; do not hand-write router sync.** It stores only the path and the query parameters the app names, so Fabric's own iframe parameters never reach a link, and while `routeSync.embedded` is `true` the app uses an in-memory router, so the portal is the only owner of browser history. Keep a router app's other shareable state, such as a filter or a selection, in the route's query string and list those parameters in `queryParams`. Route sync writes the whole state as `{ route }`, so a separate `setState()` for a filter would replace the route, and the next navigation would drop the filter. Read "Syncing a router" in the package docs before wiring it.
- **Leave `targetOrigin` unset.** The parent frame is a Fabric extension host on a different origin from the portal address bar, and it varies per environment. Pinning the portal origin makes the browser discard every message, and nothing reports it: `isSupported()` resolves `undefined`, and every write then hangs for the full timeout before rejecting with `BRIDGE_TIMEOUT`.
- **Restore before you sync.** This is for an app that writes state itself, such as the filters or selection of an app without a router; route sync already renders the launch route first. The launch-state restore and the app's first write of that state must not race: an effect that writes the current state on the same pass as the restore still sees the _pre-restore_ value and writes it back, destroying the state the app was launched with. Seed the state from `getLaunchStateSync()` before the first render, or hold the write until the restore has landed. The symptom is that a shared link opens on the right view and then immediately snaps to the default one.
- **Check the sign-in redirect first** when a shared link lands on the default view. The recipient is usually signed out, and a route guard that does not carry the requested route through sign-in causes the same symptom. The guide's `app-backend/deep-linking.md` covers keeping the restored route through sign-in.
- **Restore exactly once.** A restore that runs again drags every later change back to the launch state, so navigation looks dead and the URL never updates. A common cause outside a data router is an effect that lists `useNavigate()`'s result as a dependency, because it changes identity on every navigation. Restore on the first render only, and hold any navigate function in a ref.
- Deep linking is host-gated. Where the host does not support it, or its feature switch is off, the client reports `UNSUPPORTED_HOST_CAPABILITY` — degrade quietly and keep the app working. That is expected, not a bug. Standalone is different: with no host at all, reads degrade quietly but writes _reject_ with `NO_HOST_WINDOW`. Branch on `isSupported()` before writing, or catch that code — an app that also runs outside the portal will otherwise throw on every change the user makes.
- **Never put secrets, tokens or personal data in deep-link state.** It is visible in the address bar, browser history, bookmarks, screenshots and proxy logs. Put an opaque identifier in the URL and keep the data server-side.
- **Treat launch state as untrusted.** Anyone can edit a link before sending it, so validate it exactly as you would a query parameter before using it to drive navigation or queries, and tolerate state written by an older version of the app.
- State rides in the URL, so keep it small — a route and a few identifiers, never a data cache. Oversized writes are rejected rather than producing a broken link.

## Anti-Patterns

- **Never answer a Rayfin API question from memory or from this skill.** Read the installed package's docs. A remembered decorator option or client method is a guess about a version you did not check.
- Never use raw `fetch()` or hand-built GraphQL for data operations — always use the typed client, which provides type-safe queries and automatic auth.
- Never leave an entity without an explicit permission decorator. Forgetting silently applies full CRUD for any signed-in user.
- Never design entities before reading the guide's `known-limitations.md`. Text length caps, supported scalar types, relationship rules, and MSSQL-specific constraints all shape entity design, and all of them change independently of this skill.
- Never enable `experimentalDecorators` or `emitDecoratorMetadata` to make a decorator error go away — it breaks Rayfin's metadata entirely.
- Never write the app's current state — a route, a filter set, a selection — into deep-link app state on mount without first confirming a launch-state restore is not still in flight. It silently overwrites the state the app was opened with, and the app snaps back to its defaults.
- Never copy the app's own iframe URL or query string into deep-link state, and never let a browser router add history entries while the app is embedded. The first puts Fabric's parameters into shared links, and the second makes Back undo half a navigation; route sync prevents both.

## CLI Quick Reference

```bash
# Scaffold
npm create @microsoft/rayfin@latest <name>   # Create from template
npx rayfin init [directory]                   # Interactive setup

# Deploy to Fabric (default workflow)
npx rayfin login                              # Sign in with Entra ID
npx rayfin up                                 # Deploy app + apply schema (canonical)
npx rayfin up status                          # Check deployment health
npx rayfin up db apply                        # Schema-only, skip static deploy (advanced)
npx rayfin up staticapp deploy                # Redeploy static content

# Server-side functions (UDFs)
npx rayfin functions init                     # Scaffold rayfin/functions/, enable the service, generate types
npx rayfin dev functions apply                # Run the local function host + typegen watcher
npx rayfin up functions deploy                # Deploy functions to Fabric
npx rayfin secret set <NAME>                  # Store a secret for functions

# Connectors (Fabric data sources)
npx rayfin connector search [query]           # Discover addable Fabric sources
npx rayfin connector add --type <type> --workspace-id <ws> --item-id <item>
npx rayfin connector inspect                  # Sample/list source entities or run a read-only query
npx rayfin connector invoke <name> <op>       # Run a named connector operation
npx rayfin up connector apply                 # Re-apply connector DAB config only
```
