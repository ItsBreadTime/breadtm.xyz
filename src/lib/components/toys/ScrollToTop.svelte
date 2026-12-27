<script lang="ts">
    import { onMount } from 'svelte';

    let visible = $state(false);
    let reduceMotion = $state(false);

    function scrollToTop() {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    }

    onMount(() => {
        const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        const legacyMotionQuery = motionQuery as MediaQueryList & {
            addListener(listener: () => void): void;
            removeListener(listener: () => void): void;
        };
        let scrollFrame: number | null = null;
        const handleScroll = () => {
            if (scrollFrame !== null) return;
            scrollFrame = window.requestAnimationFrame(() => {
                scrollFrame = null;
                visible = window.scrollY > 400;
            });
        };
        const handleMotionChange = () => {
            reduceMotion = motionQuery.matches;
        };

        handleMotionChange();
        window.addEventListener('scroll', handleScroll, { passive: true });
        if ('addEventListener' in motionQuery) {
            motionQuery.addEventListener('change', handleMotionChange);
        } else {
            legacyMotionQuery.addListener(handleMotionChange);
        }

        return () => {
            if (scrollFrame !== null) window.cancelAnimationFrame(scrollFrame);
            window.removeEventListener('scroll', handleScroll);
            if ('removeEventListener' in motionQuery) {
                motionQuery.removeEventListener('change', handleMotionChange);
            } else {
                legacyMotionQuery.removeListener(handleMotionChange);
            }
        };
    });
</script>

{#if visible}
    <button onclick={scrollToTop} class="scroll-top-btn" aria-label="Scroll to top">
        <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="square" stroke-linejoin="miter" d="M5 15l7-7 7 7" />
        </svg>
    </button>
{/if}

<style>
    .scroll-top-btn {
        position: fixed;
        right: max(1rem, env(safe-area-inset-right));
        bottom: max(1rem, env(safe-area-inset-bottom));
        z-index: 40;
        display: grid;
        place-items: center;
        width: 3rem;
        height: 3rem;
        overflow: hidden;
        color: var(--accent-ink);
        background: var(--accent);
        border: 3px solid var(--toys-ink, #050308);
        border-radius: 0;
        box-shadow: var(--toys-shadow-sm, 3px 3px 0 #050308);
        cursor: pointer;
        transition:
            transform 140ms cubic-bezier(0.22, 1, 0.36, 1),
            background-color 140ms ease,
            box-shadow 140ms ease;
    }
    .scroll-top-btn::before {
        content: '';
        position: absolute;
        inset: 0 0 auto;
        height: var(--toys-spec-h, 3px);
        background: var(--toys-spec, color-mix(in srgb, #ffffff 35%, transparent));
        pointer-events: none;
    }
    .scroll-top-btn::after {
        content: '';
        position: absolute;
        inset: auto 0 0;
        height: var(--toys-rim-h, 2px);
        background: color-mix(in srgb, var(--accent), var(--toys-ink, #050308) 30%);
        pointer-events: none;
    }
    svg { width: 1.25rem; height: 1.25rem; }
    .scroll-top-btn:focus-visible {
        outline: 3px solid #ffffff;
        outline-offset: 3px;
    }
    .scroll-top-btn:active {
        transform: translate(2px, 2px);
        box-shadow: none;
    }
    @media (hover: hover) {
        .scroll-top-btn:hover {
            background: color-mix(in srgb, var(--accent), white 12%);
            transform: translate(-1px, -1px);
            box-shadow: 4px 4px 0 var(--toys-ink, #050308);
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .scroll-top-btn { transition: none; }
        .scroll-top-btn:hover,
        .scroll-top-btn:active { transform: none; }
    }
</style>
