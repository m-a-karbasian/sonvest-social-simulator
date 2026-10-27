/** Instagram-style previews: feed post, Reel, Stories viewer and profile grid (visual simulation only). */
import { h, icon, verifiedBadge, richText, clampBlock, formatCompact, formatFull, textDir } from './dom.js';
import { image, avatarImg, mediaBox, missingBox, VideoPlayer, Media } from './media.js';
import { carousel } from './carousel.js';
import { phone } from './device.js';

/** ctx: { content, open(item, view), onIndex(i), onPlayer(player), onTime(t, d) } */

const AGO = { m: 'minute', h: 'hour', d: 'day', w: 'week', mo: 'month', y: 'year' };
/** "2h" → "2 hours ago"; anything else is shown as written. */
function ago(label) {
	const m = String(label || '').match(/^(\d+)\s*(mo|m|h|d|w|y)$/i);
	if (!m) return label || '';
	const n = +m[1], unit = AGO[m[2].toLowerCase()];
	return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}

function userName(acc) {
	return h('span', { class: 'ig-user' }, acc.name, acc.verified ? verifiedBadge() : null);
}
function avatar(acc, size = 32, cls = 'ig-avatar') {
	return avatarImg(acc.image, size, cls);
}
function ring(acc, size, seen = false) {
	return h('span', { class: 'ig-ring' + (seen ? ' is-seen' : '') }, avatar(acc, size, ''));
}

function bottomNav(ctx, current, acc) {
	const item = (name, label, cur) => h('span', { class: cur ? 'is-current' : '', 'aria-label': label }, icon(name));
	const me = avatar(acc, 26, '');
	return h('nav', { class: 'ig-bottomnav', 'aria-hidden': 'true' },
		item('home', 'Home', current === 'feed'),
		item('search', 'Search'),
		item('plusSquare', 'New post'),
		item('reels', 'Reels', current === 'reels'),
		h('span', { class: current === 'profile' ? 'is-current' : '' }, me));
}

/** Instagram feed-ratio limits: 4:5 portrait to 1.91:1 landscape. */
function feedRatio(r) { return r ? Math.min(1.91, Math.max(0.8, r)) : null; }

function heartPop() {
	const el = h('div', { class: 'ig-heart-pop', 'aria-hidden': 'true' });
	el.append(icon('heart'));
	el.firstChild.style.cssText = 'width:100%;height:100%;fill:#fff;stroke:#fff';
	return el;
}

