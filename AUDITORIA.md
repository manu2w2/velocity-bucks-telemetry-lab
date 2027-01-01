# Velocity Bucks Telemetry Lab audit

This review covers the catalog, downloads, publishing, CSV processing, calculations, charts, field, comparisons, mobile layout and source distribution. Logs served as inputs. Firmware and physical control were outside the scope.

## Findings and fixes

| Priority | Finding | Fix |
|---|---|---|
| High | A late download could replace a newer local session. | Accept only the current request’s result. Share links are limited to public logs. |
| High | Server and client validation differed. | A shared reader checks format, headers and limits. Publishing requires another numeric signal, authorization and explicit confirmation. Skipped rows block publication. |
| High | Statistical windows crossed gaps and heading averages could reverse at ±180°. | Reset windows at gaps, average heading circularly and use the shortest angular difference. |
| Medium | Parsing and long lists competed with rendering. | Parse CSVs in a Web Worker, load incidents in batches of 100 and pause hidden tabs. |
| Medium | Upload order obscured practice dates. | Use filename dates, alliance, position and fault filters, file metrics and direct comparison of two to five sessions. |
| Medium | The field occupied space without pose data. | Expand charts to full width. Comparison keeps available routes and identifies missing ones. |
| Medium | Specific observations were hard to reproduce. | Link to original rows, ranges, channels and layers. Provide printable summaries and incident markers by category. |
| Medium | Browser resource restrictions and reproducible packaging were missing. | Apply CSP, minimal browser permissions and an explicit ZIP allowlist. |

## Design references

[Off-main-thread processing](https://web.dev/articles/off-main-thread) guided separation of parsing and drawing. [Vercel function limits](https://vercel.com/docs/functions/limitations) informed the conservative 4.2 MB compressed request limit. [MDN’s CSP guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy) informed same-origin scripts, workers and connections.

W3C guidance on [target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [complex graphics](https://www.w3.org/WAI/tutorials/images/complex/) guided visible focus, keyboard navigation, text readings and a list equivalent to small timeline markers. This review does not certify WCAG compliance.

## Reproducible checks and limits

- `npm test` covers parsing, gaps, averages, alignment, geometry, dwell time and in-memory API rejection cases.
- `node history.test.js CSV_DIRECTORY --verify-velocity` checks the reference dataset of 30 TeleOp logs, 176,296 samples, 25 logs with pose and 12 fault episodes. It compares batches of five in four modes and rebuilds the aggregate baseline.
- `node catalog.test.js CSV_DIRECTORY` verifies downloaded bytes against originals before generating metrics. The audit snapshot also includes a derived multi-trial CSV.
- Reading and downloading are public. The shared upload key cannot identify individual authors. Review the entire file before uploading.
- Statistical clues require context. The baseline is fixed, dwell scales adapt to the interval and routes depend on recorded localization. Compare seconds as well as colors.
