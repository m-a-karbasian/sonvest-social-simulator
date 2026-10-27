# SONVEST Social Content Preview

An independent local Instagram/LinkedIn content simulator for reviewing campaigns, captions, media and marketing strategy. All follower counts, reactions, engagement and activity are simulated. Nothing is sent to social networks; there is no publishing integration.

## Requirements and startup

PHP CLI 8.0+ and a modern browser with JavaScript. No WordPress, WooCommerce, MySQL, website repository, Node build or online service is required. All required demo photos, MP4 videos, subtitles, three catalog images, fonts and icons are included. Assets use ordinary Git; no Git LFS or media bootstrap is needed (largest demo video is under 4 MB).

```sh
git clone https://github.com/m-a-karbasian/sonvest-social-simulator.git
cd sonvest-social-simulator
```

Windows (PHP on PATH or a standard XAMPP PHP installation):
```bat
run-simulator.bat --check
run-simulator.bat --no-browser
```
Linux/macOS (PHP CLI installed):
```sh
sh run-simulator.sh --check
sh run-simulator.sh --no-browser
```

Direct command on any platform:
```sh
php scripts/simulator.php --no-browser --host=127.0.0.1 --port=8082
```

Default address is http://localhost:8081/. Stop with Ctrl+C. No installation or database initialization step is needed. If PHP is not found, set PHP_BIN in the shell or in an optional simulator.env copied from simulator.env.example. Paths are relative to this repository; it can be moved without the original project.

## Configuration

Optional simulator.env keys: SIM_HOST, SIM_PORT, SIM_OPEN_BROWSER, SIM_CONTENT_DIR, SIM_CATALOG_DIR, SIM_SHARED_ASSETS, SIM_BRAND_NAME, SIM_BRAND_NAME_FA, SIM_DEBUG and SIM_LOG_REQUESTS. Defaults are in simulator.env.example. Real environment variables override the file; command options --host and --port override the address. Use --no-browser to suppress automatic opening. Keep local configuration untracked. The default binds loopback; the included HTTP server is for local review and has no authentication or production HTTPS setup.

## Content editing and features

Edit media/social-content/content/accounts.json, campaigns.json, instagram.json and linkedin.json, then reload. See media/social-content/README.md for item types, strategy fields, timelines and captions. Content media paths are relative to media/social-content. Catalog references such as @catalog/images/ja-715.webp resolve inside media/catalog; when adding another catalog photo, copy it there and record its source/rights information.

Supports Instagram profile/feed/carousels/reels/stories; LinkedIn feed/text/images/carousels/video/company views; responsive device previews; mixed Persian/English text; subtitles; video seeking; keyboard controls; presentation mode; campaign/strategy panels; and temporary caption editing in the preview. To persist edits, update the source JSON; browser preview edits are not a server-side authoring system. Missing media and invalid content are surfaced by content checks/placeholders.

## Structure and validation

- simulator/public/assets: vanilla JavaScript modules and simulator CSS.
- simulator/lib: configuration, content loader, HTML/router and a small nonblocking PHP HTTP server supporting video byte ranges.
- scripts: standalone launcher, PHP discovery and only the shared generic helpers needed by this app.
- assets/shared: locally copied fonts/licenses and required brand icons.
- media/social-content: demo JSON, images, MP4 videos and WebVTT captions.
- media/catalog: exactly the referenced catalog photos and provenance.
- tests: the existing standalone simulator browser check and its settings helper.

Run --check to inspect content/prerequisites. Optional browser verification requires Python 3.9+, Edge/Chrome/Chromium and pip install -r requirements.txt:
```sh
python tests/verify_social_preview.py
```
Use BROWSER_PATH to select a browser. Tests generate ignored screenshots under tests/output. See VALIDATION.md for the checks actually completed on this export.

## Limitations and troubleshooting

This is a visual/content simulator, not a complete social-network clone. Metrics and interactions are synthetic; there are no real accounts, posts, analytics, login or social APIs. Video support depends on browser codecs. Port conflicts: choose --port=8082. Missing files: inspect --check and verify case-sensitive paths on Linux. Missing fonts: check assets/shared/fonts and its license files. No live campaign results, product stock, pricing, engineering accuracy or commercial image rights are implied. See THIRD_PARTY_NOTICES.md. No deployment is configured or performed.
