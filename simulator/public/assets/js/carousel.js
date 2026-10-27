/** Carousel viewer shared by Instagram multi-image posts and LinkedIn image/document carousels. */
import { h, icon } from './dom.js';
import { mediaBox, VideoPlayer } from './media.js';

/**
 * slides: normalized media entries ({kind:'image'|'video'|'text', src, alt, title, text}).
 * opts: style ('ig' | 'li'), ratio (number), fit, onChange(index), docTitle (LinkedIn document header).
 */
export function carousel(item, slides, opts = {}) {
	const ratio = opts.ratio || 1;
	let index = 0;
	const players = [];
	const track = h('div', { class: 'sp-carousel-track' });
	const root = h('div', { class: 'sp-carousel', role: 'region', 'aria-roledescription': 'carousel', 'aria-label': opts.label || 'Carousel' }, track);
	root.style.aspectRatio = String(ratio);

	slides.forEach((s, i) => {
		const slide = h('div', { class: 'sp-slide', role: 'group', 'aria-roledescription': 'slide', 'aria-label': `${i + 1} of ${slides.length}` });
		if (s.kind === 'text') {
			slide.classList.add('is-textonly');
			slide.append(h('b', { dir: 'auto' }, s.title), s.text ? h('p', { dir: 'auto' }, s.text) : null);
		} else if (s.kind === 'video') {
			const p = new VideoPlayer(item, s.src, { controls: opts.style === 'ig' ? 'reel' : 'bar', fit: opts.fit || 'cover', poster: s.poster, label: s.alt || item.title });
			players.push(p);
			slide.append(p.el);
		} else {
			slide.append(mediaBox(item, s.src, { ratio, fit: opts.fit || 'cover', alt: s.alt || '', eager: i === 0 }));
			if (s.title || s.text) slide.append(h('div', { class: 'sp-slide-text', dir: 'auto' }, s.title ? h('b', null, s.title) : null, s.text ? h('p', null, s.text) : null));
		}
		if (i > 1) slide.querySelectorAll('img').forEach((img) => (img.loading = 'lazy'));
		track.append(slide);
	});

	const prev = h('button', { type: 'button', class: 'sp-car-btn is-prev', 'aria-label': 'Previous slide', onClick: (e) => { e.stopPropagation(); go(index - 1); } }, icon('chevronLeft'));
	const next = h('button', { type: 'button', class: 'sp-car-btn is-next', 'aria-label': 'Next slide', onClick: (e) => { e.stopPropagation(); go(index + 1); } }, icon('chevronRight'));
	const count = h('span', { class: 'sp-car-count', 'aria-live': 'polite' });
	if (slides.length > 1) root.append(prev, next, count);

	// Swipe with pointer/touch.
	let startX = null;
	root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') startX = e.clientX; });
	root.addEventListener('pointerup', (e) => {
		if (startX === null) return;
		const dx = e.clientX - startX;
		startX = null;
		if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
	});

	function go(i) {
		i = Math.max(0, Math.min(slides.length - 1, i));
		if (i !== index) players.forEach((p) => p.pause());
		index = i;
		track.style.transform = `translateX(${-100 * i}%)`;
		prev.disabled = i === 0;
		next.disabled = i === slides.length - 1;
		count.textContent = `${i + 1} / ${slides.length}`;
		[...track.children].forEach((el, n) => el.setAttribute('aria-hidden', String(n !== i)));
		opts.onChange?.(i, slides.length);
	}
	go(0);

	const out = { el: root, go, get index() { return index; }, count: slides.length, players };
	if (opts.style === 'li' && opts.docTitle) {
		const bar = h('b');
		const wrap = h('div', { class: 'li-doc' },
			h('div', { class: 'li-doc-head' }, icon('fileText'), h('b', { dir: 'auto' }, opts.docTitle), h('span', null, `${slides.length} pages`)),
			root,
			h('div', { class: 'li-doc-progress', 'aria-hidden': 'true' }, bar));
		const update = (i) => { bar.style.width = ((i + 1) / slides.length) * 100 + '%'; };
		const prevChange = opts.onChange;
		opts.onChange = (i, n) => { update(i); prevChange?.(i, n); };
		update(0);
		out.el = wrap;
	}
	return out;
}