/* ---------- feed post ---------- */
export function igPostCard(ctx, item) {
	const { content } = ctx;
	const acc = content.account(item);
	const metrics = { ...item.metrics };
	let liked = false;
	const ratio = feedRatio(item.aspectRatio);

	const head = h('div', { class: 'ig-post-head' },
		avatar(acc),
		h('div', { class: 'ig-names' }, userName(acc), item.location ? h('div', { class: 'ig-sub ig-loc' }, item.location) : null),
		icon('more'));

	const mediaWrap = h('div', { class: 'ig-media' });
	const dots = h('div', { class: 'ig-dots', 'aria-hidden': 'true' });
	if (item.media.length > 1) {
		const c = carousel(item, item.media, { style: 'ig', ratio: ratio || 1, label: item.title, onChange: (i) => {
			[...dots.children].forEach((d, n) => d.classList.toggle('is-on', n === i));
		} });
		item.media.forEach((_, n) => dots.append(h('i', { class: n === 0 ? 'is-on' : '' })));
		mediaWrap.append(c.el);
	} else if (item.media[0] && item.media[0].kind === 'video') {
		const p = new VideoPlayer(item, item.media[0].src, { controls: 'reel', autoplay: 'visible', poster: item.poster, subtitles: item.subtitles, label: item.title, onTime: ctx.onTime });
		ctx.onPlayer(p);
		const box = h('div', { class: 'sp-media' }, p.el);
		box.style.aspectRatio = String(ratio || 0.8);
		mediaWrap.append(box);
	} else {
		mediaWrap.append(mediaBox(item, item.media[0] && item.media[0].src, { ratio, alt: item.alt || item.media[0]?.alt || '', eager: true }));
	}
	const pop = heartPop();
	mediaWrap.append(pop);

	const likeBtn = h('button', { type: 'button', 'aria-label': 'Like (visual only)', 'aria-pressed': 'false' }, icon('heart'));
	const likesLine = h('div', { class: 'ig-likes' });
	const renderLikes = () => { likesLine.textContent = metrics.likes !== undefined ? `${formatFull(metrics.likes + (liked ? 1 : 0))} likes` : ''; likesLine.hidden = metrics.likes === undefined; };
	const setLiked = (v) => {
		liked = v;
		likeBtn.classList.toggle('is-liked', v);
		likeBtn.setAttribute('aria-pressed', String(v));
		renderLikes();
	};
	likeBtn.addEventListener('click', () => setLiked(!liked));
	mediaWrap.addEventListener('dblclick', () => {
		setLiked(true);
		pop.classList.remove('is-on'); void pop.offsetWidth; pop.classList.add('is-on');
	});
	const saveBtn = h('button', { type: 'button', class: 'ig-save', 'aria-label': 'Save (visual only)', onClick: () => saveBtn.classList.toggle('is-saved') }, icon('bookmark'));
	const actions = h('div', { class: 'ig-actions' },
		likeBtn,
		h('button', { type: 'button', 'aria-label': 'Comment (visual only)' }, icon('comment')),
		h('button', { type: 'button', 'aria-label': 'Share (visual only)' }, icon('send')),
		saveBtn);
	if (item.media.length > 1) {
		dots.style.cssText = 'position:static;transform:none;margin:0 auto';
		actions.insertBefore(h('div', { style: { position: 'absolute', left: '50%', transform: 'translateX(-50%)' } }, dots), saveBtn);
		actions.style.position = 'relative';
	}
	renderLikes();

	const text = item.caption || item.text;
	const dir = item.textDirection === 'auto' ? textDir(text) : item.textDirection;
	let captionEl = null;
	if (text || item.hashtags.length) {
		const inlineName = dir !== 'rtl';
		const rt = richText(text, { dir: item.textDirection, hashtags: item.hashtags, prefix: inlineName ? h('span', { class: 'ig-user' }, acc.name, ' ') : null });
		captionEl = h('div', { class: 'ig-caption' },
			inlineName ? null : h('div', { class: 'ig-caption-head', dir: 'ltr' }, userName(acc)),
			clampBlock(rt, { lines: 2, lineHeight: 19, label: 'more', btnClass: 'sp-more' }));
	}
	return h('article', { class: 'ig-post', 'aria-label': `Instagram post by ${acc.name}` },
		head, mediaWrap, actions, likesLine, captionEl,
		metrics.comments ? h('div', { class: 'ig-comments-link' }, `View all ${formatFull(metrics.comments)} comments`) : null,
		item.publishedLabel ? h('div', { class: 'ig-time' }, ago(item.publishedLabel)) : null);
}

export function igFeed(ctx, item, { stories = [] } = {}) {
	const acc = ctx.content.account(item);
	const top = h('div', { class: 'ig-topbar' },
		icon('chevronLeft'),
		h('div', { class: 'ig-top-title' }, h('small', null, acc.name), h('b', null, 'Posts')),
		h('span', { style: { width: '24px' } }));
	const body = h('div', { class: 'sp-app-body' });
	if (stories.length) {
		const tray = h('div', { class: 'ig-tray' });
		tray.append(h('button', { type: 'button', class: 'ig-tray-item', 'aria-label': 'Open stories', onClick: () => ctx.open(stories[0], 'stories') },
			ring(acc, 58), h('span', null, acc.name)));
		for (let k = 0; k < 4; k++) tray.append(h('div', { class: 'ig-tray-item', 'aria-hidden': 'true' }, h('span', { class: 'ig-ring is-seen' }, h('span', { class: 'ig-ph', style: { width: '58px', height: '58px', display: 'block', borderRadius: '50%', border: '2.5px solid #fff' } })), h('span', { style: { width: '44px', height: '8px', background: '#EFEFEF', borderRadius: '4px' } })));
		body.append(tray);
	}
	body.append(igPostCard(ctx, item));
	return phone(h('div', { style: { display: 'contents' } }, top, body, bottomNav(ctx, 'feed', acc)), { label: 'Instagram feed post preview' });
}

