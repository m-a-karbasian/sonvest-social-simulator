/**
 * Content data layer: validates and normalizes the items from media/social-content/content/*.json.
 * Only id, platform and type are required; everything else is optional and the UI copes without it.
 */

export const PLATFORMS = {
	instagram: {
		label: 'Instagram',
		icon: 'instagram',
		views: [
			{ id: 'profile', label: 'Profile', icon: 'grid', types: ['post', 'reel'] },
			{ id: 'feed', label: 'Feed', icon: 'image', types: ['post'] },
			{ id: 'reels', label: 'Reels', icon: 'reels', types: ['reel'] },
			{ id: 'stories', label: 'Stories', icon: 'clock', types: ['story'] },
		],
		defaultView: 'reels',
	},
	linkedin: {
		label: 'LinkedIn',
		icon: 'linkedin',
		views: [
			{ id: 'company', label: 'Company page', icon: 'building', types: ['text', 'image', 'video', 'carousel'] },
			{ id: 'feed', label: 'Feed', icon: 'fileText', types: ['text', 'image', 'video', 'carousel'] },
			{ id: 'video', label: 'Video', icon: 'video', types: ['video'] },
			{ id: 'carousel', label: 'Image / Carousel', icon: 'copy', types: ['image', 'carousel'] },
		],
		defaultView: 'feed',
	},
};

/** The view an item opens in when picked from the library or a grid. */
export const HOME_VIEW = {
	instagram: { post: 'feed', reel: 'reels', story: 'stories' },
	linkedin: { text: 'feed', image: 'carousel', carousel: 'carousel', video: 'video' },
};

export const TYPE_LABEL = {
	post: 'Post', reel: 'Reel', story: 'Story', text: 'Text post', image: 'Image post', video: 'Video post', carousel: 'Carousel',
};
export const TYPE_ICON = { post: 'image', reel: 'reels', story: 'clock', text: 'fileText', image: 'image', video: 'video', carousel: 'copy' };

const TYPE_ALIASES = {
	instagram: { post: 'post', feed: 'post', image: 'post', carousel: 'post', reel: 'reel', reels: 'reel', video: 'reel', story: 'story', stories: 'story' },
	linkedin: { text: 'text', post: 'text', image: 'image', images: 'image', video: 'video', carousel: 'carousel', document: 'carousel' },
};

export const STATUSES = {
	draft: 'Draft',
	ready: 'Ready',
	'published-concept': 'Published Concept',
	'needs-revision': 'Needs Revision',
};

const VIDEO_EXT = /\.(mp4|m4v|webm|mov|ogv)(\?.*)?$/i;
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|svg)(\?.*)?$/i;

export class Content {
	constructor(raw) {
		this.raw = raw;
		this.issues = [];
		this.missing = new Set(raw.missing || []);
		for (const e of raw.errors || []) this.issue('error', null, e);
		this.accounts = this.normalizeAccounts(raw.accounts || {});
		this.campaigns = this.normalizeCampaigns(raw.campaigns || []);
		this.items = this.normalizeItems(raw.items || []);
		this.byId = new Map(this.items.map((it) => [it.id, it]));
		this.addItemCampaigns();
		this.sort();
		this.report();
	}

	issue(level, id, message) {
		this.issues.push({ level, id, message });
	}

	/* ---------- media paths ---------- */

	/** Relative paths resolve against the social media folder, "@catalog/…" against the product catalog media. */
	resolve(path) {
		if (!path || typeof path !== 'string') return null;
		if (/^[a-z]:[\\/]|\\/i.test(path)) return null; // Absolute drive paths never work on another computer.
		if (/^(https?:)?\/\//i.test(path) || path.startsWith('/') || path.startsWith('data:')) return path;
		if (path.startsWith('@catalog/')) return this.raw.catalogBase + encodePath(path.slice(9));
		return this.raw.mediaBase + encodePath(path);
	}

	isMissing(path) {
		return this.missing.has(path) || this.resolve(path) === null;
	}

	kindOf(path) {
		if (VIDEO_EXT.test(path)) return 'video';
		if (IMAGE_EXT.test(path)) return 'image';
		return 'unknown';
	}

	/* ---------- normalization ---------- */

	normalizeAccounts(acc) {
		const ig = acc.instagram || {}, li = acc.linkedin || {};
		const brand = this.raw.brand || {};
		return {
			instagram: { username: 'brand', displayName: brand.name || '', followers: 0, following: 0, ...ig },
			linkedin: { name: brand.name || 'Company', followers: 0, ...li },
		};
	}

	normalizeCampaigns(list) {
		const out = [];
		for (const c of Array.isArray(list) ? list : []) {
			if (!c || (!c.id && !c.name)) continue;
			out.push({ id: String(c.id || slug(c.name)), name: c.name || c.id, nameFa: c.nameFa || '', description: c.description || '' });
		}
		return out;
	}

	addItemCampaigns() {
		for (const it of this.items) {
			if (!it.campaign) continue;
			const found = this.campaigns.find((c) => c.id === it.campaign || c.name === it.campaign);
			if (found) it.campaign = found.id;
			else this.campaigns.push({ id: it.campaign, name: it.campaign, nameFa: '', description: '' });
		}
	}

	campaign(id) {
		return this.campaigns.find((c) => c.id === id) || null;
	}

	normalizeItems(list) {
		const out = [];
		const seen = new Set();
		list.forEach((raw, index) => {
			const where = raw && raw._source ? ` (${raw._source})` : '';
			if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
				this.issue('error', null, `Item #${index + 1}${where} is not an object — skipped.`);
				return;
			}
			const id = raw.id != null ? String(raw.id).trim() : '';
			const platform = String(raw.platform || '').toLowerCase().trim();
			if (!id) return this.issue('error', null, `Item #${index + 1}${where} has no "id" — skipped.`);
			if (!PLATFORMS[platform]) return this.issue('error', id, `"platform" must be "instagram" or "linkedin" — skipped.`);
			const type = TYPE_ALIASES[platform][String(raw.type || '').toLowerCase().trim()];
			if (!type) return this.issue('error', id, `Unknown "type" "${raw.type ?? ''}" for ${platform} — skipped.`);
			if (seen.has(id)) return this.issue('error', id, `Duplicate id${where} — the second item was skipped.`);
			seen.add(id);
			try {
				out.push(this.normalizeItem(raw, { id, platform, type, index }));
			} catch (err) {
				this.issue('error', id, `Could not read this item (${err.message}) — skipped.`);
			}
		});
		return out;
	}

