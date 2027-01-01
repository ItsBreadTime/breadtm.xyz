<script lang="ts">
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import type { PageData, Snapshot } from './$types';
	import type { Post, ArchivePage } from '$lib/publishing/types';
	import { archiveHref, dateLabel, SITE_URL } from '$lib/publishing/model';
	import ArchiveControls from '$lib/publishing/ArchiveControls.svelte';
	import Icon from '$lib/publishing/Icon.svelte';
	import { ARTICLE_COVER_SIZES, ENTRY_COVER_SIZES, FEATURE_COVER_SIZES } from '$lib/publishing/imageSizes';

	let { data }: { data: PageData } = $props();

	// svelte-ignore state_referenced_locally
	let searchValue = $state(data.query);
	let announcement = $state('');
	let sentinel = $state<HTMLDivElement>();
	let controller: AbortController | undefined;
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	let searching = $state(false);
	// svelte-ignore state_referenced_locally
	let entries = $state<Post[]>(data.posts);
	// svelte-ignore state_referenced_locally
	let next = $state<string | null>(data.next);
	let loading = $state(false);
	let failure = $state('');
	let failedSearch: string | undefined;
	let live = $state<{ query: string; total: number } | undefined>();
	const liveQuery = $derived(live ? live.query : data.query);
	const liveTotal = $derived(live ? live.total : data.total);
	const currentHref = $derived(archiveHref(liveQuery, 'all', data.topic));
	const filtered = $derived(Boolean(liveQuery || data.topic));
	// An archive with no posts at all gets no search, filters or second RSS button: just the empty note.
	const archiveEmpty = $derived(!filtered && data.total === 0 && entries.length === 0);

	$effect(() => {
		controller?.abort();
		if (searchTimer) clearTimeout(searchTimer);
		searchValue = data.query;
		announcement = '';
		failure = '';
		failedSearch = undefined;
		searching = false;
		live = undefined;
		entries = data.posts;
		next = data.next;
	});

	type SnapshotState = { entries: Post[]; next: string | null; revision: string; key: string };
	export const snapshot: Snapshot<SnapshotState> = {
		capture: () => ({ entries: $state.snapshot(entries), next, revision: data.revision, key: currentHref }),
		restore: (value) => {
			if (value.key !== currentHref) return;
			if (value.revision === data.revision) {
				entries = value.entries;
				next = value.next;
			}
		}
	};

	async function loadMore() {
		if (!next || loading) return;
		controller?.abort();
		const request = new AbortController();
		controller = request;
		loading = true;
		failure = '';
		failedSearch = undefined;
		try {
			const url = archiveHref(liveQuery, 'all', data.topic, next).replace('/blogs?', '/blogs/archive.json?');
			const response = await fetch(url, { signal: request.signal });
			if (!response.ok)
				throw new Error(
					response.status === 409
						? 'The journal has changed. Refresh to see the latest entries.'
						: 'More entries could not be loaded.'
				);
			const batch: ArchivePage = await response.json();
			if (batch.revision !== data.revision) throw new Error('The journal has changed. Refresh to see the latest entries.');
			const existing = new Set(entries.map((p) => p.slug));
			const extra = batch.posts.filter((p) => !existing.has(p.slug));
			entries = [...entries, ...extra];
			next = batch.next;
			announcement = `${extra.length} more entries loaded.`;
		} catch (error) {
			if (!request.signal.aborted) failure = error instanceof Error ? error.message : 'More entries could not be loaded.';
		} finally {
			if (controller === request) loading = false;
		}
	}

	async function runSearch(query: string) {
		if (searchTimer) clearTimeout(searchTimer);
		controller?.abort();
		const request = new AbortController();
		controller = request;
		const params = new URLSearchParams();
		if (query) params.set('q', query);
		if (data.topic) params.set('topic', data.topic);
		replaceState(`/blogs${params.size ? `?${params}` : ''}`, {});
		loading = true;
		searching = true;
		failure = '';
		failedSearch = undefined;
		try {
			const response = await fetch(`/blogs/archive.json?${params}`, { signal: request.signal });
			if (!response.ok) throw new Error('Search is unavailable right now.');
			const batch: ArchivePage = await response.json();
			if (request.signal.aborted) return;
			entries = batch.posts;
			next = batch.next;
			live = { query, total: batch.total };
			announcement = `${batch.total} ${batch.total === 1 ? 'entry' : 'entries'} found.`;
		} catch (error) {
			if (!request.signal.aborted) {
				failedSearch = query;
				failure = error instanceof Error ? error.message : 'Search is unavailable right now.';
			}
		} finally {
			if (controller === request) {
				loading = false;
				searching = false;
			}
		}
	}

	function handleSearchInput(value: string) {
		if (searchTimer) clearTimeout(searchTimer);
		searchTimer = setTimeout(() => void runSearch(value.trim()), 160);
	}

	// Unfiltered view leads with a monograph spread; remaining pieces stack in a gap-free editorial ledger.
	const feature = $derived(filtered ? undefined : entries[0]);
	const rows = $derived(feature ? entries.slice(1) : entries);

	const coverRatio = (cover: Post['cover']) =>
		cover?.width && cover.height ? cover.width / cover.height : undefined;
	const entryHref = (post: Post) => `/blogs/${post.slug}?from=${encodeURIComponent(currentHref + '#entry-' + post.slug)}`;
	// Hovering an entry warms its article cover at the size the article renders it (see prefetchLinkImage).
	const coverPrefetch = (post: Post) =>
		post.cover
			? {
					'data-prefetch-image': post.cover.src,
					'data-prefetch-srcset': post.cover.srcset,
					'data-prefetch-sizes': ARTICLE_COVER_SIZES
				}
			: {};

	let bottomArmed = true;
	onMount(() => {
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
			observer.disconnect();
			controller?.abort();
			if (searchTimer) clearTimeout(searchTimer);
		};
	});
