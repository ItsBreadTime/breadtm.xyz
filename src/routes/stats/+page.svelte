<script lang="ts">
	import type { PageData } from './$types';
	import { page } from '$app/state';
	import FilterChips from '$lib/components/stats/FilterChips.svelte';
	import SummaryStrip from '$lib/components/stats/SummaryStrip.svelte';
	import NowConsuming from '$lib/components/stats/NowConsuming.svelte';
	import GenreBars from '$lib/components/stats/GenreBars.svelte';
	import DiaryFeed from '$lib/components/stats/DiaryFeed.svelte';
	import StatsCredits from '$lib/components/stats/StatsCredits.svelte';
	import ArticleLightbox from '$lib/publishing/ArticleLightbox.svelte';
	import Icon from '$lib/publishing/Icon.svelte';

	let { data }: { data: PageData } = $props();

	// Use natural verb when all active items share a medium; fall back to
	// "Now consuming" when reading and watching at the same time (or empty).
	const currentHeading = $derived.by(() => {
		const kinds = new Set(data.current.map((item) => item.kind));
		if (kinds.size === 1 && kinds.has('book')) return 'Now reading';
		if (kinds.size === 1 && kinds.has('show')) return 'Now watching';
		return 'Now consuming';
	});

	// Creds tooltip toggle for touch/keyboard users; Escape or outside click dismisses it.
	let credsTipOpen = $state(false);
	let credsEl = $state<HTMLButtonElement>();

	function handleDocumentKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && credsTipOpen) {
			credsTipOpen = false;
			credsEl?.blur();
		}
	}

	// Poster art links straight to the image (the no-JS path); with JS a click
	// opens the lightbox instead, stepping through the art in the same section.
	let lightbox = $state<{ images: { src: string; alt: string }[]; index: number; title: string } | null>(null);

	function handleDocumentClick(event: MouseEvent) {
		if (credsTipOpen && credsEl && event.target instanceof Node && !credsEl.contains(event.target)) {
			credsTipOpen = false;
		}
		if (lightbox || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[data-poster][href]') : null;
		if (!link) return;
		const group = link.closest<HTMLElement>('[data-poster-group]');
		const links = [...(group ?? document).querySelectorAll<HTMLAnchorElement>('a[data-poster][href]')];
		event.preventDefault();
		lightbox = {
			images: links.map((candidate) => ({ src: candidate.href, alt: candidate.dataset.poster ?? '' })),
			index: Math.max(0, links.indexOf(link)),
			title: group?.dataset.posterGroup ?? link.dataset.poster ?? ''
		};
	}
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleDocumentKeydown} />

