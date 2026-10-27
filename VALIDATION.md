# Standalone export validation

Validated from this repository directory on Windows with PHP 8.2.12 using `php -n` (no php.ini or optional database extensions). The simulator has no WordPress installation, website source or database configuration.

- All seven PHP files passed syntax checks with PHP -n.
- Existing --check completed with 13 content items, no JSON errors and no missing media/font/brand assets.
- Started independently on 127.0.0.1:18081 using host/port command options. Default localhost:8081 content check also passed.
- All relative JavaScript imports resolve. Frontend JS/CSS are the original simulator implementation; shared fonts/brand assets are copied into assets/shared and all PHP configuration paths were updated.
- Exactly three @catalog photos are included with source/rights/hash provenance; no supplier documents or full website catalog is required.
- HTTP checks passed for health identity, inlined content, every image/video/subtitle HEAD response and content length, catalog photos, an exact 1,000-byte video range response (206), invalid range handling (416), and refusal of private/configuration or traversal paths (404).
- Existing verify_social_preview.py finished with zero failures: all Instagram/LinkedIn views, desktop/laptop/phone layouts, local fonts, media loading, video playback, timeline seeking, keyboard playback controls, story advancement, carousels, presentation mode, caption preview editing and missing-media placeholder behavior.
- Chrome internally cancelled one duplicate video range request during the test; actual playback and seeking passed. Generated screenshots/test profiles are untracked and are not uploaded.
- Exact staged file list and diff inspected; credential/private-key/token/source-path scans passed. Demo account/profile statistics are synthetic. No source .env, simulator.env, SQL snapshot, private uploads, customer data, WordPress source, WooCommerce, website scripts or full catalog documents are included.

Limitations: Linux/macOS startup scripts were inspected but not executed; browser testing used an installed Chromium browser on Windows. This local preview server has no production hosting/authentication configuration. Real social publishing/analytics are not implemented. Existing third-party asset rights and font notices are retained; commercial media rights are not claimed. No deployment was performed.
