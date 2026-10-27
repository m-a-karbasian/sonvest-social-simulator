/** LinkedIn-style previews: feed post card (text, image, video, carousel), company page, desktop and mobile shells. */
import { h, icon, richText, clampBlock, formatFull, reactionIcons } from './dom.js';
import { avatarImg, mediaBox, VideoPlayer } from './media.js';
import { carousel } from './carousel.js';
import { phone, browser } from './device.js';

/** ctx: { content, open(item, view), onPlayer(player), onTime(t, d) } */

function plural(n, word) { return `${formatFull(n)} ${word}${n === 1 ? '' : 's'}`; }

export function liPostCard(ctx, item, { autoplay = 'visible', current = false, mobile = false } = {}) {
	const { content } = ctx;
	const acc = content.account(item);
	const m = { ...item.metrics };
	const follow = h('button', { type: 'button', class: 'li-follow', 'aria-pressed': 'false', onClick: () => {
		const on = follow.getAttribute('aria-pressed') !== 'true';
		follow.setAttribute('aria-pressed', String(on));
		follow.classList.toggle('is-on', on);
		follow.replaceChildren(icon(on ? 'check' : 'plus'), on ? 'Following' : 'Follow');
	} }, icon('plus'), 'Follow');
	const head = h('div', { class: 'li-head' },
		avatarImg(acc.image, 48, 'li-logo-img'),
		h('div', { class: 'li-who' },
			h('span', { class: 'li-name', dir: 'auto' }, acc.name),
			h('span', { class: 'li-meta', dir: 'auto' }, acc.headline || (acc.followers ? plural(acc.followers, 'follower') : '')),
			h('span', { class: 'li-meta' }, item.publishedLabel ? `${item.publishedLabel} • ` : '', icon('globe'))),
		follow);

	let textEl = null;
	if (item.text || item.hashtags.length) {
		const rt = richText(item.text, { dir: item.textDirection, hashtags: item.hashtags });
		textEl = h('div', { class: 'li-text' }, clampBlock(rt, { lines: mobile ? 3 : 3, lineHeight: 20, label: '…see more', btnClass: 'li-more' }));
	}

	let media = null;
	const first = item.media[0];
	if (item.media.length > 1 || (item.type === 'carousel' && item.media.length)) {
		const c = carousel(item, item.media, { style: 'li', ratio: item.aspectRatio || 1, fit: 'cover', label: item.title, docTitle: item.documentTitle || '' });
		c.players.forEach((p) => ctx.onPlayer(p));
		media = h('div', { class: 'li-media is-image' }, c.el);
	} else if (first && first.kind === 'video') {
		const ratio = Math.max(0.8, item.aspectRatio || 16 / 9);
		const p = new VideoPlayer(item, first.src, { controls: 'bar', autoplay, fit: 'contain', poster: item.poster, subtitles: item.subtitles, label: item.title, onTime: (t, d) => ctx.onTime(t, d, item) });
		ctx.onPlayer(p, item);
		media = h('div', { class: 'li-media' }, p.el);
		media.style.aspectRatio = String(ratio);
	} else if (first) {
		media = h('div', { class: 'li-media is-image' }, mediaBox(item, first.src, { ratio: item.aspectRatio, alt: item.alt || first.alt || '' }));
	} else if (item.type !== 'text') {
		media = h('div', { class: 'li-media is-image' }, mediaBox(item, '', { ratio: 1.91 }));
	}

	let liked = false;
	const total = h('span');
	const renderTotal = () => { total.textContent = m.reactions !== undefined ? formatFull(m.reactions + (liked ? 1 : 0)) : ''; };
	renderTotal();
	const right = [m.comments ? plural(m.comments, 'comment') : '', m.reposts ? plural(m.reposts, 'repost') : ''].filter(Boolean).join(' • ');
	const counts = m.reactions !== undefined || right ? h('div', { class: 'li-counts' }, m.reactions !== undefined ? reactionIcons(3) : null, total, h('span', { class: 'li-counts-end' }, right)) : null;

	const action = (ico, label) => h('button', { type: 'button', 'aria-label': `${label} (visual only)` }, icon(ico), h('span', { class: 'is-m' }, label));
	const like = action('thumbsUp', 'Like');
	like.addEventListener('click', () => {
		liked = !liked;
		like.classList.toggle('is-liked', liked);
		like.setAttribute('aria-pressed', String(liked));
		renderTotal();
	});
	const actions = h('div', { class: 'li-actions' }, like, action('messageSquare', 'Comment'), action('repost', 'Repost'), action('send', 'Send'));
	const analytics = m.impressions !== undefined ? h('div', { class: 'li-analytics', title: 'Demo value' }, icon('chart'), `${formatFull(m.impressions)} impressions`, h('span', null, 'View analytics')) : null;

	return h('article', { class: 'li-post' + (current ? ' is-current' : ''), 'data-item-id': item.id, 'aria-label': `LinkedIn post by ${acc.name}` },
		head, textEl, media, counts, actions, analytics);
}

