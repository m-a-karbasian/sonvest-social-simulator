/**
 * Social Content Preview — app shell: platform/view switching, content library, presentation mode,
 * keyboard shortcuts and the strategy panel. Content comes from the JSON printed into the page (#sp-data).
 */
import { h, icon, clear, formatTime } from './dom.js';
import { Content, PLATFORMS, HOME_VIEW, TYPE_LABEL, STATUSES } from './data.js';
import { Media, useContent } from './media.js';
import { igFeed, igReel, igStories, igProfile } from './instagram.js';
import { liDesktop, liMobile } from './linkedin.js';
import { StrategyPanel, LIBRARY_FILTERS, libraryCard, statusChip, setPath } from './panels.js';

const root = document.getElementById('social-preview');
let raw;
try {
	raw = JSON.parse(document.getElementById('sp-data').textContent);
} catch (err) {
	console.error('[Social Preview] Could not read the page data', err);
	raw = { items: [], errors: ['The page data could not be read.'] };
}
const content = new Content(raw);
useContent(content);

/* ---------- preferences (per browser; optional) ---------- */
const prefs = (() => {
	try { return JSON.parse(localStorage.getItem('sp-prefs') || '{}'); } catch { return {}; }
})();
function savePrefs() {
	try {
		localStorage.setItem('sp-prefs', JSON.stringify({ device: state.device, strategy: state.strategy, library: state.library, libFilter: state.libFilter }));
	} catch { /* storage unavailable: preferences just are not remembered */ }
}

const state = {
	platform: 'instagram',
	view: PLATFORMS.instagram.defaultView,
	index: 0,
	campaign: '',
	device: prefs.device === 'mobile' ? 'mobile' : 'desktop', // LinkedIn only; Instagram is always mobile
	strategy: prefs.strategy !== false,
	library: prefs.library !== false,
	libFilter: LIBRARY_FILTERS.some((f) => f.id === prefs.libFilter) ? prefs.libFilter : 'all',
	present: false,
};
let list = [];
let current = null;
let stories = null;
let stagePlayer = null;
let fsByPresent = false;

/* ---------- shell ---------- */
const brand = raw.brand || {};
const live = h('div', { class: 'sp-sr', 'aria-live': 'polite' });
const toastEl = h('div', { class: 'sp-toast', role: 'status' });
function toast(msg) {
	toastEl.textContent = msg;
	toastEl.classList.add('is-on');
	clearTimeout(toast.t);
	toast.t = setTimeout(() => toastEl.classList.remove('is-on'), 1800);
}

const platformBtns = {};
const platformSeg = h('div', { class: 'sp-seg is-lg', role: 'group', 'aria-label': 'Platform' },
	Object.entries(PLATFORMS).map(([id, p]) => (platformBtns[id] = h('button', { type: 'button', class: `sp-plat-${id === 'instagram' ? 'ig' : 'li'}`, 'aria-pressed': 'false', onClick: () => setPlatform(id) }, icon(p.icon), p.label))));

const campaignSelect = h('select', { class: 'sp-select', 'aria-label': 'Campaign', onChange: (e) => { state.campaign = e.target.value; state.index = 0; renderLibrary(); renderStage(); } },
	h('option', { value: '' }, 'All campaigns'),
	content.campaigns.map((c) => h('option', { value: c.id }, c.name)));

const deviceBtns = {
	mobile: h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Mobile', onClick: () => setDevice('mobile') }, icon('smartphone'), h('span', { class: 'sp-lbl' }, 'Mobile')),
	desktop: h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Desktop', onClick: () => setDevice('desktop') }, icon('monitor'), h('span', { class: 'sp-lbl' }, 'Desktop')),
};
const deviceSeg = h('div', { class: 'sp-seg', role: 'group', 'aria-label': 'Device preview' }, deviceBtns.mobile, deviceBtns.desktop);
const deviceWrap = h('span', { 'data-tip': 'Instagram previews are mobile-first' }, deviceSeg);

