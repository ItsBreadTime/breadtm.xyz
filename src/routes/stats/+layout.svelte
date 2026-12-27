<script lang="ts">
	import Nav from '$lib/components/site/Nav.svelte';
	import '$lib/publishing/blog.css';
	let { children } = $props();
</script>

<div class="blog-scene stats-scene" data-theme="dark" data-sveltekit-preload-data="off" data-sveltekit-preload-code="off">
	<div class="site-navigation"><Nav accent="#2ecc8f" /></div>
	{@render children()}
</div>

<style>
	/* Screening-room dark tokens with clear tonal separation: true theater black
	   stage, visibly lifted slate surfaces with etched ink-slate frames, and a
	   bright emerald accent so panels never mush into one flat grey. */
	.stats-scene {
		--canvas: #08070c;
		--heading: #f5f3fa;
		--ink: #ccc6dc;
		--muted: #9891ae;
		--rule: rgb(245 243 250 / 0.14);
		--accent: #2ecc8f;
		--cinema-bg: #08070c;
		--cinema-masthead: #13111c;
		--cinema-surface: #1d1b29;
		--cinema-surface-alt: #161420;
		--cinema-surface-spot: #242034;
		--cinema-surface-raised: #2c2740;
		--cinema-tile: #111019;
		--cinema-poster: #050408;
		--cinema-frame: #3b3654;
		--cinema-frame-strong: #4d466b;
		--cinema-edge: rgb(255 255 255 / 0.09);
		--cinema-rule: rgb(245 243 250 / 0.14);
		--cinema-emerald: #2ecc8f;
		--cinema-gold: #f5c84c;
		background: var(--cinema-bg);
		color: var(--ink);
		color-scheme: dark;
	}
	.stats-scene ::selection {
		background: #2ecc8f;
		color: #050308;
	}
	.stats-scene :focus-visible {
		outline: 3px solid #2ecc8f;
		outline-offset: 4px;
	}
	/* Keep the lightbox button ink dark against the bright emerald accent. */
	.stats-scene :global(.blog-lightbox) {
		--viewer-accent: #2ecc8f;
		--viewer-accent-ink: #050308;
	}
</style>