	normalizeItem(raw, base) {
		const it = { ...base, raw };
		it.source = raw._source || '';
		it.demo = !!raw.demo;
		it.campaign = raw.campaign ? String(raw.campaign) : '';
		it.campaignOrder = num(raw.campaignOrder);
		it.order = num(raw.order);
		const st = slug(raw.status || '');
		it.status = STATUSES[st] ? st : '';
		if (raw.status && !it.status) this.issue('warn', it.id, `Unknown status "${raw.status}". Use: ${Object.values(STATUSES).join(', ')}.`);

		it.caption = str(raw.caption);
		it.text = str(raw.text ?? raw.caption);
		it.hashtags = list(raw.hashtags).map((t) => (String(t).startsWith('#') ? String(t) : '#' + t));
		it.textDirection = ['rtl', 'ltr'].includes(raw.textDirection) ? raw.textDirection : 'auto';
		it.accountName = str(raw.accountName);
		it.profileImage = str(raw.profileImage);
		it.headline = str(raw.headline);
		it.publishedLabel = str(raw.publishedLabel);
		it.location = str(raw.location);
		it.audio = str(raw.audio);
		it.documentTitle = str(raw.documentTitle);
		it.alt = str(raw.alt);
		it.duration = num(raw.duration);
		it.cta = raw.cta ? (typeof raw.cta === 'string' ? { label: raw.cta } : { label: str(raw.cta.label), url: str(raw.cta.url) }) : null;
		it.mutedByDefault = raw.mutedByDefault !== false;

		const m = raw.metrics && typeof raw.metrics === 'object' ? { ...raw.metrics, ...pick(raw) } : pick(raw);
		it.metrics = Object.fromEntries(Object.entries(m).filter(([, v]) => Number.isFinite(v) && v >= 0));

		it.media = this.normalizeMedia(raw.media ?? raw.slides ?? null, it);
		it.poster = this.mediaPath(raw.poster, it, 'poster');
		it.thumbnail = this.mediaPath(raw.thumbnail, it, 'thumbnail');
		it.subtitles = list(raw.subtitles).map((s) => (typeof s === 'string' ? { src: s } : s)).filter((s) => s && s.src).map((s) => ({
			src: s.src, lang: s.lang || (s.src.match(/\.([a-z]{2})\.vtt$/i) || [])[1] || 'en', label: s.label || s.lang || 'Subtitles',
		}));
		for (const s of it.subtitles) this.checkPath(s.src, it, 'subtitles');

		it.videoMeta = raw.videoMeta && typeof raw.videoMeta === 'object' ? raw.videoMeta : {};
		it.aspectRatio = parseRatio(raw.aspectRatio ?? it.videoMeta.aspectRatio);
		it.strategy = raw.strategy && typeof raw.strategy === 'object' && !Array.isArray(raw.strategy) ? raw.strategy : null;
		it.timeline = list(raw.timeline).filter((s) => s && Number.isFinite(+s.start) && Number.isFinite(+s.end) && +s.end > +s.start)
			.map((s) => ({ title: str(s.title) || 'Section', start: +s.start, end: +s.end, description: str(s.description) }))
			.sort((a, b) => a.start - b.start);
		if (raw.timeline && it.timeline.length !== list(raw.timeline).length) this.issue('warn', it.id, 'Some timeline sections were ignored (each needs numeric "start" < "end").');

		it.isVideo = it.media.length > 0 && it.media[0].kind === 'video';
		if (!it.media.length && !(base.platform === 'linkedin' && base.type === 'text')) this.issue('warn', it.id, 'No media configured — a placeholder is shown.');
		if (base.platform === 'linkedin' && base.type === 'video' && it.media[0] && it.media[0].kind !== 'video') this.issue('warn', it.id, 'Type is "video" but the media is not a video file.');
		it.title = str(raw.title) || firstLine(it.text) || it.id;
		return it;
	}