const toolBtn = (ico, label, onClick, tip = label) => h('button', { type: 'button', class: 'sp-iconbtn', 'aria-label': label, 'data-tip': tip, onClick }, icon(ico));
const libraryBtn = toolBtn('panelLeft', 'Content library', () => toggleLibrary());
const strategyBtn = toolBtn('panelRight', 'Strategy panel', () => setStrategy(!state.strategy), 'Show / hide strategy');
const muteBtn = toolBtn('volumeX', 'Unmute all', () => setMutedAll(!Media.muted), 'Mute all / unmute (M)');
const presentBtn = toolBtn('presentation', 'Presentation mode', () => setPresent(true, true), 'Presentation mode (F)');
const fsBtn = toolBtn('maximize', 'Fullscreen', () => toggleFullscreen(), 'Fullscreen');
fsBtn.setAttribute('data-tip-pos', 'end');
const helpBtn = toolBtn('keyboard', 'Keyboard shortcuts', () => helpDialog.showModal(), 'Shortcuts (?)');
helpBtn.setAttribute('data-tip-pos', 'end');
if (!document.fullscreenEnabled) fsBtn.hidden = true;

const topbar = h('header', { class: 'sp-topbar' },
	h('div', { class: 'sp-title' },
		brand.icon ? h('img', { src: brand.icon, alt: '', width: '34', height: '34' }) : null,
		h('div', null, h('h1', null, 'Social Content Preview'), h('small', null, `${brand.name || ''} · Instagram & LinkedIn simulator`)),
		h('span', { class: 'sp-badge-sim', title: 'Local preview. Nothing is published; metrics are demo values.' }, 'Simulation')),
	platformSeg,
	h('div', { class: 'sp-tools' },
		content.campaigns.length > 1 ? campaignSelect : null,
		deviceWrap,
		h('span', { class: 'sp-divider' }),
		libraryBtn, strategyBtn, muteBtn, presentBtn, fsBtn, helpBtn));

const viewSeg = h('div', { class: 'sp-seg', role: 'tablist', 'aria-label': 'Content type' });
const subbar = h('div', { class: 'sp-subbar' }, viewSeg,
	h('div', { class: 'sp-subbar-end' }, h('span', { class: 'sp-kbd-hint', 'aria-hidden': 'true' },
		h('kbd', null, '←'), h('kbd', null, '→'), 'navigate', h('kbd', null, 'Space'), 'play', h('kbd', null, 'M'), 'mute', h('kbd', null, 'F'), 'present')));

/* Library */
const chipRow = h('div', { class: 'sp-chips', role: 'group', 'aria-label': 'Filter content' });
const libList = h('div', { class: 'sp-lib-list' });
const libCount = h('span', { class: 'sp-count' });
const checks = buildChecks();
const library = h('aside', { class: 'sp-library', 'aria-label': 'Content library' },
	h('div', { class: 'sp-panel-head' }, h('h2', null, 'Content library'), libCount,
		h('button', { type: 'button', class: 'sp-iconbtn sp-only-narrow', style: { width: '32px', height: '32px' }, 'aria-label': 'Close library', onClick: () => toggleLibrary(false) }, icon('x'))),
	chipRow, libList, checks);

/* Presentation dock controls (the dock itself is built in buildDock) */
const dockPlatform = {};
const dockViews = h('div', { class: 'sp-seg', role: 'group', 'aria-label': 'Content type' });
const dockPrev = h('button', { type: 'button', class: 'sp-iconbtn', 'aria-label': 'Previous', 'data-tip': 'Previous (←)', 'data-tip-pos': 'top', onClick: () => step(-1) }, icon('chevronLeft'));
const dockNext = h('button', { type: 'button', class: 'sp-iconbtn', 'aria-label': 'Next', 'data-tip': 'Next (→)', 'data-tip-pos': 'top', onClick: () => step(1) }, icon('chevronRight'));
const dockMute = h('button', { type: 'button', class: 'sp-iconbtn', 'aria-label': 'Unmute all', 'data-tip': 'Sound (M)', 'data-tip-pos': 'top', onClick: () => setMutedAll(!Media.muted) }, icon('volumeX'));
const dockStrategy = h('button', { type: 'button', class: 'sp-iconbtn', 'aria-label': 'Strategy panel', 'data-tip': 'Strategy', 'data-tip-pos': 'top', onClick: () => setStrategy(!state.strategy) }, icon('panelRight'));

