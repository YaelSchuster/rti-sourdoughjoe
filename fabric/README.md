# Microsoft Fabric setup

Use a new workspace or new items on active Fabric capacity. No account IDs, access keys or existing cloud resources are supplied. The templates do not deploy resources by themselves.

## Eventhouse and Eventstream

1. Create an Eventhouse named `SourdoughEventhouse`. Open its KQL database. Run [schema.kql](schema.kql) in a KQL queryset. Confirm that `SourdoughReadings` has 16 columns.
2. Create an Eventstream called `SourdoughStream`. Add a custom endpoint source called `ESP32-Sourdough`. Use the default stream, with no transformations. See [eventstream.template.json](eventstream.template.json) for the topology.
3. Add an Eventhouse destination to the default stream. Select processing before ingestion, your workspace, the KQL database, and the existing `SourdoughReadings` table. Select UTF-8 JSON and match field names exactly. Publish and check the destination status.
4. Open the custom endpoint details. Select **Event Hub**, not Kafka. Use the Event Hub name and a send-capable connection string with the least permissions available. Use the hidden prompt in [Pi setup](../pi/README.md). Do not use the Eventhouse query URI as the connection string.
5. After the Pi test, run the queries in [verify.kql](verify.kql) separately. Check the test ID, UTC times, numeric sensor fields and increasing uptime. With continuous forwarding, expect about six readings per minute. The first snapshot after a detected restart has unknown freshness.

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

## Activator follow-up

No Activator item or rule is included. After a real starter run, choose the event source, measurement, sustained threshold, freshness limit, reset condition and notification channel. Verify one alert per feeding with synthetic examples, including a transient spike, a decline, missing samples and a reconnect. Keep the recipient and live workspace settings outside Git. Update this guide and the project setup notes together when the rule is verified.