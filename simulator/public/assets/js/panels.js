/** Side panels: the content library (left) and the marketing strategy panel with Hook → Content → CTA (right). */
import { h, icon, clear, formatFull, formatTime, textDir } from './dom.js';
import { image } from './media.js';
import { STATUSES, TYPE_LABEL } from './data.js';

/* ---------- content library ---------- */
export const LIBRARY_FILTERS = [
	{ id: 'all', label: 'All', test: () => true },
	{ id: 'instagram', label: 'Instagram', test: (it) => it.platform === 'instagram' },
	{ id: 'linkedin', label: 'LinkedIn', test: (it) => it.platform === 'linkedin' },
	{ id: 'reels', label: 'Reels', test: (it) => it.type === 'reel' },
	{ id: 'stories', label: 'Stories', test: (it) => it.type === 'story' },
	{ id: 'posts', label: 'Posts', test: (it) => ['post', 'text', 'image'].includes(it.type) },
	{ id: 'video', label: 'Video', test: (it) => it.isVideo },
	{ id: 'carousel', label: 'Carousel', test: (it) => it.type === 'carousel' || it.media.length > 1 },
];

export function statusChip(status) {
	return status ? h('span', { class: `sp-status is-st-${status}` }, STATUSES[status]) : null;
}

export function libraryCard(content, it, onPick) {
	const thumbPath = content.thumbOf(it);
	const thumb = h('span', { class: 'sp-thumb' });
	if (thumbPath && !content.isMissing(thumbPath)) {
		const img = image(thumbPath, { alt: '' });
		thumb.append(img);
	} else if (!thumbPath && it.text) {
		thumb.append(h('span', { class: 'sp-thumb-text', dir: textDir(it.text) }, it.text.slice(0, 90)));
	} else {
		thumb.classList.add('is-missing');
		thumb.append(icon(thumbPath ? 'alert' : 'image'));
	}
	if (it.isVideo || it.type === 'carousel' || it.media.length > 1) thumb.append(h('span', { class: 'sp-thumb-ico' }, icon(it.isVideo ? 'play' : 'copy')));
	return h('button', { type: 'button', class: 'sp-card', 'data-item-id': it.id, onClick: () => onPick(it) },
		thumb,
		h('span', { class: 'sp-card-body' },
			h('span', { class: 'sp-card-title', dir: 'auto' }, it.title),
			h('span', { class: 'sp-card-meta' },
				h('span', { class: `sp-plat-dot is-${it.platform}` }, icon(it.platform === 'instagram' ? 'instagram' : 'linkedin')),
				TYPE_LABEL[it.type],
				it.demo ? h('span', null, '· Demo') : null,
				it.status ? h('span', { class: `sp-status-dot is-st-${it.status}`, title: `Status: ${STATUSES[it.status]}` }) : null)));
}

/* ---------- strategy panel ---------- */
const FIELD_META = {
	goal: ['Content goal', 'target'],
	objective: ['Objective', 'target'],
	audience: ['Target audience', 'audience'],
	funnelStage: ['Funnel stage', 'funnel'],
	hook: ['Hook', 'zap'],
	message: ['Core message', 'messageSquare'],
	coreMessage: ['Core message', 'messageSquare'],
	cta: ['Call to action', 'megaphone'],
	channel: ['Distribution channel', 'share'],
	distribution: ['Distribution channel', 'share'],
	automation: ['Automation flow', 'bot'],
	kpi: ['Success metric', 'kpi'],
	notes: ['Notes', 'notes'],
};
const ORDER = ['goal', 'objective', 'audience', 'funnelStage', 'hook', 'message', 'coreMessage', 'cta', 'channel', 'distribution', 'automation', 'kpi', 'notes'];
const FUNNEL = [['TOFU', /top|awareness|tofu/i], ['MOFU', /middle|consideration|mofu/i], ['BOFU', /bottom|conversion|decision|bofu/i]];