/* ---------- Reel ---------- */
export function igReel(ctx, item) {
	const { content } = ctx;
	const acc = content.account(item);
	const m = { ...item.metrics };
	const media = item.media[0];
	const stage = h('div', { class: 'ig-reel' });
	if (media && media.kind === 'video') {
		// Reels usually carry on-screen text, so subtitles start hidden (CC button turns them on).
		const p = new VideoPlayer(item, media.src, { controls: 'reel', autoplay: true, captions: false, poster: item.poster, subtitles: item.subtitles, label: item.title, onTime: ctx.onTime });
		ctx.onPlayer(p);
		stage.append(p.el);
	} else if (media) {
		stage.append(mediaBox(item, media.src, { ratio: null, alt: item.alt }));
		stage.lastChild.style.aspectRatio = '';
	} else {
		stage.append(h('div', { class: 'sp-media', style: { position: 'absolute', inset: '0' } }, missingBox('', 'No video configured')));
	}

	let liked = false;
	const likeCount = h('span', null, m.likes !== undefined ? formatCompact(m.likes) : 'Like');
	const like = h('button', { type: 'button', 'aria-label': 'Like (visual only)', 'aria-pressed': 'false', onClick: (e) => {
		e.stopPropagation();
		liked = !liked;
		like.classList.toggle('is-liked', liked);
		like.setAttribute('aria-pressed', String(liked));
		if (m.likes !== undefined) likeCount.textContent = formatCompact(m.likes + (liked ? 1 : 0));
	} }, icon('heart'), likeCount);
	const stop = (e) => e.stopPropagation();
	const side = h('div', { class: 'ig-reel-side', onClick: stop },
		like,
		h('button', { type: 'button', 'aria-label': 'Comments (visual only)' }, icon('comment'), h('span', null, m.comments !== undefined ? formatCompact(m.comments) : '')),
		h('button', { type: 'button', 'aria-label': 'Share (visual only)' }, icon('send'), h('span', null, m.shares !== undefined ? formatCompact(m.shares) : '')),
		h('button', { type: 'button', 'aria-label': 'Save (visual only)' }, icon('bookmark')),
		h('button', { type: 'button', 'aria-label': 'More (visual only)' }, icon('more')),
		avatar(acc, 28, 'ig-audio-thumb'));

	const text = item.caption || item.text;
	let cap = null;
	if (text || item.hashtags.length) {
		const rt = richText(text, { dir: item.textDirection, hashtags: item.hashtags });
		cap = h('div', { class: 'ig-reel-cap' }, clampBlock(rt, { lines: 1, lineHeight: 19, label: 'more', onToggle: () => cap.classList.add('is-open') }));
		cap.addEventListener('click', stop);
	}
	const info = h('div', { class: 'ig-reel-info' },
		h('div', { class: 'ig-reel-user', dir: 'ltr' }, avatar(acc, 32, ''), userName(acc), h('button', { type: 'button', class: 'ig-follow', onClick: (e) => { e.stopPropagation(); e.currentTarget.textContent = e.currentTarget.textContent === 'Follow' ? 'Following' : 'Follow'; } }, 'Follow')),
		cap,
		item.audio ? h('div', { class: 'ig-audio', dir: 'auto' }, icon('music'), h('span', null, item.audio)) : null);
	stage.append(
		h('div', { class: 'ig-reel-shade', 'aria-hidden': 'true' }),
		h('div', { class: 'ig-reel-top', 'aria-hidden': 'true' }, h('span', null, 'Reels'), icon('camera')),
		m.views !== undefined ? h('span', { class: 'ig-views', title: 'Demo value' }, icon('play'), formatCompact(m.views)) : null,
		side, info);
	return phone(h('div', { style: { display: 'contents' } }, stage, bottomNav(ctx, 'reels', acc)), { dark: true, overlay: true, label: 'Instagram Reel preview' });
}