</script>

<svelte:head>
	<title>Blogs · BreadTM</title>
	<meta name="description" content="Essays, experiments, and other interests from BreadTM." />
	<link rel="canonical" href={`${SITE_URL}/blogs`} />
</svelte:head>

{#snippet clickableTopics(post: Post, includeKind = true)}
	{#if (includeKind && post.kind === 'interactive') || post.topics.length}
		<ul class="card-topics" aria-label="Topics">
			{#if includeKind && post.kind === 'interactive'}
				<li><span class="kind-chip">Interactive</span></li>
			{/if}
			{#each post.topics as topic (topic)}
				<li>
					<a
						href={archiveHref(liveQuery, 'all', data.topic === topic ? '' : topic)}
						aria-current={data.topic === topic ? 'true' : undefined}
					>
						<span>{topic}</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

{#snippet spoilerLine(post: Post)}
	{#if post.spoilers.length}
		<p class="entry-spoilers">
			<span class="spoiler-mark" aria-hidden="true"><Icon name="warning" size={14} /></span>
			<span>Spoilers: {post.spoilers.map((s) => s.work).join(', ')}</span>
		</p>
	{/if}
{/snippet}

{#snippet dateStamp(value: string)}
	<div class="date-stamp" aria-hidden="true">
		<strong>{dateLabel(value, { day: '2-digit', month: undefined, year: undefined })}</strong>
		<div class="date-stamp-sub">
			<span>{dateLabel(value, { day: undefined, month: 'short', year: undefined })}</span>
			<span>{dateLabel(value, { day: undefined, month: undefined, year: 'numeric' })}</span>
		</div>
	</div>
{/snippet}

<main id="main-content" class="journal-stage">
	<header class="masthead-block">
		<div class="journal-shell masthead-row">
			<h1>Blogs</h1>
			{#if !archiveEmpty}
				<div class="masthead-tools">
					<span class="entry-tally" class:is-filtered={filtered}>
						<b>{liveTotal}</b>
						<span>{liveTotal === 1 ? 'entry' : 'entries'}</span>
					</span>
					<a href="/blogs/rss.xml" class="rss-link" data-sveltekit-reload aria-label="Subscribe to the BreadTM blog RSS feed">
						<Icon name="rss" size={14} />
						<span>RSS</span>
					</a>
				</div>
			{/if}
		</div>
	</header>

	<div class="journal-shell journal-body">
		{#if !archiveEmpty}
			<div class="controls-bar">
				<ArchiveControls
					bind:searchValue
					query={liveQuery}
					topic={data.topic}
					topics={data.topics}
					onsearchinput={handleSearchInput}
					onsearchsubmit={(q) => void runSearch(q)}
				/>
			</div>
		{/if}

		{#if data.notice}
			<p class="archive-notice">{data.notice}</p>
		{/if}
		{#if searching}
			<p class="search-status" role="status">Searching…</p>
		{/if}
		{#if filtered}
			<div class="search-summary">
				<p>
					<strong>{liveTotal}</strong> {liveTotal === 1 ? 'entry' : 'entries'}{liveQuery ? ` matching “${liveQuery}”` : ''}{data.topic
						? ` in ${data.topic}`
						: ''}
				</p>
				<a href="/blogs" data-sveltekit-reload>Clear filters</a>
			</div>
		{/if}

		{#if feature}
			<article
				class="feature"
				class:has-cover={feature.cover}
				id={`entry-${feature.slug}`}
				aria-busy={searching}
			>
				<div class="feature-body">
					<div class="feature-copy">
						{#if !feature.cover}
							<div class="compact-head">
								{@render dateStamp(feature.effectiveDate)}
								<div class="compact-flags">
									<span class="latest-badge">Latest</span>
									{#if feature.kind === 'interactive'}
										<span class="kind-chip">Interactive</span>
									{/if}
									{#if feature.updated}
										<span class="meta-text">Edited</span>
									{/if}
									{#if feature.minutes}
										<span class="meta-text">{feature.minutes} min</span>
									{/if}
								</div>
							</div>
						{:else}
							<div class="feature-meta">
								<span class="latest-badge">Latest</span>
								<time datetime={feature.published}>{dateLabel(feature.published)}</time>
								{#if feature.updated}
									<span>Edited <time datetime={feature.updated}>{dateLabel(feature.updated)}</time></span>
								{/if}
								{#if feature.minutes}
									<span>{feature.minutes} min read</span>
								{/if}
							</div>
						{/if}

						<h2><a href={entryHref(feature)} {...coverPrefetch(feature)}>{feature.title}</a></h2>
						{#if feature.description}
							<p class="feature-summary">{feature.description}</p>
						{/if}
						{@render spoilerLine(feature)}
						{#if !feature.cover}
							<time class="sr-only" datetime={feature.effectiveDate}>{dateLabel(feature.effectiveDate)}</time>
						{/if}
						<div class="feature-foot">
							{@render clickableTopics(feature, Boolean(feature.cover))}
							<span class="feature-cue" aria-hidden="true">
								{feature.kind === 'interactive' ? 'Open' : 'Read'} <Icon name="arrow-right" size={14} />
							</span>
						</div>
					</div>

					{#if feature.cover}
						<div
							class="feature-cover"
							class:has-ratio={Boolean(coverRatio(feature.cover))}
							style:--cover-ratio={coverRatio(feature.cover)}
							aria-hidden="true"
						>
							<img
								src={feature.cover.src}
								srcset={feature.cover.srcset}
								style:background-image={feature.cover.placeholder}
								style:background-size="cover"
								style:background-position="center"
								sizes={FEATURE_COVER_SIZES}
								decoding="async"
								alt=""
								loading="eager"
								fetchpriority="high"
								width={feature.cover.width}
								height={feature.cover.height}
							/>
						</div>
					{/if}
				</div>
			</article>
		{/if}

		{#if rows.length}
			<section
				class="entries-section"
				aria-label={feature ? 'More posts' : 'Matching posts'}
				aria-busy={searching}
			>
				<div class="post-list">
					{#each rows as post (post.slug)}
						<article
							class="post-card"
							class:has-cover={post.cover}
							id={`entry-${post.slug}`}
						>
							<div class="card-frame">
								<div class="date-rail card-date-rail" aria-hidden="true">
									<strong>{dateLabel(post.effectiveDate, { day: '2-digit', month: undefined, year: undefined })}</strong>
									<span>{dateLabel(post.effectiveDate, { day: undefined, month: 'short', year: undefined })}</span>
									<span>{dateLabel(post.effectiveDate, { day: undefined, month: undefined, year: 'numeric' })}</span>
								</div>

								<div class="card-body">
									<h3><a href={entryHref(post)} {...coverPrefetch(post)}>{post.title}</a></h3>
									{#if post.description}
										<p class="card-summary">{post.description}</p>
									{/if}
									{@render spoilerLine(post)}
									<div class="card-foot">
										{@render clickableTopics(post, true)}
										<div class="card-meta">
											<time class="card-mobile-date" datetime={post.effectiveDate}>{dateLabel(post.effectiveDate)}</time>
											{#if post.updated}
												<span class="meta-item">Edited</span>
											{/if}
											{#if post.minutes}
												<span class="meta-item">{post.minutes} min read</span>
											{/if}
										</div>
									</div>
								</div>

								{#if post.cover}
									<div
										class="card-cover"
										class:has-ratio={Boolean(coverRatio(post.cover))}
										style:--cover-ratio={coverRatio(post.cover)}
										aria-hidden="true"
									>
										<img
											src={post.cover.src}
											srcset={post.cover.srcset}
											style:background-image={post.cover.placeholder}
											style:background-size="cover"
											style:background-position="center"
											sizes={ENTRY_COVER_SIZES}
											decoding="async"
											alt=""
											loading="lazy"
											width={post.cover.width}
											height={post.cover.height}
										/>
									</div>
								{/if}
							</div>
						</article>
					{/each}
				</div>
			</section>
		{:else if !feature}
			<section class="journal-empty">
				<div class="empty-body">
					<h2>{filtered ? 'Nothing turned up.' : "There's nothing out there..."}</h2>
					<p>{filtered ? 'Try another search, or come back to all posts.' : 'Perhaps next month?'}</p>
					{#if filtered}
						<a class="lib-button" href="/blogs" data-sveltekit-reload>Show all posts</a>
					{:else}
						<a class="lib-button" href="/blogs/rss.xml" data-sveltekit-reload><Icon name="rss" size={16} /> Follow via RSS</a>
					{/if}
				</div>
			</section>
		{/if}

		<div class="archive-end" bind:this={sentinel}>
			{#if loading}
				<p role="status">Loading entries…</p>
			{:else if failure}
				<p role="alert">{failure}</p>
				{#if failure.includes('changed')}
					<a class="lib-button" href={currentHref} data-sveltekit-reload>Refresh</a>
				{:else}
					<button
						type="button"
						class="lib-button"
						onclick={() => (failedSearch !== undefined ? runSearch(failedSearch) : loadMore())}
					>
						Try again
					</button>
				{/if}
			{:else if next}
				<a
					class="lib-button"
					href={archiveHref(liveQuery, 'all', data.topic, next)}
					onclick={(event) => {
						event.preventDefault();
						void loadMore();
					}}
				>
					More entries <Icon name="chevron" size={16} />
				</a>
			{:else if entries.length > 1}
				<div class="end-divider">
					<span class="end-note">You’ve reached the beginning.</span>
				</div>
			{/if}
		</div>
		<p class="sr-only" aria-live="polite">{announcement}</p>
	</div>
</main>

<style>
	.journal-stage {
		min-height: calc(100dvh - 72px);
		padding: 0 0 64px;
		color: var(--ink);
		overflow-x: clip;
	}
	.journal-shell {
		width: var(--site-shell-width);
		margin: 0 auto;
	}

	/* ---------------------------------------------------------- masthead */
	.masthead-block {
		background: var(--masthead);
		border-bottom: var(--site-bw-sm, 2px) solid var(--frame);
		box-shadow: 0 4px 0 var(--site-outline);
		padding: var(--site-masthead-pad-y) 0;
	}
	.masthead-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 20px;
		min-height: var(--site-masthead-min-h);
	}
	.masthead-row h1 {
		margin: 0;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: var(--site-masthead-title-size);
		font-weight: 800;
		line-height: 1;
		letter-spacing: 0;
		color: var(--masthead-ink);
	}
	.masthead-tools {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.entry-tally {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		color: var(--masthead-muted);
		font-family: CommitMono, monospace;
		font-size: 12.5px;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.entry-tally.is-filtered {
		color: var(--masthead-ink);
	}
	.entry-tally b {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: 15px;
		font-weight: 800;
		line-height: 1;
		color: var(--accent-bright);
	}
	.rss-link {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: 36px;
		padding: 0 13px;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--paper);
		color: var(--heading);
		font-size: 13px;
		font-weight: 800;
		line-height: 1;
		text-decoration: none;
		box-shadow: var(--ctrl-shadow);
		transition:
			background-color 110ms,
			border-color 110ms,
			color 110ms,
			transform 110ms ease-out,
			box-shadow 110ms ease-out;
	}
	.rss-link::before,
	.lib-button::before {
		content: '';
		position: absolute;
		inset: -6px -3px -3px -6px;
	}
	@media (hover: hover) {
		.rss-link:hover {
			background: var(--accent);
			border-color: var(--site-outline);
			color: var(--accent-ink);
			transform: translate(-1px, -1px);
			box-shadow: 4px 4px 0 var(--site-outline);
		}
	}
	.rss-link:focus-visible {
		outline: 3px solid var(--accent-bright);
		outline-offset: 3px;
	}
	.rss-link:active {
		transform: translate(3px, 3px);
		box-shadow: none;
	}

	/* -------------------------------------------------------------- body */
	.journal-body {
		padding-top: 20px;
	}
	.controls-bar {
		margin-bottom: 18px;
	}
	.archive-notice,
	.search-summary {
		margin: 0 0 18px;
		padding: 10px 14px;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--panel);
		box-shadow: var(--ctrl-shadow);
		font-size: 14px;
		color: var(--heading);
	}
	.search-summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 6px 16px;
	}
	.search-summary p {
		margin: 0;
	}
	.search-summary strong {
		font-family: CommitMono, monospace;
		font-variant-numeric: tabular-nums;
		color: var(--accent-bright);
	}
	.search-summary a {
		font-family: CommitMono, monospace;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--accent-bright);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.search-status {
		display: inline-block;
		margin: 0 0 14px;
		padding: 5px 12px;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--paper);
		font-family: CommitMono, monospace;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--muted);
	}

	/* -------------------------------------------------- clickable topics */
	.card-topics {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.kind-chip {
		display: inline-flex;
		align-items: center;
		min-height: 22px;
		padding: 3px 8px;
		border: 1.5px solid var(--frame-strong);
		background: var(--plate);
		color: var(--heading);
		font-size: 10.5px;
		font-weight: 850;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		line-height: 1;
	}
	.card-topics a {
		display: inline-flex;
		align-items: center;
		min-height: 26px;
		padding: 2px 9px;
		border: 1.5px solid var(--frame);
		background: var(--bay);
		color: var(--heading);
		font-size: 12px;
		font-weight: 750;
		line-height: 1;
		text-decoration: none;
		transition:
			background-color 110ms,
			border-color 110ms,
			color 110ms;
	}
	.card-topics a:hover {
		border-color: var(--accent);
		background: var(--hover);
	}
	.card-topics a[aria-current] {
		border-color: var(--site-outline);
		background: var(--accent);
		color: var(--accent-ink);
	}

	/* --------------------------------------------------- spoiler warning */
	.entry-spoilers {
		display: inline-flex;
		align-items: stretch;
		width: fit-content;
		max-width: 100%;
		margin: 12px 0 0;
		border: 2px solid var(--amber);
		background: var(--plate);
		color: var(--heading);
		font-size: 12.5px;
		font-weight: 750;
		line-height: 1.35;
	}
	.spoiler-mark {
		display: grid;
		place-items: center;
		padding: 3px 8px;
		background: var(--amber);
		border-right: 2px solid var(--site-outline);
		color: var(--amber-ink);
	}
	.entry-spoilers > span:last-child {
		padding: 3px 9px;
	}

	/* ----------------------------------- aligned compact date lockup */
	/* Optical match: Orbitron 28px numerals have ~21px cap-height; stacked 10.5px CommitMono
	   month/year spans ~21px total height, so align-items: center locks top-to-top and bottom-to-bottom. */
	.date-stamp {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		user-select: none;
	}
	.date-stamp strong {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: 28px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		line-height: 0.9;
		letter-spacing: 0;
		color: var(--accent-bright);
	}
	.date-stamp-sub {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		font-family: CommitMono, monospace;
		font-size: 10.5px;
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--heading);
	}
	.date-stamp-sub span:last-child {
		color: var(--muted);
	}

	.compact-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 14px;
	}
	.compact-flags {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 10px;
	}
	.meta-text {
		font-family: CommitMono, monospace;
		font-size: 11.5px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		line-height: 1;
		color: var(--muted);
	}
	.meta-text + .meta-text::before {
		content: '·';
		margin-right: 10px;
		opacity: 0.55;
	}

	/* --------------------------------------------- lead monograph spread */
	.feature {
		position: relative;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		border-top: 4px solid var(--accent);
		background: var(--paper);
		box-shadow:
			inset 0 1px 0 var(--edge),
			var(--panel-shadow);
		transition:
			transform 130ms ease-out,
			box-shadow 130ms ease-out,
			border-color 130ms,
			background-color 130ms;
	}
	.feature[aria-busy='true'],
	.entries-section[aria-busy='true'] {
		opacity: 0.72;
	}
	/* Only reserve an image column when the lead post actually has a cover image.
	   The media column hugs the image's natural aspect ratio from 9:16 through 16:9+ with zero cropping. */
	.feature-body {
		display: block;
	}
	.feature.has-cover .feature-body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
	}
	.feature-cover {
		--media-h: 290px;
		--media-max-w: min(46vw, 516px);
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
		background: var(--plate);
		border-left: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.feature-cover img {
		display: block;
		width: auto;
		height: auto;
		max-width: var(--media-max-w);
		max-height: var(--media-h);
		object-fit: contain;
	}
	.feature-cover.has-ratio img {
		width: min(var(--media-max-w), calc(var(--media-h) * var(--cover-ratio)));
		max-width: var(--media-max-w);
		height: auto;
		aspect-ratio: var(--cover-ratio);
	}

	.feature-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding: 22px 26px 20px;
	}
	.feature-copy .compact-head {
		margin-bottom: 14px;
		padding-bottom: 12px;
		border-bottom: 1.5px solid var(--rule);
	}
	.feature h2 {
		margin: 0;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(23px, 2.5vw, 34px);
		font-weight: 800;
		line-height: 1.14;
		letter-spacing: 0;
		text-wrap: balance;
		color: var(--heading);
		overflow-wrap: break-word;
	}
	.feature h2 a,
	.post-card h3 a {
		color: inherit;
		text-decoration: none;
	}
	.feature h2 a::after,
	.post-card h3 a::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
	}
	.feature h2 a:focus-visible,
	.post-card h3 a:focus-visible {
		outline: none;
	}
	.feature h2 a:focus-visible::after,
	.post-card h3 a:focus-visible::after {
		outline: 3px solid var(--accent-bright);
		outline-offset: 3px;
	}
	.feature-summary {
		margin: 10px 0 0;
		font-size: 16px;
		line-height: 1.55;
		color: var(--ink);
		max-width: 62ch;
		text-wrap: pretty;
	}
	.feature-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 10px;
		margin: 0 0 12px;
		font-family: CommitMono, monospace;
		font-size: 12px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.feature-meta > :not(.latest-badge) + :not(.latest-badge)::before {
		content: '·';
		margin-right: 10px;
		opacity: 0.55;
	}
	.latest-badge {
		display: inline-flex;
		align-items: center;
		padding: 3px 7px;
		border: 1.5px solid var(--site-outline);
		background: var(--accent);
		color: var(--accent-ink);
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 10.5px;
		font-weight: 850;
		letter-spacing: 0.08em;
		line-height: 1;
		text-transform: uppercase;
	}
	.feature-foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 14px;
		margin-top: auto;
		padding-top: 16px;
		border-top: 1.5px solid var(--rule);
	}
	.feature-cue {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
		font-size: 13.5px;
		font-weight: 800;
		color: var(--accent-bright);
		transition: transform 110ms ease-out;
	}
	@media (hover: hover) {
		.feature:hover {
			background: var(--hover);
			border-color: var(--accent);
			transform: translate(-2px, -2px);
			box-shadow:
				inset 0 1px 0 var(--edge),
				9px 9px 0 var(--site-outline);
		}
		.feature:hover h2 a {
			color: var(--accent-bright);
		}
		.feature:hover .feature-cue {
			transform: translateX(3px);
		}
	}
	.feature:active {
		transform: translate(2px, 2px);
		box-shadow: 2px 2px 0 var(--site-outline);
	}

	/* ------------------------------------------- gap-free editorial ledger */
	.entries-section {
		margin-top: 22px;
	}
	.entries-section:first-child,
	.controls-bar + .entries-section,
	.search-summary + .entries-section {
		margin-top: 0;
	}

	.post-list {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.post-card {
		position: relative;
		min-width: 0;
		border: var(--site-bw-sm, 2px) solid var(--frame);
		background: var(--paper);
		box-shadow:
			inset 0 1px 0 var(--edge),
			var(--card-shadow);
		transition:
			transform 130ms ease-out,
			box-shadow 130ms ease-out,
			border-color 130ms,
			background-color 130ms;
	}
	.card-frame {
		display: grid;
		grid-template-columns: 84px minmax(0, 1fr);
		min-width: 0;
	}
	.post-card.has-cover .card-frame {
		grid-template-columns: 84px minmax(0, 1fr) auto;
	}
	.card-date-rail {
		padding: 18px 8px 16px;
		gap: 4px;
		border-right: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.card-date-rail strong {
		font-size: 28px;
		color: var(--heading);
	}

	/* Uncropped media plate: accommodates 9:16 portrait through 16:9+ landscape at consistent height. */
	.card-cover {
		--media-h: 236px;
		--media-max-w: min(40vw, 420px);
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
		background: var(--plate);
		border-left: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.card-cover img {
		display: block;
		width: auto;
		height: auto;
		max-width: var(--media-max-w);
		max-height: var(--media-h);
		object-fit: contain;
	}
	.card-cover.has-ratio img {
		width: min(var(--media-max-w), calc(var(--media-h) * var(--cover-ratio)));
		max-width: var(--media-max-w);
		height: auto;
		aspect-ratio: var(--cover-ratio);
	}

	.card-body {
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding: 18px 22px 16px;
	}
	.post-card h3 {
		margin: 0;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(19px, 1.6vw, 22px);
		font-weight: 800;
		line-height: 1.22;
		letter-spacing: 0;
		text-wrap: balance;
		color: var(--heading);
		overflow-wrap: break-word;
	}
	.post-card h3 a:visited {
		color: #e6dcd0;
	}
	.card-summary {
		margin: 8px 0 0;
		max-width: 66ch;
		font-size: 15px;
		line-height: 1.54;
		color: var(--ink);
		text-wrap: pretty;
	}
	.card-foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 16px;
		margin-top: auto;
		padding-top: 14px;
		border-top: 1.5px solid var(--rule);
	}
	.card-body > :not(.card-foot):nth-last-child(2) {
		margin-bottom: 14px;
	}
	.card-meta {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		margin-left: auto;
		font-family: CommitMono, monospace;
		font-size: 11.5px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.card-mobile-date {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
		border: 0;
	}
	.meta-item + .meta-item::before {
		content: '·';
		margin-right: 10px;
		opacity: 0.55;
	}

	@media (hover: hover) {
		.post-card:hover {
			background: var(--hover);
			border-color: var(--accent);
			transform: translate(-2px, -2px);
			box-shadow:
				inset 0 1px 0 var(--edge),
				7px 7px 0 var(--site-outline);
		}
		.post-card:hover h3 a {
			color: var(--accent-bright);
		}
	}
	.post-card:active {
		transform: translate(2px, 2px);
		box-shadow: 2px 2px 0 var(--site-outline);
	}

	/* -------------------------------------------------------- empty & end */
	.journal-empty {
		max-width: 640px;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		border-top: 4px solid var(--accent);
		background: var(--paper);
		box-shadow: var(--panel-shadow);
	}
	.empty-body {
		padding: 24px 26px 26px;
	}
	.journal-empty h2 {
		margin: 0 0 8px;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(20px, 2.4vw, 26px);
		font-weight: 800;
		line-height: 1.2;
		color: var(--heading);
	}
	.journal-empty p {
		margin: 0 0 18px;
		font-size: 15px;
		line-height: 1.55;
		color: var(--ink);
		max-width: 52ch;
	}

	.archive-end {
		padding: 28px 0 4px;
		text-align: center;
		font-size: 14px;
		font-weight: 650;
		color: var(--muted);
	}
	.archive-end p {
		margin: 0 0 12px;
	}
	.end-divider {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.end-divider::before,
	.end-divider::after {
		content: '';
		flex: 1;
		height: 1.5px;
		background: var(--rule);
	}
	.end-note {
		font-family: CommitMono, monospace;
		font-size: 11.5px;
		font-weight: 700;
		color: var(--muted);
	}
	.lib-button {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 42px;
		padding: 8px 18px;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--paper);
		color: var(--heading);
		font: inherit;
		font-size: 14px;
		font-weight: 800;
		text-decoration: none;
		box-shadow: var(--ctrl-shadow);
		transition:
			background-color 110ms,
			border-color 110ms,
			color 110ms,
			transform 110ms ease-out,
			box-shadow 110ms ease-out;
	}
	@media (hover: hover) {
		.lib-button:hover {
			background: var(--accent);
			border-color: var(--site-outline);
			color: var(--accent-ink);
			transform: translate(-1px, -1px);
			box-shadow: 4px 4px 0 var(--site-outline);
		}
	}
	.lib-button:active {
		transform: translate(3px, 3px);
		box-shadow: none;
	}

	/* ---------------------------------------------------------- responsive */
	@media (prefers-reduced-motion: reduce) {
		.feature,
		.feature-cue,
		.post-card,
		.rss-link,
		.lib-button {
			transition: none;
		}
		.feature:hover,
		.feature:active,
		.feature:hover .feature-cue,
		.post-card:hover,
		.post-card:active,
		.rss-link:hover,
		.rss-link:active,
		.lib-button:hover,
		.lib-button:active {
			transform: none;
		}
	}

	@media (max-width: 1060px) {
		.feature-cover {
			--media-h: 250px;
			--media-max-w: min(44vw, 444px);
		}
		.card-cover {
			--media-h: 204px;
			--media-max-w: min(38vw, 363px);
		}
	}

	@media (max-width: 900px) {
		.feature.has-cover .feature-body {
			grid-template-columns: minmax(0, 1fr);
		}
		.feature-cover {
			order: -1;
			--media-h: min(56dvh, 380px);
			--media-max-w: 100%;
			border-left: 0;
			border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
		}
		.card-frame {
			grid-template-columns: 74px minmax(0, 1fr);
		}
		.post-card.has-cover .card-frame {
			grid-template-columns: 74px minmax(0, 1fr) auto;
		}
		.card-date-rail strong {
			font-size: 25px;
		}
		.card-cover {
			--media-h: 192px;
			--media-max-w: min(36vw, 300px);
		}
	}

	@media (max-width: 760px) {
		.masthead-row {
			gap: 8px 12px;
		}
		.masthead-tools {
			gap: 12px;
		}
		.entry-tally {
			font-size: 11.5px;
		}
		.entry-tally b {
			font-size: 14px;
		}
		.rss-link {
			height: 34px;
			padding: 0 10px;
			font-size: 12.5px;
		}
		.journal-body {
			padding-top: 12px;
		}
		.controls-bar {
			margin-bottom: 14px;
		}
		.feature {
			box-shadow: var(--card-shadow);
		}
		.feature-copy {
			padding: 16px 16px 16px;
		}
		.feature-meta {
			gap: 4px 8px;
			font-size: 11px;
		}
		.feature-meta > :not(.latest-badge) + :not(.latest-badge)::before {
			margin-right: 8px;
		}
		.feature h2 {
			font-size: clamp(20px, 6.2vw, 26px);
		}
		.feature-summary {
			font-size: 15px;
		}
		.feature-foot {
			padding-top: 12px;
		}
		.entries-section {
			margin-top: 16px;
		}
		.post-list {
			gap: 14px;
		}
		.post-card {
			box-shadow: var(--ctrl-shadow);
		}
		.card-frame,
		.post-card.has-cover .card-frame {
			grid-template-columns: minmax(0, 1fr);
		}
		.post-card .card-date-rail {
			display: none;
		}
		.card-cover {
			order: -1;
			--media-h: min(58dvh, 340px);
			--media-max-w: 100%;
			border-left: 0;
			border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
		}
		.card-body {
			padding: 14px 15px 15px;
		}
		.post-card h3 {
			font-size: 18px;
		}
		.card-summary {
			font-size: 14.5px;
		}
		.card-foot {
			padding-top: 12px;
		}
		.card-meta {
			margin-left: 0;
		}
		.card-mobile-date {
			position: static;
			width: auto;
			height: auto;
			margin: 0;
			overflow: visible;
			clip-path: none;
			white-space: normal;
		}
		.card-mobile-date + .meta-item::before {
			content: '·';
			margin-right: 10px;
			opacity: 0.55;
		}
		.empty-body {
			padding: 18px 16px;
		}
	}
</style>