<svelte:head>
	<title>Stats · BreadTM</title>
	<meta name="description" content="Bread's media consumption ledger — movies, shows, and books logged via NewsSpeak." />
	<link rel="canonical" href="https://breadtm.xyz/stats" />
	<!-- Poster art is hotlinked; the lightbox and download link must not leak a referrer either. -->
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<main id="main-content" class="stats-stage">
	<header class="masthead-block">
		<div class="stats-shell masthead-row">
			<h1>Stats</h1>
			{#if data.creds}
				<!-- Lifetime creds live in the masthead as a recessed slate meter,
				     matching Blogs' right-aligned control. -->
				<button
					type="button"
					class="creds"
					class:tip-open={credsTipOpen}
					bind:this={credsEl}
					aria-describedby="creds-tip"
					aria-expanded={credsTipOpen}
					onclick={() => (credsTipOpen = !credsTipOpen)}
					onblur={() => (credsTipOpen = false)}
				>
					<span class="creds-main">
						<span class="creds-label">Creds</span>
						<b>{data.creds.balance}c</b>
					</span>
					<span class="creds-detail">
						<span class="creds-flow">
							<span>{data.creds.earned} earned</span>
							<span class="creds-sep" aria-hidden="true">·</span>
							<span>{data.creds.spent} spent</span>
						</span>
						<span class="creds-help" aria-hidden="true"><Icon name="info" size={13} /></span>
					</span>
					<span class="creds-tip" id="creds-tip" role="tooltip">
						Lifetime balance: earned on new media logged, spent on rewatches and rereads ({data.creds.transactions} transactions).
					</span>
				</button>
			{/if}
		</div>
	</header>

	<div class="stats-shell stats-body">
		<div class="controls-bar">
			<FilterChips kind={data.kind} preset={data.preset} presets={data.presets} />
		</div>

		{#if data.summary && data.creds}
			<div class="ledger">
				<section class="cell area-summary" aria-labelledby="stats-summary">
					<h2 class="sr-only" id="stats-summary">Summary</h2>
					<SummaryStrip summary={data.summary} mix={data.mix} />
				</section>

				<section class="cell area-genres" aria-labelledby="stats-genres">
					<header class="cell-head"><h2 id="stats-genres">Top genres</h2></header>
					<GenreBars genres={data.genres} />
				</section>

				<section class="cell area-now" aria-labelledby="stats-now" data-poster-group={currentHeading}>
					<header class="cell-head"><h2 id="stats-now">{currentHeading}</h2></header>
					<NowConsuming items={data.current} />
				</section>
			</div>

			<section class="diary-section" aria-labelledby="stats-diary" data-poster-group="Diary">
				<header class="diary-head">
					<h2 id="stats-diary">Diary</h2>
					<div class="diary-meta">
						<a class="credits-jump" href="#stats-credits">Credits</a>
						<p class="diary-total">{data.summary.logs} {data.summary.logs === 1 ? 'entry' : 'entries'}</p>
					</div>
				</header>
				{#key `${data.kind}:${data.preset}:${data.cursor ?? ''}`}
					<DiaryFeed
						initialEntries={data.diary}
						initialNext={data.next}
						cursor={data.cursor}
						kind={data.kind}
						preset={data.preset}
						monthCounts={data.monthCounts}
					/>
				{/key}
			</section>
		{:else}
			<div class="error-panel" role="alert">
				<header class="cell-head"><h2>The ledger is unreachable</h2></header>
				<p>{data.error}</p>
				<a class="stats-button" href={page.url.pathname + page.url.search} data-sveltekit-reload>Try again</a>
			</div>
		{/if}

		<StatsCredits />
	</div>
</main>

{#if lightbox}
	<ArticleLightbox images={lightbox.images} index={lightbox.index} title={lightbox.title} onclose={() => (lightbox = null)} />
{/if}

<style>
	/* Deep theater-black field with a subtle grid so elevated slate panels,
	   emerald accents, and movie posters carry crisp figure-ground contrast. */
	.stats-stage {
		--outline: var(--site-outline);
		--shadow: var(--site-shadow-lg);
		--shadow-sm: var(--site-shadow-sm);
		min-height: calc(100dvh - 72px);
		padding: 0 0 64px;
		background: var(--cinema-bg)
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Cpath d='M32 0H0V32' fill='none' stroke='%231e1b2e' stroke-opacity='.55'/%3E%3C/svg%3E");
		color: var(--heading);
		overflow-x: clip;
	}
	.stats-shell {
		width: var(--site-shell-width);
		margin: 0 auto;
	}

	/* ---------------------------------------------------------- masthead */
	/* Shared full-bleed masthead strip grounded with a crisp bottom rule. */
	.masthead-block {
		background: var(--cinema-masthead);
		border-bottom: 2px solid var(--cinema-frame);
		box-shadow: 0 4px 0 var(--outline);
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
		color: var(--heading);
	}

	/* Integrated dark cinema creds meter in the masthead: recessed slate well
	   matching the page's palette, with emerald reserved for the balance. */
	.creds {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 0;
		padding: 6px 12px 6px 13px;
		border: 2px solid var(--cinema-frame);
		background: var(--cinema-tile);
		color: var(--heading);
		box-shadow: var(--shadow-sm);
		font: inherit;
		font-variant-numeric: tabular-nums;
		text-align: left;
		cursor: help;
	}
	.creds:focus-visible {
		outline: 3px solid var(--cinema-emerald);
		outline-offset: 3px;
	}
	.creds-main {
		display: flex;
		align-items: baseline;
		gap: 8px;
	}
	.creds-label {
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.creds b {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: 20px;
		font-weight: 800;
		line-height: 1;
		color: var(--cinema-emerald);
	}
	.creds-detail {
		display: flex;
		align-items: center;
		gap: 8px;
		padding-left: 12px;
		border-left: 1.5px solid var(--cinema-rule);
	}
	.creds-flow {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-family: CommitMono, monospace;
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink);
	}
	.creds-sep {
		color: var(--muted);
	}
	.creds-help {
		display: inline-flex;
		align-items: center;
		color: var(--muted);
	}
	.creds-tip {
		position: absolute;
		top: calc(100% + 9px);
		right: -3px;
		z-index: 20;
		width: max-content;
		max-width: min(270px, 80vw);
		padding: 8px 11px;
		border: 2px solid var(--cinema-frame-strong);
		background: var(--cinema-surface-raised);
		color: var(--heading);
		box-shadow: var(--shadow-sm);
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 12px;
		font-weight: 550;
		line-height: 1.45;
		pointer-events: none;
		visibility: hidden;
		opacity: 0;
		transition: opacity 120ms;
	}
	.creds:hover .creds-tip,
	.creds:focus-visible .creds-tip,
	.creds.tip-open .creds-tip {
		visibility: visible;
		opacity: 1;
	}

	/* ----------------------------------------------------------- controls */
	.stats-body {
		padding-top: 18px;
	}
	.controls-bar {
		margin-bottom: 16px;
	}

	/* ------------------------------------------------------------ ledger */
	/* Two-row broadsheet with distinct tonal surfaces: Summary runs cleanly
	   across the top; below it, single-column Top genres (7 cols) pairs evenly
	   with the lifted Now reading/watching spotlight (5 cols). */
	.ledger {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		grid-template-areas:
			'summary summary summary summary summary summary summary summary summary summary summary summary'
			'genres genres genres genres genres genres genres now now now now now';
		gap: 2px;
		border: 2px solid var(--cinema-frame);
		background: var(--cinema-frame);
		box-shadow: var(--shadow);
	}
	.area-summary {
		grid-area: summary;
		background: var(--cinema-surface);
	}
	.area-genres {
		grid-area: genres;
		background: var(--cinema-surface-alt);
	}
	.area-now {
		grid-area: now;
		background: var(--cinema-surface-spot);
	}

	.cell {
		min-width: 0;
		padding: 18px 22px 20px;
	}
	.cell-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 14px;
		padding-bottom: 8px;
		border-bottom: 1.5px solid var(--cinema-rule);
	}
	.cell-head h2 {
		margin: 0;
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 14px;
		font-weight: 800;
		letter-spacing: 0.06em;
		line-height: 1.1;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--heading);
	}

	/* ------------------------------------------------------------- diary */
	.diary-section {
		margin-top: 34px;
	}
	.diary-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 14px;
	}
	.diary-head h2 {
		margin: 0;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(24px, 2.6vw, 30px);
		font-weight: 800;
		line-height: 1;
		letter-spacing: 0;
		color: var(--heading);
	}
	.diary-meta {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.credits-jump {
		font-family: CommitMono, monospace;
		font-size: 11.5px;
		font-weight: 700;
		color: var(--muted);
		text-decoration: none;
	}
	.credits-jump:hover {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.credits-jump:focus-visible {
		outline: 3px solid var(--cinema-emerald);
		outline-offset: 3px;
	}
	.diary-total {
		margin: 0;
		padding: 4px 10px;
		border: 2px solid var(--cinema-frame);
		background: var(--cinema-surface);
		box-shadow: var(--shadow-sm);
		font-family: CommitMono, monospace;
		font-size: 12px;
		font-weight: 700;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}

	/* ------------------------------------------------------------- error */
	.error-panel {
		max-width: 640px;
		padding: 18px 20px 20px;
		border: 2px solid var(--cinema-frame);
		background: var(--cinema-surface);
		box-shadow: var(--shadow);
	}
	.error-panel p {
		margin: 0 0 16px;
		font-size: 15px;
		font-weight: 550;
		color: var(--ink);
	}
	.stats-button {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 8px 20px;
		border: 3px solid var(--outline);
		background: var(--cinema-emerald);
		color: var(--outline);
		font-size: 15px;
		font-weight: 800;
		text-decoration: none;
		box-shadow: var(--shadow-sm);
	}
	.stats-button:active {
		transform: translate(3px, 3px);
		box-shadow: none;
	}

	@media (max-width: 1099px) {
		.ledger {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas:
				'summary'
				'now'
				'genres';
		}
	}
	@media (max-width: 760px) {
		.stats-stage {
			--shadow: var(--site-shadow-md);
		}
		.masthead-row {
			gap: 8px 12px;
		}
		.creds {
			gap: 10px;
			padding: 5px 9px;
			border-width: 2px;
		}
		.creds b {
			font-size: 19px;
		}
		.creds-detail {
			padding-left: 9px;
		}
		.creds-flow {
			flex-direction: column;
			align-items: flex-end;
			gap: 0;
			font-size: 10px;
			line-height: 1.25;
		}
		.creds-sep {
			display: none;
		}
		.stats-body {
			padding-top: 12px;
		}
		.controls-bar {
			margin-bottom: 12px;
		}
		.cell {
			padding: 14px 14px 16px;
		}
		.cell-head {
			margin-bottom: 11px;
		}
		.diary-section {
			margin-top: 24px;
		}
	}
</style>
