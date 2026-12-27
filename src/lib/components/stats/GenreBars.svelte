<script lang="ts">
	import { KIND_META, type GenreKindSplit, type GenreRow } from '$lib/stats/newsspeak';
	import './chart-tip.css';

	let { genres }: { genres: GenreRow[] } = $props();

	const max = $derived(Math.max(1, ...genres.map((genre) => genre.total)));

	interface Segment {
		key: string;
		width: number;
		fill: string;
		accent?: string;
		variant: 'flat' | 'repeat' | 'progress';
		title: string;
		ruled: boolean;
		anchor: 'start' | 'center' | 'end';
	}

	function rowSegments(genre: GenreRow): Segment[] {
		const segments: Segment[] = [];
		const push = (key: string, width: number, fill: string, accent: string | undefined, variant: Segment['variant'], title: string) => {
			if (width <= 0) return;
			const previous = segments.at(-1);
			const sameKind = previous?.key.split('-')[0] === key.split('-')[0];
			const ruled = !!previous && !(variant === 'repeat' && sameKind && previous.variant === 'flat');
			const share = (width / genre.total) * 100;
			segments.push({ key, width: share, fill, accent, variant, title, ruled, anchor: 'center' });
		};
		for (const meta of KIND_META) {
			const split = genre.kinds[meta.key];
			push(
				`${meta.key}-first`,
				split.first,
				meta.fill,
				undefined,
				'flat',
				`${genre.label} · ${meta.label}: ${split.first} ${split.first === 1 ? 'entry' : 'entries'}`
			);
			push(
				`${meta.key}-repeat`,
				split.repeats,
				meta.fill,
				meta.stripe,
				'repeat',
				`${genre.label} · ${meta.label}: ${split.repeats} ${split.repeats === 1 ? 'repeat' : 'repeats'}`
			);
		}
		for (const meta of KIND_META) {
			const split = genre.kinds[meta.key];
			push(
				`${meta.key}-progress`,
				split.progress,
				meta.fill,
				meta.stripe,
				'progress',
				`${genre.label} · ${meta.label}: ${split.progress} in progress`
			);
		}
		const scale = genre.total / max;
		let start = 0;
		for (const segment of segments) {
			const center = (start + segment.width / 2) * scale;
			start += segment.width;
			segment.anchor = center < 20 ? 'start' : center > 70 ? 'end' : 'center';
		}
		return segments;
	}

	function kindParts(genre: GenreRow): string[] {
		return KIND_META.filter((meta) => genre.kinds[meta.key].first + genre.kinds[meta.key].repeats + genre.kinds[meta.key].progress > 0).map(
			(meta) => {
				const split: GenreKindSplit = genre.kinds[meta.key];
				const repeats = split.repeats
					? ` (${split.repeats} ${split.repeats === 1 ? 'repeat' : 'repeats'})`
					: '';
				const progress = split.progress ? ` (${split.progress} in progress)` : '';
				return `${split.first + split.repeats + split.progress} ${meta.label.toLocaleLowerCase()}${repeats}${progress}`;
			}
		);
	}

	function rowAria(genre: GenreRow): string {
		const head = `${genre.label}: ${genre.total} ${genre.total === 1 ? 'entry' : 'entries'}`;
		const parts = kindParts(genre);
		return parts.length ? `${head} — ${parts.join(', ')}` : head;
	}

	const anyProgress = $derived(
		genres.some((genre) => KIND_META.some((meta) => genre.kinds[meta.key].progress > 0))
	);

	// Roving tabindex per bar: 1 Tab stop per genre row, Left/Right arrows move
	// across segments within a row.
	let activeSegment = $state<Record<string, number>>({});

	function handleBarKeydown(event: KeyboardEvent, label: string, count: number) {
		if (count <= 1) return;
		const current = activeSegment[label] ?? 0;
		let next = current;
		if (event.key === 'ArrowRight') next = (current + 1) % count;
		else if (event.key === 'ArrowLeft') next = (current - 1 + count) % count;
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = count - 1;
		else return;
		event.preventDefault();
		activeSegment[label] = next;
		const bar = event.currentTarget as HTMLElement;
		bar.querySelectorAll<HTMLElement>('.genre-seg')[next]?.focus();
	}
</script>