/* Stage */
const whereEl = h('div', { class: 'sp-where' });
const statusSlot = h('span', { class: 'sp-hide-present' });
const demoChip = h('span', { class: 'sp-demo-chip', title: 'Placeholder content generated for this preview' }, icon('info'), 'Demo content');
const counter = h('span', { class: 'sp-counter', 'aria-label': 'Position' });
const prevBtn = h('button', { type: 'button', class: 'sp-navbtn', 'aria-label': 'Previous content (←)', onClick: () => step(-1) }, icon('chevronLeft'));
const nextBtn = h('button', { type: 'button', class: 'sp-navbtn', 'aria-label': 'Next content (→)', onClick: () => step(1) }, icon('chevronRight'));
const slot = h('div', { class: 'sp-device-slot' });
const dock = buildDock();
const stage = h('section', { class: 'sp-stage', 'aria-label': 'Preview' },
	h('span', { class: 'sp-present-badge sp-badge-sim' }, 'Simulation'),
	h('div', { class: 'sp-stage-meta' }, whereEl, h('div', { class: 'sp-meta-end' }, statusSlot, demoChip, counter)),
	h('div', { class: 'sp-device-area' }, prevBtn, slot, nextBtn),
	dock);

/* Strategy */
const strategy = new StrategyPanel(content, {
	onSeek: (t) => {
		if (!stagePlayer) return;
		stagePlayer.seek(t);
		stagePlayer.play();
	},
	onEdit: editItem,
	onClose: () => setStrategy(false),
});

const helpDialog = h('dialog', { class: 'sp-dialog', 'aria-labelledby': 'sp-help-title' },
	h('div', { class: 'sp-dialog-head' }, h('h2', { id: 'sp-help-title' }, 'Keyboard shortcuts'),
		h('button', { type: 'button', class: 'sp-iconbtn', 'aria-label': 'Close', onClick: () => helpDialog.close() }, icon('x'))),
	h('dl', null,
		[['←  →', 'Previous / next content (or story)'], ['Space', 'Play / pause the video (pause a story)'], ['M', 'Mute / unmute all videos'],
			['F', 'Presentation mode + fullscreen'], ['Esc', 'Leave fullscreen / presentation mode'], ['?', 'This list']]
			.map(([k, d]) => [h('dt', null, k.split('  ').map((x) => h('kbd', null, x))), h('dd', null, d)])));

const scrim = h('div', { class: 'sp-scrim', hidden: true, onClick: () => toggleLibrary(false) });

clear(root);
root.removeAttribute('aria-busy');
root.append(topbar, subbar, h('div', { class: 'sp-main' }, library, stage, strategy.el), scrim, live, toastEl, helpDialog);
root.classList.toggle('is-debug', !!raw.debug);

/* ---------- fitting the phone to the stage ---------- */
function fit() {
	const f = slot.querySelector('.sp-phone-fit');
	if (f && f.__fitTo) f.__fitTo(slot.clientWidth, slot.clientHeight);
}
new ResizeObserver(fit).observe(slot);

/* ---------- state changes ---------- */
function setPlatform(p) {
	if (state.platform === p) return;
	state.platform = p;
	state.view = PLATFORMS[p].defaultView;
	state.index = 0;
	renderStage();
}

function setView(v) {
	if (state.view === v) return;
	state.view = v;
	state.index = 0;
	renderStage();
}

function setDevice(d) {
	if (state.platform === 'instagram') return;
	state.device = d;
	savePrefs();
	renderStage();
}

function setStrategy(on) {
	state.strategy = on;
	root.classList.toggle('no-strategy', !on);
	strategyBtn.setAttribute('aria-pressed', String(on));
	dockStrategy.setAttribute('aria-pressed', String(on));
	savePrefs();
	setTimeout(fit, 340);
}

