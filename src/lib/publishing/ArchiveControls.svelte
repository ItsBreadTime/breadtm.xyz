<script lang="ts">
	import Icon from '$lib/publishing/Icon.svelte';
	import { archiveHref } from '$lib/publishing/model';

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
	<div class="controls-bar-inner">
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
							>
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
							onclick={() => closeDrawer(false)}
						>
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

	/* Single-layer aligned bar matching Toys' ToyShelfFilters: search console
	   and topic chips share the exact 40px height, 2px border, and clean spacing. */
	.controls-bar-inner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 16px;
		min-width: 0;
	}

	/* ------------------------------------------------------------- search */
	.search-box {
		flex: 0 1 320px;
		width: 320px;
		min-width: 0;
		display: flex;
		align-items: center;
		height: 40px;
		padding-left: 11px;
		background: var(--paper);
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		border-radius: 0;
		transition: border-color 110ms;
	}
	.search-box:focus-within {
		border-color: var(--accent);
		outline: 3px solid var(--accent-bright);
		outline-offset: 2px;
	}
	.search-icon {
		display: inline-flex;
		align-items: center;
		flex: none;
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
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 14px;
		font-weight: 550;
		box-shadow: none;
	}
	.search-box input::placeholder {
		color: var(--muted);
		opacity: 1;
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
		cursor: pointer;
		transition:
			background-color 110ms,
			color 110ms;
	}
	.search-clear:hover {
		background: var(--bay);
		color: var(--heading);
	}
	.search-submit {
		border-left: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--plate);
		color: var(--heading);
	}
	.search-box:focus-within .search-submit {
		border-left-color: var(--accent);
	}
	.search-submit:hover {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.search-clear:focus-visible,
	.search-submit:focus-visible {
		outline: 2px solid var(--accent-bright);
		outline-offset: -3px;
	}

	/* -------------------------------------------------------- topic bar */
	.topic-shelf {
		flex: 0 1 auto;
		min-width: 0;
	}
	.topic-list {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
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
		padding: 0 12px;
		border: var(--site-bw-sm, 2px) solid var(--frame);
		background: var(--paper);
		color: var(--heading);
		text-decoration: none;
		font-size: 13.5px;
		font-weight: 750;
		line-height: 1;
		box-shadow: var(--ctrl-shadow);
		transition:
			transform 110ms ease-out,
			box-shadow 110ms ease-out,
			background-color 110ms,
			border-color 110ms,
			color 110ms;
	}
	.topic-list a::before {
		content: '';
		position: absolute;
		inset: -4px;
	}
	@media (hover: hover) {
		.topic-list a:not([aria-current]):hover {
			background: var(--hover);
			border-color: var(--accent);
			transform: translate(-1px, -1px);
			box-shadow: 4px 4px 0 var(--site-outline);
		}
	}
	.topic-list a[aria-current] {
		border-color: var(--site-outline);
		background: var(--accent);
		color: var(--accent-ink);
		transform: translate(2px, 2px);
		box-shadow: none;
	}
	.topic-list a:focus-visible {
		outline: 3px solid var(--accent-bright);
		outline-offset: 2px;
	}
	.topic-list a[aria-current]:focus-visible {
		outline-color: var(--heading);
	}
	.topic-name {
		line-height: 1;
	}
	.topic-count {
		font-family: CommitMono, monospace;
		font-size: 11px;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.topic-list a[aria-current] .topic-count,
	.drawer-topic-grid a[aria-current] .topic-count {
		color: var(--accent-ink);
		opacity: 0.78;
	}

	/* ------------------------------------------------------------- mobile */
	.mobile-bar {
		display: none;
	}

	@media (max-width: 760px) {
		.topic-shelf {
			display: none;
		}
		.search-box {
			flex: 1 1 100%;
			width: 100%;
			min-width: 0;
			height: 44px;
		}
		.search-box input {
			font-size: 16px;
		}
		.search-clear,
		.search-submit {
			min-width: 44px;
		}
		.mobile-bar {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 10px;
			min-height: 42px;
			padding: 4px 4px 4px 12px;
			border: var(--site-bw-sm, 2px) solid var(--frame);
			background: var(--panel);
			box-shadow: var(--ctrl-shadow);
		}
		.mobile-summary {
			display: flex;
			align-items: center;
			flex-wrap: wrap;
			gap: 8px;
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
		.summary-value {
			color: var(--heading);
		}
		.summary-value.is-active {
			color: var(--accent-bright);
			font-weight: 800;
		}
		.mobile-reset {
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
			padding: 4px 12px;
			border: var(--site-bw-sm, 2px) solid var(--frame-strong);
			background: var(--bay);
			color: var(--heading);
			box-shadow: 2px 2px 0 var(--site-outline);
			font: inherit;
			font-size: 13px;
			font-weight: 800;
			white-space: nowrap;
		}
		.drawer-trigger.has-active {
			border-color: var(--site-outline);
			background: var(--accent);
			color: var(--accent-ink);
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
		background: rgb(5 3 8 / 0.72);
	}
	.drawer-sheet {
		width: 100%;
		max-height: 85dvh;
		overflow-y: auto;
		border-top: 4px solid var(--accent);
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
		border-bottom: var(--site-bw-sm, 2px) solid var(--frame);
	}
	.drawer-head h2 {
		margin: 0;
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: 14px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--masthead-ink);
	}
	.drawer-close {
		min-height: 36px;
		padding: 6px 14px;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--paper);
		color: var(--heading);
		font: inherit;
		font-size: 13px;
		font-weight: 800;
		box-shadow: 2px 2px 0 var(--site-outline);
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
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--paper);
		color: var(--heading);
		text-decoration: none;
		font-size: 14px;
		font-weight: 750;
		line-height: 1;
		box-shadow: var(--ctrl-shadow);
	}
	.drawer-topic-grid a[aria-current] {
		border-color: var(--site-outline);
		background: var(--accent);
		color: var(--accent-ink);
		box-shadow: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.search-box,
		.search-clear,
		.search-submit,
		.topic-list a {
			transition: none;
		}
		.topic-list a:hover,
		.topic-list a[aria-current] {
			transform: none;
		}
	}
</style>