{#if genres.length}
	<!-- Always a single vertical ranked column on a shared baseline and track rail
	     so bar lengths compare directly top-to-bottom without visual distortion. -->
	<ol class="genre-list">
		{#each genres as genre (genre.label)}
			{@const segments = rowSegments(genre)}
			{@const focusIdx = Math.min(activeSegment[genre.label] ?? 0, Math.max(0, segments.length - 1))}
			<li class="genre-row">
				<span class="genre-label">{genre.label}</span>
				<span class="genre-track" role="group" aria-label={rowAria(genre)}>
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<span
						class="genre-bar"
						style:width="{(genre.total / max) * 100}%"
						onkeydown={(event) => handleBarKeydown(event, genre.label, segments.length)}
					>
						{#each segments as segment, segIndex (segment.key)}
							<!-- Roving tabindex so keyboard and touch users can inspect segments without tab-stop bloat. -->
							<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
							<span
								class="genre-seg anchor-{segment.anchor}"
								class:ruled={segment.ruled}
								class:repeat={segment.variant === 'repeat'}
								class:progress={segment.variant === 'progress'}
								style:width="{segment.width}%"
								style:--seg-fill={segment.fill}
								style:--seg-accent={segment.accent ?? segment.fill}
								tabindex={segIndex === focusIdx ? 0 : -1}
								role="img"
								aria-label={segment.title}
								onfocus={() => (activeSegment[genre.label] = segIndex)}
							><span class="stats-seg-tip" aria-hidden="true"
									><i class:repeat={segment.variant === 'repeat'} class:progress={segment.variant === 'progress'}></i>{segment.title}</span
								></span>
						{/each}
					</span>
				</span>
				<span class="genre-count">{genre.total}</span>
			</li>
		{/each}
	</ol>
	{#if anyProgress}
		<div class="genre-legend">
			<span class="legend-item"><span class="legend-swatch progress"></span>In progress</span>
		</div>
	{/if}
{:else}
	<p class="genre-empty">No genres in this slice.</p>
{/if}

<style>
	.genre-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 9px;
	}
	.genre-row {
		display: grid;
		grid-template-columns: minmax(100px, 138px) minmax(0, 1fr) 36px;
		align-items: center;
		gap: 12px;
	}
	.genre-label {
		font-size: 13.5px;
		font-weight: 700;
		color: var(--heading, #f5f3fa);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* Relative bar only: no full-width empty track behind it, since genre counts
	   have no fixed maximum or "full" state. */
	.genre-track {
		display: block;
		min-width: 0;
	}
	.genre-bar {
		display: flex;
		height: 16px;
		box-sizing: border-box;
		border: 2px solid var(--site-outline);
		box-shadow: 2px 2px 0 var(--site-outline);
		background: var(--cinema-poster, #050408);
	}
	.genre-seg {
		position: relative;
		display: block;
		height: 100%;
		box-sizing: border-box;
		background: var(--seg-fill);
		cursor: crosshair;
		-webkit-tap-highlight-color: transparent;
		transition: opacity 120ms;
	}
	.genre-seg:focus,
	.genre-seg:focus-visible {
		outline: none;
	}
	.genre-seg:focus-visible {
		outline: 3px solid var(--cinema-emerald, #2ecc8f);
		outline-offset: 3px;
		z-index: 1;
	}
	.genre-bar:hover .genre-seg:not(:hover),
	.genre-list:not(:hover) .genre-bar:has(.genre-seg:focus) .genre-seg:not(:focus) {
		opacity: 0.32;
	}
	.genre-seg:hover .stats-seg-tip,
	.genre-list:not(:hover) .genre-seg:focus .stats-seg-tip {
		visibility: visible;
		opacity: 1;
	}
	.genre-seg.repeat {
		background: var(--seg-accent);
	}
	.genre-seg.progress {
		background: radial-gradient(circle at 2px 2px, var(--seg-fill) 1.4px, var(--seg-accent) 1.4px) 0 0 / 5px 5px;
	}
	.genre-seg.ruled {
		border-left: 2px solid var(--site-outline);
	}
	.genre-count {
		font-family: Goldman, 'Goldman Fallback', sans-serif;
		font-size: 15px;
		font-weight: 700;
		text-align: right;
		color: var(--ink, #ccc6dc);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.genre-legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		margin-top: 12px;
		padding-top: 8px;
		border-top: 1.5px solid var(--cinema-rule, rgb(245 243 250 / 0.14));
	}
	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font-size: 12px;
		font-weight: 600;
		color: var(--muted, #9891ae);
	}
	.legend-swatch {
		display: block;
		flex: none;
		box-sizing: border-box;
		width: 12px;
		height: 12px;
		border: 2px solid var(--site-outline);
	}
	.legend-swatch.progress {
		background: radial-gradient(circle at 2px 2px, #d9dbe2 1.3px, #3d4048 1.3px) 0 0 / 5px 5px;
	}
	.genre-empty {
		margin: 0;
		font-size: 14px;
		font-weight: 550;
		color: var(--muted, #9891ae);
	}
	@media (max-width: 760px) {
		.genre-row {
			grid-template-columns: minmax(86px, 114px) minmax(0, 1fr) 32px;
			gap: 8px;
		}
		.genre-label {
			font-size: 13px;
		}
		.genre-count {
			font-size: 14px;
		}
	}
</style>
