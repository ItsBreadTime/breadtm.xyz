<script lang="ts">
    import { page } from '$app/state';
    import Icon from '$lib/publishing/Icon.svelte';
    import { getFactionTheme } from '$lib/toys/factions';
    import Nav from '$lib/components/site/Nav.svelte';
    import ToyDetailHeader from '$lib/components/toys/ToyDetailHeader.svelte';
    import ToyImageViewer from '$lib/components/toys/ToyImageViewer.svelte';
    import type { ToyDetailData, ToyNeighbour } from '$lib/toys/detailTypes';

    let { data }: { data: ToyDetailData } = $props();
    const fromParam = $derived(page.url.searchParams.get('from'));
    const backHref = $derived.by(() => {
        const from = fromParam || '/toys';
        const url = new URL(from, page.url.origin);
        return url.origin === page.url.origin && url.pathname === '/toys' ? url.pathname + url.search + url.hash : '/toys';
    });
    const toy = $derived(data.metadata);
    const theme = $derived(getFactionTheme(toy.faction));

    function neighbourHref(target: ToyNeighbour): string {
        if (!fromParam) return `/toys/${target.slug}`;
        return `/toys/${target.slug}?from=${encodeURIComponent(fromParam)}`;
    }
</script>

<div
    id="toy-page"
    class="toys-cel-wash"
    data-faction={toy.faction || 'Mixed'}
    style:--detail-accent={theme.accent}
    style:--detail-accent-ink={theme.accentInk}
    style:--detail-field={theme.field}
    style:--detail-field-deep={theme.fieldDeep}
    style:--detail-grid-line={theme.gridLine}
    style:--viewer-accent={theme.accent}
    style:--viewer-accent-ink={theme.accentInk}
    style:--halftone-tint={theme.halftoneTint}
>
    <div id="toy-content">
        <Nav accent={theme.accent} />
        <main class="toy-details" id="main-content">
            <div class="toy-detail-shell">
                <ToyDetailHeader {backHref} name={toy.name} />
                <ToyImageViewer {data} />

                {#if toy.prev || toy.next}
                    <nav class="toy-neighbours" aria-label="Adjacent toys on the shelf">
                        {#if toy.prev}
                            {@const prevTheme = getFactionTheme(toy.prev.faction)}
                            <a
                                class="neighbour prev"
                                href={neighbourHref(toy.prev)}
                                style:--neighbour-accent={prevTheme.accent}
                            >
                                <span class="neighbour-dir">
                                    <Icon name="arrow-left" size={14} />
                                    <span>Previous</span>
                                </span>
                                <strong>{toy.prev.name}</strong>
                            </a>
                        {/if}
                        {#if toy.next}
                            {@const nextTheme = getFactionTheme(toy.next.faction)}
                            <a
                                class="neighbour next"
                                href={neighbourHref(toy.next)}
                                style:--neighbour-accent={nextTheme.accent}
                            >
                                <span class="neighbour-dir">
                                    <span>Next</span>
                                    <Icon name="arrow-right" size={14} />
                                </span>
                                <strong>{toy.next.name}</strong>
                            </a>
                        {/if}
                    </nav>
                {/if}
            </div>
        </main>
    </div>
</div>

<style lang="postcss">
    #toy-page {
        position: relative;
        min-height: 100vh;
        min-height: 100dvh;
        isolation: isolate;
        --detail-accent: #ff4f9a;
        --detail-accent-ink: #210016;
        --detail-ink: #fff7f8;
        --detail-muted: #e3dbe8;
        --detail-field: #090b1f;
        --detail-field-deep: #24214c;
        --detail-grid-line: #20255d;
        --viewer-accent: #ff4f9a;
        --viewer-accent-ink: #210016;
        --halftone-tint: #ff4f9a;
        color: var(--detail-ink);
        background-color: color-mix(in srgb, var(--detail-field), #050308 34%);
        background-image:
            linear-gradient(
                color-mix(in srgb, var(--detail-grid-line), transparent 65%) 1px,
                transparent 1px
            ),
            linear-gradient(
                90deg,
                color-mix(in srgb, var(--detail-grid-line), transparent 65%) 1px,
                transparent 1px
            );
        background-size:
            var(--site-grid-size, 3.5rem) var(--site-grid-size, 3.5rem),
            var(--site-grid-size, 3.5rem) var(--site-grid-size, 3.5rem);
    }

    #toy-content {
        position: relative;
        z-index: 1;
    }

    .toy-details {
        position: relative;
        min-height: calc(100vh - 4.5rem);
        min-height: calc(100dvh - 4.5rem);
    }

    .toy-detail-shell {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr) auto;
        gap: clamp(0.85rem, 2vw, 1.15rem);
        width: var(--site-shell-width);
        min-height: calc(100vh - 4.5rem);
        min-height: calc(100dvh - 4.5rem);
        margin: 0 auto;
        padding: clamp(0.85rem, 2vw, 1.25rem) 0 clamp(1.5rem, 3vw, 2.5rem);
    }

    .toy-neighbours {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: clamp(0.65rem, 1.5vw, 1rem);
        margin-top: 0.35rem;
    }

    .neighbour {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
        min-width: 0;
        padding: 0.72rem 0.95rem 0.8rem;
        color: var(--detail-ink);
        background: color-mix(in srgb, var(--detail-field-deep), #050308 28%);
        border: 3px solid var(--toys-ink, #050308);
        border-top: 4px solid var(--neighbour-accent, var(--detail-accent));
        box-shadow: var(--toys-shadow-sm, 3px 3px 0 #050308);
        text-decoration: none;
        transition:
            transform 120ms ease-out,
            box-shadow 120ms ease-out,
            background-color 120ms ease;
    }

    .neighbour.next {
        grid-column: 2;
        align-items: flex-end;
        text-align: right;
    }

    .neighbour-dir {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        color: var(--detail-muted);
        font-family: CommitMono, monospace;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    .neighbour strong {
        color: var(--detail-ink);
        font-family: Orbitron, 'Orbitron Fallback', sans-serif;
        font-size: clamp(0.88rem, 1.4vw, 1.02rem);
        font-weight: 800;
        line-height: 1.25;
        overflow-wrap: break-word;
    }

    .neighbour:focus-visible {
        outline: 3px solid #ffffff;
        outline-offset: 3px;
    }

    .neighbour:active {
        transform: translate(2px, 2px);
        box-shadow: none;
    }

    @media (hover: hover) {
        .neighbour:hover {
            background: color-mix(in srgb, var(--detail-field-deep), #050308 10%);
            transform: translate(-1px, -1px);
            box-shadow: 4px 4px 0 var(--toys-ink, #050308);
        }

        .neighbour:hover strong {
            color: var(--neighbour-accent, var(--detail-accent));
        }
    }

    @media (max-width: 640px) {
        .toy-details,
        .toy-detail-shell {
            min-height: auto;
        }

        .toy-neighbours {
            grid-template-columns: minmax(0, 1fr);
        }

        .neighbour.next {
            grid-column: 1;
            align-items: flex-start;
            text-align: left;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        #toy-page,
        #toy-page::before,
        #toy-page::after,
        .neighbour {
            transition-duration: 0.01ms !important;
            animation-duration: 0.01ms !important;
        }

        .neighbour:hover,
        .neighbour:active {
            transform: none;
        }
    }
</style>
