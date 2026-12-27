<script lang="ts">
	import Icon from '$lib/publishing/Icon.svelte';
	import { archiveHref, topicColor } from '$lib/publishing/model';

	interface TopicOption {
		name: string;
		count: number;
	}

	let {
		searchValue = $bindable(''),
		query,
		topic,
		topics,
		onsearchinput,
		onsearchsubmit
	}: {
		searchValue: string;
		query: string;
		topic: string;
		topics: TopicOption[];
		onsearchinput: (value: string) => void;
		onsearchsubmit: (value: string) => void;
	} = $props();

	let open = $state(false);
	let trigger = $state<HTMLButtonElement>();
	let dialogEl = $state<HTMLDialogElement>();
	let searchInput = $state<HTMLInputElement>();

	function openDrawer() {
		if (!dialogEl || dialogEl.open) return;
		open = true;
		dialogEl.showModal();
	}

	function closeDrawer(restoreFocus = true) {
		if (dialogEl?.open) dialogEl.close();
		open = false;
		if (restoreFocus) trigger?.focus();
	}

	function handleDialogClose() {
		open = false;
		trigger?.focus();
	}

	function handleBackdropPointerDown(event: PointerEvent) {
		if (event.target === dialogEl) closeDrawer();
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		onsearchsubmit(searchValue.trim());
	}

	function clearSearch() {
		searchValue = '';
		onsearchsubmit('');
		searchInput?.focus();
	}
</script>

