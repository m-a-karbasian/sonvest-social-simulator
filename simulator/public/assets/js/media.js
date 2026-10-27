/**
 * Media primitives: images with a "file not found" fallback, and a video player with custom controls.
 * Videos load lazily (preload="metadata", source set only when visible), only one plays at a time, and
 * players are released (paused, source removed) whenever the preview is re-rendered.
 */
import { h, icon, formatTime } from './dom.js';

let content = null;
export function useContent(c) { content = c; }

/* ---------- global mute + player registry ---------- */
const players = new Set();
const listeners = new Set();
export const Media = {
	muted: true,
	setMuted(m) {
		this.muted = m;
		for (const p of players) p.applyMuted();
		for (const fn of listeners) fn(m);
	},
	onMute(fn) { listeners.add(fn); return () => listeners.delete(fn); },
	/** The player the keyboard (Space/M) and the strategy timeline act on. */
	active: null,
	pauseOthers(except) { for (const p of players) if (p !== except) p.pause(); },
	/** Stop and unload every player inside `root` (or all). */
	release(root) {
		for (const p of [...players]) if (!root || root.contains(p.el) || !p.el.isConnected) p.destroy();
	},
};

/* ---------- placeholders and images ---------- */
export function missingBox(path, reason = 'Media file not found') {
	return h('div', { class: 'sp-missing', role: 'img', 'aria-label': reason },
		icon(reason.startsWith('Unsupported') ? 'alert' : 'image'),
		h('span', null, reason),
		path ? h('code', null, path) : null);
}

function logMissing(path, kind) {
	console.warn(`[Social Preview] ${kind} could not be loaded: ${path}`);
}

/** <img> that turns into a placeholder when the file is missing or broken. */
export function image(path, { alt = '', cls = '', eager = false } = {}) {
	if (!path || content.isMissing(path)) return missingBox(path);
	const img = h('img', { src: content.resolve(path), alt, class: cls || null, loading: eager ? 'eager' : 'lazy', decoding: 'async' });
	img.addEventListener('error', () => {
		logMissing(path, 'Image');
		img.replaceWith(missingBox(path));
	}, { once: true });
	return img;
}

/** Round/square profile picture; a neutral disc when the file is missing. */
export function avatarImg(path, size, cls = '') {
	const ph = () => h('span', { class: (cls ? cls + ' ' : '') + 'sp-avatar-ph', style: { width: size + 'px', height: size + 'px' }, 'aria-hidden': 'true' });
	if (!path || content.isMissing(path)) return ph();
	const img = h('img', { src: content.resolve(path), alt: '', class: cls || null, width: size, height: size, decoding: 'async' });
	img.addEventListener('error', () => { logMissing(path, 'Profile image'); img.replaceWith(ph()); }, { once: true });
	return img;
}

