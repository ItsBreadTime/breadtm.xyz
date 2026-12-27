<script lang="ts">
    const { shown, total, filtered = false }: { shown: number; total: number; filtered?: boolean } = $props();
</script>

<header class="toys-hero masthead-block">
    <div class="toys-masthead-row">
        <h1>Toy Shelf</h1>
        <div class="shelf-status" aria-live="polite" aria-atomic="true">
            {#if filtered}
                <span class="shelf-tally is-filtered">
                    <b aria-hidden="true" class="tabular-nums">{shown}</b>
                    <span aria-hidden="true">/ {total}</span>
                    <span class="sr-only">{shown} of {total} toys shown</span>
                </span>
            {:else}
                <span class="shelf-tally">
                    <b class="tabular-nums">{total}</b>
                    <span>{total === 1 ? 'toy' : 'toys'}</span>
                </span>
            {/if}
        </div>
    </div>
</header>

<style>
    .masthead-block {
        background: color-mix(in srgb, var(--page-field-deep), #050308 58%);
        border-bottom: 2px solid color-mix(in srgb, var(--accent, #ff4f9a), var(--toys-ink, #050308) 55%);
        box-shadow: 0 4px 0 var(--toys-ink, #050308);
        padding: var(--site-masthead-pad-y) 0;
    }

    .toys-masthead-row {
        width: var(--site-shell-width);
        margin: 0 auto;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px 20px;
        min-height: var(--site-masthead-min-h);
    }

    .toys-masthead-row h1 {
        margin: 0;
        font-family: Orbitron, 'Orbitron Fallback', sans-serif;
        font-size: var(--site-masthead-title-size);
        font-weight: 800;
        line-height: 1;
        letter-spacing: 0;
        color: var(--ink, #fff7f8);
    }

    .shelf-status {
        flex: 0 0 auto;
    }

    .shelf-tally {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 36px;
        padding: 0 12px;
        border: 2px solid color-mix(in srgb, var(--accent, #ff4f9a), var(--toys-ink, #050308) 45%);
        background: color-mix(in srgb, var(--page-field), #050308 35%);
        color: var(--muted, #eaf5ff);
        box-shadow: var(--toys-shadow-sm, 3px 3px 0 #050308);
        font-family: CommitMono, monospace;
        font-size: 12px;
        font-weight: 700;
        line-height: 1;
        font-variant-numeric: tabular-nums;
    }

    .shelf-tally.is-filtered {
        border-color: var(--accent, #ff4f9a);
    }

    .shelf-tally b {
        font-family: Orbitron, 'Orbitron Fallback', sans-serif;
        font-size: 16px;
        font-weight: 800;
        line-height: 1;
        color: var(--accent, #ff4f9a);
    }

    @media (max-width: 760px) {
        .toys-masthead-row {
            gap: 8px 12px;
        }

        .shelf-tally {
            height: 34px;
            padding: 0 10px;
            font-size: 11px;
        }

        .shelf-tally b {
            font-size: 14px;
        }
    }
</style>