function companyHeader(ctx, { compact = false } = {}) {
	const a = ctx.content.accounts.linkedin;
	const facts = [a.industry, a.location, a.followers ? plural(a.followers, 'follower') : '', a.employees].filter(Boolean).join(' · ');
	return h('section', { class: 'li-company', 'aria-label': 'Company page header' },
		h('div', { class: 'li-company-cover', style: compact ? { height: '84px' } : null }),
		h('div', { class: 'li-company-body' },
			avatarImg(a.profileImage, compact ? 72 : 96, ''),
			h('h3', { dir: 'auto' }, a.name),
			a.tagline ? h('p', { class: 'li-tagline', dir: 'auto' }, a.tagline) : null,
			h('div', { class: 'li-facts' }, facts),
			h('div', { class: 'li-company-btns', 'aria-hidden': 'true' },
				h('span', { class: 'li-btn is-primary' }, icon('plus'), 'Follow'),
				compact ? null : h('span', { class: 'li-btn' }, 'Visit website', icon('arrowUpRight')),
				h('span', { class: 'li-btn' }, 'More'))),
		h('div', { class: 'li-company-tabs', 'aria-hidden': 'true' }, ['Home', 'About', 'Posts', 'Jobs', 'People'].map((t) => h('span', { class: t === 'Posts' ? 'is-on' : '' }, t))));
}

function feedColumn(ctx, items, current, view, opts) {
	const col = h('main', { class: 'li-feed' });
	if (view === 'company') {
		col.append(companyHeader(ctx, opts));
		if (!items.length) return col;
		for (const it of items) col.append(liPostCard(ctx, it, { current: it === current, autoplay: 'visible', mobile: opts.compact }));
	} else {
		col.append(h('div', { class: 'li-sort', 'aria-hidden': 'true' }, 'Sort by: ', h('b', null, 'Top')));
		if (current) col.append(liPostCard(ctx, current, { autoplay: 'visible', mobile: opts.compact }));
	}
	return col;
}

export function liDesktop(ctx, items, current, view) {
	const a = ctx.content.accounts.linkedin;
	const nav = h('header', { class: 'li-nav', 'aria-hidden': 'true' },
		h('span', { class: 'li-logo' }, icon('briefcase')),
		h('span', { class: 'li-search' }, icon('search'), 'Search'),
		h('span', { class: 'li-nav-items' },
			h('span', { class: view === 'company' ? '' : 'is-on' }, icon('home'), 'Home'),
			h('span', null, icon('users'), 'My Network'),
			h('span', null, icon('briefcase'), 'Jobs'),
			h('span', null, icon('messageSquare'), 'Messaging'),
			h('span', null, icon('bell'), 'Notifications'),
			h('span', null, avatarImg(a.profileImage, 24, ''), 'Me')));
	const left = h('aside', { class: 'li-left' }, h('div', { class: 'li-side-card' },
		h('div', { class: 'li-side-cover' }),
		avatarImg(a.profileImage, 64, 'li-side-logo'),
		h('div', { class: 'li-side-body' }, h('b', { dir: 'auto' }, a.name), a.tagline ? h('p', { dir: 'auto' }, a.tagline) : null),
		h('div', { class: 'li-side-stat' }, 'Followers', h('b', null, a.followers ? formatFull(a.followers) : '—')),
		h('div', { class: 'li-side-stat' }, 'Page visitors (demo)', h('b', null, '312'))));
	const right = h('aside', { class: 'li-right', 'aria-hidden': 'true' }, h('div', { class: 'li-side-card li-skel' },
		h('h4', null, 'Add to your feed'), h('div', { class: 'li-skel-row' }, h('i'), h('span')), h('div', { class: 'li-skel-row' }, h('i'), h('span')), h('div', { class: 'li-skel-row' }, h('i'), h('span'))));
	const layout = h('div', { class: 'li-layout' }, left, feedColumn(ctx, items, current, view, { compact: false }), right);
	return browser(h('div', null, nav, layout), { address: view === 'company' ? 'Content preview — LinkedIn company page' : 'Content preview — LinkedIn feed' });
}

export function liMobile(ctx, items, current, view) {
	const a = ctx.content.accounts.linkedin;
	const top = h('div', { class: 'li-m-top', 'aria-hidden': 'true' }, avatarImg(a.profileImage, 32, ''), h('span', { class: 'li-search' }, icon('search'), 'Search'), icon('messageSquare'));
	const body = h('div', { class: 'sp-app-body' }, h('div', { class: 'li-m-body' }, feedColumn(ctx, items, current, view, { compact: true })));
	const nav = h('nav', { class: 'li-m-nav', 'aria-hidden': 'true' },
		h('span', { class: 'is-on' }, icon('home'), 'Home'), h('span', null, icon('video'), 'Video'), h('span', null, icon('users'), 'My Network'),
		h('span', null, icon('bell'), 'Notifications'), h('span', null, icon('briefcase'), 'Jobs'));
	return phone(h('div', { style: { display: 'contents' } }, top, body, nav), { label: 'LinkedIn mobile preview' });
}
