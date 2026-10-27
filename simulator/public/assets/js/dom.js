/** Small DOM helpers, icons and social-text formatting shared by the simulator modules. */

/** h('div', {class, attrs…, onClick, style, dataset}, ...children) */
export function h(tag, props, ...kids) {
	const el = document.createElement(tag);
	if (props) {
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === null || v === false) continue;
			if (k === 'class') el.className = v;
			else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
			else if (k === 'dataset') Object.assign(el.dataset, v);
			else if (k === 'html') el.innerHTML = v;
			else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
			else if (v === true) el.setAttribute(k, '');
			else el.setAttribute(k, v);
		}
	}
	append(el, kids);
	return el;
}

export function append(el, kids) {
	for (const kid of kids.flat(Infinity)) {
		if (kid === null || kid === undefined || kid === false) continue;
		el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
	}
	return el;
}

export function clear(el) {
	while (el.firstChild) el.firstChild.remove();
	return el;
}

/* 24×24 stroke icons (Lucide-style geometry). */
const ICONS = {
	heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
	comment: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
	send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
	bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
	more: '<circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/><circle cx="5" cy="12" r="1.2"/>',
	moreV: '<circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="19" r="1.2"/>',
	music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
	camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
	home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
	search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
	reels: '<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M2 8h20M8 2l3 6M14 2l3 6"/><path d="m10 12 5 3-5 3z"/>',
	plusSquare: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
	user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
	play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z"/>',
	pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
	volume: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>',
	volumeX: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m23 9-6 6M17 9l6 6"/>',
	replay: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
	maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
	minimize: '<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>',
	captions: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/>',
	chevronLeft: '<path d="m15 18-6-6 6-6"/>',
	chevronRight: '<path d="m9 18 6-6-6-6"/>',
	chevronDown: '<path d="m6 9 6 6 6-6"/>',
	x: '<path d="M18 6 6 18M6 6l12 12"/>',
	thumbsUp: '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
	messageSquare: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
	repost: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
	globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
	bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
	briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
	users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
	grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
	tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1"/>',
	monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
	smartphone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
	panelRight: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/>',
	panelLeft: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
	presentation: '<path d="M2 3h20M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3M7 21l5-5 5 5"/>',
	copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/>',
	image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
	video: '<path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
	fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8M10 9H8"/>',
	alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
	pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
	keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
	target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
	funnel: '<path d="M22 3H2l8 9.46V19l4 2v-8.54z"/>',
	zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
	megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
	share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
	bot: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4M8 16h.01M16 16h.01"/>',
	flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
	link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
	eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
	chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
	plus: '<path d="M12 5v14M5 12h14"/>',
	info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
	clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
	check: '<path d="M20 6 9 17l-5-5"/>',
	library: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
	audience: '<circle cx="12" cy="8" r="4"/><path d="M6 21v-1a6 6 0 0 1 12 0v1"/>',
	arrowUpRight: '<path d="M7 7h10v10M7 17 17 7"/>',
	building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
	instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r=".6"/>',
	linkedin: '<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>',
	kpi: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
	notes: '<path d="M8 2v4M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M8 11h8M8 15h5"/>',
	lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};
const FILLED = new Set(['play', 'pause']);

export function icon(name, extraClass = '') {
	const tpl = document.createElement('template');
	const cls = 'sp-ico' + (FILLED.has(name) ? ' is-fill' : '') + (extraClass ? ' ' + extraClass : '');
	tpl.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
	return tpl.content.firstChild;
}

/** Instagram-style blue verification badge. */
export function verifiedBadge() {
	const tpl = document.createElement('template');
	tpl.innerHTML = '<svg class="ig-verified" viewBox="0 0 40 40" aria-label="Verified" role="img"><path fill="#0095F6" d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z"/></svg>';
	return tpl.content.firstChild;
}

/** LinkedIn-style reaction bubbles (like, celebrate, insightful). */
export function reactionIcons(n = 3) {
	const svg = [
		'<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" fill="#378FE9"/><path fill="#fff" d="M5 7h1.4v4.6H5zM7 11.6V7.2l1.6-2.4c.3-.4.9-.2.9.3V7h1.8c.5 0 .9.5.8 1l-.6 2.8c-.1.5-.5.8-1 .8z"/></svg>',
		'<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" fill="#6DAE4F"/><path fill="#fff" d="M4.5 11.5 6.8 5l4.2 4.2zM9 4.2l.8-1 .5.6-.8 1zM11 5.6l1.2-.4.2.7-1.2.4zM10.4 3.8l.3-.9.6.2-.3.9z"/></svg>',
		'<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" fill="#F5BB5C"/><path fill="#fff" d="M8 3.4a3.1 3.1 0 0 0-1.8 5.6c.3.2.5.6.5 1v.5h2.6V10c0-.4.2-.8.5-1A3.1 3.1 0 0 0 8 3.4zM6.8 11.4h2.4v.6a.8.8 0 0 1-.8.8h-.8a.8.8 0 0 1-.8-.8z"/></svg>',
	];
	const wrap = h('span', { class: 'li-react-icons', 'aria-hidden': 'true' });
	wrap.innerHTML = svg.slice(0, n).join('');
	return wrap;
}