function isNarrow() { return matchMedia('(max-width: 1100px)').matches; }
function toggleLibrary(force) {
	if (isNarrow()) {
		const open = force ?? !root.classList.contains('is-lib-open');
		root.classList.toggle('is-lib-open', open);
		scrim.hidden = !open;
		libraryBtn.setAttribute('aria-pressed', String(open));
		if (open) library.querySelector('button')?.focus();
		return;
	}
	state.library = force ?? !state.library;
	root.classList.toggle('no-library', !state.library);
	libraryBtn.setAttribute('aria-pressed', String(state.library));
	savePrefs();
	setTimeout(fit, 340);
}

function setMutedAll(m) {
	Media.setMuted(m);
	toast(m ? 'All videos muted' : 'Sound on');
}
Media.onMute((m) => {
	for (const b of [muteBtn, dockMute]) {
		b.replaceChildren(icon(m ? 'volumeX' : 'volume'));
		b.setAttribute('aria-label', m ? 'Unmute all' : 'Mute all');
		b.setAttribute('aria-pressed', String(!m));
	}
});

/** Open an item in its natural view (or a given one). Without an item: just switch the view. */
function open(item, view) {
	if (!item) {
		if (view) { state.view = view; state.index = 0; renderStage(); }
		return;
	}
	state.platform = item.platform;
	state.view = view || HOME_VIEW[item.platform][item.type];
	if (state.campaign && item.campaign !== state.campaign) {
		state.campaign = '';
		campaignSelect.value = '';
		renderLibrary();
	}
	const l = content.itemsFor(state.platform, state.view, state.campaign);
	state.index = Math.max(0, l.indexOf(item));
	renderStage();
}

function step(d) {
	if (stories) return d > 0 ? stories.next() : stories.prev();
	const n = state.index + d;
	if (n < 0 || n >= list.length) return;
	state.index = n;
	renderStage(d > 0 ? 'next' : 'prev');
}

/* ---------- rendering ---------- */
function renderChrome() {
	for (const [id, b] of Object.entries(platformBtns)) b.setAttribute('aria-pressed', String(id === state.platform));
	for (const [id, b] of Object.entries(dockPlatform)) b.setAttribute('aria-pressed', String(id === state.platform));
	clear(viewSeg);
	clear(dockViews);
	for (const v of PLATFORMS[state.platform].views) {
		const n = content.itemsFor(state.platform, v.id, state.campaign).length;
		viewSeg.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(v.id === state.view), onClick: () => setView(v.id) }, icon(v.icon), v.label, h('span', { class: 'sp-sr' }, ` (${n})`)));
		dockViews.append(h('button', { type: 'button', 'aria-pressed': String(v.id === state.view), 'aria-label': v.label, 'data-tip': v.label, 'data-tip-pos': 'top', onClick: () => setView(v.id) }, icon(v.icon)));
	}
	const ig = state.platform === 'instagram';
	deviceBtns.mobile.disabled = deviceBtns.desktop.disabled = ig;
	deviceBtns.mobile.setAttribute('aria-pressed', String(ig || state.device === 'mobile'));
	deviceBtns.desktop.setAttribute('aria-pressed', String(!ig && state.device === 'desktop'));
	if (ig) deviceWrap.setAttribute('data-tip', 'Instagram previews are mobile-first');
	else deviceWrap.removeAttribute('data-tip');
}

