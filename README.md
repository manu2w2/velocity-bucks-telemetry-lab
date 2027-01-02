# Velocity Bucks Telemetry Lab v0.2.0

[Live site](https://telemetria.manuelrodz.work/) · [Heatmap](https://telemetria.manuelrodz.work/#heatmap) · [User guide](https://telemetria.manuelrodz.work/#docs) · [Java logger](logger/README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

Review FTC practice sessions, compare routes and diagnose recorded signals in your browser.

Developed and maintained by **FTC Team #39347, Velocity Bucks**. [@manu2w2](https://github.com/manu2w2) reviews contributions.

## Try Telemetry Lab

- **Explore a practice.** Open the [heatmap](https://telemetria.manuelrodz.work/#heatmap), select a cell and choose a visit to replay that part of the route.
- **Analyze your own log.** On the [live site](https://telemetria.manuelrodz.work/), choose **Analizar mi CSV** (Analyze my CSV). The file stays in your browser. See [CSV requirements](#inputs-and-initial-selection) for supported time columns and file limits.
- **Host your own site.** Follow the [setup instructions](FORK.md) for the [standalone edition](https://github.com/manu2w2/ftc-telemetry-lab). It uses neutral settings and excludes team data and branding.

The MIT license covers the analyzer and API. Team branding, logos, logs and robot software are excluded. Dependencies, fonts and the field image retain their respective licenses.

## Versioning

This release is **Telemetry Lab v0.2.0**. The [Telemetry Log Java library](logger/README.md) is versioned separately. Use `implementation 'io.github.manu2w2:telemetry-log:1.0.0'` with the [installation guide](logger/README.md). See [Maven Central publishing](logger/PUBLISHING.md) for release checks.

## Start locally

With Node 24, run `npm ci --ignore-scripts`, `npm test` and `npm start`. Open [the demo](http://127.0.0.1:4173/) for synthetic routes. Use `vercel dev` with a separate local configuration to test the API. Vercel serves `public/` and the functions under `api/`.

## Record a practice in TeamCode

Install [Telemetry Log 1.0.0](logger/README.md) in TeamCode with Gradle or a local JAR. Create one instance per session, call `put` for each reading and `sample` once per row. Open the file with **Analizar mi CSV** (Analyze my CSV). The [Java guide](https://telemetria.manuelrodz.work/#guide-java) also generates a single class from a [robot profile](https://telemetria.manuelrodz.work/#robots). [Examples](examples/java) use the starter profile.

## Stable releases

Both editions accept pull requests. Only `main` in the [official repository](https://github.com/manu2w2/velocity-bucks-telemetry-lab) deploys to the Vercel project `biobuzz-telemetria`. Preserve site settings, branding and the catalog when integrating external work.

1. With Node 24, JDK 21 and Python 3, run `npm ci --ignore-scripts`, `npm run logger`, `npm test` and `python package_source.py`. Review generated files. The ZIP uses FORK.md as its README, example settings, an empty catalog and no team history.
2. Test a clean extraction with `npm test`. Sync only the standalone package to a branch of the independent repository. Review changes against its main branch to preserve external contributions. Verify licenses, the demo and security before merging.
3. Both main branches require a PR, the test check and resolved conversations. Deletion and force pushes are blocked. CODEOWNERS requests maintainer review. The sole maintainer can merge their own PR after checks pass.
4. Tag web releases as `vMAJOR.MINOR.PATCH` in both repositories. Keep the separate Telemetry Log release and its JAR available for Gradle. Verify the site and downloads after merging into official main.

The packager uses an explicit allowlist. It excludes credentials, environment files, raw sessions, derived metrics and branded images. The API and interface are shared. The field license and notices ship with the ZIP.

## Storage and public API

Keep CSVs, local settings and credentials out of Git. The Blob store is private, but the read API is public. Store `TELEMETRY_KEY` only as a server environment secret. Publication requires the key and explicit confirmation.

| Request | Behavior |
|---|---|
| `GET /api/files` | Returns `files` and `cursor`. Pass `?cursor=…` for the next page. |
| `GET /api/files?id=…` | Downloads a gzip-compressed CSV |
| `POST /api/files` | Requires Bearer authorization, `X-Public: yes`, a CSV filename in `X-Name` and a gzip body up to 4.2 MB, or 32 MB uncompressed |

Use `node download.js list` to list sessions and `node download.js ID` to download one to the current directory. To debug shared links, open the site signed out and check the page, catalog and GET endpoint. HEAD returns 405. If listing fails, the map tries the bundled catalog and offers a retry.

## Catalog and reference data

Run `node catalog.test.js CSV_DIRECTORY` from the web root to rebuild `public/catalog.json`. Pass `../Arranques_PSVD.csv` as the second argument if the derived file is outside the originals directory. Without arguments the script reads public sessions from the configured instance. New uploads can open before their metrics appear. The browser calculates missing metrics. TeleOp filenames provide acquisition dates displayed in America/Mexico_City.

The welcome banner prefers `site.featured` and falls back to a catalog entry with a route. Its simplified trace samples by distance and breaks when position is lost. Visits, durations and comparisons use full samples. Regenerate the banner and standalone package after updating the catalog.

The dashboard uses a fixed 30-session reference. Run `node history.test.js CSV_DIRECTORY --verify-velocity` with the original files to regenerate `public/history.js`. The reference contains aggregates. See [the audit](AUDITORIA.md) for test coverage and limitations.

## Inputs and initial selection

Use UTF-8 CSV with a header, one row per line and `seconds`, `tiempo_sesion_s` or `tiempo_s` for time. The analyzer accepts 150,000 rows, 256 columns and five million cells. Opening a local CSV keeps it private. For public sessions, **Copiar instante** (Copy moment) preserves the row, interval, channels and field layer. Printing includes loaded episodes for the active filter. JSON includes all episodes.

The catalog and comparison picker first select the 20 most recent TeleOp filenames, then filter for sustained motion. The full archive and individual downloads remain available. A session qualifies with a single segment, valid in-field center positions in at least 90% of samples, at least 90% time coverage, and translation for at least five seconds and 20% of its duration. Independent consecutive windows span 0.25–0.5 s at 4–100 in/s. Gaps and missing poses break the sequence. These practice-specific thresholds exclude turns in place and abrupt jumps. Fault messages remain visible. This filter cannot establish mechanical health.

## Field geometry and heatmap

The unmodified [BIOBUZZ field](https://github.com/Pedro-Pathing/Visualizer/blob/4115cae8fb39ce559dcb13322fb4f0d0dad73b8f/public/fields/biobuzz-dark.webp) retains the Visualizer [Apache 2.0 license](public/visualizer-license.txt) and [notice](public/visualizer-notice.txt). The 144-inch image has a 1.25-inch margin on each side of the 141.5-inch interior. The chassis measures 13 × 14 inches. Heading starts along +X and increases counterclockwise.

Velocity’s Pinpoint configuration already accounts for pod offsets. Despite the historical `pivot_x_in` header, the CSV reports the center. The analyzer applies no second 21.6 mm correction. Check older logs for their reference point. Missing poses remain gaps. Out-of-bounds samples are reported without shifting or clipping them. Corner checks project the half-dimensions using heading. Verify geometry on the field.

The general map includes all public CSVs independently of catalog filters. Narrow it to the latest 20 TeleOp runs, sustained motion or an alliance. Logs must share units and origin. Alliance coordinates are never mirrored.

Each consecutive valid pair contributes elapsed time to its starting 3-inch cell if both centers are inside the field and no gap intervenes. The index stores cell IDs and accumulated microseconds rounded once per cell per file. Each file counts once per cell. The map distinguishes unreadable files from logs with no measurable time. Removing the initial wait may also remove small maneuvers inside the starting cell.

Time uses a logarithmic scale and file counts use a linear one. Scales adapt to each selection. Smoothing affects only the image. Tap or use the arrow keys to read original cell values. PNG exports include the field, filters and legend.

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

## Statistics and alignment

Comparison defaults to complete logs. Alternatives include normalizing to 100%, clipping to common time, choosing relative seconds or aligning to the first fault. Motion alignment starts when the center moves at least four inches from the start of a continuous in-field sequence. Earlier times may be negative. Calculations still span the session. Sustained-motion filtering uses separate criteria.

Extrema and percentiles use samples. Time-weighted means integrate trapezoids without bridging gaps or extrapolating. Heading averages unit vectors, integrating both components in time mode. An indeterminate direction displays “—”. Extrema retain recorded values. Quality warnings and median shifts are statistical clues. Faults display as recorded. An initial zero `hub_v` followed by a positive reading counts as missing without changing the source.

## WPILOG and references

Browser-side WPILOG 1.0 exports visible signals, `hub_v`, `loop_ms`, selected state and Pose2d when available. The clock starts at zero. `/Log/CSVRow` and `/Log/Seconds` retain original row and time. `/Log/Segment` marks gaps. For Center/Rotated, a pose (x, y, h) in corner-based inches and degrees becomes `((70.75 − y) × 0.0254, (x − 70.75) × 0.0254, (h + 90) × π / 180)` in meters and radians. Verify the frame and pivot offset on the field.

The exporter follows the [WPILib reader](https://github.wpilib.org/allwpilib/docs/release/java/src-html/edu/wpi/first/util/datalog/DataLogReader.html), [Pose2d definition](https://github.wpilib.org/allwpilib/docs/release/java/src-html/edu/wpi/first/math/geometry/struct/Pose2dStruct.html) and [AdvantageScope coordinates](https://docs.advantagescope.org/more-features/coordinate-systems/). Chart navigation draws on [Foxglove](https://docs.foxglove.dev/docs/visualization/panels/plot) and [AdvantageScope histograms](https://docs.advantagescope.org/tab-reference/statistics/). The difference map uses a [zero-centered diverging palette](https://colorbrewer2.org/learnmore/schemes_full.html) with a visible legend following [heatmap scaling guidance](https://pro.arcgis.com/en/pro-app/3.6/help/mapping/layer-properties/heat-map.htm).
