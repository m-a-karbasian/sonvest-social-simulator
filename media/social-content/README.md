# Social content library (Social Content Preview)

Media and data for the standalone simulator: start `run-simulator.bat` and open **http://localhost:8081/**. It shows
how posts would look on Instagram and LinkedIn **locally**. Nothing is uploaded or published, and all metrics are demo values.

The simulator serves this folder directly (setting `SIM_CONTENT_DIR`), with no WordPress or database. Every path in
the content files is **relative to this folder**. Never use drive paths like `D:\…`.
`run-simulator.bat --check` lists broken JSON and missing files without starting the server.

```
media/social-content/
├── content/              data files (JSON)
│   ├── accounts.json     Instagram profile + LinkedIn company page (name, picture, bio, followers…)
│   ├── campaigns.json    campaigns (id, name, Persian name, description) in display order
│   ├── instagram.json    Instagram items: posts, reels, stories
│   └── linkedin.json     LinkedIn items: text, image, video, carousel
├── instagram/{posts,reels,stories,thumbnails}/
├── linkedin/{images,videos,carousels,thumbnails}/
└── shared/               profile picture, logos
```
Any extra `content/*.json` file with a list of items (or `{"items": [...]}`) is loaded too.
Files named `demo-*` are placeholders made by `scripts/prepare_social_demo_media.py`. Replace them any time.

## Adding content: 1) copy the media file, 2) add one item, 3) reload the page

**Instagram Reel** (`instagram.json`):
```json
{
  "id": "ig-reel-003",
  "platform": "instagram",
  "type": "reel",
  "title": "Short internal title for the library",
  "campaign": "business-continuity",
  "campaignOrder": 10,
  "status": "draft",
  "media": "instagram/reels/ig-reel-003.mp4",
  "poster": "instagram/thumbnails/ig-reel-003.jpg",
  "subtitles": [{ "src": "instagram/reels/ig-reel-003.fa.vtt", "lang": "fa", "label": "فارسی" }],
  "caption": "متن کپشن…\nخط دوم",
  "hashtags": ["#سانوست", "#SONVEST"],
  "audio": "SONVEST · Original audio",
  "likes": 120, "comments": 8, "shares": 5, "views": 3400,
  "publishedLabel": "2h",
  "videoMeta": { "duration": 20, "aspectRatio": "9:16", "resolution": "1080x1920" },
  "timeline": [
    { "title": "Hook", "start": 0, "end": 3, "description": "…" },
    { "title": "Main Content", "start": 3, "end": 15, "description": "…" },
    { "title": "CTA", "start": 15, "end": 20, "description": "…" }
  ],
  "strategy": { "goal": "Awareness", "audience": "…", "funnelStage": "Top of Funnel", "hook": "…", "message": "…", "cta": "…" }
}
```

**Instagram post**: `"type": "post"`, `"media": "instagram/posts/ig-post-010.jpg"` and `"aspectRatio": "4:5"` (or `"1:1"`, `"16:9"`).
For a carousel, give a list: `"media": ["instagram/posts/a.jpg", "instagram/posts/b.jpg"]` or objects `{ "src": "…", "alt": "…" }`.
A feed video works too (`.mp4`).

**Instagram story**: `"type": "story"`, `"media": "instagram/stories/ig-story-010.jpg"` (or `.mp4`).
Image stories last `"duration": 5` seconds (default 5), and video stories last as long as the video. Use `"cta": { "label": "…" }` to show a link sticker.

**LinkedIn post** (`linkedin.json`): `"type": "text"` with only `"text"` (long text collapses behind "…see more"), or
`"type": "image"` with `"media": "linkedin/images/li-post-010.jpg"` and `"aspectRatio": "1.91:1"`. Metrics are `reactions`, `comments`, `reposts` and `impressions`.

**LinkedIn video**: `"type": "video"`, `"media": "linkedin/videos/li-video-010.mp4"`, plus optional `poster`, `subtitles`, `timeline` and `videoMeta`.

**LinkedIn carousel**: `"type": "carousel"`, `"documentTitle": "…"` (this shows the document header), and `"media"` as a list.
Slides can be images, image + text (`{ "src": "…", "title": "…", "text": "…" }`) or text only (`{ "title": "…", "text": "…" }`).
Product photos from the catalog can be referenced as `"@catalog/images/<file>.webp"`.

## Field reference
- **Required:** `id` (unique), `platform` (`instagram` | `linkedin`) and `type`. Everything else is optional; missing values are left out of the preview.
- `status`: `draft`, `ready`, `published-concept` or `needs-revision`. It is shown next to the preview, never inside the post.
- `campaign`: the campaign id (or name) from `campaigns.json`. `campaignOrder` (or `order`) sets the sequence.
- `strategy`: any of `goal`, `audience`, `funnelStage`, `hook`, `message`, `cta`, `channel`, `automation`, `kpi`, `notes`. Other keys are shown with their own names.
- `textDirection`: `auto` (default; Persian text is RTL and English is LTR, line by line), `rtl` or `ltr`.
- `accountName`, `profileImage` and `headline` override `accounts.json` for one item.
- `demo: true` marks placeholder content with a "Demo content" label.

Broken JSON, duplicate ids, unknown types, absolute paths and missing files are listed under **Content checks** at
the bottom of the library and in the browser console. A missing file shows a "Media file not found" placeholder.

## Media tips
- Video: MP4 (H.264 + AAC) plays everywhere, and WebM works in Chrome/Edge/Firefox. Reels and stories should be 9:16 (1080×1920), and LinkedIn video 16:9 or 1:1.
- Images: JPG or WebP, up to about 1080 px wide for Instagram and 1200 px for LinkedIn.
- Large videos are fine. The page loads only the metadata until a video is shown, and plays one video at a time.