function renderStage(direction) {
	// Release the previous preview: pause and unload videos, stop story timers.
	stories?.destroy();
	stories = null;
	stagePlayer = null;
	Media.release(slot);
	clear(slot);
	renderChrome();

	list = content.itemsFor(state.platform, state.view, state.campaign);
	state.index = Math.max(0, Math.min(state.index, list.length - 1));
	current = list[state.index] || null;
	if (current && current.raw.mutedByDefault === false && Media.muted) Media.setMuted(false);

	const ctx = {
		content,
		open,
		onIndex: (i) => { state.index = i; current = list[i]; afterChange(); },
		onPlayer: (p, it) => { if (!it || it === current) stagePlayer = p; },
		onTime: (t, d, it) => { if (!it || it === current) strategy.setTime(t); },
		close: () => open(null, 'profile'),
	};

	let view;
	if (!current) {
		view = emptyState();
	} else if (state.platform === 'instagram') {
		const storyItems = content.itemsFor('instagram', 'stories', state.campaign);
		if (state.view === 'reels') view = igReel(ctx, current);
		else if (state.view === 'stories') { stories = igStories(ctx, list, state.index); view = stories.el; }
		else if (state.view === 'profile') view = igProfile(ctx, list, current, storyItems);
		else view = igFeed(ctx, current, { stories: storyItems });
	} else {
		view = state.device === 'mobile' ? liMobile(ctx, list, current, state.view) : liDesktop(ctx, list, current, state.view);
	}
	view.classList.add('sp-enter');
	if (direction) view.classList.add(`sp-enter-${direction}`);
	slot.append(view);
	fit();
	if (state.view === 'company' || state.view === 'profile') scrollCurrentIntoView();
	afterChange();
}

function afterChange() {
	const p = PLATFORMS[state.platform];
	const v = p.views.find((x) => x.id === state.view);
	const camp = content.campaign(state.campaign || current?.campaign);
	clear(whereEl).append(h('span', { class: `sp-plat-dot is-${state.platform}` }, icon(p.icon)),
		h('span', null, h('strong', null, p.label), ` · ${v.label}`, camp ? ` · ${camp.name}` : ''));
	clear(statusSlot).append(current?.status ? statusChip(current.status) : '');
	demoChip.hidden = !current?.demo;
	counter.textContent = list.length ? `${state.index + 1} / ${list.length}` : '0 / 0';
	counter.hidden = !list.length;
	prevBtn.disabled = dockPrev.disabled = !stories && state.index <= 0;
	nextBtn.disabled = dockNext.disabled = !stories && state.index >= list.length - 1;
	strategy.render(current);
	for (const card of libList.querySelectorAll('.sp-card')) {
		const on = current && card.dataset.itemId === current.id;
		card.setAttribute('aria-current', on ? 'true' : 'false');
		if (on && !state.present) card.scrollIntoView({ block: 'nearest' });
	}
	for (const el of slot.querySelectorAll('[data-item-id]')) {
		const on = current && el.dataset.itemId === current.id;
		el.classList.toggle('is-current', on);
	}
	if (current) {
		live.textContent = `${p.label} ${v.label}: ${current.title}, ${state.index + 1} of ${list.length}`;
		history.replaceState(null, '', `#${state.platform}/${state.view}/${encodeURIComponent(current.id)}`);
	} else {
		history.replaceState(null, '', `#${state.platform}/${state.view}`);
	}
}

/** Company page / profile grid: bring the selected post into view inside the simulated screen. */
function scrollCurrentIntoView() {
	requestAnimationFrame(() => {
		const el = slot.querySelector(`[data-item-id="${CSS.escape(current.id)}"], .ig-grid [aria-current="true"]`);
		const scroller = el?.closest('.sp-browser-body, .sp-app-body');
		if (!el || !scroller || state.index === 0) return;
		const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
		scroller.scrollTo({ top: Math.max(0, top - 70), behavior: 'smooth' });
	});
}

function emptyState() {
	const v = PLATFORMS[state.platform].views.find((x) => x.id === state.view);
	const camp = content.campaign(state.campaign);
	return h('div', { class: 'sp-empty' }, icon('library'),
		h('strong', null, `No ${v.label.toLowerCase()} content${camp ? ` in “${camp.name}”` : ''} yet`),
		h('p', null, 'Add an item to ', h('code', null, `media/social-content/content/${state.platform}.json`), ' and its media file to the matching folder.'));
}