/** Phone status bar glyphs. */
export function statusBar() {
	return h('div', { class: 'sp-statusbar', 'aria-hidden': 'true' },
		h('span', null, '9:41'),
		h('span', { class: 'sp-sb-icons', html:
			'<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>' +
			'<svg viewBox="0 0 16 12"><path d="M8 2.4c2.2 0 4.2.8 5.7 2.2l1.1-1.2A9.9 9.9 0 0 0 8 .7 9.9 9.9 0 0 0 1.2 3.4l1.1 1.2A8.2 8.2 0 0 1 8 2.4Zm0 3.4c1.3 0 2.5.5 3.4 1.3l1.1-1.2A6.6 6.6 0 0 0 8 4.1a6.6 6.6 0 0 0-4.5 1.8l1.1 1.2c.9-.8 2.1-1.3 3.4-1.3Zm0 3.3c.5 0 .9.2 1.2.5L8 11 6.8 9.6c.3-.3.7-.5 1.2-.5Z"/></svg>' +
			'<svg viewBox="0 0 27 12"><rect x=".5" y=".5" width="23" height="11" rx="3" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="20" height="8" rx="1.8"/><path d="M25 4v4a2 2 0 0 0 0-4Z" opacity=".45"/></svg>' }));
}

/* ---------- numbers and time ---------- */
const nf = new Intl.NumberFormat('en-US');
export const formatFull = (n) => nf.format(n);
/** Instagram-style counts: 1,342 / 24.8K / 1.2M */
export function formatCompact(n) {
	if (n < 10000) return nf.format(n);
	if (n < 1e6) return (Math.round(n / 100) / 10).toString().replace(/\.0$/, '') + 'K';
	return (Math.round(n / 1e5) / 10).toString().replace(/\.0$/, '') + 'M';
}
export function formatTime(sec) {
	if (!Number.isFinite(sec) || sec < 0) sec = 0;
	const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
	return `${m}:${String(s).padStart(2, '0')}`;
}

/* ---------- text direction and rich text ---------- */
const RTL_CHARS = /[֐-ࣿיִ-﷿ﹰ-﻿]/g;
const LTR_CHARS = /[A-Za-zÀ-ɏ]/g;
/** 'rtl' when Persian/Arabic letters outnumber Latin letters (hashtags and URLs excluded). */
export function textDir(str) {
	const s = String(str || '').replace(/https?:\/\/\S+|[#@][^\s#@]+/g, '');
	const rtl = (s.match(RTL_CHARS) || []).length;
	const ltr = (s.match(LTR_CHARS) || []).length;
	return rtl > ltr ? 'rtl' : 'ltr';
}

const TOKEN = /(https?:\/\/[^\s<]+|www\.[^\s<]+)|(#[\p{L}\p{N}\p{M}_‌]+)|(@[\p{L}\p{N}._]+)/gu;
function inline(line) {
	const frag = document.createDocumentFragment();
	let last = 0;
	for (const m of line.matchAll(TOKEN)) {
		if (m.index > last) frag.append(line.slice(last, m.index));
		if (m[1]) {
			let url = m[1], tail = '';
			const trail = url.match(/[.,;:!?)\]»"']+$/);
			if (trail) { tail = trail[0]; url = url.slice(0, -tail.length); }
			frag.append(h('a', { href: url.startsWith('www.') ? 'https://' + url : url, target: '_blank', rel: 'noopener noreferrer' }, url), tail);
		} else if (m[2]) frag.append(h('span', { class: 'sp-tag' }, m[2]));
		else frag.append(h('span', { class: 'sp-mention' }, m[3]));
		last = m.index + m[0].length;
	}
	if (last < line.length) frag.append(line.slice(last));
	return frag;
}

/**
 * Social text as one block per line: hashtags, mentions and links are highlighted; each line takes its own
 * direction (dir="auto") so mixed Persian/English posts read naturally. dir: 'auto' | 'rtl' | 'ltr'.
 */
export function richText(text, { dir = 'auto', hashtags = [], prefix = null } = {}) {
	const body = String(text || '');
	const tags = hashtags.filter((t) => !body.includes(t));
	const full = tags.length ? body + (body ? '\n\n' : '') + tags.join(' ') : body;
	const blockDir = dir === 'auto' ? textDir(full) : dir;
	const root = h('div', { class: 'sp-rt', dir: blockDir });
	full.split('\n').forEach((line, i) => {
		const row = h('div', { dir: dir === 'auto' ? 'auto' : dir });
		if (i === 0 && prefix) row.append(prefix);
		row.append(inline(line));
		root.append(row);
	});
	return root;
}

/** Clamp a block to `lines` lines with a "more" control; returns the wrapper. */
export function clampBlock(block, { lines = 3, label = '…see more', btnClass = 'sp-more', lineHeight = 20, onToggle } = {}) {
	const wrap = h('div', { class: 'sp-clamp' }, block);
	const btn = h('button', { type: 'button', class: btnClass }, label);
	const max = lines * lineHeight;
	wrap.style.maxHeight = max + 'px';
	wrap.classList.add('is-collapsed');
	btn.addEventListener('click', (e) => {
		e.stopPropagation();
		wrap.style.maxHeight = '';
		wrap.classList.remove('is-collapsed');
		btn.remove();
		onToggle?.(true);
	});
	const outer = h('div', null, wrap, btn);
	// Only show the control when the text really overflows.
	requestAnimationFrame(() => {
		if (wrap.scrollHeight <= max + 2) {
			wrap.style.maxHeight = '';
			wrap.classList.remove('is-collapsed');
			btn.remove();
		}
	});
	return outer;
}
