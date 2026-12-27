<script lang="ts">
	import Icon from '$lib/publishing/Icon.svelte';
	import {
		KIND_OPTIONS,
		presetLabel,
		statsHref,
		timePresets,
		type KindFilter,
		type TimePreset
	} from '$lib/stats/newsspeak';

	let {
		kind,
		preset,
		presets = timePresets()
	}: {
		kind: KindFilter;
		preset: TimePreset;
		presets?: TimePreset[];
	} = $props();

	let open = $state(false);
	let trigger = $state<HTMLButtonElement>();
	let dialogEl = $state<HTMLDialogElement>();

	const kindLabel = $derived(KIND_OPTIONS.find((opt) => opt.value === kind)?.label ?? 'All');
	const activeCount = $derived((kind !== 'all' ? 1 : 0) + (preset !== 'all' ? 1 : 0));
	const rollingPresets = $derived(presets.filter((option) => option === 'all' || option === '12m'));
	const yearPresets = $derived(presets.filter((option) => option !== 'all' && option !== '12m'));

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
</script>

<!-- Desktop inline segmented controls -->
<div class="filter-rail">
	<div class="chip-row" role="group" aria-label="Media kind">
		{#each KIND_OPTIONS as option (option.value)}
			<a href={statsHref(option.value, preset)} aria-current={kind === option.value ? 'page' : undefined}>{option.label}</a>
		{/each}
	</div>
	<div class="chip-row" role="group" aria-label="Time period">
		{#each presets as option (option)}
			<a href={statsHref(kind, option)} aria-current={preset === option ? 'page' : undefined}>{presetLabel(option)}</a>
		{/each}
	</div>
</div>

<!-- Mobile compact single-line bar + drawer trigger -->
<div class="mobile-bar">
	<div class="mobile-summary">
		<span class="summary-chip" class:is-active={kind !== 'all'}>{kindLabel}</span>
		<span class="summary-sep" aria-hidden="true">/</span>
		<span class="summary-chip" class:is-active={preset !== 'all'}>{preset === '12m' ? 'Last 12 mo' : presetLabel(preset)}</span>
		{#if activeCount > 0}
			<a class="mobile-reset" href={statsHref('all', 'all')}>Reset</a>
		{/if}
	</div>
	<button
		type="button"
		class="drawer-trigger"
		class:has-active={activeCount > 0}
		bind:this={trigger}
		aria-expanded={open}
		aria-controls="stats-filter-drawer"
		onclick={openDrawer}
	>
		<Icon name="filter" size={14} />
		<span>Filter</span>
		{#if activeCount > 0}
			<span class="trigger-badge" aria-label="{activeCount} active">{activeCount}</span>
		{/if}
	</button>
</div>

<dialog
	id="stats-filter-drawer"
	class="drawer-dialog"
	bind:this={dialogEl}
	aria-labelledby="filter-drawer-title"
	onclose={handleDialogClose}
	onpointerdown={handleBackdropPointerDown}
>
	<div class="drawer-sheet">
		<div class="drawer-head">
			<h2 id="filter-drawer-title">Filter stats</h2>
			<button type="button" class="drawer-close" onclick={() => closeDrawer()} aria-label="Close filters">Done</button>
		</div>

		<div class="drawer-body">
			<section class="drawer-group" aria-labelledby="drawer-kind-label">
				<h3 id="drawer-kind-label">Media</h3>
				<div class="drawer-grid">
					{#each KIND_OPTIONS as option (option.value)}
						<a
							href={statsHref(option.value, preset)}
							aria-current={kind === option.value ? 'page' : undefined}
							onclick={() => closeDrawer(false)}
						>
							{option.label}
						</a>
					{/each}
				</div>
			</section>

			<section class="drawer-group" aria-labelledby="drawer-time-label">
				<h3 id="drawer-time-label">Time period</h3>
				<div class="drawer-time-stack">
					<div class="drawer-grid">
						{#each rollingPresets as option (option)}
							<a
								href={statsHref(kind, option)}
								aria-current={preset === option ? 'page' : undefined}
								onclick={() => closeDrawer(false)}
							>
								{presetLabel(option)}
							</a>
						{/each}
					</div>
					<div class="drawer-grid drawer-grid-years">
						{#each yearPresets as option (option)}
							<a
								href={statsHref(kind, option)}
								aria-current={preset === option ? 'page' : undefined}
								onclick={() => closeDrawer(false)}
							>
								{presetLabel(option)}
							</a>
						{/each}
					</div>
				</div>
			</section>
		</div>

		{#if activeCount > 0}
			<div class="drawer-foot">
				<a class="drawer-reset" href={statsHref('all', 'all')} onclick={() => closeDrawer(false)}>Reset all filters</a>
			</div>
		{/if}
	</div>
</dialog>

<style>
	/* ----------------------------------------------------------- desktop */
	.filter-rail {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 12px;
	}
	.chip-row {
		display: flex;
		border: 2px solid var(--cinema-frame, #3b3654);
		background: var(--cinema-frame, #3b3654);
		gap: 2px;
		box-shadow: var(--site-shadow-sm);
	}
	.chip-row a {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 36px;
		padding: 5px 13px;
		background: var(--cinema-surface, #1d1b29);
		color: var(--ink, #ccc6dc);
		text-decoration: none;
		font-size: 13.5px;
		font-weight: 700;
		white-space: nowrap;
		transition:
			background-color 110ms,
			color 110ms;
	}
	.chip-row a:hover {
		background: var(--cinema-surface-raised, #2c2740);
		color: var(--heading, #f5f3fa);
	}
	.chip-row a[aria-current] {
		background: var(--cinema-emerald, #2ecc8f);
		color: var(--site-outline);
		font-weight: 850;
		box-shadow: inset 2px 2px 0 #1c855a;
	}
	.chip-row a:focus-visible {
		outline: 3px solid var(--cinema-emerald, #2ecc8f);
		outline-offset: -5px;
	}
	.chip-row a[aria-current]:focus-visible {
		outline-color: var(--site-outline);
	}

	/* ------------------------------------------------------------ mobile */
	.mobile-bar {
		display: none;
	}

	@media (max-width: 760px) {
		.filter-rail {
			display: none;
		}
		.mobile-bar {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 10px;
			min-height: 38px;
			padding: 4px 4px 4px 11px;
			border: 2px solid var(--cinema-frame, #3b3654);
			background: var(--cinema-surface, #1d1b29);
			box-shadow: var(--site-shadow-sm);
		}
		.mobile-summary {
			display: flex;
			align-items: center;
			flex-wrap: wrap;
			gap: 6px;
			min-width: 0;
			font-size: 13px;
			font-weight: 650;
			color: var(--muted, #9891ae);
		}
		.summary-chip.is-active {
			color: var(--cinema-emerald, #2ecc8f);
			font-weight: 800;
		}
		.summary-sep {
			opacity: 0.45;
		}
		.mobile-reset {
			margin-left: 4px;
			font-size: 12px;
			font-weight: 700;
			color: var(--ink, #ccc6dc);
			text-decoration: underline;
			text-underline-offset: 3px;
		}
		.drawer-trigger {
			flex: none;
			display: inline-flex;
			align-items: center;
			gap: 6px;
			min-height: 32px;
			padding: 5px 11px;
			border: 2px solid var(--site-outline);
			background: var(--cinema-surface-raised, #2c2740);
			color: var(--heading, #f5f3fa);
			font: inherit;
			font-size: 13px;
			font-weight: 800;
			white-space: nowrap;
		}
		.drawer-trigger.has-active {
			background: var(--cinema-emerald, #2ecc8f);
			color: var(--site-outline);
		}
		.trigger-badge {
			display: inline-grid;
			place-items: center;
			min-width: 17px;
			height: 17px;
			padding: 0 4px;
			background: var(--site-outline);
			color: var(--cinema-emerald, #2ecc8f);
			font-family: CommitMono, monospace;
			font-size: 10.5px;
			font-weight: 700;
			line-height: 1;
		}
	}

	/* ------------------------------------------------------------ drawer */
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
		background: rgb(4 3 8 / 0.74);
	}
	.drawer-sheet {
		width: 100%;
		max-height: 85dvh;
		overflow-y: auto;
		border-top: 3px solid var(--cinema-frame-strong, #4d466b);
		background: var(--cinema-surface-alt, #161420);
		box-shadow: 0 -6px 0 var(--site-outline);
		padding-bottom: max(18px, env(safe-area-inset-bottom));
	}
	.drawer-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 14px 16px;
		border-bottom: 1.5px solid var(--cinema-rule, rgb(245 243 250 / 0.14));
	}
	.drawer-head h2 {
		margin: 0;
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 15px;
		font-weight: 800;
		letter-spacing: 0.04em;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--heading, #f5f3fa);
	}
	.drawer-close {
		min-height: 36px;
		padding: 6px 14px;
		border: 2px solid var(--cinema-frame-strong, #4d466b);
		background: var(--cinema-surface-raised, #2c2740);
		color: var(--heading, #f5f3fa);
		font: inherit;
		font-size: 13px;
		font-weight: 800;
	}
	.drawer-body {
		display: grid;
		gap: 18px;
		padding: 16px;
	}
	.drawer-group h3 {
		margin: 0 0 9px;
		font-size: 11.5px;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--muted, #9891ae);
	}
	.drawer-time-stack {
		display: grid;
		gap: 8px;
	}
	.drawer-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.drawer-grid-years {
		grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
	}
	.drawer-grid a {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 44px;
		padding: 8px 10px;
		border: 2px solid var(--cinema-frame, #3b3654);
		background: var(--cinema-surface, #1d1b29);
		color: var(--ink, #ccc6dc);
		text-decoration: none;
		font-size: 14px;
		font-weight: 750;
		box-shadow: var(--site-shadow-sm);
	}
	.drawer-grid a[aria-current] {
		border-color: var(--site-outline);
		background: var(--cinema-emerald, #2ecc8f);
		color: var(--site-outline);
		font-weight: 850;
	}
	.drawer-foot {
		padding: 0 16px 4px;
	}
	.drawer-reset {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 42px;
		border: 2px dashed var(--cinema-frame-strong, #4d466b);
		color: var(--ink, #ccc6dc);
		font-size: 13.5px;
		font-weight: 750;
		text-decoration: none;
	}
</style>
