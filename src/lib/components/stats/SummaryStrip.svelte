<script lang="ts">
	import type { KindMixRow, StatsSummary } from '$lib/stats/newsspeak';
	import './chart-tip.css';

	let {
		summary,
		mix
	}: {
		summary: StatsSummary;
		mix: KindMixRow[];
	} = $props();

	const mixTotal = $derived(mix.reduce((sum, kind) => sum + kind.total, 0));
	const anyRepeats = $derived(mix.some((kind) => kind.repeats > 0));

	function kindNoun(key: string, count: number): string {
		if (key === 'movie') return count === 1 ? 'movie' : 'movies';
		if (key === 'book') return count === 1 ? 'book' : 'books';
		return count === 1 ? 'season' : 'seasons';
	}
	function repeatNoun(key: string, count: number): string {
		if (key === 'book') return count === 1 ? 'reread' : 'rereads';
		return count === 1 ? 'rewatch' : 'rewatches';
	}
	function kindAria(kind: KindMixRow): string {
		const base = `${kind.total} ${kindNoun(kind.key, kind.total)}`;
		return kind.repeats ? `${base} (${kind.repeats} ${repeatNoun(kind.key, kind.repeats)})` : base;
	}

	const segments = $derived.by(() => {
		let start = 0;
		let flatIndex = 0;
		return mix.map((kind) => {
			const parts = [
				{ key: 'first', count: kind.first, fill: kind.fill, label: `${kind.first} first-time ${kindNoun(kind.key, kind.first)}` },
				{ key: 'repeat', count: kind.repeats, fill: kind.stripe, label: `${kind.repeats} ${repeatNoun(kind.key, kind.repeats)}` }
			]
				.filter((part) => part.count > 0)
				.map((part) => {
					const width = (part.count / mixTotal) * 100;
					const center = start + width / 2;
					start += width;
					return { ...part, flatIndex: flatIndex++, anchor: center < 20 ? 'start' : center > 80 ? 'end' : 'center' };
				});
			return { kind, parts };
		});
	});

	const totalParts = $derived(segments.reduce((sum, group) => sum + group.parts.length, 0));
	let activePart = $state(0);
	const focusIdx = $derived(Math.min(activePart, Math.max(0, totalParts - 1)));

	function handleMixKeydown(event: KeyboardEvent) {
		if (totalParts <= 1) return;
		let next = focusIdx;
		if (event.key === 'ArrowRight') next = (focusIdx + 1) % totalParts;
		else if (event.key === 'ArrowLeft') next = (focusIdx - 1 + totalParts) % totalParts;
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = totalParts - 1;
		else return;
		event.preventDefault();
		activePart = next;
		const bar = event.currentTarget as HTMLElement;
		bar.querySelectorAll<HTMLElement>('.mix-seg')[next]?.focus();
	}
</script>

<div class="summary-grid" class:no-mix={!mixTotal}>
	<p class="hero">
		<b>{summary.logs}</b>
		<span>{summary.logs === 1 ? 'entry' : 'entries'}<br />logged</span>
	</p>

	{#if mixTotal}
		<div class="mix-col">
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<div class="mix" role="group" aria-label={mix.map(kindAria).join(', ')} onkeydown={handleMixKeydown}>
				{#each segments as { kind, parts } (kind.key)}
					<span class="mix-kind" style:flex-grow={kind.total}>
						{#each parts as part (part.key)}
							<!-- Roving tabindex so keyboard and touch users can inspect segments without tab-stop bloat. -->
							<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
							<span
								class="mix-seg anchor-{part.anchor}"
								style:flex-grow={part.count}
								style:--seg-fill={part.fill}
								tabindex={part.flatIndex === focusIdx ? 0 : -1}
								role="img"
								aria-label={part.label}
								onfocus={() => (activePart = part.flatIndex)}
							><span class="stats-seg-tip" aria-hidden="true"><i style:--seg-fill={part.fill}></i>{part.label}</span></span>
						{/each}
					</span>
				{/each}
			</div>
			<ul class="mix-legend" aria-hidden="true">
				{#each mix as kind (kind.key)}
					<li>
						<span class="swatch" style:--seg-fill={kind.fill}></span>
						<span><b>{kind.total}</b> {kindNoun(kind.key, kind.total)}{#if kind.repeats}<em>&nbsp;({kind.repeats} {repeatNoun(kind.key, kind.repeats)})</em>{/if}</span>
					</li>
				{/each}
				{#if anyRepeats}
					<li class="legend-note">Darker shade = repeats</li>
				{/if}
			</ul>
		</div>
	{/if}
</div>

<style>
	.summary-grid {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 16px 32px;
	}
	.summary-grid.no-mix {
		grid-template-columns: minmax(0, 1fr);
	}
	.hero {
		display: flex;
		align-items: flex-end;
		gap: 12px;
		margin: 0;
	}
	.hero b {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(46px, 4.8vw, 66px);
		font-weight: 800;
		line-height: 0.84;
		letter-spacing: -0.02em;
		color: var(--heading, #f5f3fa);
		font-variant-numeric: tabular-nums;
	}
	.hero span {
		padding-bottom: 3px;
		font-size: 13.5px;
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted, #9891ae);
	}

	.mix-col {
		min-width: 0;
	}
	.mix {
		display: flex;
		height: 24px;
		border: 2px solid var(--site-outline);
		box-shadow: var(--site-shadow-sm);
		background: var(--cinema-poster, #050408);
	}
	.mix-kind {
		display: flex;
		flex-basis: 0;
		min-width: 6px;
	}
	.mix-kind + .mix-kind {
		border-left: 3px solid var(--site-outline);
	}
	.mix-seg {
		position: relative;
		flex-basis: 0;
		min-width: 3px;
		background: var(--seg-fill);
		cursor: crosshair;
		-webkit-tap-highlight-color: transparent;
		transition: opacity 120ms;
	}
	.mix-seg:focus,
	.mix-seg:focus-visible {
		outline: none;
	}
	.mix-seg:focus-visible {
		outline: 3px solid var(--cinema-emerald, #2ecc8f);
		outline-offset: 3px;
		z-index: 1;
	}
	.mix:hover .mix-seg:not(:hover),
	.mix:not(:hover):has(.mix-seg:focus) .mix-seg:not(:focus) {
		opacity: 0.32;
	}
	.mix-seg:hover .stats-seg-tip,
	.mix:not(:hover) .mix-seg:focus .stats-seg-tip {
		visibility: visible;
		opacity: 1;
	}
	.mix-legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 18px;
		margin: 10px 0 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
		font-weight: 600;
		color: var(--ink, #ccc6dc);
	}
	.mix-legend li {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.mix-legend b {
		color: var(--heading, #f5f3fa);
		font-weight: 850;
		font-variant-numeric: tabular-nums;
	}
	.mix-legend em {
		font-style: normal;
		color: var(--muted, #9891ae);
	}
	.swatch {
		flex: none;
		width: 11px;
		height: 11px;
		box-sizing: border-box;
		border: 2px solid var(--site-outline);
		background: var(--seg-fill);
	}
	.legend-note {
		font-size: 12px;
		font-weight: 550;
		color: var(--muted, #9891ae);
	}

	@media (max-width: 900px) {
		.summary-grid {
			grid-template-columns: minmax(0, 1fr);
			gap: 14px;
		}
	}
	@media (max-width: 760px) {
		.hero {
			gap: 10px;
		}
		.hero b {
			font-size: clamp(44px, 13vw, 62px);
		}
		.hero span {
			padding-bottom: 2px;
			font-size: 12.5px;
		}
	}
</style>
