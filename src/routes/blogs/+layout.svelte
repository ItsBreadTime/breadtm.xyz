<script lang="ts">
	import { onMount } from 'svelte';
	import Nav from '$lib/components/site/Nav.svelte';
	import { smoothHashLinks } from '$lib/publishing/smoothScroll';
	import '$lib/publishing/blog.css';
	let { children } = $props();
	let scene = $state<HTMLElement>();
	// The shared navbar sizes itself by content; sticky page chrome needs its real height.
	onMount(() => {
		const host = scene;
		const nav = host?.querySelector('.site-navigation');
		if (!host || !nav) return;
		const observer = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (!entry) return;
			const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
			host.style.setProperty('--nav-h', `${height}px`);
		});
		observer.observe(nav);
		return () => observer.disconnect();
	});
</script>
<svelte:head><link rel="alternate" type="application/rss+xml" title="Bread's blog" href="/blogs/rss.xml"/></svelte:head>
<div class="blog-scene blogs-scene" {@attach smoothHashLinks} data-theme="dark" data-sveltekit-preload-data="off" data-sveltekit-preload-code="off" bind:this={scene}>
	<div class="site-navigation"><Nav accent="#ff6b35"/></div>
	{@render children()}
</div>