/* ---------- library ---------- */
function renderLibrary() {
	clear(chipRow);
	for (const f of LIBRARY_FILTERS) {
		chipRow.append(h('button', { type: 'button', class: 'sp-chip', 'aria-pressed': String(state.libFilter === f.id), onClick: () => {
			state.libFilter = f.id;
			savePrefs();
			renderLibrary();
		} }, f.label));
	}
	const test = LIBRARY_FILTERS.find((f) => f.id === state.libFilter).test;
	const items = content.items.filter((it) => test(it) && (!state.campaign || it.campaign === state.campaign));
	libCount.textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
	clear(libList);
	let group = null;
	for (const it of items) {
		if (it.campaign !== group) {
			group = it.campaign;
			const camp = content.campaign(group);
			libList.append(h('div', { class: 'sp-lib-group' }, icon('flag'), camp ? camp.name : 'No campaign'));
		}
		libList.append(libraryCard(content, it, (picked) => {
			open(picked);
			if (isNarrow()) toggleLibrary(false);
		}));
	}
	if (!items.length) libList.append(h('p', { class: 'sp-empty' }, 'No content matches this filter.'));
	if (current) {
		const card = libList.querySelector(`[data-item-id="${CSS.escape(current.id)}"]`);
		card?.setAttribute('aria-current', 'true');
	}
}

function buildChecks() {
	const issues = content.issues;
	const box = h('details', { class: 'sp-checks sp-hide-present' + (issues.length ? ' has-issues' : '') });
	box.append(h('summary', null, icon(issues.length ? 'alert' : 'check'), issues.length ? `${issues.length} content check${issues.length === 1 ? '' : 's'}` : 'Content checks passed'));
	if (issues.length) {
		box.append(h('ul', null, issues.map((i) => h('li', null, i.id ? h('code', null, i.id) : null, i.id ? ' ' : null, i.message))));
	}
	return box;
}

