<script lang="ts">
    let { name, backHref = '/toys' }: { name?: string; backHref?: string } = $props();
</script>

<header class="toy-detail-title">
    <a href={backHref} class="title-back-link" aria-label="Back to toy shelf">
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 12H5m6-6-6 6 6 6" />
        </svg>
        <span class="back-label">Shelf</span>
    </a>
    <div class="title-plate">
        <h1>{name || 'Unnamed Toy'}</h1>
    </div>
</header>

<style>
    .toy-detail-title {
        display: flex;
        align-items: stretch;
        justify-content: flex-start;
        gap: clamp(0.55rem, 1.5vw, 0.85rem);
        width: 100%;
        min-width: 0;
    }

    /* The title plate is an ink frame with a chamfered top-right corner,
       spanning cleanly across the shell beside the back link. */
    .title-plate {
        display: grid;
        flex: 1 1 0;
        min-width: 0;
        padding: var(--toys-bw-lg, 4px);
        background: var(--toys-ink, #050308);
        clip-path: polygon(
            0 0,
            calc(100% - var(--toys-cut, 14px)) 0,
            100% var(--toys-cut, 14px),
            100% 100%,
            0 100%
        );
        /* Sticker offset: accent under-stroke, then the hard ink offset. */
        filter:
            drop-shadow(3px 3px 0 var(--detail-accent, #ff4f9a))
            drop-shadow(var(--toys-shadow-md, 5px 5px 0 #050308));
    }

    h1 {
        position: relative;
        display: flex;
        align-items: center;
        overflow: hidden;
        min-width: 0;
        margin: 0;
        padding: 0.55rem clamp(0.85rem, 2vw, 1.15rem) calc(0.55rem + 0.45rem);
        color: var(--detail-accent-ink, #050308);
        background: var(--detail-accent);
        font-family: Orbitron, 'Orbitron Fallback', sans-serif;
        font-size: clamp(1.1rem, 2.5vw, 1.75rem);
        font-weight: 800;
        line-height: 1.22;
        text-align: left;
        overflow-wrap: anywhere;
        white-space: normal;
    }

    /* Specular strip along the title's top edge. */
    h1::before {
        content: "";
        position: absolute;
        inset: 0 0 auto;
        height: var(--toys-spec-h, 3px);
        background: var(--toys-spec, color-mix(in srgb, #ffffff 35%, transparent));
        pointer-events: none;
    }

    /* Shade band along the title's bottom edge: darkened accent, halftone dots. */
    h1::after {
        content: "";
        position: absolute;
        inset: auto 0 0;
        height: 0.45rem;
        background-color: color-mix(in srgb, var(--detail-accent), var(--toys-ink, #050308) 22%);
        background-image: var(--toys-halftone);
        background-size: var(--toys-halftone-size, 8px) var(--toys-halftone-size, 8px);
        pointer-events: none;
    }

    .title-back-link {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        flex: 0 0 auto;
        min-width: 2.85rem;
        min-height: 2.85rem;
        padding: 0.45rem 0.9rem;
        overflow: hidden;
        color: var(--detail-accent-ink, #050308);
        background: var(--detail-accent);
        border: 3px solid var(--toys-ink, #050308);
        border-radius: 0;
        box-shadow: var(--toys-shadow-sm, 3px 3px 0 #050308);
        font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
        font-size: 0.9rem;
        font-weight: 800;
        letter-spacing: 0.02em;
        line-height: 1;
        text-decoration: none;
        transition:
            transform 120ms ease-out,
            background-color 120ms ease,
            box-shadow 120ms ease;
    }

    /* Specular strip along the button's top edge. */
    .title-back-link::before {
        content: "";
        position: absolute;
        inset: 0 0 auto;
        height: var(--toys-spec-h, 3px);
        background: var(--toys-spec, color-mix(in srgb, #ffffff 35%, transparent));
        pointer-events: none;
    }

    /* Shade line along the button's bottom edge. */
    .title-back-link::after {
        content: "";
        position: absolute;
        inset: auto 0 0;
        height: var(--toys-rim-h, 2px);
        background: color-mix(in srgb, var(--detail-accent), var(--toys-ink, #050308) 30%);
        pointer-events: none;
    }

    .title-back-link svg {
        width: 1.25rem;
        height: 1.25rem;
        flex: none;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.8;
        stroke-linecap: square;
        stroke-linejoin: miter;
    }

    .title-back-link:focus-visible {
        outline: 3px solid #ffffff;
        outline-offset: 3px;
    }

    .title-back-link:active {
        transform: translate(2px, 2px);
        box-shadow: none;
    }

    @media (hover: hover) {
        .title-back-link:hover {
            background: color-mix(in srgb, var(--detail-accent), white 14%);
            transform: translate(-1px, -1px);
            box-shadow: 4px 4px 0 var(--toys-ink, #050308);
        }
    }

    @media (max-width: 520px) {
        .title-back-link {
            width: 2.75rem;
            padding: 0.4rem;
        }

        .back-label {
            display: none;
        }

        h1 {
            font-size: 1.05rem;
        }
    }

    @media (max-width: 340px) {
        .toy-detail-title {
            gap: 0.42rem;
        }

        h1 {
            padding-inline: 0.55rem;
            font-size: 0.92rem;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .title-back-link {
            transition: none;
        }

        .title-back-link:hover,
        .title-back-link:active {
            transform: none;
        }
    }
</style>
