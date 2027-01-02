# FTC Telemetry Lab v0.2.0

Analyze FTC practice logs, replay routes and compare signals in your browser. Run a local demo or host a separate instance for your team.

Developed and maintained by **FTC Team #39347, Velocity Bucks**. [@manu2w2](https://github.com/manu2w2) reviews contributions.

[Source](https://github.com/manu2w2/ftc-telemetry-lab) · [Java logger](logger/README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)

## Versioning

This release is **Telemetry Lab v0.2.0**. The [Telemetry Log Java library](logger/README.md) is versioned separately. Use `implementation 'io.github.manu2w2:telemetry-log:1.0.0'` with the [installation guide](logger/README.md). See [Maven Central publishing](logger/PUBLISHING.md) for release checks.

## Run the demo

1. Clone the repository or extract the ZIP. Open the directory containing `package.json`.
2. With Node 24, run `npm start` and visit [localhost](http://127.0.0.1:4173/). This read-only preview creates two synthetic routes in memory, marked by the `synthetic` column. It needs no credentials. The field image is local. Google Fonts has system fallbacks.
3. Open the heatmap, select a cell and replay a visit. In **Sesiones** (Sessions), select both CSVs to compare them. Use **Analizar mi CSV** (Analyze my CSV) for a private file. It stays in your browser.
4. Run `npm ci --ignore-scripts` and `npm test` to verify the analyzer and API rejection paths.

## Open source and releases

Fork, modify and host your own copy. The [official Velocity Bucks site](https://github.com/manu2w2/velocity-bucks-telemetry-lab) deploys separately. Standalone changes and forks cannot update it directly. Use a tagged release for a stable version. The `private: true` flag prevents accidental publication to npm.

The MIT license covers the analyzer and API. Team names, logos, logs, infrastructure and robot software are outside its scope. This package includes no team accounts, credentials or write access. Keep LICENSE and the Apache 2.0 notices for the BIOBUZZ field image from Pedro Pathing Visualizer. Other third-party assets retain their licenses.

## Configure your team

Edit `public/site.js` before deploying. Everything in this file is public. Keep credentials on the server.

| Setting | Purpose |
|---|---|
| `name`, `number`, `initials` | Team name, FTC number and chassis initials |
| `home`, `logo`, `accent` | Team website, local logo path such as `/team.webp` under public, and accent color |
| `origin`, `zone` | Your instance URL for download and indexing tools, and the IANA time zone for log timestamps |
| `robot` | Width and length in inches. `pivotMm` and `leftMm` locate the logged point relative to the center, positive forward and left. Use zero for center coordinates. |
| `columns` | Original headers mapped to analyzer names. Resulting names must be unique. |
| `timeScale`, `positionScale`, `headingScale` | Instance-wide multipliers for time, position and heading |
| `historyRuns` | Number of reference sessions. Keep zero until you build a baseline. |
| `publicUploads` | Enables uploads when configured with server secrets. Reading is public. |
| `featured` | Optional CSV filename with an indexed path for the welcome banner. The demo uses a synthetic route. |

For milliseconds, centimeters and radians, use these settings.

```js
columns:{time_ms:'seconds',x:'pivot_x_in',y:'pivot_y_in',theta:'heading_deg',voltage:'hub_v'},
timeScale:0.001, positionScale:1/2.54, headingScale:180/Math.PI
```

The analyzer uses relative seconds and Cartesian inches from the lower-left corner of the 141.5-inch field. Heading starts along +X and increases counterclockwise. Match origins and axes before combining logs. Signal charts work without position. Maps require X, Y and heading to locate the robot center.

## CSV input

Use UTF-8, commas, decimal points, unique headers and one sample per line. Limits are 32 MB, 150,000 rows, 256 columns and five million cells. Include `seconds`, `tiempo_sesion_s` or `tiempo_s` and at least one numeric signal. Recognized columns include `hub_v`, `loop_ms`, `fault` and `ensayo`.

```csv
seconds,pivot_x_in,pivot_y_in,heading_deg,hub_v,loop_ms,fault
0,20,30,0,12.8,25,
0.025,20.2,30.1,1.5,12.7,25,
0.050,20.5,30.2,2,12.7,25,
```

Name files `teleop-red-<timestamp-in-ms>.csv` or `teleop-blue-<timestamp-in-ms>.csv` for automatic alliance and date detection. The general map uses the entire archive. The initial list shows sustained movement among the latest 20 TeleOp logs. Choose **Archivo completo** (Full archive) to see all durations.

## Host your own instance

Create a separate Vercel project with `public` as its output directory and `api/files.js` as a function. Use `npm start` for local testing only. Demo sessions are never uploaded. Local CSV analysis works without storage.

For publishing, connect a dedicated private Vercel Blob store containing only files intended for public access. Set a long random `TELEMETRY_KEY` in the project secrets, verify the Blob connection and enable `publicUploads`. Never commit `.env` files. **All supported CSVs in this store are publicly readable.** The instance has no reader authentication or per-team isolation.

Uploads require the team key, explicit confirmation and a gzip body up to 4.2 MB. Review files for sensitive information. The following commands use the origin in `public/site.js` where applicable.

| Command | Result |
|---|---|
| `node download.js list` | List available files |
| `node download.js ID` | Download a session without overwriting files |
| `node catalog.test.js` | Rebuild the index before deployment. Pass a directory of originals to verify bytes. Browsers analyze unindexed CSVs on demand. |
| `node history.test.js CSV_DIRECTORY` | Generate an optional reference from at least two valid team logs |
| `python package_source.py` | Build a ZIP from the allowlist with neutral settings |

Downloads link to the base project on GitHub. To serve your own distribution, update the ZIP links in `public/index.html` to `/analizador.zip`. Check `site.example.js` and exclusion rules before publishing.

## Record telemetry and configure profiles

Install [Telemetry Log 1.0.0](logger/README.md) through Gradle or a local JAR. It runs offline on Java 8. The guide covers channels, file location and closing a session.

1. Open `/#robots` and select **Nuevo robot** (New robot). Set dimensions, pose origin and subsystems. Save to apply changes. Export the profile as JSON to share settings without samples.
2. For a standalone class, download `RobotLog.java` and `TelemetryExample.java` from `/#guide-java` or see [examples/java](examples/java). The logger uses Java 8 and the example targets FTC SDK 12.0.0. Replace each `value_` placeholder with an existing reading and uncomment that line. The example reads voltage only when `hub_v` is enabled. Omit the demo delay in your control loop.
3. Use `center_x_in`, `center_y_in` and `heading_deg` for explicit center coordinates. The profile interprets `pivot_x_in` and `pivot_y_in`. If Pinpoint already reports the center, set both offsets to zero. Pod offsets belong in the localizer.
4. Check units, heading and logging overhead in a short hardware test. Compare can assign a different profile to each local file. The shared archive uses the host team’s geometry.

## Share and export

Open `/#docs` for the searchable guide. Use Ctrl+K or ⌘K, the chapter index and section links. Editor changes stay in the browser. Share a public URL ending in `/#heatmap` or use **Copiar enlace al mapa** (Copy map link) to preserve filters. A 127.0.0.1 link works only on your own machine. If the live index fails, the app tries the bundled catalog and offers a retry. An empty installation needs sessions to draw the general map.

For AdvantageScope, choose a trial, channels, state and interval, then download WPILOG. The browser includes voltage, loop time and pose when available. Pose conversion assumes Pedro coordinates on a 141.5-inch field and the configured pivot offset. Verify center and heading on the field. No telemetry server is required.

## Compare field usage

- Select **% por práctica** (mean share per session) to give each file equal weight. For each CSV the analyzer divides time in a zone by valid field time, then averages across all sessions with measurable time, including zero visits. A short route weighs as much as a complete run. Filter by movement and alliance when comparing full practices.
- Choose **Diferencia A/B** (A/B difference) for two sessions with matching units, origin and orientation. The map subtracts A’s share from B’s. Moving from 3% to 8% gives +5 percentage points. Blue favors A and gold favors B. A symmetric square-root scale adapts to the pair’s largest absolute difference. Compare numbers across pairs. A change can reflect a different route, a wait or a localization error.
- Group 3-inch cells into 6-, 12- or 24-inch zones. A file counts once per zone. Excluding the initial wait removes time until the robot first leaves its starting 3-inch cell, even at a coarser resolution. Later visits count. The grid CSV includes centers, accumulated seconds, file counts and mean shares. Pair comparisons include both IDs, shares and the difference.
- Tap a zone or use the arrow keys, then expand its session list. Replay centers on the longest uninterrupted visit with up to three seconds of context on either side. Step through other visits or return to the map. Each interval belongs to its first sample’s cell. A gap ends a visit. Shared map links retain the selection and filters. The latest 20 sessions change with new uploads.

## Resize panels and inspect an interval

Drag the bottom edge of the map or a chart. Charts share a height. On desktop, drag the vertical divider in Replay to change the field width. Focus a handle and use the arrow keys for fine adjustments. Press Home or double-click to restore automatic sizing.

In Replay, Charts or Control, open **Ajustes** (Settings) and check **Escala logarítmica** (Log scale) for the desired axis. Positive bounds use log₁₀. Other ranges use sign(y) × ln(1 + |y|). Automatic bounds can change the transform. Fix the limits when comparing ranges. Time, statistics and exported values keep their original units.

Use selection mode to drag horizontally across a chart, or enter two times in seconds within the trial. Endpoints snap to the nearest samples. Zoom updates the signals, field, visible incidents and CSV clip together. **Deshacer** (Undo) restores the previous selection in that trial.

Each histogram gives equal weight to visible numeric readings. P5, median and P95 use nearest rank. Click a bar repeatedly to cycle through matching readings. Angles are grouped as recorded, so a turn across ±180° may span both ends of the histogram. Verify your interpretation on the actual robot.

## Charts and control diagnostics

`#charts` and `#control` share Replay’s time range, cursor and states. You can also hide the field in Compare. Tracking needs time and two numeric channels with compatible units. Edit the selection or use recognized pairs such as `setpoint` and `measurement`, `target` and `actual`, or effective control channels in ticks per second.

The header `seconds,setpoint,measurement,applied_v,ff_v,p_v,i_v,d_v` includes optional voltage contributions. Record each term’s contribution per sample instead of a gain. The panel summarizes valid samples in the current interval. The adjustment preview reweights recorded terms without simulating the plant or sending commands. See `/#guide-control` for step detection, bands and coverage. `npm test` exercises the calculations in `public/control.js`.
