<script lang="ts">
	import type { ResolvedArtwork } from '$lib/stats/newsspeak';

	// Poster/cover thumbnail with a monogram tile behind it: items with null
	// art get the letter; broken hotlinks flip to it via onerror (JS bonus —
	// null art is already handled in SSR). Art links to the full image, which
	// the stats page upgrades to the lightbox when JS is on.
	let {
		url = null,
		artwork = null,
		sizes = undefined,
		title = '',
		width = 44,
		height = 62,
		fluid = false,
		loading = 'lazy',
		fetchpriority = undefined
	}: {
		url?: string | null;
		artwork?: ResolvedArtwork | null;
		sizes?: string;
		title?: string;
		width?: number;
		height?: number;
		fluid?: boolean;
		loading?: 'eager' | 'lazy';
		fetchpriority?: 'high' | 'low' | 'auto';
	} = $props();

	const resolvedUrl = $derived(artwork?.full ?? url);
	const fallbackSrc = $derived(artwork?.fallback ?? url);
	const avifSrcset = $derived(artwork?.avifSrcset ?? null);
	const fallbackSrcset = $derived(artwork?.fallbackSrcset ?? null);
	const posterColor = $derived(artwork?.color ?? undefined);
	const posterLqip = $derived(artwork?.lqip ? `url(${artwork.lqip})` : undefined);

	let failedUrl = $state<string | null>(null);
	const failed = $derived(resolvedUrl !== null && failedUrl === resolvedUrl);
	const monogram = $derived((title.trim()[0] ?? '?').toUpperCase());
</script>

{#if resolvedUrl && fallbackSrc && !failed}
	<a
		class="poster-thumb"
		class:is-fluid={fluid}
		href={resolvedUrl}
		target="_blank"
		rel="noreferrer"
		data-poster={title}
		aria-label="View {title || 'poster'} art"
		style:--thumb-w={fluid ? undefined : `${width}px`}
		style:--thumb-h={fluid ? undefined : `${height}px`}
		style:background-color={posterColor}
	>
		{#if posterLqip}
			<span class="poster-lqip" style:background-image={posterLqip} aria-hidden="true"></span>
		{:else if !posterColor}
			<span class="poster-monogram" aria-hidden="true">{monogram}</span>
		{/if}
		{#if avifSrcset}
			<picture>
				<source srcset={avifSrcset} {sizes} type="image/avif" />
				<img
					src={fallbackSrc}
					srcset={fallbackSrcset ?? undefined}
					sizes={fallbackSrcset ? sizes : undefined}
					alt=""
					{loading}
					{fetchpriority}
					decoding="async"
					referrerpolicy="no-referrer"
					width={fluid ? undefined : width}
					height={fluid ? undefined : height}
					onerror={() => (failedUrl = resolvedUrl)}
				/>
			</picture>
		{:else}
			<img
				src={artwork?.src ?? fallbackSrc}
				alt=""
				{loading}
				decoding="async"
				referrerpolicy="no-referrer"
				width={fluid ? undefined : width}
				height={fluid ? undefined : height}
				onerror={() => (failedUrl = resolvedUrl)}
			/>
		{/if}
	</a>
{:else}
	<span
		class="poster-thumb"
		class:is-fluid={fluid}
		style:--thumb-w={fluid ? undefined : `${width}px`}
		style:--thumb-h={fluid ? undefined : `${height}px`}
	>
		<span class="poster-monogram" aria-hidden="true">{monogram}</span>
	</span>
{/if}

<style>
	.poster-thumb {
		position: relative;
		display: block;
		flex: none;
		width: var(--thumb-w, 44px);
		height: var(--thumb-h, 62px);
		border: 3px solid var(--site-outline);
		background: var(--cinema-poster, #050408);
		box-shadow: var(--site-shadow-sm);
		overflow: hidden;
	}
	.poster-thumb.is-fluid {
		width: 100%;
		height: auto;
		aspect-ratio: 2 / 3;
		border: 0;
		border-bottom: 2px solid var(--site-outline);
		box-shadow: none;
	}
	a.poster-thumb {
		cursor: zoom-in;
	}
	a.poster-thumb:focus-visible {
		outline: 3px solid var(--cinema-emerald, #2ecc8f);
		outline-offset: 3px;
	}
	a.poster-thumb.is-fluid:focus-visible {
		outline-offset: -5px;
	}
	.poster-monogram {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: var(--cinema-surface-raised, #2c2740);
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: var(--monogram-size, 2em);
		font-weight: 800;
		color: var(--ink, #ccc6dc);
	}
	.poster-lqip {
		position: absolute;
		inset: 0;
		background-position: center;
		background-repeat: no-repeat;
		background-size: contain;
		pointer-events: none;
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		/* Covers are never cropped: odd-ratio art letterboxes on cinema black. */
		object-fit: contain;
	}
</style>