/* ---------- Stories ---------- */
export function igStories(ctx, items, startIndex) {
	const { content } = ctx;
	const acc = content.account(items[0]);
	let index = -1, elapsed = 0, last = 0, raf = 0, paused = false, player = null, duration = 5000, done = false, holdTimer = 0, held = false;

	const bars = h('div', { class: 'ig-story-bars', 'aria-hidden': 'true' }, items.map(() => h('i', null, h('b'))));
	const timeEl = h('span', { class: 'ig-story-time' });
	const pauseBtn = h('button', { type: 'button', 'aria-label': 'Pause story', onClick: (e) => { e.stopPropagation(); togglePause(); } }, icon('pause'));
	const muteBtn = h('button', { type: 'button', onClick: (e) => { e.stopPropagation(); Media.setMuted(!Media.muted); } });
	const syncMute = () => { muteBtn.replaceChildren(icon(Media.muted ? 'volumeX' : 'volume')); muteBtn.setAttribute('aria-label', Media.muted ? 'Unmute' : 'Mute'); };
	const offMute = Media.onMute(syncMute);
	syncMute();
	const head = h('div', { class: 'ig-story-head' }, avatar(acc, 32, ''), userName(acc), timeEl,
		h('span', { class: 'ig-story-tools' }, pauseBtn, muteBtn, h('button', { type: 'button', 'aria-label': 'Close stories', onClick: (e) => { e.stopPropagation(); ctx.close?.(); } }, icon('x'))));
	const canvasEl = h('div', { class: 'ig-story-canvas' });
	const ctaSlot = h('div');
	const prevZone = h('button', { type: 'button', class: 'ig-story-zone is-prev', 'aria-label': 'Previous story' });
	const nextZone = h('button', { type: 'button', class: 'ig-story-zone is-next', 'aria-label': 'Next story' });
	const root = h('div', { class: 'ig-story' },
		h('div', { class: 'ig-story-canvas-wrap', style: { display: 'contents' } }, canvasEl),
		h('div', { class: 'ig-story-foot', 'aria-hidden': 'true' }, h('div', { class: 'ig-reply' }, 'Send message'), icon('heart'), icon('send')),
		h('span', { class: 'ig-story-paused' }, 'Paused'));
	canvasEl.append(h('div', { class: 'ig-story-shade' }), bars, head, prevZone, nextZone, ctaSlot);

	// Tap = navigate; press and hold = pause (like the app).
	for (const [zone, dir] of [[prevZone, -1], [nextZone, 1]]) {
		zone.addEventListener('pointerdown', () => {
			held = false;
			holdTimer = setTimeout(() => { held = true; setPaused(true); }, 260);
		});
		const release = () => { clearTimeout(holdTimer); if (held) setPaused(false); };
		zone.addEventListener('pointerup', release);
		zone.addEventListener('pointerleave', release);
		zone.addEventListener('click', (e) => {
			e.stopPropagation();
			if (held) { held = false; return; }
			dir > 0 ? next() : prev();
		});
	}

	function setBar(n, p) {
		const b = bars.children[n]?.firstChild;
		if (b) b.style.width = Math.max(0, Math.min(1, p)) * 100 + '%';
	}

	function stopCurrent() {
		cancelAnimationFrame(raf);
		if (player) { player.destroy(); player = null; }
	}

	function show(n) {
		stopCurrent();
		root.querySelector('.ig-story-end')?.remove();
		done = false;
		index = n;
		const item = items[n];
		ctx.onIndex(n);
		items.forEach((_, k) => setBar(k, k < n ? 1 : 0));
		timeEl.textContent = item.publishedLabel || '';
		canvasEl.querySelector('.sp-video, .sp-media')?.remove();
		const media = item.media[0];
		muteBtn.hidden = !(media && media.kind === 'video');
		if (media && media.kind === 'video') {
			player = new VideoPlayer(item, media.src, {
				controls: 'none', autoplay: true, poster: item.poster, subtitles: item.subtitles, label: item.title,
				onTime: (t, d) => { setBar(n, d ? t / d : 0); ctx.onTime?.(t, d); },
				onEnded: () => next(),
			});
			ctx.onPlayer(player);
			canvasEl.prepend(player.el);
			if (player.broken) startTimer(5000);
			else if (paused) requestAnimationFrame(() => player?.pause());
		} else {
			const box = mediaBox(item, media && media.src, { ratio: null, alt: item.alt, eager: true });
			box.style.aspectRatio = '';
			canvasEl.prepend(box);
			ctx.onPlayer(null);
			startTimer((item.duration || 5) * 1000);
		}
		ctaSlot.replaceChildren(item.cta && item.cta.label ? h('button', { type: 'button', class: 'ig-story-cta', dir: 'auto', onClick: (e) => e.stopPropagation() }, icon('link'), item.cta.label) : '');
		// Warm up the next image story so the transition is instant.
		const nx = items[n + 1];
		if (nx && nx.media[0] && nx.media[0].kind === 'image' && !content.isMissing(nx.media[0].src)) new Image().src = content.resolve(nx.media[0].src);
	}

	function startTimer(ms) {
		duration = ms;
		elapsed = 0;
		last = performance.now();
		const step = (now) => {
			if (!paused) elapsed += now - last;
			last = now;
			setBar(index, elapsed / duration);
			if (elapsed >= duration) return next();
			raf = requestAnimationFrame(step);
		};
		raf = requestAnimationFrame(step);
	}

	function next() {
		if (index < items.length - 1) return show(index + 1);
		// End of the sequence: keep the last story visible with a replay option.
		stopCurrentTimerOnly();
		setBar(index, 1);
		done = true;
		root.append(h('div', { class: 'ig-story-end' }, h('span', null, 'End of stories'),
			h('button', { type: 'button', onClick: (e) => { e.stopPropagation(); show(0); } }, icon('replay'), 'Replay stories')));
	}
	function stopCurrentTimerOnly() { cancelAnimationFrame(raf); player?.pause(); }

	function prev() {
		const t = player ? player.currentTime * 1000 : elapsed;
		if (t > 1200 || index === 0) return show(index);
		show(index - 1);
	}

	function setPaused(v) {
		paused = v;
		root.classList.toggle('is-paused', v);
		pauseBtn.replaceChildren(icon(v ? 'play' : 'pause'));
		pauseBtn.setAttribute('aria-label', v ? 'Resume story' : 'Pause story');
		if (player) v ? player.pause() : player.play(true);
	}
	function togglePause() {
		if (done) return show(0);
		setPaused(!paused);
	}

	const onVis = () => { if (document.hidden) setPaused(true); };
	document.addEventListener('visibilitychange', onVis);

	const el = phone(root, { dark: true, overlay: true, label: 'Instagram Stories preview' });
	show(Math.max(0, Math.min(items.length - 1, startIndex)));
	return {
		el, next, prev, togglePause, go: show,
		get index() { return index; },
		destroy() { stopCurrent(); offMute(); document.removeEventListener('visibilitychange', onVis); },
	};
}

