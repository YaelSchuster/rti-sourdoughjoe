# Microsoft Fabric setup

Use a new workspace or new items on active Fabric capacity. No account IDs, access keys or existing cloud resources are supplied. The templates do not deploy resources by themselves.

## Fabric costs

At one reading every 10 seconds, the Pi sends about 8,640 readings per day. Fabric does not charge a fixed price per reading on a provisioned capacity. Eventstream, Eventhouse and dashboard queries share capacity units (CUs). An existing capacity can absorb the work without a higher base charge if it has room. Check for separate storage, on-demand or overage charges.

These examples use the [Azure retail prices](https://prices.azure.com/api/retail/prices?$filter=serviceName%20eq%20%27Microsoft%20Fabric%27%20and%20armRegionName%20eq%20%27eastus%27%20and%20priceType%20eq%20%27Consumption%27) for East US on December 30, 2026. The pay-as-you-go rate is USD 0.18 per CU-hour. Multiply the number of provisioned CUs by this rate and the hours the capacity runs, including idle time.

| Dedicated capacity | 1 hour | 8 hours | 24 hours | 30 days (720 hours) |
|---|---:|---:|---:|---:|
| F2 (2 CUs) | $0.36 | $2.88 | $8.64 | $259.20 |
| F4 (4 CUs) | $0.72 | $5.76 | $17.28 | $518.40 |

These are whole-capacity prices in USD, not measured usage or sizing recommendations. Even a low-volume stream can consume capacity continuously. Check [Eventstream consumption](https://learn.microsoft.com/fabric/real-time-intelligence/event-streams/monitor-capacity-consumption) and [Eventhouse uptime](https://learn.microsoft.com/fabric/real-time-intelligence/real-time-intelligence-consumption#eventhouse-uptime) in the Fabric Capacity Metrics app before you [choose a capacity](https://learn.microsoft.com/fabric/enterprise/plan-capacity). Do not add these CU costs again if the provisioned capacity covers them.

The table excludes storage, taxes and separate charges. For example, 1 GB of OneLake hot storage for a month costs USD 0.026 at the same regional rate. Actual storage depends on retention and storage type. Check [Fabric pricing](https://azure.microsoft.com/pricing/details/microsoft-fabric/) for your region and agreement.

For a demo on your own pay-as-you-go capacity, [pause the capacity](https://learn.microsoft.com/fabric/enterprise/pause-resume) when you finish. Turning off the Pi does not stop capacity billing. Pausing interrupts live monitoring for all workspaces on that capacity. Outstanding usage can still be billed, and [storage charges continue](https://learn.microsoft.com/fabric/onelake/onelake-consumption#paused-capacity).

### Measure actual usage

Open the [Fabric Capacity Metrics app](https://learn.microsoft.com/fabric/enterprise/metrics-app) for the capacity that hosts your workspace. On **Compute**, select the time range and filter the item table to your workspace and project items. Expand the operations for `SourdoughStream` and `SourdoughEventhouse`. Include any separate KQL database or dashboard charges only once. Divide total CU seconds by 3,600 for CU-hours or by elapsed seconds for average CUs. Missing rows do not mean zero usage.

## Eventhouse and Eventstream

Use [direct ingestion](https://learn.microsoft.com/fabric/real-time-intelligence/event-streams/add-destination-kql-database) for new setups. The Pi already sends JSON that matches the table. This route needs no transformations and avoids the Eventstream processor charge. Eventstream and Eventhouse still consume capacity.

1. Create an Eventhouse named `SourdoughEventhouse`. Open its KQL database. Run [schema.kql](schema.kql) in a KQL queryset. Confirm that `SourdoughReadings` has 16 columns.
2. Create an Eventstream called `SourdoughStream`. Add a custom endpoint source called `ESP32-Sourdough`. Use the default stream, with no transformations. See [eventstream.template.json](eventstream.template.json) for the topology.
3. Add an Eventhouse destination to the default stream. Select **Direct ingestion**, your workspace and `SourdoughEventhouse`. Name the destination `SourdoughReadings`. Save it, check the connection to the default stream and select **Publish**.
4. Open the custom endpoint details. Select **Event Hub**, not Kafka. Use the Event Hub name and a send-capable connection string with the least permissions available. Use the hidden prompt in [Pi setup](../pi/README.md). Do not use the Eventhouse query URI as the connection string.
5. Follow [Pi setup](../pi/README.md) through the one-event test to supply a sample. In Eventstream **Live view**, select **Configure** on the Eventhouse destination. In **Get data**, select the existing `SourdoughReadings` table, name the data connection and select **Next**. Check the JSON preview and match all 16 fields to the table. Finish the wizard and check the destination status. The template alone does not create this data connection.
6. Send a new test event after configuration. Run the queries in [verify.kql](verify.kql) separately. Check the new test ID, UTC times and numeric sensor fields before enabling continuous forwarding. Then check for increasing uptime and about six readings per minute. The first snapshot after a detected restart has unknown freshness.

## Dashboard

Find the workspace ID and KQL database item ID in Fabric. Do not substitute the Eventhouse ID. Copy the database's **Query URI**. Run the following from the repository root with Python 3.10 or later, replacing the example values:

```sh
python3 fabric/render.py --workspace WORKSPACE_UUID --database KQL_DATABASE_UUID --query-uri https://HOST --name SourdoughEventhouse
```

The renderer writes `generated/RealTimeDashboard.json` and `generated/eventstream.json` under `fabric/`. The stream file is a reference for a **new** stream. Do not overwrite a published stream with it. The renderer generates new node IDs each time.

Create a blank Real-Time Dashboard. Use the dashboard JSON import or replace-from-file action with the generated dashboard file. Verify the data source under **Manage data sources** and select your KQL database if prompted. Save the dashboard. Select a time range that includes live Pi readings and enable refresh. If your UI does not support import, create tiles from each `queries[].text` entry in the template, matched to `tiles[].queryRef.queryId`. Use the built-in `_startTime` and `_endTime` parameters.

Both pages plot individual readings at their recorded times, normally about 10 seconds apart. The measurement trends do not use one-minute averages.

- **The Baker** uses the latest Pi session in the selected interval. The chart shows signed change (`base - dist` in mm) and its running high within the visible interval. A session is not a feeding record.
- **Sustained high** uses a rolling median of three consecutive minute medians, with at least three readings per minute. It can predate the visible chart and differ from the raw running high. The experimental peak rule requires a prior rise and three consecutive minute medians at least 3 mm below the sustained high. The separate 15-minute rate uses minute medians.
- **The Scientist** compares individual readings to their mean and standard deviation over the selected range. A constant series has no defined z-score. The combined chart uses different measurement units. Compare individual trends, not their magnitudes.

The device sends its local IP and hostname to Fabric. Restrict workspace access and choose an appropriate retention period. No notifications are enabled by these files.

## Teams height alert

Choose **one** setup method. Do not create a second rule if you already have one.

### Create the Activator item

The [Activator template](activator.template.json) uses [height-peak.kql](height-peak.kql) as its query. Set `device_id` in the query to match your monitor before rendering. Use the workspace that contains your Eventhouse. The following PowerShell example uses Python and Azure CLI from the repository root. Replace the example values and sign in to the correct tenant with `az login`.

```powershell
$workspace = 'WORKSPACE_UUID'
$recipient = Read-Host 'Teams recipient email'
python fabric/render.py --workspace $workspace --database KQL_DATABASE_UUID --query-uri https://HOST --name SourdoughEventhouse --teams-recipient $recipient
if ($LASTEXITCODE -ne 0) { throw 'Render failed' }
az rest --method post --resource https://api.fabric.microsoft.com --url "https://api.fabric.microsoft.com/v1/workspaces/$workspace/items" --headers 'Content-Type=application/json' --body '@fabric/generated/activator.create.json'
```

The renderer is offline. It regenerates the dashboard and stream files and adds a [Create Item](https://learn.microsoft.com/rest/api/fabric/core/items/create-item) request of type `Reflex`. The POST creates only the Activator. Keep `generated/` private: the Base64 payload contains the recipient and connection details. Omitting `--teams-recipient` does not remove a previous request.

Check the workspace for the new item before retrying a pending request. The source and rule are set to stopped. Verify the database, five-minute interval and Teams recipient in Fabric. Start the source and rule, then confirm actual receipt in Teams. Live Feed alone does not prove delivery. The generated definition was checked offline against an export, not deployed as a new item.

### Manual alternative

1. Run [height-peak.kql](height-peak.kql) in a KQL queryset connected to your database. Change `device_id` if necessary. No rows means no new alert.
2. Set an Activator alert when the query returns a row. Use a five-minute frequency to match the query window.
3. Select Teams, enter your own recipient in Fabric, and set the message to `SourdoughJoe is ready for action!`. Start the rule.

The experimental rule uses one-minute medians of `base - dist` with at least three distinct verified readings per minute. A missing minute or a change of 8 mm or more between minute medians resets tracking. The detector resumes after three consecutive medians span no more than 3 mm. These checks reduce false alerts from moving the jar but can miss a rapid fall.

The detector tracks a sustained high only after a rise of at least 3 mm from a stable low and at least 5 mm above calibration. It uses the lowest of three stable minute medians for the high and the highest for the low. Three stable minute medians at least 3 mm below the high confirm a fall. The detector then requires a new sustained rise before another alert. A restart is not a feeding.

The latest reading must be no more than 90 seconds old. Each confirmation qualifies in one five-minute window with a 30-second delay. Missed polls can miss alerts. Check the thresholds against your jar. The rule does not change the raw dashboard trends.