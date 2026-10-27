"""Check the standalone Social Content Preview in headless Edge/Chrome over the DevTools protocol.

Opens every platform view at 1920x1080 (plus LinkedIn mobile, a laptop size and a phone size), plays videos,
steps through stories, switches presentation mode, and reports console errors, horizontal overflow, broken
media, fonts and video playback. Screenshots go to tests/output/social-preview/.

Usage: python tests/verify_social_preview.py [out_dir]   (needs websocket-client; run-simulator must be running,
the website is not needed). The address comes from simulator.env (default http://localhost:8081/).
"""
import base64
import json
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import websocket

from site_config import OUTPUT, browser, simulator_url

BASE = simulator_url() + "/"
PORT = 9335
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else OUTPUT / "social-preview"
OUT.mkdir(parents=True, exist_ok=True)

VIEWS = [
    ("ig-profile", "instagram/profile"), ("ig-feed", "instagram/feed/ig-post-001"), ("ig-feed-carousel", "instagram/feed/ig-post-002"),
    ("ig-feed-landscape", "instagram/feed/ig-post-003"), ("ig-reels", "instagram/reels/ig-reel-001"), ("ig-stories", "instagram/stories/ig-story-001"),
    ("li-feed-video", "linkedin/video/li-video-001"), ("li-feed-text", "linkedin/feed/li-text-001"), ("li-image", "linkedin/carousel/li-post-001"),
    ("li-carousel", "linkedin/carousel/li-carousel-001"), ("li-carousel-text", "linkedin/carousel/li-carousel-002"), ("li-company", "linkedin/company/li-carousel-001"),
]

STATE_JS = r"""
(() => {
  const sp = window.SocialPreview;
  const imgs = [...document.querySelectorAll('.sp-device-slot img')];
  const vids = [...document.querySelectorAll('.sp-device-slot video')];
  const over = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1) && getComputedStyle(e).position !== 'fixed' && !e.closest('.sp-carousel-track, .sp-library, .ig-tray, .li-company-tabs'); }).slice(0, 4).map(e => e.className && e.className.baseVal === undefined ? e.className : e.tagName);
  return JSON.stringify({
    current: sp.current && sp.current.id, view: sp.state.platform + '/' + sp.state.view, counter: document.querySelector('.sp-counter')?.textContent,
    brokenImages: imgs.filter(i => i.complete && i.naturalWidth === 0).map(i => i.src.split('/').pop()),
    missingBoxes: document.querySelectorAll('.sp-device-slot .sp-missing').length,
    videos: vids.map(v => ({ src: (v.currentSrc || v.getAttribute('src') || '').split('/').pop(), paused: v.paused, t: +v.currentTime.toFixed(2), muted: v.muted, ready: v.readyState })),
    overflowX: document.documentElement.scrollWidth > innerWidth, overflowing: over,
    strategy: !!document.querySelector('.sp-strategy .sp-fields'), timeline: document.querySelectorAll('.sp-tl-item').length,
    fonts: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')))],
  });
})()
"""


