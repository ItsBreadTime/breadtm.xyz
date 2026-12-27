<script lang="ts">
    import Icon from '$lib/publishing/Icon.svelte';
    import type { FactionTheme } from '$lib/toys/factions';
    import type { FactionOption } from '$lib/toys/types';

    let {
        search = $bindable(),
        selectedFaction = $bindable(),
        factions,
        total,
        mixedTheme
    }: {
        search: string;
        selectedFaction: string;
        factions: FactionOption[];
        total: number;
        mixedTheme: FactionTheme;
    } = $props();

    let searchInput = $state<HTMLInputElement>();

    function selectFaction(value: string) {
        selectedFaction = selectedFaction === value ? '' : value;
    }

    function handleSubmit(event: SubmitEvent) {
        event.preventDefault();
        search = search.trim();
    }

    function clearSearch() {
        search = '';
        searchInput?.focus();
    }
</script>

<form
    class="controls"
    aria-label="Toy shelf controls"
    action="/toys"
    method="GET"
    onsubmit={handleSubmit}
>
    <input type="hidden" name="faction" value={selectedFaction} />

    <div class="controls-row">
        <div class="search-box" role="search">
            <label for="search" class="sr-only">Search toys</label>
            <span class="search-icon" aria-hidden="true"><Icon name="search" size={15} /></span>
            <input
                type="search"
                id="search"
                name="q"
                placeholder="Search toys…"
                bind:this={searchInput}
                bind:value={search}
            />
            {#if search}
                <button type="button" class="search-clear" aria-label="Clear search" onclick={clearSearch}>
                    <Icon name="close" size={14} />
                </button>
            {/if}
            <button type="submit" class="search-submit" aria-label="Search toys">
                <Icon name="arrow-right" size={16} />
            </button>
        </div>

        <div class="chip-row" role="group" aria-labelledby="faction-group-label">
            <span class="group-label sr-only" id="faction-group-label">Faction</span>
            <button
                type="submit"
                name="faction"
                value=""
                class:active={!selectedFaction}
                aria-pressed={!selectedFaction}
                aria-label={`Show all toys, ${total} items`}
                onclick={(event) => {
                    event.preventDefault();
                    selectedFaction = '';
                }}
                style:--chip-accent={mixedTheme.accent}
                style:--chip-active-ink={mixedTheme.accentInk}
                style:--chip-panel={mixedTheme.panel}
                style:--chip-panel-ink={mixedTheme.panelInk}
            >
                <span class="chip-name">All</span>
                <span class="chip-count">{total}</span>
            </button>
            {#each factions as option (option.name)}
                <button
                    type="submit"
                    name="faction"
                    value={option.name}
                    class:active={selectedFaction === option.name}
                    class:is-zero={option.count === 0 && selectedFaction !== option.name}
                    data-faction-chip={option.name}
                    aria-pressed={selectedFaction === option.name}
                    aria-label={`Show ${option.name} toys, ${option.count} items`}
                    onclick={(event) => {
                        event.preventDefault();
                        selectFaction(option.name);
                    }}
                    style:--chip-accent={option.theme.accent}
                    style:--chip-active-ink={option.theme.accentInk}
                    style:--chip-panel={option.theme.panel}
                    style:--chip-panel-ink={option.theme.panelInk}
                >
                    <span class="chip-name">{option.name}</span>
                    <span class="chip-count">{option.count}</span>
                </button>
            {/each}
        </div>
    </div>
</form>

<style>
    .controls {
        position: relative;
        z-index: 5;
        margin-bottom: 18px;
    }

    /* Single-layer aligned bar matching Blogs' ArchiveControls: search console
       and faction chips share the exact 40px height, 2px border, and zero layout shift. */
    .controls-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px 16px;
        min-width: 0;
    }

    /* ------------------------------------------------------------- search */
    .search-box {
        --search-border: color-mix(in srgb, var(--accent, #ff4f9a), var(--toys-ink, #050308) 32%);
        flex: 0 1 320px;
        width: 320px;
        min-width: 0;
        display: flex;
        align-items: center;
        height: 40px;
        padding-left: 11px;
        background: color-mix(in srgb, var(--page-field-deep), #ffffff 10%);
        border: var(--site-bw-sm, 2px) solid var(--search-border);
        border-radius: 0;
        transition: border-color 110ms;
    }

    .search-box:focus-within {
        border-color: var(--accent);
        outline: 3px solid var(--accent);
        outline-offset: 2px;
    }

    .search-icon {
        display: inline-flex;
        align-items: center;
        flex: none;
        margin-right: 8px;
        color: color-mix(in srgb, var(--muted, #eaf5ff), transparent 24%);
    }

    .search-box input {
        flex: 1;
        min-width: 0;
        border: 0;
        background: transparent;
        padding: 6px 6px 6px 0;
        color: var(--ink, #fff7f8);
        caret-color: var(--accent);
        font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
        font-size: 14px;
        font-weight: 550;
        box-shadow: none;
    }

    .search-box input::placeholder {
        color: color-mix(in srgb, var(--muted, #eaf5ff), transparent 32%);
        opacity: 1;
    }

    .search-box input::-webkit-search-cancel-button {
        -webkit-appearance: none;
    }

    .search-box input:focus-visible,
    .search-clear:focus-visible,
    .search-submit:focus-visible {
        outline: none;
    }

    .search-clear,
    .search-submit {
        display: grid;
        place-items: center;
        align-self: stretch;
        min-width: 36px;
        border: 0;
        background: transparent;
        color: color-mix(in srgb, var(--muted, #eaf5ff), transparent 20%);
        cursor: pointer;
        transition:
            background-color 110ms,
            color 110ms;
    }

    .search-clear:hover {
        background: color-mix(in srgb, var(--page-field-deep), #050308 32%);
        color: var(--ink, #fff7f8);
    }

    .search-submit {
        border-left: var(--site-bw-sm, 2px) solid var(--search-border);
        background: color-mix(in srgb, var(--page-field-deep), #050308 35%);
        color: var(--ink, #fff7f8);
    }

    .search-box:focus-within .search-submit {
        border-left-color: var(--accent);
    }

    .search-submit:hover {
        background: var(--accent);
        color: var(--accent-ink);
    }

    .search-clear:focus-visible,
    .search-submit:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: -3px;
    }

    /* -------------------------------------------------------- faction bar */
    /* Beveled cel-shaded badges matching Factions.svelte: 2px ink border, hard
       offset shadow, top specular strip, and bottom shade line. Chips stay
       completely stationary on hover, active, and press (zero movement). */
    .chip-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .chip-row button {
        --chip-accent: var(--accent);
        --chip-active-ink: var(--accent-ink);
        --chip-panel: #42132f;
        --chip-panel-ink: #fff2f8;
        --chip-bg: var(--chip-panel);
        --chip-spec: color-mix(in srgb, var(--chip-accent) 42%, #ffffff 16%);

        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        flex: 0 0 auto;
        box-sizing: border-box;
        height: 40px;
        padding: 1px 12px 0;
        overflow: hidden;
        color: var(--chip-panel-ink);
        background: var(--chip-bg);
        border: var(--site-bw-sm, 2px) solid var(--toys-ink, #050308);
        border-radius: 0;
        box-shadow: var(--toys-shadow-sm, 3px 3px 0 #050308);
        font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
        font-size: 13.5px;
        font-weight: 800;
        letter-spacing: 0.02em;
        line-height: 1;
        cursor: pointer;
        transition:
            color 110ms,
            background-color 110ms,
            opacity 110ms;
    }

    /* Specular strip along the chip's top edge (matches Factions.svelte). */
    .chip-row button::before {
        content: '';
        position: absolute;
        inset: 0 0 auto;
        height: var(--toys-spec-h, 3px);
        background: var(--chip-spec);
        pointer-events: none;
    }

    /* Shade line along the chip's bottom edge: darkened chip fill. */
    .chip-row button::after {
        content: '';
        position: absolute;
        inset: auto 0 0;
        height: var(--toys-rim-h, 2px);
        background: color-mix(in srgb, var(--chip-bg), var(--toys-ink, #050308) 30%);
        pointer-events: none;
    }

    .chip-name {
        line-height: 1;
    }

    .chip-count {
        min-width: 1.55em;
        padding: 2px 5px;
        background: color-mix(in srgb, var(--toys-ink, #050308), transparent 58%);
        color: var(--chip-panel-ink);
        font-family: CommitMono, monospace;
        font-size: 11px;
        font-weight: 700;
        line-height: 1;
        text-align: center;
        font-variant-numeric: tabular-nums;
    }

    .chip-row button.is-zero {
        opacity: 0.62;
    }

    .chip-row button.active {
        --chip-bg: var(--chip-accent);
        --chip-spec: var(--toys-spec, color-mix(in srgb, #ffffff 35%, transparent));
        color: var(--chip-active-ink);
        opacity: 1;
    }

    .chip-row button.active .chip-count {
        background: color-mix(in srgb, var(--chip-active-ink), transparent 82%);
        color: var(--chip-active-ink);
    }

    .chip-row button:focus-visible {
        outline: 3px solid #ffffff;
        outline-offset: 2px;
    }

    @media (hover: hover) {
        .chip-row button:not(.active):hover {
            --chip-bg: color-mix(in srgb, var(--chip-panel), var(--chip-accent) 34%);
            --chip-spec: color-mix(in srgb, var(--chip-accent) 68%, #ffffff 24%);
            opacity: 1;
        }
    }

    @media (max-width: 760px) {
        .controls {
            margin-bottom: 14px;
        }

        .controls-row {
            gap: 8px;
        }

        .search-box {
            flex: 1 1 100%;
            width: 100%;
            height: 44px;
        }

        .search-box input {
            font-size: 16px;
        }

        .search-clear,
        .search-submit {
            min-width: 44px;
        }

        .chip-row {
            flex: 1 1 100%;
            gap: 7px;
        }

        .chip-row button {
            height: 38px;
            padding: 1px 10px 0;
            font-size: 13px;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .search-box,
        .search-clear,
        .search-submit,
        .chip-row button {
            transition: none;
        }
    }
</style>
