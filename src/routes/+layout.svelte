<script>
  import "../app.css";
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import RouteLoading from '$lib/components/site/RouteLoading.svelte';
  import { fontPreloadOrder, prefetchLinkImage, warmFonts } from '$lib/utils/preload';
  let { children } = $props();

  // Only preload the fonts this landing route actually renders on first paint;
  // spare fonts warm during idle time via warmFonts() so they don't compete with LCP.
  const fontPreloads = fontPreloadOrder(page.url.pathname).filter(({ used }) => used);

  onMount(() => {
    warmFonts();
    const options = { passive: true, capture: true };
    document.addEventListener('pointerover', prefetchLinkImage, options);
    document.addEventListener('focusin', prefetchLinkImage, options);
    document.addEventListener('touchstart', prefetchLinkImage, options);
    return () => {
      document.removeEventListener('pointerover', prefetchLinkImage, options);
      document.removeEventListener('focusin', prefetchLinkImage, options);
      document.removeEventListener('touchstart', prefetchLinkImage, options);
    };
  });
</script>

<svelte:head>
  <title>BreadTM</title>
  <!-- Preload only this route's first-paint fonts; spares warm on idle via warmFonts(). -->
  {#each fontPreloads as { font } (font.href)}
    <link rel="preload" href={font.href} as="font" type="font/woff2" crossorigin="anonymous" fetchpriority="high" />
  {/each}
</svelte:head>
<!-- Every page's <main> carries id="main-content". -->
<a class="site-skip" href="#main-content">Skip to content</a>
{@render children()}
<RouteLoading />
<style>.site-skip { position:fixed; top:-100px; left:16px; z-index:200; padding:12px 20px; background:#ffeb3b; color:#000; font-weight:800; } .site-skip:focus { top:8px; }</style>