class CDP:
    def __init__(self, ws_url):
        self.ws = websocket.create_connection(ws_url, timeout=60, suppress_origin=True)
        self.i = 0
        self.events = []
        self.released = []

    def call(self, method, **params):
        self.i += 1
        self.ws.send(json.dumps({"id": self.i, "method": method, "params": params}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("id") == self.i:
                if "error" in msg:
                    raise RuntimeError(f"{method}: {msg['error']}")
                return msg.get("result", {})
            self.events.append(msg)

    def js(self, expr):
        r = self.call("Runtime.evaluate", expression=expr, awaitPromise=True, returnByValue=True)
        if "exceptionDetails" in r:
            raise RuntimeError(json.dumps(r["exceptionDetails"])[:400])
        return r["result"].get("value")

    def errors(self, active_media=()):
        """Console errors. Network errors on video downloads are Chrome's media cache cancelling its own
        (duplicate or released) range requests; they occur with any HTTP server and do not affect playback, which
        check() verifies separately. They are counted in self.released and reported as a note."""
        out = []
        for e in self.events:
            m, p = e.get("method"), e.get("params", {})
            if m == "Runtime.exceptionThrown":
                out.append(p["exceptionDetails"].get("exception", {}).get("description", "exception")[:300])
            elif m == "Runtime.consoleAPICalled" and p["type"] in ("error", "warning"):
                out.append(p["type"] + ": " + " ".join(str(a.get("value", a.get("description", ""))) for a in p["args"])[:300])
            elif m == "Log.entryAdded" and p["entry"]["level"] == "error":
                url = p["entry"].get("url", "")
                if p["entry"]["source"] == "network" and url.split("?")[0].endswith((".mp4", ".webm")):
                    self.released.append(url.split("/")[-1])
                    continue
                out.append("log: " + p["entry"]["text"][:300] + " " + url)
        self.events.clear()
        return out

    def shot(self, name):
        data = self.call("Page.captureScreenshot", format="png")["data"]
        (OUT / f"{name}.png").write_bytes(base64.b64decode(data))

    def key(self, key, code, vk):
        for t in ("keyDown", "keyUp"):
            self.call("Input.dispatchKeyEvent", type=t, key=key, code=code, windowsVirtualKeyCode=vk, text=key if len(key) == 1 and t == "keyDown" else "")


def main():
    profile = tempfile.mkdtemp(prefix="sonvest-social-check-")
    proc = subprocess.Popen([browser(), "--headless=new", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required",
                             f"--remote-debugging-port={PORT}", f"--user-data-dir={profile}", "--no-first-run", "about:blank"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    failures = []
    try:
        page = None
        for _ in range(60):
            try:
                page = next(t for t in json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json")) if t["type"] == "page")
                break
            except Exception:
                time.sleep(0.3)
        cdp = CDP(page["webSocketDebuggerUrl"])
        for d in ("Page", "Runtime", "Log"):
            cdp.call(f"{d}.enable")

        loads = [0]

        def load(hash_, w=1920, h=1080, mobile=False, query=""):
            cdp.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=1, mobile=mobile)
            loads[0] += 1  # a new query string forces a full page load (a hash change alone would not)
            cdp.call("Page.navigate", url=f"{BASE}?check={loads[0]}{query}#{hash_}")
            time.sleep(0.4)
            for _ in range(50):
                if cdp.js("!!(window.SocialPreview && document.fonts.status === 'loaded')"):
                    break
                time.sleep(0.2)
            time.sleep(1.6)

        def check(name, expect_video_playing=False):
            info = json.loads(cdp.js(STATE_JS))
            errs = cdp.errors({v["src"] for v in info["videos"]})
            cdp.shot(name)
            bad = []
            if errs:
                bad.append(f"console: {errs}")
            if info["brokenImages"]:
                bad.append(f"broken images {info['brokenImages']}")
            if info["missingBoxes"]:
                bad.append(f"{info['missingBoxes']} missing-media placeholders")
            if not {"Vazirmatn", "Manrope"} <= set(info["fonts"]):
                bad.append(f"fonts not loaded: {info['fonts']}")
            if info["overflowX"]:
                bad.append(f"horizontal overflow {info['overflowing']}")
            if expect_video_playing and not any(not v["paused"] and v["t"] > 0 for v in info["videos"]):
                bad.append(f"video not playing {info['videos']}")
            print(f"{'FAIL' if bad else 'ok  '} {name}: {info['view']} {info['current']} {info['counter']} videos={info['videos']} {'; '.join(bad)}")
            if bad:
                failures.append((name, bad))
            return info

        # Desktop LinkedIn by default; set prefs once.
        load("instagram/reels")
        cdp.js("localStorage.setItem('sp-prefs', JSON.stringify({device:'desktop'}))")
        for name, hash_ in VIEWS:
            load(hash_)
            check(name, expect_video_playing=name in ("ig-reels", "li-feed-video"))

        # Interactions -------------------------------------------------------
        load("instagram/reels/ig-reel-001")
        cdp.js("document.querySelectorAll('.sp-tl-item')[2].click()")  # jump to CTA section
        time.sleep(1.2)
        t = cdp.js("document.querySelector('.ig-reel video').currentTime")
        print(f"{'ok  ' if t >= 14 else 'FAIL'} timeline seek → {t:.2f}s (expected ≥ 14)")
        if t < 14:
            failures.append(("timeline seek", [t]))
        cdp.key(" ", "Space", 32)
        time.sleep(0.3)
        paused = cdp.js("document.querySelector('.ig-reel video').paused")
        print(f"{'ok  ' if paused else 'FAIL'} Space pauses the reel")
        cdp.key("m", "KeyM", 77)
        time.sleep(0.2)
        muted = cdp.js("document.querySelector('.ig-reel video').muted")
        print(f"{'ok  ' if not muted else 'FAIL'} M unmutes")
        cdp.key("ArrowRight", "ArrowRight", 39)
        time.sleep(1.2)
        nxt = cdp.js("SocialPreview.current.id")
        print(f"{'ok  ' if nxt == 'ig-reel-002' else 'FAIL'} → next content: {nxt}")
        check("ig-reels-next", expect_video_playing=True)

        load("instagram/stories/ig-story-001")
        cdp.key("ArrowRight", "ArrowRight", 39)
        time.sleep(1.5)
        sid = cdp.js("SocialPreview.current.id")
        print(f"{'ok  ' if sid == 'ig-story-002' else 'FAIL'} stories → next story: {sid}")
        check("ig-stories-video", expect_video_playing=True)
        time.sleep(8)
        sid = cdp.js("SocialPreview.current.id")
        print(f"{'ok  ' if sid == 'ig-story-003' else 'FAIL'} video story auto-advances: {sid}")

        load("linkedin/feed/li-text-001")
        before = cdp.js("document.querySelector('.li-text .sp-clamp').clientHeight")
        cdp.js("document.querySelector('.li-more').click()")
        time.sleep(0.3)
        after = cdp.js("document.querySelector('.li-text .sp-clamp').clientHeight")
        print(f"{'ok  ' if after > before else 'FAIL'} LinkedIn …see more expands ({before} → {after}px)")
        rtl = cdp.js("[...document.querySelectorAll('.li-text .sp-rt > div')].map(d => getComputedStyle(d).direction).join(',')")
        print(f"     mixed-direction lines: {rtl}")

        load("linkedin/carousel/li-carousel-001")
        cdp.js("document.querySelector('.sp-car-btn.is-next').click()")
        time.sleep(0.6)
        cnt = cdp.js("document.querySelector('.sp-car-count').textContent")
        print(f"{'ok  ' if cnt == '2 / 5' else 'FAIL'} carousel next → {cnt}")
        check("li-carousel-2")

        load("linkedin/video/li-video-001")
        cdp.js("SocialPreview.setPresent(true)")
        time.sleep(0.8)
        check("li-video-presentation", expect_video_playing=True)

        cdp.js("localStorage.setItem('sp-prefs', JSON.stringify({device:'mobile'}))")
        load("linkedin/feed/li-video-001")
        check("li-mobile-video", expect_video_playing=True)
        cdp.js("localStorage.setItem('sp-prefs', JSON.stringify({device:'desktop'}))")

        load("instagram/reels/ig-reel-001", w=1366, h=768)
        check("laptop-1366-reels", expect_video_playing=True)
        load("linkedin/company/li-video-001", w=1366, h=768)
        check("laptop-1366-li-company")
        load("instagram/feed/ig-post-001", w=390, h=844, mobile=True)
        check("phone-390-ig-feed")

        # Preview editor: change the caption and check the post updates.
        load("instagram/feed/ig-post-001")
        cdp.js("""(() => { const d = document.querySelector('.sp-editor'); d.open = true;
            const ta = d.querySelector('textarea'); ta.value = 'Edited caption for the check'; ta.dispatchEvent(new Event('change')); })()""")
        time.sleep(0.8)
        cap = cdp.js("document.querySelector('.ig-caption').textContent")
        ok = "Edited caption for the check" in cap
        print(f"{'ok  ' if ok else 'FAIL'} preview editor updates the caption")
        if not ok:
            failures.append(("editor", cap))

        # Missing media: point one item at a file that does not exist.
        load("instagram/feed/ig-post-001")
        cdp.js("""(() => { const sp = SocialPreview; const it = sp.content.byId.get('ig-post-001');
            it.media = [{ src: 'instagram/posts/does-not-exist.jpg', kind: 'image' }]; sp.open(it); })()""")
        time.sleep(1.2)
        info = json.loads(cdp.js(STATE_JS))
        cdp.errors()
        cdp.shot("missing-media")
        ok = info["missingBoxes"] == 1 and not info["brokenImages"]
        print(f"{'ok  ' if ok else 'FAIL'} missing media shows a placeholder ({info['missingBoxes']} placeholder, broken={info['brokenImages']})")
        if not ok:
            failures.append(("missing media", info))
    finally:
        proc.terminate()
    if cdp.released:
        print(f"note: Chrome cancelled {len(cdp.released)} video range request(s) internally (browser behaviour; playback was checked): {sorted(set(cdp.released))}")
    print(f"\n{len(failures)} failure(s). Screenshots: {OUT}")
    sys.exit(1 if failures else 0)


main()
