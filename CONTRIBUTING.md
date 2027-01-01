# Contributing to Telemetry Lab

You can fork the MIT-licensed code, modify it and host your own version. Keep the license and third-party notices, and use your own branding. The field image is licensed under Apache 2.0.

1. Fork the [standalone edition](https://github.com/manu2w2/ftc-telemetry-lab) for reusable changes or the [official edition](https://github.com/manu2w2/velocity-bucks-telemetry-lab) for site-specific work. Clone your fork and create a branch from main with `git switch -c feature/map`.
2. Use Node 24. Run `npm ci --ignore-scripts`, `npm test` and `npm start`. The demo generates two synthetic sessions. Open [the local heatmap](http://127.0.0.1:4173/#heatmap) without credentials.
3. Add a regression test. Check direct links, keyboard navigation and narrow screens. For charts, cover positive values, zero, negative values and gaps.
4. Review `FILES` in `package_source.py` when changing distributed files. In the standalone edition, update FORK.md and README.md together. Run `python package_source.py` with Python 3 and inspect the ZIP. Exclude real logs, custom logos and secrets.
5. For logger changes, run `npm run logger` with JDK 21 before packaging. Review generated files. Open a pull request against the source repository’s main branch with reproduction and verification steps. See [SECURITY.md](SECURITY.md) for sensitive reports.

The maintainer reviews changes. Standalone contributions get a separate review before entering the official edition. Merging into official main starts production deployment. Forks and pull requests do not deploy to production. Stable releases use `vMAJOR.MINOR.PATCH` tags.

## Code map

- `public/app.js` coordinates views and session loading.
- `public/overview.js` and `public/geometry.js` compute and display the heatmap.
- `public/scope.js`, `public/desk.js` and `public/plot.js` handle replay, layout and charts.
- `api/files.js` manages storage access. `preview.js` serves a read-only local demo.
- [logger](logger/README.md) contains the Java library, build instructions and CSV integration test.
