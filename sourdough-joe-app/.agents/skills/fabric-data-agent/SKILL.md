---
name: fabric-data-agent
description: >
  Connect a Rayfin app to an explicitly selected, published Fabric Data Agent
  using the first-party fabric-dataagent connector and the signed-in user's
  permissions. Use for a Data Agent item or its published MCP endpoint, not
  for Fabric IQ or generic data chat.
---

# Connect to a published Fabric Data Agent

Use the first-party `fabric-dataagent` connector with delegated authentication.
A published MCP endpoint identifies the agent; it is not a URL to call from app code.
In an endpoint such as `.../workspaces/{workspaceId}/dataagents/{itemId}/agent`, the two IDs become the connector's `config.workspaceId` and `config.itemId`.
If the user names an agent without its IDs, ask for them; `connector search` only finds the agent when `connector types` lists `fabric-dataagent`.
For Fabric IQ or an unclear backend, return to the [capability router](../capability-router/SKILL.md).

If the app already calls a Data Agent from a custom function, keep that call working and do not delete it unprompted.
Tell the user it runs as the app identity rather than the signed-in user, and migrate it to the connector only when they ask and the connector is available.

1. **Check the target and declaration.** Match the published agent's workspace and item IDs against `connectors:` in `rayfin/rayfin.yml`.
   If this app already declares `fabric-dataagent` for that agent, reuse its alias and go to step 3; do not add it again or silently retarget another declaration.
2. **For a new declaration, check availability before changing files.** Run `npx rayfin connector types --json` from the app root and consult the installed Rayfin guide.
   If the catalog omits the type or `connector add` refuses it, explain that this CLI version cannot add a Data Agent and stop without modifying the app.
   Do not work around it with hand-written YAML, a custom function, application auth, a direct MCP call, or a different connector.
   In a version that supports new declarations, apply the connectors pack, then follow [Add the connector](../connectors/SKILL.md#add-the-connector) and install the matching package versions printed by the CLI.
3. **Wire the declaration into the template's client.** If `packages/frontend/src/lib/connectors.ts` is missing, run `npm run pack:add -- connectors` first; the pack's Rayfin client already passes that file's maps to the connectors service, so do not create another client.
   From the app root, install the packages pinned to the app's `@microsoft/rayfin-cli` version: `npm install -w @rayfin-app/frontend @microsoft/rayfin-connector-fabric-dataagent@<cli-version> @microsoft/rayfin-connectors@<cli-version>`.
   In `connectors.ts`, delete the generated-marker line if present, then add the same alias in all three maps: import `<Name>Schema` and `connectorConfig` from `rayfin/connectors/<alias>/schema.ts` and `fabricDataAgent` from `@microsoft/rayfin-connector-fabric-dataagent`; add `<alias>: <Name>Schema` to `AppConnectorsSchema`, `<alias>: connectorConfig` to `connectorConfigs`, and `<alias>: fabricDataAgent()` to `connectorRuntimes`.
   Without the runtime entry, `ask` reaches the host as an unknown operation.
   For the `ask`, `getInfo`, and task API, read **Calling a Data Agent connector** in `node_modules/@microsoft/rayfin-guide/assets/docs/cli/connectors/category-b-function-bridge.md`.
   Respect the declaration's grants rather than silently widening them; `ask` is a client-side helper, not a server operation to grant.
4. **Verify as the caller.** Follow [app deployment](../app-deployment/SKILL.md) and test a real question in the deployed app as the signed-in user.
   A local build or an installed package does not prove the target environment has the adapter enabled.
   Surface permission or availability errors; never retry with the app owner's identity.