<section class="controls" aria-label="Search and filter posts">
	<div class="controls-row">
		<form class="search-box" method="GET" action="/blogs" role="search" onsubmit={handleSubmit}>
			<input type="hidden" name="topic" value={topic} />
			<label class="sr-only" for="blog-search">Search posts</label>
			<span class="search-icon" aria-hidden="true"><Icon name="search" size={15} /></span>
			<input
				id="blog-search"
				name="q"
				type="search"
				placeholder="Search posts…"
				bind:this={searchInput}
				bind:value={searchValue}
				oninput={(event) => onsearchinput((event.currentTarget as HTMLInputElement).value)}
			/>
			{#if searchValue}
				<button type="button" class="search-clear" aria-label="Clear search" onclick={clearSearch}>
					<Icon name="close" size={14} />
				</button>
			{/if}
			<button type="submit" class="search-submit" aria-label="Search posts">
				<Icon name="arrow-right" size={16} />
			</button>
		</form>

		{#if topics.length}
			<nav class="topic-shelf" aria-label="Filter by topic">
				<ul class="topic-list">
					<li>
						<a
							class="topic-all"
							href={archiveHref(query, 'all', '')}
							aria-current={!topic ? 'true' : undefined}
						>
							<span class="topic-name">All</span>
						</a>
					</li>
					{#each topics as { name, count } (name)}
						<li>
							<a
								href={archiveHref(query, 'all', topic === name ? '' : name)}
								aria-current={topic === name ? 'true' : undefined}
								style:--swatch={topicColor(name)}
							>
								<span class="topic-swatch" aria-hidden="true"></span>
								<span class="topic-name">{name}</span>
								<span class="topic-count">{count}</span>
							</a>
						</li>
					{/each}
				</ul>
			</nav>
		{/if}
	</div>

	{#if topics.length}
		<div class="mobile-bar">
			<div class="mobile-summary">
				<span class="summary-label">Topic</span>
				<span class="summary-sep" aria-hidden="true">/</span>
				<span class="summary-value" class:is-active={Boolean(topic)}>{topic || 'All'}</span>
				{#if topic}
					<a class="mobile-reset" href={archiveHref(query, 'all', '')}>Reset</a>
				{/if}
			</div>
			<button
				type="button"
				class="drawer-trigger"
				class:has-active={Boolean(topic)}
				bind:this={trigger}
				aria-expanded={open}
				aria-controls="blogs-topic-drawer"
				onclick={openDrawer}
			>
				<Icon name="filter" size={14} />
				<span>Topics</span>
				{#if topic}
					<span class="trigger-badge" aria-label="1 active">1</span>
				{/if}
			</button>
		</div>
	{/if}
</section>

{#if topics.length}
	<dialog
		id="blogs-topic-drawer"
		class="drawer-dialog"
		bind:this={dialogEl}
		aria-labelledby="blogs-topic-drawer-title"
		onclose={handleDialogClose}
		onpointerdown={handleBackdropPointerDown}
	>
		<div class="drawer-sheet">
			<div class="drawer-head">
				<h2 id="blogs-topic-drawer-title">Topics</h2>
				<button type="button" class="drawer-close" onclick={() => closeDrawer()} aria-label="Close topics">Done</button>
			</div>

			<div class="drawer-body">
				<div class="drawer-topic-grid">
					<a
						href={archiveHref(query, 'all', '')}
						aria-current={!topic ? 'true' : undefined}
						onclick={() => closeDrawer(false)}
					>
						<span class="topic-name">All</span>
					</a>
					{#each topics as { name, count } (name)}
						<a
							href={archiveHref(query, 'all', topic === name ? '' : name)}
							aria-current={topic === name ? 'true' : undefined}
							style:--swatch={topicColor(name)}
							onclick={() => closeDrawer(false)}
						>
							<span class="topic-swatch" aria-hidden="true"></span>
							<span class="topic-name">{name}</span>
							<span class="topic-count">{count}</span>
						</a>
					{/each}
				</div>
			</div>
		</div>
	</dialog>
{/if}

<style>
	.controls {
		display: grid;
		gap: 8px;
	}
	/* Single-layer aligned bar: search console and topic switches share the exact
	   same 40px height, 2px ink border, and zero layout shift on filter toggles. */
	.controls-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 16px;
	}

	/* ------------------------------------------------------------- search */
	.search-box {
		flex: 0 1 320px;
		width: 320px;
		display: flex;
		align-items: center;
		height: 40px;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
		padding-left: 11px;
	}
	.search-box:focus-within {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.search-icon {
		display: inline-flex;
		align-items: center;
		color: var(--muted);
		margin-right: 8px;
	}
	.search-box input {
		flex: 1;
		min-width: 0;
		border: 0;
		background: transparent;
		padding: 6px 6px 6px 0;
		color: var(--heading);
		font: inherit;
		font-size: 14px;
		font-weight: 550;
	}
	.search-box input::placeholder {
		color: var(--muted);
	}
	.search-box input::-webkit-search-cancel-button {
		-webkit-appearance: none;
	}
	.search-box input:focus-visible,
	.search-clear:focus-visible,
	.search-submit:focus-visible {
		outline: none;
	}
	.search-clear,
	.search-submit {
		display: grid;
		place-items: center;
		align-self: stretch;
		min-width: 36px;
		border: 0;
		background: transparent;
		color: var(--muted);
		transition:
			background-color 110ms,
			color 110ms;
	}
	.search-clear:hover {
		background: var(--bay);
		color: var(--heading);
	}
	.search-submit {
		border-left: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--bay);
		color: var(--heading);
	}
	.search-submit:hover {
		background: var(--accent);
		color: var(--paper);
	}
	.search-clear:focus-visible,
	.search-submit:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -3px;
	}

	/* -------------------------------------------------------- topic bar */
	/* Flat single-layer switches matching .search-box height (40px) with a
	   permanent All button so toggling topics never causes layout shift. */
	.topic-shelf {
		min-width: 0;
	}
	.topic-list {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.topic-list a {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 40px;
		padding: 0 11px;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
		color: var(--heading);
		text-decoration: none;
		font-size: 13px;
		font-weight: 750;
		line-height: 1;
		box-shadow: var(--ctrl-shadow);
		transition:
			transform 110ms ease-out,
			box-shadow 110ms ease-out,
			background-color 110ms,
			color 110ms;
	}
	.topic-list a::before {
		content: '';
		position: absolute;
		inset: -4px;
	}
	.topic-swatch {
		width: 6px;
		height: 6px;
		flex: none;
		border: 1.5px solid var(--site-outline);
		background: var(--swatch, var(--accent));
	}
	@media (hover: hover) {
		.topic-list a:not([aria-current]):hover {
			background: var(--hover);
			transform: translate(-1px, -1px);
			box-shadow: 3px 3px 0 var(--site-outline);
		}
	}
	.topic-list a[aria-current] {
		background: var(--accent);
		color: var(--paper);
		transform: translate(2px, 2px);
		box-shadow: none;
	}
	.topic-list a[aria-current] .topic-swatch,
	.drawer-topic-grid a[aria-current] .topic-swatch {
		background: var(--paper);
		border-color: var(--paper);
	}
	.topic-list a:focus-visible {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.topic-list a[aria-current]:focus-visible {
		outline-color: var(--site-outline);
	}
	.topic-name {
		line-height: 1;
	}
	.topic-count {
		padding: 2px 5px;
		background: var(--bay);
		font-family: CommitMono, monospace;
		font-size: 11px;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.topic-list a[aria-current] .topic-count,
	.drawer-topic-grid a[aria-current] .topic-count {
		background: rgb(252 250 245 / 0.22);
		color: var(--paper);
	}

	/* ------------------------------------------------------------- mobile */
	.mobile-bar {
		display: none;
	}

	@media (max-width: 760px) {
		.controls {
			gap: 8px;
		}
		.search-box {
			flex: 1 1 100%;
			width: 100%;
			height: 44px;
		}
		.search-box input {
			font-size: 16px;
		}
		.search-clear,
		.search-submit {
			min-width: 44px;
		}
		.topic-shelf {
			display: none;
		}
		.mobile-bar {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 10px;
			min-height: 42px;
			padding: 4px 4px 4px 11px;
			border: var(--site-bw-sm, 2px) solid var(--site-outline);
			background: var(--paper);
		}
		.mobile-summary {
			display: flex;
			align-items: center;
			flex-wrap: wrap;
			gap: 6px;
			min-width: 0;
			font-size: 13px;
			font-weight: 650;
			color: var(--muted);
		}
		.summary-label {
			font-family: CommitMono, monospace;
			font-size: 11px;
			font-weight: 700;
			text-transform: uppercase;
		}
		.summary-value.is-active {
			color: var(--accent);
			font-weight: 800;
		}
		.summary-sep {
			opacity: 0.45;
		}
		.mobile-reset {
			margin-left: 4px;
			font-size: 12px;
			font-weight: 700;
			color: var(--heading);
			text-decoration: underline;
			text-underline-offset: 3px;
		}
		.drawer-trigger {
			flex: none;
			display: inline-flex;
			align-items: center;
			gap: 6px;
			min-height: 34px;
			padding: 5px 12px;
			border: var(--site-bw-sm, 2px) solid var(--site-outline);
			background: var(--bay);
			color: var(--heading);
			box-shadow: var(--ctrl-shadow);
			font: inherit;
			font-size: 13px;
			font-weight: 800;
			white-space: nowrap;
		}
		.drawer-trigger.has-active {
			background: var(--accent);
			color: var(--paper);
		}
		.trigger-badge {
			display: inline-grid;
			place-items: center;
			min-width: 17px;
			height: 17px;
			padding: 0 4px;
			background: var(--paper);
			color: var(--accent);
			font-family: CommitMono, monospace;
			font-size: 10.5px;
			font-weight: 700;
			line-height: 1;
		}
	}

	/* ------------------------------------------------------------- drawer */
	.drawer-dialog {
		width: 100%;
		max-width: none;
		max-height: 85dvh;
		margin: auto 0 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		overflow: visible;
	}
	.drawer-dialog::backdrop {
		background: rgb(20 21 24 / 0.62);
	}
	.drawer-sheet {
		width: 100%;
		max-height: 85dvh;
		overflow-y: auto;
		border-top: 4px solid var(--accent-bright);
		background: var(--canvas);
		padding-bottom: max(18px, env(safe-area-inset-bottom));
	}
	.drawer-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 13px 16px;
		background: var(--masthead);
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.drawer-head h2 {
		margin: 0;
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 14px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--masthead-ink);
	}
	.drawer-close {
		min-height: 36px;
		padding: 6px 14px;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
		color: var(--heading);
		font: inherit;
		font-size: 13px;
		font-weight: 800;
		box-shadow: var(--ctrl-shadow);
	}
	.drawer-body {
		padding: 16px;
	}
	.drawer-topic-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 9px;
	}
	.drawer-topic-grid a {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		min-height: 44px;
		padding: 8px 13px 9px;
		border: var(--site-bw-sm, 2px) solid var(--site-outline);
		background: var(--paper);
		color: var(--heading);
		text-decoration: none;
		font-size: 14px;
		font-weight: 750;
		line-height: 1;
		box-shadow: var(--ctrl-shadow);
	}
	.drawer-topic-grid a[aria-current] {
		background: var(--accent);
		color: var(--paper);
		box-shadow: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.topic-list a {
			transition: none;
		}
		.topic-list a:hover,
		.topic-list a[aria-current] {
			transform: none;
		}
	}
</style>
