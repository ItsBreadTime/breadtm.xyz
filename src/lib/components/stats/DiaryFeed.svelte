<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Icon from '$lib/publishing/Icon.svelte';
	import { canPrefetch } from '$lib/utils/preload';
	import PosterThumb from './PosterThumb.svelte';
	import {
		KIND_META,
		diaryCardDate,
		diaryFullDate,
		diaryGroupKey,
		diaryGroupMeta,
		diaryRepeatBadge,
		ratingStars,
		resolveArtwork,
		statsHref,
		type DiaryGroupMeta,
		type DiaryRepeatBadge,
		type KindFilter,
		type MediaKind,
		type MediaLog,
		type ResolvedArtwork,
		type TimePreset
	} from '$lib/stats/newsspeak';

	let {
		initialEntries,
		initialNext,
		cursor = null,
		kind,
		preset,
		monthCounts = {}
	}: {
		initialEntries: MediaLog[];
		initialNext: string | null;
		/** Present when the reader landed directly on a cursor page (the no-JS path). */
		cursor?: string | null;
		kind: KindFilter;
		preset: TimePreset;
		/** Total dated entries per YYYY-MM month in the active filter slice. */
		monthCounts?: Record<string, number>;
	} = $props();

	const kindColorMap: Record<MediaKind, string> = Object.fromEntries(
		KIND_META.map((meta) => [meta.key, meta.fill])
	) as Record<MediaKind, string>;

	let extraEntries = $state<MediaLog[]>([]);
	let loadedNext = $state<string | null | undefined>(undefined);
	const entries = $derived([...initialEntries, ...extraEntries]);
	const next = $derived(loadedNext === undefined ? initialNext : loadedNext);

	let loading = $state(false);
	let failure = $state('');
	let announcement = $state('');
	let sentinel = $state<HTMLDivElement>();
	let controller: AbortController | undefined;
	let prefetchController: AbortController | undefined;

	function kindLabel(entry: MediaLog): string {
		if (entry.kind === 'movie') return 'Movie';
		if (entry.kind === 'book') return 'Book';
		return entry.season_number !== null ? `Show · S${entry.season_number}` : 'Show';
	}

	function entryTitleAttr(entry: MediaLog, fullDate: string): string {
		const parts = [entry.title];
		if (entry.year) parts[0] += ` (${entry.year})`;
		if (entry.author) parts.push(`${entry.kind === 'movie' ? 'dir.' : 'by'} ${entry.author}`);
		parts.push(`${kindLabel(entry)} · ${fullDate}`);
		return parts.join(' — ');
	}

	interface DiaryCardItem {
		entry: MediaLog;
		index: number;
		art: ResolvedArtwork | null;
		badge: DiaryRepeatBadge | null;
		cardDate: string | null;
		fullDate: string;
		titleAttr: string;
	}

	interface DiaryGroup {
		meta: DiaryGroupMeta;
		tally: number | undefined;
		items: DiaryCardItem[];
	}

	// Pre-group entries and pre-compute formatting once per entry so the template
	// doesn't re-run date/group helpers multiple times per render.
	const diaryGroups = $derived.by<DiaryGroup[]>(() => {
		const groups: DiaryGroup[] = [];
		let i = 0;
		while (i < entries.length) {
			const key = diaryGroupKey(entries[i]);
			let j = i + 1;
			while (j < entries.length && diaryGroupKey(entries[j]) === key) j++;
			const meta = diaryGroupMeta(entries[i]);
			let tally: number | undefined;
			if (meta.kind === 'month') {
				tally = monthCounts[meta.monthKey] ?? (j < entries.length || !next ? j - i : undefined);
			} else if ((j < entries.length || !next) && !(i === 0 && cursor)) {
				tally = j - i;
			}
			const items: DiaryCardItem[] = [];
			for (let k = i; k < j; k++) {
				const entry = entries[k];
				const fullDate = diaryFullDate(entry);
				items.push({
					entry,
					index: k,
					art: resolveArtwork(entry),
					badge: diaryRepeatBadge(entry),
					cardDate: diaryCardDate(entry),
					fullDate,
					titleAttr: entryTitleAttr(entry, fullDate)
				});
			}
			groups.push({ meta, tally, items });
			i = j;
		}
		return groups;
	});

	type Page = { entries: MediaLog[]; next: string | null };
	let prefetched: { cursor: string; page: Promise<Page> } | undefined;

	async function fetchPage(pageCursor: string, signal?: AbortSignal): Promise<Page> {
		const params = new URLSearchParams();
		if (kind !== 'all') params.set('kind', kind);
		if (preset !== 'all') params.set('t', preset);
		params.set('cursor', pageCursor);
		const response = await fetch(`/stats/diary?${params}`, { signal });
		if (!response.ok) throw new Error('More entries could not be loaded.');
		const data: unknown = await response.json();
		if (
			typeof data !== 'object' ||
			data === null ||
			!Array.isArray((data as Page).entries)
		) {
			throw new Error('More entries could not be loaded.');
		}
		return {
			entries: (data as Page).entries,
			next: typeof (data as Page).next === 'string' ? (data as Page).next : null
		};
	}

	function prefetch(pageCursor: string | null) {
		if (!pageCursor || prefetched?.cursor === pageCursor) return;
		prefetchController?.abort();
		const req = new AbortController();
		prefetchController = req;
		const page = fetchPage(pageCursor, req.signal);
		page.catch(() => {
			if (prefetched?.page === page) prefetched = undefined;
		});
		prefetched = { cursor: pageCursor, page };
	}

	async function loadMore() {
		if (!next || loading) return;
		controller?.abort();
		const request = new AbortController();
		controller = request;
		loading = true;
		failure = '';
		try {
			const pageCursor = next;
			const ahead = prefetched?.cursor === pageCursor ? prefetched.page : undefined;
			const batch = ahead
				? await ahead.catch(() => fetchPage(pageCursor, request.signal))
				: await fetchPage(pageCursor, request.signal);
			if (request.signal.aborted) return;
			const existing = new Set(entries.map((entry) => entry.id));
			const extra = batch.entries.filter((entry) => !existing.has(entry.id));
			extraEntries = [...extraEntries, ...extra];
			loadedNext = batch.next;
			announcement = `${extra.length} more ${extra.length === 1 ? 'entry' : 'entries'} loaded.`;
			prefetch(batch.next);
			await tick();
			if (
				extra.length > 0 &&
				controller === request &&
				sentinel &&
				sentinel.getBoundingClientRect().top < window.innerHeight + 500
			) {
				loading = false;
				void loadMore();
			}
		} catch (error) {
			if (!request.signal.aborted) failure = error instanceof Error ? error.message : 'More entries could not be loaded.';
		} finally {
			if (controller === request) loading = false;
		}
	}

	let enhanced = $state(false);
	let bottomArmed = true;

	onMount(() => {
		enhanced = true;
		bottomArmed = true;
		let idleHandle: number | undefined;
		let prefetchTimer: ReturnType<typeof setTimeout> | undefined;
		if (next && canPrefetch()) {
			if ('requestIdleCallback' in window) {
				idleHandle = requestIdleCallback(() => prefetch(next), { timeout: 2000 });
			} else {
				prefetchTimer = setTimeout(() => prefetch(next), 1500);
			}
		}
		const observer = new IntersectionObserver(
			(records) => {
				for (const record of records) {
					if (record.isIntersecting && bottomArmed) {
						bottomArmed = false;
						void loadMore();
					}
					if (!record.isIntersecting) bottomArmed = true;
				}
			},
			{ rootMargin: '500px' }
		);
		if (sentinel) observer.observe(sentinel);
		return () => {
			if (idleHandle !== undefined && 'cancelIdleCallback' in window) cancelIdleCallback(idleHandle);
			if (prefetchTimer !== undefined) clearTimeout(prefetchTimer);
			observer.disconnect();
			controller?.abort();
			prefetchController?.abort();
		};
	});
