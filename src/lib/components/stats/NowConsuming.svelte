<script lang="ts">
	import PosterThumb from './PosterThumb.svelte';
	import { dateLabel } from '$lib/publishing/model';
	import { resolveArtwork, type CurrentMedia } from '$lib/stats/newsspeak';

	let { items }: { items: CurrentMedia[] } = $props();

	// Scale the layout to the number of active items: 1 item gets a bold
	// featured poster, 2 share balanced medium cards, 3+ tighten neatly.
	const density = $derived(items.length <= 1 ? 'solo' : items.length === 2 ? 'pair' : 'many');
	const thumbSize = $derived(
		density === 'solo'
			? { width: 108, height: 162 }
			: density === 'pair'
				? { width: 72, height: 108 }
				: { width: 56, height: 84 }
	);

	function metaLine(item: CurrentMedia): string {
		return [
			item.kind === 'book' ? 'Book' : item.season_number !== null ? `Show · S${item.season_number}` : 'Show',
			item.author,
			item.year
		]
			.filter((part) => part !== null && part !== '')
			.join(' · ');
	}
</script>

{#if items.length}
	<div class="now-row density-{density}">
		{#each items as item, index (item.id)}
			<article class="now-card">
				<PosterThumb
					artwork={resolveArtwork(item)}
					sizes="{thumbSize.width}px"
					title={item.title}
					width={thumbSize.width}
					height={thumbSize.height}
					loading="eager"
					fetchpriority={index === 0 ? 'high' : undefined}
				/>
				<div class="now-copy">
					<h3>{item.title}</h3>
					<p class="now-meta">{metaLine(item)}</p>
					<p class="now-since">Started {dateLabel(item.started_at)}</p>
					{#if item.progress?.percent != null}
						<div class="now-progress-row">
							<div
								class="now-progress"
								role="progressbar"
								aria-valuenow={item.progress.percent}
								aria-valuemin={0}
								aria-valuemax={100}
								aria-label="{item.title} progress"
							>
								<span style:width="{item.progress.percent}%"></span>
							</div>
							<p class="now-percent">{item.progress.percent}% · {item.progress.logged}/{item.progress.total}</p>
						</div>
					{:else if item.pages}
						<p class="now-percent solo">{item.pages} pages</p>
					{/if}
				</div>
			</article>
		{/each}
	</div>
{:else}
	<p class="now-empty">Nothing in progress right now.</p>
{/if}

<style>
	.now-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
	}
	.now-card {
		display: flex;
		align-items: flex-start;
		gap: 14px;
	}
	.now-card + .now-card {
		padding-top: 14px;
		border-top: 1.5px solid var(--cinema-rule, rgb(245 243 250 / 0.14));
	}
	.now-copy {
		flex: 1;
		min-width: 0;
	}
	.now-copy h3 {
		margin: 0;
		font-size: 16px;
		font-weight: 800;
		line-height: 1.2;
		letter-spacing: 0;
		color: var(--heading, #f5f3fa);
		overflow-wrap: break-word;
		text-wrap: balance;
	}
	.now-meta {
		margin: 4px 0 0;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--ink, #ccc6dc);
	}
	.now-since {
		margin: 3px 0 0;
		font-size: 12px;
		font-weight: 550;
		color: var(--muted, #9891ae);
		font-variant-numeric: tabular-nums;
	}

	/* Solo spotlight: bold poster and headline scale to own the panel. */
	.density-solo .now-card {
		gap: 18px;
		align-items: center;
	}
	.density-solo .now-copy h3 {
		font-size: clamp(20px, 2vw, 24px);
		line-height: 1.16;
		letter-spacing: 0;
	}
	.density-solo .now-meta {
		margin-top: 6px;
		font-size: 14.5px;
	}
	.density-solo .now-since {
		margin-top: 4px;
		font-size: 12.5px;
	}
	.density-solo .now-percent.solo {
		margin-top: 12px;
		padding: 3px 9px;
		font-size: 12px;
	}

	/* Pair: slightly bolder than dense lists while keeping two items balanced. */
	.density-pair .now-card {
		gap: 14px;
	}
	.density-pair .now-copy h3 {
		font-size: 18px;
	}

	/* Many (3+): tighter rhythm so a busy shelf never stretches the ledger. */
	.density-many {
		gap: 10px;
	}
	.density-many .now-card {
		gap: 11px;
	}
	.density-many .now-card + .now-card {
		padding-top: 10px;
	}
	.density-many .now-copy h3 {
		font-size: 15px;
	}

	.now-progress-row {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 10px;
	}
	.now-progress {
		flex: 1;
		min-width: 48px;
		height: 10px;
		border: 2px solid var(--site-outline);
		background: var(--cinema-poster, #050408);
		box-shadow: 2px 2px 0 var(--site-outline);
	}
	.now-progress span {
		display: block;
		height: 100%;
		background: var(--cinema-emerald, #2ecc8f);
	}
	.now-percent {
		flex: none;
		display: inline-block;
		margin: 0;
		padding: 2px 7px;
		border: 2px solid var(--cinema-frame, #3b3654);
		background: var(--cinema-tile, #111019);
		font-family: CommitMono, monospace;
		font-size: 11px;
		font-weight: 700;
		color: var(--cinema-emerald, #2ecc8f);
		font-variant-numeric: tabular-nums;
	}
	.now-percent.solo {
		margin-top: 8px;
	}
	.now-empty {
		margin: 0;
		font-size: 14px;
		font-weight: 550;
		color: var(--muted, #9891ae);
	}

	@media (max-width: 760px) {
		.density-solo .now-card {
			gap: 14px;
			--thumb-w: 88px;
			--thumb-h: 132px;
		}
		.density-solo .now-copy h3 {
			font-size: 19px;
		}
		.density-solo .now-meta {
			font-size: 13.5px;
		}
	}
</style>