/* ---------- presentation mode & fullscreen ---------- */
function buildDock() {
	const plat = h('div', { class: 'sp-seg', role: 'group', 'aria-label': 'Platform' },
		Object.entries(PLATFORMS).map(([id, p]) => (dockPlatform[id] = h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': p.label, 'data-tip': p.label, 'data-tip-pos': 'top', onClick: () => setPlatform(id) }, icon(p.icon)))));
	return h('div', { class: 'sp-dock', role: 'toolbar', 'aria-label': 'Presentation controls' },
		dockPrev, plat, dockViews, dockNext, h('span', { class: 'sp-divider' }), dockStrategy, dockMute,
		h('button', { type: 'button', class: 'sp-iconbtn', 'aria-label': 'Exit presentation mode', 'data-tip': 'Exit (Esc)', 'data-tip-pos': 'top', onClick: () => setPresent(false) }, icon('minimize')));
}

let dockTimer = 0;
function showDock() {
	if (!state.present) return;
	root.classList.add('is-dock-visible');
	clearTimeout(dockTimer);
	dockTimer = setTimeout(() => root.classList.remove('is-dock-visible'), 2600);
}
document.addEventListener('pointermove', showDock, { passive: true });

function setPresent(on, withFullscreen = false) {
	state.present = on;
	root.classList.toggle('is-present', on);
	presentBtn.setAttribute('aria-pressed', String(on));
	if (on) {
		if (isNarrow()) toggleLibrary(false);
		showDock();
		if (withFullscreen && document.fullscreenEnabled && !document.fullscreenElement) {
			fsByPresent = true;
			document.documentElement.requestFullscreen().catch(() => { fsByPresent = false; });
		}
		toast('Presentation mode — Esc to exit');
	} else if (fsByPresent && document.fullscreenElement) {
		fsByPresent = false;
		document.exitFullscreen().catch(() => {});
	}
	setTimeout(fit, 50);
	setTimeout(fit, 360);
}

function toggleFullscreen() {
	if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
	else document.documentElement.requestFullscreen().catch(() => toast('Fullscreen is not available here'));
}
document.addEventListener('fullscreenchange', () => {
	const fs = document.fullscreenElement === document.documentElement;
	fsBtn.replaceChildren(icon(fs ? 'minimize' : 'maximize'));
	fsBtn.setAttribute('aria-label', fs ? 'Exit fullscreen' : 'Fullscreen');
	if (!document.fullscreenElement && fsByPresent) {
		fsByPresent = false;
		if (state.present) setPresent(false);
	}
	setTimeout(fit, 60);
});

/* ---------- keyboard ---------- */
document.addEventListener('keydown', (e) => {
	if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
	const t = e.target;
	if (t.closest && t.closest('input, textarea, select, [contenteditable="true"], dialog')) return;
	switch (e.key) {
		case 'ArrowLeft':
		case 'ArrowRight':
			if (t.closest('.sp-v-thin')) return;
			e.preventDefault();
			step(e.key === 'ArrowRight' ? 1 : -1);
			showDock();
			break;
		case ' ':
			e.preventDefault();
			if (stories) stories.togglePause();
			else if (stagePlayer) stagePlayer.toggle(true);
			else if (Media.active) Media.active.toggle(true);
			break;
		case 'm':
		case 'M':
			setMutedAll(!Media.muted);
			break;
		case 'f':
		case 'F':
			if (state.present) setPresent(false);
			else setPresent(true, true);
			break;
		case 'Escape':
			if (root.classList.contains('is-lib-open')) toggleLibrary(false);
			else if (state.present && !document.fullscreenElement) setPresent(false);
			break;
		case '?':
			helpDialog.showModal();
			break;
		default:
	}
});

/* ---------- preview editor ---------- */
function editItem(item, path, value) {
	const rawItem = item.raw;
	if (value === 'copy' && !path) {
		const { _source, ...clean } = rawItem;
		const json = JSON.stringify(clean, null, 2);
		(navigator.clipboard?.writeText(json) || Promise.reject()).then(
			() => toast(`Copied — paste into content/${_source || item.platform + '.json'}`),
			() => { console.log(json); toast('Copy failed — the JSON was written to the console'); });
		return;
	}
	if (value === 'reset' && !path) {
		if (!item.original) return;
		replaceItem(item, structuredClone(item.original), null);
		toast('Preview edits reset');
		return;
	}
	const original = item.original || structuredClone(rawItem);
	const next = structuredClone(rawItem);
	setPath(next, path, value);
	replaceItem(item, next, original);
}

function replaceItem(item, rawNext, original) {
	const fresh = content.normalizeItem(rawNext, { id: item.id, platform: item.platform, type: item.type, index: item.index });
	fresh.original = original;
	fresh.edited = !!original;
	const i = content.items.indexOf(item);
	content.items[i] = fresh;
	content.byId.set(fresh.id, fresh);
	renderLibrary();
	renderStage();
}

/* ---------- boot ---------- */
function applyHash() {
	const [p, v, id] = decodeURIComponent(location.hash.slice(1)).split('/');
	if (!PLATFORMS[p]) return false;
	const item = id ? content.byId.get(id) : null;
	if (item && item.platform === p) {
		state.platform = p;
		state.view = PLATFORMS[p].views.some((x) => x.id === v) ? v : HOME_VIEW[p][item.type];
		if (!content.itemsFor(p, state.view, '').includes(item)) state.view = HOME_VIEW[p][item.type];
		state.index = Math.max(0, content.itemsFor(p, state.view, '').indexOf(item));
	} else {
		state.platform = p;
		state.view = PLATFORMS[p].views.some((x) => x.id === v) ? v : PLATFORMS[p].defaultView;
		state.index = 0;
	}
	return true;
}

root.classList.toggle('no-library', !state.library);
root.classList.toggle('no-strategy', !state.strategy);
libraryBtn.setAttribute('aria-pressed', String(state.library && !isNarrow()));
strategyBtn.setAttribute('aria-pressed', String(state.strategy));
dockStrategy.setAttribute('aria-pressed', String(state.strategy));
applyHash();
renderLibrary();
renderStage();
if (new URLSearchParams(location.search).has('present')) setPresent(true);
window.addEventListener('hashchange', () => { if (applyHash()) renderStage(); });

// Small hook for automated checks and the browser console.
window.SocialPreview = { state, content, open, step, setPresent, Media, get current() { return current; }, formatTime, STATUSES, TYPE_LABEL };