</script>

{#if cursor}
	<nav class="diary-pager top" aria-label="Diary navigation">
		<a class="pager-step" href="{statsHref(kind, preset)}#stats-diary">← Latest entries</a>
	</nav>
{/if}

<div class="diary" aria-busy={loading}>
	{#each diaryGroups as group (group.meta.key)}
		<div class="period-tile" class:is-fuzzy={group.meta.kind === 'year'} class:is-unknown={group.meta.kind === 'unknown'}>
			<div class="period-rule" aria-hidden="true"></div>
			<div class="period-body">
				{#if group.meta.kind === 'month'}
					<h3 class="period-heading">
						<span class="sr-only"
							>{group.meta.monthLong} {group.meta.year}{#if group.tally} ({group.tally} {group.tally === 1 ? 'entry' : 'entries'}){/if}</span
						>
						<span class="period-month" aria-hidden="true">{group.meta.monthShort}</span>
						<span class="period-year" aria-hidden="true">{group.meta.year}</span>
					</h3>
				{:else if group.meta.kind === 'year'}
					<h3 class="period-heading">
						<span class="sr-only"
							>Sometime in {group.meta.year}{#if group.tally} ({group.tally} {group.tally === 1 ? 'entry' : 'entries'}){/if}</span
						>
						<span class="period-prefix" aria-hidden="true">Sometime in</span>
						<span class="period-fuzzy-year" aria-hidden="true">{group.meta.year}</span>
					</h3>
				{:else}
					<h3 class="period-heading">
						<span class="sr-only"
							>Date unknown{#if group.tally} ({group.tally} {group.tally === 1 ? 'entry' : 'entries'}){/if}</span
						>
						<span class="period-unknown" aria-hidden="true">Date<br />unknown</span>
					</h3>
				{/if}
			</div>
			{#if group.tally}
				<div class="period-foot" aria-hidden="true">
					<span>{group.tally} {group.tally === 1 ? 'entry' : 'entries'}</span>
				</div>
			{/if}
		</div>
		{#each group.items as item (item.entry.id)}
			{@const entry = item.entry}
			<article class="diary-card" style:--kind-fill={kindColorMap[entry.kind]} title={item.titleAttr}>
				<div class="diary-stripe" aria-hidden="true"></div>
				<div class="diary-poster">
					<PosterThumb
						artwork={item.art}
						sizes="(min-width: 1260px) 180px, (min-width: 1080px) 190px, (min-width: 860px) 20vw, (min-width: 640px) 25vw, 33vw"
						title={entry.title}
						fluid
						loading={item.index < 6 ? 'eager' : 'lazy'}
						fetchpriority={item.index < 6 ? 'low' : undefined}
					/>
				</div>
				<div class="diary-info">
					<h4>
						{entry.title}{#if entry.year}&nbsp;<span class="entry-year">{entry.year}</span>{/if}
					</h4>
					<p class="sr-only">
						{kindLabel(entry)}{#if entry.author}, {entry.kind === 'movie' ? 'directed by' : 'by'} {entry.author}{/if}, {item.fullDate}
					</p>
					{#if (entry.kind === 'show' && entry.season_number !== null) || entry.rating !== null || item.badge || entry.dnf || item.cardDate}
						<div class="diary-meta-row">
							<span class="diary-eval">
								{#if entry.kind === 'show' && entry.season_number !== null}
									<span class="entry-season" aria-hidden="true">S{entry.season_number}</span>
								{/if}
								{#if entry.rating !== null}
									<span class="diary-stars" aria-label="Rated {entry.rating} out of 5">{ratingStars(entry.rating)}</span>
								{/if}
								{#if item.badge}
									<span class="entry-repeat" title={item.badge.label}>
										{#if item.badge.rewatch}<Icon name="repeat" size={11} />{/if}
										{#if item.badge.spent}<span class="repeat-spent" aria-hidden="true">{item.badge.spent}</span>{/if}
										<span class="sr-only">{item.badge.label}</span>
									</span>
								{/if}
								{#if entry.dnf}
									<span class="entry-dnf" title="Did not finish">DNF</span>
								{/if}
							</span>
							{#if item.cardDate}
								<span class="diary-day" aria-hidden="true">{item.cardDate}</span>
							{/if}
						</div>
					{/if}
				</div>
			</article>
		{/each}
	{:else}
		<section class="diary-empty">
			<h4>No entries in this slice.</h4>
			<p>The filters are narrowing the ledger to zero.</p>
			<a class="diary-button" href="/stats" data-sveltekit-reload>Show everything</a>
		</section>
	{/each}
</div>

<div class="diary-end" bind:this={sentinel}>
	{#if !enhanced}
		{#if cursor || next}
			<nav class="diary-pager" aria-label="Diary pages">
				{#if cursor}
					<a class="pager-step" href="{statsHref(kind, preset)}#stats-diary">← Latest</a>
				{/if}
				{#if next}
					<a class="pager-step" href="{statsHref(kind, preset, next)}#stats-diary" rel="next">Older entries →</a>
				{/if}
			</nav>
		{:else if entries.length}
			<p>The end is just the beginning.</p>
		{/if}
	{:else if loading}
		<p role="status">Loading entries…</p>
	{:else if failure}
		<p role="alert">{failure}</p>
		<button class="diary-button" onclick={() => loadMore()}>Try again</button>
	{:else if next}
		<button class="diary-button" onclick={() => loadMore()}>More entries</button>
	{:else if entries.length}
		<p>The end is just the beginning.</p>
	{/if}
</div>
<p class="sr-only" aria-live="polite">{announcement}</p>

<style>
	/* Continuous contact sheet: 3-up on mobile phones, scaling smoothly up to
	   7-up on wide desktops, with inline period tiles flowing inside the grid. */
	.diary {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px 8px;
	}
	@media (max-width: 319px) {
		.diary {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (min-width: 640px) {
		.diary {
			grid-template-columns: repeat(4, minmax(0, 1fr));
			gap: 12px 10px;
		}
	}
	@media (min-width: 860px) {
		.diary {
			grid-template-columns: repeat(5, minmax(0, 1fr));
		}
	}
	@media (min-width: 1080px) {
		.diary {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
	}
	@media (min-width: 1260px) {
		.diary {
			grid-template-columns: repeat(7, minmax(0, 1fr));
		}
	}
	.diary[aria-busy='true'] {
		opacity: 0.72;
	}

	/* Inline period divider tile: crisp cinema clapperboard/slate frame so
	   period boundaries stand out cleanly from poster cards. */
	.period-tile {
		min-width: 0;
		display: flex;
		flex-direction: column;
		border: 2px solid var(--cinema-frame-strong, #4d466b);
		background: var(--cinema-tile, #111019);
		box-shadow: var(--site-shadow-sm);
		user-select: none;
	}
	.period-rule {
		height: 5px;
		background: var(--cinema-emerald, #2ecc8f);
		border-bottom: 2px solid var(--site-outline);
	}
	.period-tile.is-fuzzy .period-rule {
		background: #e5a93c;
	}
	.period-tile.is-unknown .period-rule {
		background: #7c7596;
	}
	.period-body {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding: 16px 12px;
	}
	.period-heading {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.period-month {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(26px, 2.6vw, 36px);
		font-weight: 800;
		line-height: 0.92;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--heading, #f5f3fa);
	}
	.period-year {
		font-family: CommitMono, monospace;
		font-size: 13px;
		font-weight: 700;
		line-height: 1.2;
		color: var(--muted, #9891ae);
		font-variant-numeric: tabular-nums;
	}
	.period-prefix {
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 12.5px;
		font-weight: 500;
		line-height: 1.25;
		color: var(--muted, #9891ae);
	}
	.period-fuzzy-year {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(24px, 2.4vw, 32px);
		font-weight: 800;
		line-height: 0.95;
		letter-spacing: 0.01em;
		color: var(--heading, #f5f3fa);
		font-variant-numeric: tabular-nums;
	}
	.period-unknown {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(18px, 1.7vw, 22px);
		font-weight: 800;
		line-height: 1.15;
		color: var(--heading, #f5f3fa);
	}
	.period-foot {
		padding: 7px 12px 9px;
		border-top: 1px solid var(--cinema-rule, rgb(245 243 250 / 0.14));
		font-family: CommitMono, monospace;
		font-size: 11px;
		font-weight: 700;
		color: var(--muted, #9891ae);
		font-variant-numeric: tabular-nums;
	}

	/* ------------------------------------------------------------- cards */
	.diary-card {
		min-width: 0;
		background: var(--cinema-surface, #1d1b29);
		border: 2px solid var(--cinema-frame, #3b3654);
		box-shadow: var(--site-shadow-sm);
		display: flex;
		flex-direction: column;
	}
	.diary-stripe {
		height: 3px;
		background: var(--kind-fill, #2ecc8f);
		border-bottom: 1px solid var(--site-outline);
	}
	@media (prefers-reduced-motion: no-preference) {
		.diary-card {
			transition:
				transform 130ms cubic-bezier(0.16, 1, 0.3, 1),
				box-shadow 130ms cubic-bezier(0.16, 1, 0.3, 1),
				border-color 130ms,
				background-color 130ms;
		}
		.diary-card:hover {
			transform: translate(-2px, -2px);
			border-color: var(--cinema-frame-strong, #4d466b);
			box-shadow: 5px 5px 0 var(--site-outline);
		}
	}
	.diary-card:hover {
		background: var(--cinema-surface-raised, #2c2740);
	}
	.diary-poster {
		--monogram-size: 44px;
	}
	.diary-info {
		display: flex;
		flex-direction: column;
		flex: 1;
		padding: 8px 9px 9px;
	}
	.diary-info h4 {
		margin: 0;
		font-size: 13px;
		font-weight: 750;
		line-height: 1.25;
		letter-spacing: -0.01em;
		color: var(--heading, #f5f3fa);
		overflow-wrap: break-word;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.entry-year {
		font-size: 11.5px;
		font-weight: 550;
		color: var(--muted, #9891ae);
		font-variant-numeric: tabular-nums;
	}
	.entry-season {
		display: inline-flex;
		align-items: center;
		padding: 1px 4px;
		background: #f2b84b;
		color: var(--site-outline);
		font-family: CommitMono, monospace;
		font-size: 10px;
		font-weight: 700;
		line-height: 1.25;
		white-space: nowrap;
	}
	.diary-meta-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 3px 4px;
		margin-top: auto;
		padding-top: 7px;
	}
	.diary-eval {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
		min-width: 0;
	}
	.diary-stars {
		font-size: 12px;
		line-height: 1;
		letter-spacing: 0.01em;
		color: var(--cinema-gold, #f5c84c);
	}
	/* Quiet, borderless inline indicator: pairs repeat icon + creds spent
	   cleanly in the card's own palette without adding a clashing pill box. */
	.entry-repeat {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		padding: 1px 4px;
		background: rgb(245 243 250 / 0.08);
		color: var(--ink, #ccc6dc);
		font-family: CommitMono, monospace;
		font-size: 10px;
		font-weight: 700;
		line-height: 1.25;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.entry-repeat :global(svg) {
		color: var(--muted, #9891ae);
	}
	.entry-dnf {
		display: inline-flex;
		align-items: center;
		padding: 1.5px 4px;
		border: 1.5px solid var(--cinema-rule, rgb(245 243 250 / 0.14));
		background: var(--cinema-tile, #111019);
		color: var(--muted, #9891ae);
		font-family: CommitMono, monospace;
		font-size: 9.5px;
		font-weight: 700;
		line-height: 1.15;
		letter-spacing: 0.04em;
	}
	.diary-day {
		margin-left: auto;
		font-size: 11px;
		font-weight: 600;
		color: var(--muted, #9891ae);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	/* --------------------------------------------------------- pagination */
	.diary-end {
		text-align: center;
		padding: 32px 0 4px;
		font-size: 14.5px;
		font-weight: 650;
		color: var(--muted, #9891ae);
	}
	.diary-end p {
		margin: 0 0 12px;
	}
	.diary-pager {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 10px;
	}
	.diary-pager.top {
		justify-content: flex-start;
		margin-bottom: 14px;
	}
	.pager-step,
	.diary-button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 44px;
		padding: 8px 20px;
		border: 2px solid var(--cinema-frame-strong, #4d466b);
		background: var(--cinema-surface, #1d1b29);
		color: var(--heading, #f5f3fa);
		font: inherit;
		font-size: 14.5px;
		font-weight: 750;
		text-decoration: none;
		box-shadow: var(--site-shadow-sm);
		transition:
			background-color 110ms,
			color 110ms,
			border-color 110ms,
			transform 110ms;
	}
	.pager-step:hover,
	.diary-button:hover {
		background: var(--cinema-emerald, #2ecc8f);
		border-color: var(--site-outline);
		color: var(--site-outline);
	}
	.pager-step:active,
	.diary-button:active {
		transform: translate(3px, 3px);
		box-shadow: none;
	}
	.diary-empty {
		grid-column: 1 / -1;
		padding: 28px 24px;
		background: var(--cinema-surface, #1d1b29);
		border: 3px solid var(--site-outline);
		box-shadow:
			inset 0 1px 0 var(--cinema-edge, rgb(255 255 255 / 0.09)),
			var(--site-shadow-lg);
	}
	.diary-empty h4 {
		font-size: clamp(22px, 3vw, 28px);
		font-weight: 850;
		letter-spacing: -0.02em;
		margin: 0 0 8px;
		color: var(--heading, #f5f3fa);
	}
	.diary-empty p {
		margin: 0 0 18px;
		font-size: 15px;
		line-height: 1.6;
		color: var(--muted, #9891ae);
	}

	@media (max-width: 760px) {
		.diary {
			gap: 8px 7px;
		}
		.diary-card,
		.period-tile {
			box-shadow: 2px 2px 0 var(--site-outline);
		}
		.diary-poster {
			--monogram-size: 28px;
		}
		.diary-info {
			padding: 5px 6px 6px;
		}
		.diary-info h4 {
			font-size: 11.5px;
			line-height: 1.2;
		}
		.entry-year {
			font-size: 10px;
		}
		.entry-season {
			font-size: 9px;
			padding: 0 3px;
		}
		.diary-meta-row {
			padding-top: 5px;
			gap: 2px 4px;
		}
		.diary-stars {
			font-size: 10.5px;
			letter-spacing: 0;
		}
		.entry-repeat {
			font-size: 9.5px;
			padding: 1px 3px;
			gap: 2px;
		}
		.diary-day {
			font-size: 10px;
		}
		.period-body {
			padding: 10px 8px;
		}
		.period-month {
			font-size: clamp(22px, 6.2vw, 28px);
		}
		.period-year {
			font-size: 11px;
		}
		.period-fuzzy-year {
			font-size: clamp(20px, 5.8vw, 26px);
		}
		.period-prefix {
			font-size: 10.5px;
		}
		.period-unknown {
			font-size: 15px;
		}
		.period-foot {
			padding: 5px 8px 6px;
			font-size: 10px;
		}
	}
</style>