	normalizeMedia(value, it) {
		const out = [];
		for (const entry of list(value)) {
			const m = typeof entry === 'string' ? { src: entry } : entry && typeof entry === 'object' ? { ...entry } : null;
			if (!m) continue;
			if (!m.src) {
				if (m.title || m.text) out.push({ kind: 'text', title: str(m.title), text: str(m.text) });
				continue;
			}
			m.kind = m.type === 'video' || m.type === 'image' ? m.type : this.kindOf(m.src);
			if (m.kind === 'unknown') this.issue('warn', it.id, `Unsupported media format: ${m.src}`);
			this.checkPath(m.src, it, 'media');
			out.push({ src: m.src, kind: m.kind, alt: str(m.alt), title: str(m.title), text: str(m.text), poster: str(m.poster) });
		}
		return out;
	}

	mediaPath(path, it, field) {
		if (!path) return '';
		this.checkPath(path, it, field);
		return String(path);
	}

	checkPath(path, it, field) {
		if (typeof path !== 'string' || !path) return;
		if (this.resolve(path) === null) this.issue('error', it.id, `${field}: absolute or invalid path "${path}". Use a path relative to media/social-content.`);
		else if (this.missing.has(path)) this.issue('warn', it.id, `${field}: file not found — ${path}`);
	}

	/** Campaign order first (campaigns in their configured order), then campaignOrder/order, then file order. */
	sort() {
		const cIndex = (id) => {
			const i = this.campaigns.findIndex((c) => c.id === id);
			return i < 0 ? 999 : i;
		};
		const ord = (it) => it.campaignOrder ?? it.order ?? 9999;
		this.items.sort((a, b) => cIndex(a.campaign) - cIndex(b.campaign) || ord(a) - ord(b) || a.index - b.index);
	}

	report() {
		if (!this.issues.length) return;
		console.groupCollapsed(`[Social Preview] ${this.issues.length} content check(s)`);
		for (const i of this.issues) (i.level === 'error' ? console.error : console.warn)(`[Social Preview]${i.id ? ' ' + i.id + ':' : ''} ${i.message}`);
		console.groupEnd();
	}

	/** Items for a platform view, optionally limited to one campaign. */
	itemsFor(platform, viewId, campaign) {
		const view = PLATFORMS[platform].views.find((v) => v.id === viewId);
		return this.items.filter((it) => it.platform === platform && view.types.includes(it.type) && (!campaign || it.campaign === campaign));
	}

	/** Account details for an item (item fields override the account file). */
	account(it) {
		const a = this.accounts[it.platform];
		return {
			...a,
			name: it.accountName || (it.platform === 'instagram' ? a.username : a.name),
			image: it.profileImage || a.profileImage || '',
			headline: it.headline || '',
		};
	}

	/** Small preview image for library cards and grids. */
	thumbOf(it) {
		if (it.thumbnail) return it.thumbnail;
		if (it.poster) return it.poster;
		const first = it.media.find((m) => m.kind === 'image');
		if (first) return first.src;
		const vid = it.media.find((m) => m.poster);
		return vid ? vid.poster : '';
	}
}

/* ---------- helpers ---------- */
const METRIC_KEYS = ['likes', 'comments', 'views', 'shares', 'saves', 'reactions', 'reposts', 'impressions'];
function pick(raw) {
	const out = {};
	for (const k of METRIC_KEYS) if (raw[k] !== undefined) out[k] = Number(raw[k]);
	return out;
}
function str(v) { return v === undefined || v === null ? '' : String(v); }
function num(v) { const n = Number(v); return v === undefined || v === null || v === '' || !Number.isFinite(n) ? null : n; }
function list(v) { return Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]; }
export function slug(s) { return String(s).toLowerCase().trim().replace(/[\s_]+/g, '-'); }
function firstLine(t) {
	const line = String(t || '').split('\n').find((l) => l.trim()) || '';
	return line.length > 70 ? line.slice(0, 68).trim() + '…' : line;
}
function encodePath(p) { return p.split('/').map(encodeURIComponent).join('/'); }
/** "4:5", "1.91:1", "16/9" or a number → width/height ratio. */
export function parseRatio(v) {
	if (typeof v === 'number' && v > 0) return v;
	const m = String(v || '').match(/^\s*([\d.]+)\s*[:/x]\s*([\d.]+)\s*$/);
	return m && +m[1] > 0 && +m[2] > 0 ? +m[1] / +m[2] : null;
}