/** Media box with a fixed aspect ratio; ratio null = take the image's own ratio when it loads. */
export function mediaBox(item, path, { ratio = null, fit = 'cover', alt = '', eager = false, cls = '' } = {}) {
	const box = h('div', { class: 'sp-media' + (fit === 'contain' ? ' is-contain' : '') + (cls ? ' ' + cls : '') });
	if (ratio) box.style.aspectRatio = String(ratio);
	if (!path) return box.appendChild(missingBox('', 'No media configured')) && box;
	if (content.kindOf(path) === 'unknown') return box.appendChild(missingBox(path, 'Unsupported media format')) && box;
	const img = image(path, { alt, eager });
	if (!ratio && img.tagName === 'IMG') {
		box.style.aspectRatio = '1';
		img.addEventListener('load', () => { box.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`; }, { once: true });
	}
	if (img.tagName !== 'IMG' && !ratio) box.style.aspectRatio = '1';
	box.append(img);
	return box;
}

/* ---------- video player ---------- */
const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
	for (const e of entries) {
		const p = e.target.__player;
		if (!p) continue;
		p.visible = e.isIntersecting && e.intersectionRatio >= 0.5;
		if (p.visible) p.load();
		if (p.opts.autoplay === 'visible') p.visible ? p.play(true) : p.pause();
	}
}, { threshold: [0, 0.5, 0.75] }) : null;

export class VideoPlayer {
	/**
	 * opts: autoplay (true | 'visible' | false), controls ('bar' | 'reel' | 'none'), fit ('cover'|'contain'),
	 * loop, poster, subtitles [{src, lang, label}], label, onEnded, onTime(t, d), onState(playing)
	 */
	constructor(item, path, opts = {}) {
		this.item = item;
		this.path = path;
		this.opts = opts;
		this.loaded = false;
		this.visible = false;
		this.wantPlay = false;
		this.el = h('div', { class: 'sp-video is-paused' + (opts.fit === 'contain' ? ' is-contain' : '') });
		this.el.__player = this;
		if (!path || content.isMissing(path)) {
			this.broken = true;
			this.el.append(missingBox(path || ''));
			return;
		}
		const v = (this.video = h('video', {
			playsinline: true, preload: 'none', 'aria-label': opts.label || 'Video', crossorigin: null,
			poster: opts.poster && !content.isMissing(opts.poster) ? content.resolve(opts.poster) : null,
		}));
		v.muted = true;
		v.loop = !!opts.loop;
		for (const t of opts.subtitles || []) {
			if (content.isMissing(t.src)) continue;
			v.append(h('track', { kind: 'subtitles', src: content.resolve(t.src), srclang: t.lang, label: t.label, default: true }));
		}
		this.el.append(v);
		this.buildControls();
		this.bind();
		players.add(this);
		if (io && opts.autoplay !== true) io.observe(this.el);
		else this.load();
		if (opts.autoplay === true) requestAnimationFrame(() => this.play(true));
		if (opts.preload) this.load();
	}

	/** Attach the source only when needed (visible, or played). */
	load() {
		if (this.loaded || !this.video) return;
		this.loaded = true;
		this.video.preload = 'metadata';
		this.video.src = content.resolve(this.path);
		this.applyMuted();
		const tracks = this.video.textTracks;
		for (let i = 0; i < tracks.length; i++) tracks[i].mode = this.captionsOn ? 'showing' : 'hidden';
	}

	get captionsOn() { return this.opts.captions !== false; }

	applyMuted() {
		if (!this.video) return;
		this.video.muted = Media.muted;
		this.el.classList.toggle('is-muted', Media.muted);
		if (this.muteBtn) {
			this.muteBtn.replaceChildren(icon(Media.muted ? 'volumeX' : 'volume'));
			this.muteBtn.setAttribute('aria-label', Media.muted ? 'Unmute' : 'Mute');
			this.muteBtn.setAttribute('aria-pressed', String(!Media.muted));
		}
	}

	buildControls() {
		const c = this.opts.controls || 'bar';
		this.bigPlay = h('button', { type: 'button', class: 'sp-v-big is-play', 'aria-label': 'Play video', onClick: (e) => { e.stopPropagation(); this.play(); } }, icon('play'));
		this.bigReplay = h('button', { type: 'button', class: 'sp-v-big is-replay', 'aria-label': 'Replay video', onClick: (e) => { e.stopPropagation(); this.replay(); } }, icon('replay'));
		this.flash = h('div', { class: 'sp-v-flash', 'aria-hidden': 'true' });
		this.el.append(this.bigPlay, this.bigReplay, this.flash);
		if (c === 'none') return;
		this.muteBtn = h('button', { type: 'button', class: 'sp-v-mute', onClick: (e) => { e.stopPropagation(); Media.setMuted(!Media.muted); } });
		if (c === 'reel') {
			this.thinBar = h('b');
			const thin = h('div', { class: 'sp-v-thin', role: 'slider', 'aria-label': 'Seek', tabindex: '0', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, h('i', null, this.thinBar));
			const seekTo = (e) => {
				const r = thin.getBoundingClientRect();
				this.seek(((e.clientX - r.left) / r.width) * (this.video.duration || 0));
			};
			thin.addEventListener('pointerdown', (e) => {
				e.stopPropagation();
				thin.setPointerCapture(e.pointerId);
				seekTo(e);
				const move = (ev) => seekTo(ev);
				thin.addEventListener('pointermove', move);
				thin.addEventListener('pointerup', () => thin.removeEventListener('pointermove', move), { once: true });
			});
			thin.addEventListener('click', (e) => e.stopPropagation());
			thin.addEventListener('keydown', (e) => {
				if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
					e.preventDefault(); e.stopPropagation();
					this.seek(this.video.currentTime + (e.key === 'ArrowRight' ? 2 : -2));
				}
			});
			this.thin = thin;
			this.el.append(thin, this.muteBtn);
			if ((this.opts.subtitles || []).length) {
				const cc = h('button', { type: 'button', class: 'sp-v-mute sp-v-cc', 'aria-label': 'Subtitles', 'aria-pressed': String(this.captionsOn), onClick: (e) => {
					e.stopPropagation();
					this.opts.captions = !this.captionsOn;
					cc.setAttribute('aria-pressed', String(this.captionsOn));
					const tracks = this.video.textTracks;
					for (let i = 0; i < tracks.length; i++) tracks[i].mode = this.captionsOn ? 'showing' : 'hidden';
				} }, icon('captions'));
				this.el.append(cc);
			}
			this.el.addEventListener('click', () => this.toggle(true));
			this.applyMuted();
			return;
		}
		// Full control bar (LinkedIn style).
		this.playBtn = h('button', { type: 'button', 'aria-label': 'Play', onClick: (e) => { e.stopPropagation(); this.toggle(); } }, icon('play'));
		this.range = h('input', { type: 'range', class: 'sp-range', min: '0', max: '1000', value: '0', step: '1', 'aria-label': 'Seek' });
		this.range.addEventListener('input', () => {
			this.load();
			this.seek((this.range.value / 1000) * (this.video.duration || 0));
		});
		this.range.addEventListener('click', (e) => e.stopPropagation());
		this.range.addEventListener('keydown', (e) => e.stopPropagation());
		this.timeEl = h('span', { class: 'sp-v-time' }, '0:00');
		const ccBtn = (this.opts.subtitles || []).length ? h('button', { type: 'button', 'aria-label': 'Subtitles', 'aria-pressed': String(this.captionsOn), onClick: (e) => {
			e.stopPropagation();
			this.opts.captions = !this.captionsOn;
			ccBtn.setAttribute('aria-pressed', String(this.captionsOn));
			const tracks = this.video.textTracks;
			for (let i = 0; i < tracks.length; i++) tracks[i].mode = this.captionsOn ? 'showing' : 'hidden';
		} }, icon('captions')) : null;
		const fsBtn = document.fullscreenEnabled ? h('button', { type: 'button', 'aria-label': 'Fullscreen', onClick: (e) => {
			e.stopPropagation();
			if (document.fullscreenElement === this.el) document.exitFullscreen();
			else this.el.requestFullscreen?.().catch(() => {});
		} }, icon('maximize')) : null;
		this.muteBtn.className = '';
		const bar = h('div', { class: 'sp-v-bar' }, this.playBtn, this.range, this.timeEl, ccBtn, this.muteBtn, fsBtn);
		bar.addEventListener('click', (e) => e.stopPropagation());
		this.el.append(bar);
		this.el.addEventListener('click', () => this.toggle(true));
		this.applyMuted();
	}

	bind() {
		const v = this.video;
		v.addEventListener('play', () => this.setState());
		v.addEventListener('pause', () => this.setState());
		v.addEventListener('ended', () => {
			this.el.classList.add('is-ended');
			this.setState();
			this.opts.onEnded?.();
		});
		v.addEventListener('timeupdate', () => this.tick());
		v.addEventListener('loadedmetadata', () => this.tick());
		v.addEventListener('error', () => {
			if (!v.error) return;
			const knownExt = /\.(mp4|webm|m4v|mov|ogv)$/i.test(this.path);
			logMissing(this.path, 'Video');
			this.destroy();
			this.el.replaceChildren(missingBox(this.path, knownExt ? 'Media file not found or format not supported' : 'Unsupported media format'));
		});
	}

	setState() {
		const playing = !!this.video && !this.video.paused && !this.video.ended;
		this.el.classList.toggle('is-paused', !playing);
		if (!this.video.ended) this.el.classList.remove('is-ended');
		if (this.playBtn) {
			this.playBtn.replaceChildren(icon(playing ? 'pause' : 'play'));
			this.playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
		}
		this.opts.onState?.(playing);
	}

	tick() {
		const v = this.video, d = v.duration || 0, t = v.currentTime || 0;
		const p = d ? t / d : 0;
		if (this.thinBar) {
			this.thinBar.style.width = p * 100 + '%';
			this.thin.setAttribute('aria-valuenow', String(Math.round(p * 100)));
		}
		if (this.range) {
			this.range.value = String(Math.round(p * 1000));
			this.range.style.setProperty('--p', p * 100 + '%');
			this.timeEl.textContent = `${formatTime(t)} / ${formatTime(d)}`;
		}
		this.opts.onTime?.(t, d);
	}

	play(auto = false) {
		if (!this.video || this.destroyed) return;
		this.load();
		Media.pauseOthers(this);
		Media.active = this;
		if (this.video.ended) this.video.currentTime = 0;
		this.applyMuted();
		const p = this.video.play();
		p?.catch((err) => {
			if (err.name === 'NotAllowedError' && !this.video.muted) {
				// Browser blocked sound without a user gesture: fall back to muted autoplay.
				Media.setMuted(true);
				this.video.play().catch(() => this.setState());
			} else if (err.name !== 'AbortError') {
				this.setState();
			}
		});
		if (!auto) this.flashIcon('play');
	}

	pause() {
		if (!this.video || this.video.paused) return;
		this.video.pause();
	}

	toggle(flash = false) {
		if (!this.video) return;
		if (this.video.paused || this.video.ended) this.play();
		else {
			this.pause();
			if (flash) this.flashIcon('pause');
		}
	}

	replay() {
		this.seek(0);
		this.play();
	}

	seek(t) {
		if (!this.video) return;
		this.load();
		const go = () => {
			const d = this.video.duration || 0;
			this.video.currentTime = Math.max(0, Math.min(d ? d - 0.05 : t, t));
			this.el.classList.remove('is-ended');
			this.tick();
		};
		if (this.video.readyState >= 1) go();
		else this.video.addEventListener('loadedmetadata', go, { once: true });
	}

	flashIcon(name) {
		this.flash.replaceChildren(icon(name));
		this.flash.classList.remove('is-on');
		void this.flash.offsetWidth;
		this.flash.classList.add('is-on');
	}

	get currentTime() { return this.video ? this.video.currentTime : 0; }
	get paused() { return !this.video || this.video.paused; }

	destroy() {
		if (this.destroyed) return;
		this.destroyed = true;
		players.delete(this);
		if (Media.active === this) Media.active = null;
		io?.unobserve(this.el);
		if (this.video) {
			this.video.pause();
			this.video.removeAttribute('src');
			this.video.load(); // releases the network connection and decoder
		}
	}
}