/* ---------- Profile ---------- */
export function igProfile(ctx, gridItems, current, stories) {
	const { content } = ctx;
	const acc = { ...content.accounts.instagram, name: content.accounts.instagram.username, image: content.accounts.instagram.profileImage };
	const top = h('div', { class: 'ig-prof-top' }, h('span', null, acc.username), acc.verified ? verifiedBadge() : null, icon('chevronDown'),
		h('span', { class: 'ig-prof-actions', 'aria-hidden': 'true' }, icon('plusSquare'), icon('more')));
	const stat = (n, label) => h('div', null, h('b', null, n === undefined ? '—' : formatCompact(n)), h('span', null, label));
	const avatarBtn = h('button', { type: 'button', class: 'ig-ring' + (stories.length ? '' : ' is-seen'), 'aria-label': stories.length ? 'Open stories' : 'Profile picture',
		onClick: () => stories.length && ctx.open(stories[0], 'stories') }, avatar(acc, 82, ''));
	const head = h('div', { class: 'ig-prof-head' }, avatarBtn,
		h('div', { class: 'ig-prof-stats' }, stat(acc.posts ?? gridItems.length, 'posts'), stat(acc.followers, 'followers'), stat(acc.following, 'following')));
	const bio = h('div', { class: 'ig-prof-bio' },
		acc.displayName ? h('div', { class: 'ig-prof-name', dir: 'auto' }, acc.displayName) : null,
		acc.category ? h('div', { class: 'ig-prof-cat' }, acc.category) : null,
		acc.bio ? richText(acc.bio) : null,
		acc.link ? h('div', { class: 'ig-prof-link' }, icon('link'), acc.link) : null);
	const btns = h('div', { class: 'ig-prof-btns', 'aria-hidden': 'true' }, h('span', { class: 'is-primary' }, 'Follow'), h('span', null, 'Message'), h('span', null, 'Contact'));
	const hl = h('div', { class: 'ig-highlights' });
	if (stories.length) {
		const byCampaign = new Map();
		for (const s of stories) if (!byCampaign.has(s.campaign)) byCampaign.set(s.campaign, s);
		for (const [cid, s] of byCampaign) {
			const camp = content.campaign(cid);
			hl.append(h('button', { type: 'button', onClick: () => ctx.open(s, 'stories'), 'aria-label': 'Open stories highlight' },
				h('span', { class: 'ig-hl' }, image(content.thumbOf(s), { alt: '' })), h('span', { dir: 'auto' }, camp ? (camp.nameFa || camp.name) : 'Stories')));
		}
	}
	const grid = h('div', { class: 'ig-grid' });
	for (const it of gridItems) {
		const thumb = content.thumbOf(it);
		const badge = it.type === 'reel' ? 'reels' : it.media.length > 1 ? 'copy' : null;
		const btn = h('button', { type: 'button', 'aria-label': `Open: ${it.title}`, 'aria-current': it === current ? 'true' : null, onClick: () => ctx.open(it) },
			thumb ? image(thumb, { alt: '' }) : missingBox(''),
			badge ? h('span', { class: 'sp-thumb-ico' }, icon(badge)) : null,
			it.type === 'reel' && it.metrics.views !== undefined ? h('span', { class: 'ig-grid-views' }, icon('play'), formatCompact(it.metrics.views)) : null);
		grid.append(btn);
	}
	const body = h('div', { class: 'sp-app-body' }, head, bio, btns, hl.children.length ? hl : null,
		h('div', { class: 'ig-grid-tabs', 'aria-hidden': 'true' }, h('span', { class: 'is-on' }, icon('grid')), h('span', null, icon('reels')), h('span', null, icon('user'))),
		grid);
	return phone(h('div', { style: { display: 'contents' } }, top, body, bottomNav(ctx, 'profile', acc)), { label: 'Instagram profile preview' });
}