function prettyKey(k) {
	return k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
function sectionKind(title) {
	const t = title.toLowerCase();
	if (t.includes('hook')) return 'hook';
	if (t.includes('cta') || t.includes('call')) return 'cta';
	if (t.includes('main') || t.includes('content') || t.includes('body')) return 'main';
	return 'other';
}

export class StrategyPanel {
	constructor(content, { onSeek, onEdit, onClose }) {
		this.content = content;
		this.onSeek = onSeek;
		this.onEdit = onEdit;
		this.el = h('aside', { class: 'sp-strategy', 'aria-label': 'Strategy panel' });
		this.head = h('div', { class: 'sp-panel-head' }, h('h2', null, 'Strategy'),
			h('button', { type: 'button', class: 'sp-iconbtn', style: { marginInlineStart: 'auto', width: '32px', height: '32px' }, 'aria-label': 'Hide strategy panel', 'data-tip': 'Hide panel', 'data-tip-pos': 'end', onClick: onClose }, icon('x')));
		this.body = h('div', { class: 'sp-strat-body' });
		this.el.append(this.head, this.body);
		this.editorOpen = false;
	}

	render(item) {
		this.item = item;
		this.segments = [];
		clear(this.body);
		if (!item) {
			this.body.append(h('p', { class: 'sp-strat-empty' }, 'Select a content item to see its strategy.'));
			return;
		}
		const camp = this.content.campaign(item.campaign);
		this.body.append(
			h('h2', { class: 'sp-strat-title', dir: 'auto' }, item.title),
			h('div', { class: 'sp-strat-chips' },
				h('span', { class: 'sp-tagchip' }, icon(item.platform === 'instagram' ? 'instagram' : 'linkedin'), `${item.platform === 'instagram' ? 'Instagram' : 'LinkedIn'} · ${TYPE_LABEL[item.type]}`),
				statusChip(item.status),
				item.demo ? h('span', { class: 'sp-tagchip sp-hide-present' }, 'Demo content') : null));

		const s = item.strategy;
		if (s && Object.keys(s).length) {
			const dl = h('dl', { class: 'sp-fields' });
			const keys = [...ORDER.filter((k) => k in s), ...Object.keys(s).filter((k) => !ORDER.includes(k) && k !== 'campaign')];
			for (const k of keys) {
				const v = s[k];
				if (v === null || v === undefined || v === '') continue;
				const [label, ico] = FIELD_META[k] || [prettyKey(k), 'info'];
				const dd = h('dd', { dir: 'auto' }, Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v));
				if (k === 'funnelStage') {
					const on = FUNNEL.findIndex(([, re]) => re.test(String(v)));
					dd.append(h('div', { class: 'sp-funnel', 'aria-hidden': 'true' }, FUNNEL.map(([t], i) => h('span', { class: i === on ? 'is-on' : '' }, t))));
				}
				dl.append(h('div', { class: `sp-field is-${k === 'hook' ? 'hook' : k === 'cta' ? 'cta' : k}` },
					h('span', { class: 'sp-field-ico' }, icon(ico)), h('div', null, h('dt', null, label), dd)));
			}
			this.body.append(h('section', { class: 'sp-section' }, h('h3', null, 'Marketing strategy'), dl));
		} else {
			this.body.append(h('section', { class: 'sp-section' }, h('h3', null, 'Marketing strategy'),
				h('p', { class: 'sp-strat-empty' }, 'No strategy notes for this item yet. Add a "strategy" object to it in the content file.')));
		}

		if (item.timeline.length) this.body.append(this.timeline(item));

		if (camp) {
			this.body.append(h('section', { class: 'sp-section' }, h('h3', null, 'Campaign'),
				h('div', { class: 'sp-campaign-box' }, h('b', null, camp.name),
					camp.nameFa ? h('div', { dir: 'rtl', style: { fontWeight: 600, textAlign: 'left' } }, camp.nameFa) : null,
					camp.description || null,
					item.campaignOrder != null ? h('div', { style: { marginTop: '6px', fontWeight: 700 } }, `Position in campaign: #${item.campaignOrder}`) : null)));
		}
		this.body.append(this.facts(item));
		this.body.append(this.editor(item));
	}

	timeline(item) {
		const d = Math.max(...item.timeline.map((s) => s.end), item.videoMeta.duration || 0);
		const bar = h('div', { class: 'sp-tl-bar', 'aria-hidden': 'true' });
		const list = h('div', { class: 'sp-tl-list' });
		this.playhead = h('b', { style: { left: '0%' } });
		item.timeline.forEach((s) => {
			const kind = sectionKind(s.title);
			const seg = h('i', { class: `is-${kind}`, style: { flex: `${s.end - s.start} 0 0` } });
			bar.append(seg);
			const btn = h('button', { type: 'button', class: `sp-tl-item is-${kind}`, disabled: !item.isVideo, 'aria-label': `${s.title}, ${formatTime(s.start)} to ${formatTime(s.end)}${item.isVideo ? ' — play from here' : ''}`,
				onClick: () => this.onSeek(s.start) },
				h('span', null, h('b', null, s.title, h('small', null, `${formatTime(s.start)}–${formatTime(s.end)}`)), s.description ? h('p', { dir: 'auto' }, s.description) : null));
			list.append(btn);
			this.segments.push({ ...s, seg, btn });
		});
		const arrow = h('div', { class: 'sp-tl-arrow', 'aria-hidden': 'true' });
		item.timeline.forEach((s, i) => arrow.append(i ? '→' : '', h('span', null, s.title)));
		this.duration = d;
		return h('section', { class: 'sp-section' },
			h('h3', null, 'Hook → Content → CTA', item.isVideo ? h('small', null, 'Click a section to jump') : null),
			arrow, bar, h('div', { class: 'sp-tl-playhead' }, this.playhead), list);
	}

	/** Called on video timeupdate: highlights the running section. */
	setTime(t) {
		if (!this.segments || !this.segments.length) return;
		for (const s of this.segments) {
			const on = t >= s.start && t < s.end;
			s.seg.classList.toggle('is-on', on);
			s.btn.classList.toggle('is-on', on);
		}
		if (this.playhead && this.duration) this.playhead.style.left = Math.min(100, (t / this.duration) * 100) + '%';
	}

	facts(item) {
		const rows = [];
		const ratio = item.videoMeta.aspectRatio || (item.aspectRatio ? ratioLabel(item.aspectRatio) : '');
		if (ratio) rows.push(['Aspect ratio', ratio]);
		if (item.videoMeta.duration) rows.push(['Duration', formatTime(item.videoMeta.duration)]);
		if (item.videoMeta.resolution) rows.push(['Resolution', item.videoMeta.resolution.replace('x', '×')]);
		if (item.media.length > 1) rows.push(['Slides', String(item.media.length)]);
		if (item.publishedLabel) rows.push(['Published', item.publishedLabel]);
		const LABELS = { likes: 'Likes', comments: 'Comments', views: 'Views', shares: 'Shares', saves: 'Saves', reactions: 'Reactions', reposts: 'Reposts', impressions: 'Impressions' };
		const metrics = Object.entries(item.metrics).map(([k, v]) => [LABELS[k] || prettyKey(k), formatFull(v)]);
		return h('section', { class: 'sp-section' },
			h('h3', null, 'Format & demo metrics'),
			h('div', { class: 'sp-facts' }, [...rows, ...metrics].map(([k, v]) => h('div', { class: 'sp-fact' }, h('span', null, k), h('b', null, v)))),
			h('p', { class: 'sp-note' }, icon('info'), 'Metrics are presentation values from the content file, not real platform data.'));
	}

	/** Lightweight preview editor: changes apply to this session only; "Copy JSON" exports the edited item. */
	editor(item) {
		const raw = item.raw;
		const details = h('details', { class: 'sp-section sp-editor sp-hide-present' });
		details.open = this.editorOpen;
		details.addEventListener('toggle', () => { this.editorOpen = details.open; });
		const edited = item.edited ? h('span', { class: 'sp-edited' }, 'Edited — not saved') : null;
		details.append(h('summary', null, icon('pencil'), 'Edit preview', edited));
		const textKey = raw.caption !== undefined || item.platform === 'instagram' ? 'caption' : 'text';
		const field = (label, path, opts = {}) => {
			const value = getPath(raw, path) ?? '';
			const input = opts.area ? h('textarea', { rows: opts.rows || 5, dir: 'auto' }) : h('input', { type: opts.type || 'text', dir: 'auto' });
			input.value = Array.isArray(value) ? value.join(' ') : value;
			input.addEventListener('change', () => {
				let v = input.value;
				if (opts.type === 'number') v = v === '' ? undefined : Number(v);
				if (opts.list) v = v.split(/\s+/).filter(Boolean);
				this.onEdit(item, path, v);
			});
			return h('label', null, label, input);
		};
		const metricsFor = item.platform === 'instagram' ? ['likes', 'comments', item.type === 'reel' ? 'views' : 'shares'] : ['reactions', 'comments', 'impressions'];
		details.append(h('div', { class: 'sp-form' },
			field('Title (library)', ['title']),
			field(textKey === 'caption' ? 'Caption' : 'Post text', [textKey], { area: true, rows: 6 }),
			field('Hashtags', ['hashtags'], { list: true }),
			h('div', { class: 'sp-form-row' }, metricsFor.map((k) => field(prettyKey(k), [k], { type: 'number' }))),
			field('Goal', ['strategy', 'goal']),
			field('Target audience', ['strategy', 'audience']),
			field('Funnel stage', ['strategy', 'funnelStage']),
			field('Hook', ['strategy', 'hook']),
			field('Core message', ['strategy', 'message'], { area: true, rows: 3 }),
			field('Call to action', ['strategy', 'cta']),
			item.type === 'story' ? field('Story CTA sticker', ['cta', 'label']) : null,
			h('div', { class: 'sp-form-actions' },
				h('button', { type: 'button', class: 'sp-btn is-primary', onClick: () => this.onEdit(item, null, 'copy') }, icon('copy'), 'Copy JSON'),
				h('button', { type: 'button', class: 'sp-btn', onClick: () => this.onEdit(item, null, 'reset') }, icon('replay'), 'Reset')),
			h('p', { class: 'sp-note' }, icon('info'), 'Changes only affect this preview and are lost on reload. Use “Copy JSON” and paste the item into its file in media/social-content/content/ to keep them.')));
		return details;
	}
}

export function getPath(obj, path) {
	return path.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
}
export function setPath(obj, path, value) {
	let o = obj;
	path.slice(0, -1).forEach((k) => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; });
	const last = path[path.length - 1];
	if (value === undefined || value === '') delete o[last];
	else o[last] = value;
}
function ratioLabel(r) {
	const known = { '1': '1:1', '0.8': '4:5', '1.7778': '16:9', '0.5625': '9:16', '1.91': '1.91:1', '0.75': '3:4', '1.3333': '4:3' };
	return known[String(Math.round(r * 10000) / 10000)] || r.toFixed(2) + ':1';
}
