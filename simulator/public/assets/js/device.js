/** Device frames: a light smartphone frame (scaled to fit the stage) and a desktop browser window. */
import { h, icon, statusBar } from './dom.js';

const PHONE_W = 406, PHONE_H = 860;

/** screen: { dark, overlay } — overlay puts the status bar over full-bleed content (Reels, Stories). */
export function phone(content, { dark = false, overlay = false, label = 'Phone preview' } = {}) {
	const screen = h('div', { class: 'sp-screen' + (dark ? ' is-dark' : '') + (overlay ? ' is-overlay' : '') },
		h('div', { class: 'sp-island', 'aria-hidden': 'true' }),
		statusBar(),
		content,
		h('div', { class: 'sp-homebar', 'aria-hidden': 'true' }));
	const frame = h('div', { class: 'sp-phone' }, screen);
	const fit = h('div', { class: 'sp-phone-fit', role: 'group', 'aria-label': label }, frame);
	fit.__fitTo = (w, hgt) => {
		const s = Math.max(0.45, Math.min(1.12, (hgt - 4) / PHONE_H, (w - 4) / PHONE_W));
		frame.style.transform = `scale(${s})`;
		fit.style.width = PHONE_W * s + 'px';
		fit.style.height = PHONE_H * s + 'px';
	};
	return fit;
}

export function browser(content, { address = 'Content preview' } = {}) {
	return h('div', { class: 'sp-browser', role: 'group', 'aria-label': 'Desktop browser preview' },
		h('div', { class: 'sp-browser-bar', 'aria-hidden': 'true' },
			h('div', { class: 'sp-browser-dots' }, h('i'), h('i'), h('i')),
			h('div', { class: 'sp-browser-url' }, icon('lock'), address)),
		h('div', { class: 'sp-browser-body' }, content));
}
