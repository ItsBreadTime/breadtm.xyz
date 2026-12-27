<script lang="ts">
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import type { PageData, Snapshot } from './$types';
	import type { Post, ArchivePage } from '$lib/publishing/types';
	import { archiveHref, dateLabel, monthKey, SITE_URL, topicColor } from '$lib/publishing/model';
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

	// The newest entry leads the unfiltered view in a compact horizontal card; earlier entries follow by month.
	const feature = $derived(filtered ? undefined : entries[0]);
	const rows = $derived(feature ? entries.slice(1) : entries);

	interface MonthGroup {
		key: string;
		label: string;
		posts: Post[];
	}

	const monthGroups = $derived.by<MonthGroup[]>(() => {
		const groups: MonthGroup[] = [];
		for (const post of rows) {
			const key = monthKey(post.effectiveDate);
			const last = groups.at(-1);
			if (last && last.key === key) {
				last.posts.push(post);
			} else {
				groups.push({
					key,
					label: dateLabel(post.effectiveDate, { day: undefined, month: 'long' }),
					posts: [post]
				});
			}
		}
		return groups;
	});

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

{#snippet clickableTopics(post: Post)}
	{#if post.kind === 'interactive' || post.topics.length}
		<ul class="card-topics" aria-label="Topics">
			{#if post.kind === 'interactive'}
				<li><span class="kind-chip">Interactive</span></li>
			{/if}
			{#each post.topics as topic (topic)}
				<li>
					<a
						href={archiveHref(liveQuery, 'all', data.topic === topic ? '' : topic)}
						aria-current={data.topic === topic ? 'true' : undefined}
						style:--swatch={topicColor(topic)}
					>
						<span class="topic-swatch" aria-hidden="true"></span>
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

<main id="main-content" class="journal-stage">
	<header class="masthead-block">
		<div class="journal-shell masthead-row">
			<h1>Blogs</h1>
			{#if !archiveEmpty}
				<div class="masthead-tools">
					<span class="entry-tally">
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
				style:--signal-bar={feature.accent ?? undefined}
				aria-busy={searching}
			>
				<div class="feature-rule" aria-hidden="true"></div>
				<div class="feature-body">
					{#if feature.cover}
						<a
							class="feature-cover"
							href={entryHref(feature)}
							{...coverPrefetch(feature)}
							tabindex="-1"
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
								width={feature.cover.width}
								height={feature.cover.height}
							/>
						</a>
					{:else}
						<div class="feature-date-bay" aria-hidden="true">
							<strong>{dateLabel(feature.effectiveDate, { day: '2-digit', month: undefined, year: undefined })}</strong>
							<span>{dateLabel(feature.effectiveDate, { day: undefined, month: 'short', year: undefined })}</span>
							<span class="bay-year">{dateLabel(feature.effectiveDate, { day: undefined, month: undefined, year: 'numeric' })}</span>
						</div>
					{/if}
					<div class="feature-copy">
						<div class="feature-meta">
							<span class="latest-tag">Latest</span>
							<time datetime={feature.published}>{dateLabel(feature.published)}</time>
							{#if feature.updated}
								<span>Edited <time datetime={feature.updated}>{dateLabel(feature.updated)}</time></span>
							{/if}
							{#if feature.minutes}
								<span>{feature.minutes} min read</span>
							{/if}
						</div>
						<h2><a href={entryHref(feature)} {...coverPrefetch(feature)}>{feature.title}</a></h2>
						{#if feature.description}
							<p class="feature-summary">{feature.description}</p>
						{/if}
						{@render spoilerLine(feature)}
						<div class="feature-foot">
							{@render clickableTopics(feature)}
							<span class="feature-cue" aria-hidden="true">Read <Icon name="arrow-right" size={14} /></span>
						</div>
					</div>
				</div>
			</article>
		{/if}

		{#if monthGroups.length}
			<section class="entries-section" aria-label={feature ? 'Earlier posts' : 'Matching posts'} aria-busy={searching}>
				<div class="month-stack">
					{#each monthGroups as group (group.key)}
						<section class="month-sheet">
							<header class="month-head">
								<h2>{group.label}</h2>
								<span class="month-tally">{group.posts.length} {group.posts.length === 1 ? 'entry' : 'entries'}</span>
							</header>

							<div class="ledger-rows">
								{#each group.posts as post (post.slug)}
									<article class="entry" class:has-cover={post.cover} id={`entry-${post.slug}`}>
										<div class="entry-date">
											<time datetime={post.effectiveDate}>
												<strong>{dateLabel(post.effectiveDate, { day: '2-digit', month: undefined, year: undefined })}</strong>
												<span>{dateLabel(post.effectiveDate, { day: undefined, month: 'short', year: undefined })}</span>
											</time>
											{#if post.updated}
												<span class="date-edited">Edited</span>
											{/if}
										</div>

										<div class="entry-copy">
											<h3><a href={entryHref(post)} {...coverPrefetch(post)}>{post.title}</a></h3>
											{#if post.description}
												<p class="entry-summary">{post.description}</p>
											{/if}
											{@render spoilerLine(post)}
											<div class="entry-foot">
												{@render clickableTopics(post)}
												{#if post.updated || post.minutes}
													<p class="entry-meta">
														{#if post.updated}
															<span>Published <time datetime={post.published}>{dateLabel(post.published)}</time></span>
														{/if}
														{#if post.minutes}
															<span>{post.minutes} min read</span>
														{/if}
													</p>
												{/if}
											</div>
										</div>

										{#if post.cover}
											<a
												class="entry-cover"
												href={entryHref(post)}
												{...coverPrefetch(post)}
												tabindex="-1"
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
											</a>
										{/if}
									</article>
								{/each}
							</div>
						</section>
					{/each}
				</div>
			</section>
		{:else if !feature}
			<section class="journal-empty">
				<div class="empty-rule" aria-hidden="true"></div>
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
			{:else if entries.length}
				<div class="end-divider">
					<span class="end-note">You’ve reached the beginning.</span>
				</div>
			{/if}
		</div>
		<p class="sr-only" aria-live="polite">{announcement}</p>
	</div>
</main>

<style>
	/* Calm lunar reading room counterpart to Stats' darkroom cinema:
	   solid matte cream canvas, crisp graphite structural bands, lunar cobalt
	   and sky-blue signals, and flat ink borders on large containers. */
	.journal-stage {
		min-height: calc(100dvh - 72px);
		padding: 0 0 56px;
		color: var(--ink);
		overflow-x: clip;
	}
	/* Standardized width matching Stats' .stats-shell (1340px). */
	.journal-shell {
		width: min(1340px, calc(100% - 48px));
		margin: 0 auto;
	}

	/* ---------------------------------------------------------- masthead */
	.masthead-block {
		background: var(--masthead);
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
		padding: 10px 0;
	}
	.masthead-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 20px;
		min-height: 44px;
	}
	.masthead-row h1 {
		margin: 0;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(26px, 3vw, 34px);
		font-weight: 800;
		line-height: 1;
		letter-spacing: 0;
		color: var(--masthead-ink);
	}
	.masthead-tools {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.entry-tally {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 36px;
		padding: 0 12px;
		border: 1.5px solid rgb(92 169 255 / 0.32);
		background: rgb(255 255 255 / 0.04);
		color: var(--masthead-muted);
		font-family: CommitMono, monospace;
		font-size: 12px;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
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
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
		color: var(--heading);
		font-size: 13px;
		font-weight: 800;
		line-height: 1;
		text-decoration: none;
		box-shadow: var(--ctrl-shadow);
		transition:
			background-color 110ms,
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
	.rss-link:hover {
		background: var(--accent-bright);
		color: var(--site-outline);
	}
	.rss-link:focus-visible {
		outline: 3px solid var(--accent-bright);
		outline-offset: 3px;
	}
	.rss-link:active {
		transform: translate(2px, 2px);
		box-shadow: none;
	}

	/* -------------------------------------------------------------- body */
	.journal-body {
		padding-top: 18px;
	}
	.controls-bar {
		margin-bottom: 18px;
	}
	.archive-notice,
	.search-summary {
		margin: 0 0 16px;
		padding: 9px 14px;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--panel);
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
	}
	.search-summary a {
		font-family: CommitMono, monospace;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.search-status {
		display: inline-block;
		margin: 0 0 14px;
		padding: 5px 12px;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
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
		min-height: 25px;
		padding: 2px 8px;
		border: 1.5px solid var(--site-outline);
		background: var(--masthead);
		color: var(--masthead-ink);
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		line-height: 1;
	}
	.card-topics a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 25px;
		padding: 2px 8px;
		border: 1.5px solid var(--rule-strong);
		background: var(--panel);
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
	.topic-swatch {
		width: 6px;
		height: 6px;
		flex: none;
		border: 1.5px solid var(--site-outline);
		background: var(--swatch, var(--accent));
	}
	.card-topics a:hover {
		border-color: var(--site-outline);
		background: var(--bay);
	}
	.card-topics a[aria-current] {
		border-color: var(--site-outline);
		background: var(--accent);
		color: var(--paper);
	}
	.card-topics a[aria-current] .topic-swatch {
		background: var(--paper);
		border-color: var(--paper);
	}

	.entry-spoilers {
		display: inline-flex;
		align-items: stretch;
		width: fit-content;
		margin: 10px 0 0;
		border: 1.5px solid var(--site-outline);
		background: var(--panel);
		color: var(--heading);
		font-size: 12.5px;
		font-weight: 700;
		line-height: 1.35;
	}
	.spoiler-mark {
		display: grid;
		place-items: center;
		padding: 2px 7px;
		background: var(--amber);
		border-right: 1.5px solid var(--site-outline);
		color: var(--site-outline);
	}
	.entry-spoilers > span:last-child {
		padding: 2px 8px;
	}

	/* ------------------------------------------- compact latest dispatch */
	/* Flat architectural bulkhead: cover (or graphite date bay) sits side-by-side
	   with the copy so the top of the page stays compact and scannable. */
	.feature {
		position: relative;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
		transition:
			background-color 110ms,
			border-color 110ms;
	}
	.feature[aria-busy='true'],
	.entries-section[aria-busy='true'] {
		opacity: 0.72;
	}
	.feature-rule {
		height: 4px;
		background: var(--signal-bar, var(--accent));
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.feature-body {
		display: grid;
		grid-template-columns: 96px minmax(0, 1fr);
	}
	.feature.has-cover .feature-body {
		grid-template-columns: auto minmax(0, 1fr);
	}
	.feature-date-bay {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 4px;
		padding: 18px 10px;
		background: var(--masthead);
		border-right: var(--site-bw-sm, 2px) solid var(--site-outline);
		line-height: 1;
		user-select: none;
	}
	.feature-date-bay strong {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: 32px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--accent-bright);
	}
	.feature-date-bay span {
		font-family: CommitMono, monospace;
		font-size: 11.5px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--masthead-ink);
	}
	.feature-date-bay .bay-year {
		margin-top: 2px;
		padding-top: 5px;
		border-top: 1px solid rgb(247 244 236 / 0.18);
		font-size: 10.5px;
		color: var(--masthead-muted);
	}
	.feature-cover {
		display: grid;
		place-items: center;
		background: var(--masthead);
		border-right: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.feature-cover img {
		display: block;
		width: auto;
		height: auto;
		max-width: min(460px, 40vw);
		max-height: 230px;
	}
	.feature-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding: 18px 22px 18px;
	}
	.feature-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 14px;
		margin-bottom: 10px;
		font-family: CommitMono, monospace;
		font-size: 12px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.latest-tag {
		display: inline-flex;
		align-items: center;
		padding: 3px 7px;
		background: var(--accent);
		color: var(--paper);
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.1em;
		line-height: 1;
		text-transform: uppercase;
	}
	.feature h2 {
		margin: 0;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(21px, 2.3vw, 29px);
		font-weight: 800;
		line-height: 1.16;
		letter-spacing: 0;
		text-wrap: balance;
		color: var(--heading);
		overflow-wrap: break-word;
	}
	.feature h2 a,
	.entry h3 a {
		color: inherit;
		text-decoration: none;
	}
	.feature h2 a::after,
	.entry h3 a::after {
		content: '';
		position: absolute;
		inset: -4px;
		z-index: 1;
	}
	.feature h2 a:focus-visible,
	.entry h3 a:focus-visible {
		outline: none;
	}
	.feature h2 a:focus-visible::after,
	.entry h3 a:focus-visible::after {
		outline: 3px solid var(--accent);
		outline-offset: -3px;
	}
	.feature-summary {
		margin: 8px 0 0;
		font-size: 16px;
		line-height: 1.5;
		color: var(--ink);
		max-width: 66ch;
		text-wrap: pretty;
	}
	.feature-foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 14px;
		margin-top: auto;
		padding-top: 14px;
		border-top: 1.5px solid var(--rule);
	}
	.feature-copy > .feature-foot {
		margin-top: 16px;
	}
	.feature-cue {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
		padding: 4px 10px;
		border: 1.5px solid var(--site-outline);
		background: var(--panel);
		box-shadow: var(--ctrl-shadow);
		font-size: 13px;
		font-weight: 800;
		color: var(--heading);
		transition:
			transform 110ms ease-out,
			background-color 110ms,
			color 110ms;
	}
	@media (hover: hover) {
		.feature:hover {
			background: var(--hover);
			border-color: var(--accent);
		}
		.feature:hover h2 a {
			color: var(--accent);
		}
		.feature:hover .feature-cue {
			background: var(--accent);
			color: var(--paper);
			transform: translateX(2px);
		}
	}

	/* ------------------------------------------------ chronological sheets */
	.entries-section {
		margin-top: 22px;
	}
	.entries-section:first-child,
	.controls-bar + .entries-section,
	.search-summary + .entries-section {
		margin-top: 0;
	}
	.month-stack {
		display: grid;
		gap: 18px;
	}
	.month-sheet {
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
	}
	.month-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 8px 18px;
		background: var(--masthead);
		color: var(--masthead-ink);
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.month-head h2 {
		margin: 0;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: 14px;
		font-weight: 800;
		line-height: 1.2;
		letter-spacing: 0.02em;
		color: var(--masthead-ink);
	}
	.month-tally {
		font-family: CommitMono, monospace;
		font-size: 11.5px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--masthead-muted);
	}

	.ledger-rows {
		display: grid;
	}
	.entry {
		position: relative;
		display: grid;
		grid-template-columns: 80px minmax(0, 1fr);
		gap: 0 18px;
		padding: 15px 18px;
		background: var(--paper);
		transition: background-color 110ms;
	}
	.entry + .entry {
		border-top: 1.5px solid var(--rule);
	}
	.entry.has-cover {
		grid-template-columns: 80px minmax(0, 1fr) auto;
	}
	@media (hover: hover) {
		.entry:hover {
			background: var(--hover);
		}
		.entry:hover h3 a {
			color: var(--accent);
			text-decoration: underline;
			text-decoration-thickness: 2px;
		}
	}
	.entry h3 a:visited {
		color: #414552;
	}

	.entry-date {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
		padding-top: 2px;
		border-right: 1.5px solid var(--rule);
		padding-right: 12px;
	}
	.entry-date time {
		display: flex;
		flex-direction: column;
		gap: 2px;
		line-height: 1;
	}
	.entry-date strong {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: 19px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--accent);
	}
	.entry-date time span {
		font-family: CommitMono, monospace;
		font-size: 11px;
		font-weight: 700;
		text-transform: uppercase;
		color: var(--muted);
	}
	.date-edited {
		margin-top: 2px;
		padding: 2px 5px 1px;
		border: 1px solid var(--rule-strong);
		background: var(--bay);
		font-family: CommitMono, monospace;
		font-size: 9.5px;
		font-weight: 700;
		text-transform: uppercase;
		color: var(--heading);
	}

	.entry-copy {
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.entry h3 {
		margin: 0;
		font-size: 19px;
		font-weight: 800;
		line-height: 1.24;
		letter-spacing: -0.01em;
		color: var(--heading);
		overflow-wrap: break-word;
	}
	.entry-summary {
		margin: 5px 0 0;
		font-size: 15px;
		line-height: 1.48;
		color: var(--ink);
		max-width: 68ch;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.entry-foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
		margin-top: 10px;
	}
	.entry-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		margin: 0;
		font-family: CommitMono, monospace;
		font-size: 11.5px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.entry-cover {
		display: grid;
		place-items: center;
		align-self: center;
	}
	.entry-cover img {
		display: block;
		max-width: 176px;
		max-height: 112px;
		width: auto;
		height: auto;
		border: 1.5px solid var(--site-outline);
	}

	/* -------------------------------------------------------- empty & end */
	.journal-empty {
		max-width: 640px;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
	}
	.empty-rule {
		height: 4px;
		background: var(--masthead);
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.empty-body {
		padding: 22px 24px 24px;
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
		display: inline-block;
		padding: 3px 10px;
		border: 1.5px solid var(--rule-strong);
		background: var(--panel);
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
		min-height: 40px;
		padding: 7px 18px;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
		color: var(--heading);
		font: inherit;
		font-size: 14px;
		font-weight: 800;
		text-decoration: none;
		box-shadow: var(--ctrl-shadow);
		transition:
			background-color 110ms,
			color 110ms,
			transform 110ms ease-out,
			box-shadow 110ms ease-out;
	}
	.lib-button:hover {
		background: var(--accent);
		color: var(--paper);
		transform: translate(-1px, -1px);
		box-shadow: 3px 3px 0 var(--site-outline);
	}
	.lib-button:active {
		transform: translate(2px, 2px);
		box-shadow: none;
	}

	/* ---------------------------------------------------------- responsive */
	@media (prefers-reduced-motion: reduce) {
		.feature,
		.feature-cue,
		.rss-link,
		.lib-button {
			transition: none;
		}
		.feature:hover .feature-cue,
		.rss-link:active,
		.lib-button:hover,
		.lib-button:active {
			transform: none;
		}
	}

	@media (min-width: 1400px) {
		.journal-shell {
			width: 1340px;
		}
	}

	@media (max-width: 900px) {
		.feature.has-cover .feature-body {
			grid-template-columns: minmax(0, 1fr);
		}
		.feature-cover {
			border-right: 0;
			border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
		}
		.feature-cover img {
			max-width: 100%;
			max-height: 240px;
		}
	}

	@media (max-width: 760px) {
		.journal-shell {
			width: calc(100% - 24px);
		}
		.masthead-block {
			padding: 9px 0;
		}
		.masthead-row {
			gap: 8px 12px;
			min-height: 0;
		}
		.masthead-row h1 {
			font-size: 28px;
		}
		.entry-tally {
			height: 34px;
			padding: 0 9px;
			font-size: 11px;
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
		.feature-body {
			grid-template-columns: minmax(0, 1fr);
		}
		.feature-date-bay {
			flex-direction: row;
			justify-content: flex-start;
			gap: 8px;
			padding: 8px 14px;
			border-right: 0;
			border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
		}
		.feature-date-bay strong {
			font-size: 17px;
		}
		.feature-date-bay .bay-year {
			margin-top: 0;
			margin-left: auto;
			padding-top: 0;
			border-top: 0;
		}
		.feature-copy {
			padding: 14px 14px 16px;
		}
		.feature h2 {
			font-size: clamp(20px, 6.2vw, 26px);
		}
		.feature-summary {
			font-size: 15px;
		}
		.feature-copy > .feature-foot {
			margin-top: 14px;
			padding-top: 12px;
		}
		.entries-section {
			margin-top: 18px;
		}
		.month-head {
			padding: 8px 14px;
		}
		.entry,
		.entry.has-cover {
			grid-template-columns: minmax(0, 1fr);
			gap: 8px;
			padding: 13px 14px;
		}
		.entry-date {
			flex-direction: row;
			align-items: center;
			gap: 8px;
			border-right: 0;
			padding: 0;
		}
		.entry-date time {
			flex-direction: row;
			align-items: baseline;
			gap: 5px;
		}
		.entry-date strong {
			font-size: 14px;
		}
		.date-edited {
			margin-top: 0;
		}
		.entry h3 {
			font-size: 17.5px;
		}
		.entry-summary {
			font-size: 14.5px;
		}
		.entry-cover {
			justify-content: start;
		}
		.entry-cover img {
			max-width: 100%;
			max-height: 200px;
		}
		.empty-body {
			padding: 18px 16px;
		}
	}
</style>
