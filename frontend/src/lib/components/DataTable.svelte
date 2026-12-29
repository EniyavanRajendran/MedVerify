<script>
  import { Search, ChevronLeft, ChevronRight } from 'lucide-svelte';
  import Skeleton from './Skeleton.svelte';
  import EmptyState from './EmptyState.svelte';

  export let columns = []; // [{ key, label }]
  export let rows = [];
  export let loading = false;
  export let pageSize = 10;
  export let searchPlaceholder = 'Search records...';
  export let emptyTitle = 'No matching entries';

  let query = '';
  let page = 1;

  $: filtered = !query.trim()
    ? rows
    : rows.filter((row) => JSON.stringify(row).toLowerCase().includes(query.trim().toLowerCase()));

  $: totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  $: if (page > totalPages) page = totalPages;
  $: paged = filtered.slice((page - 1) * pageSize, page * pageSize);
</script>

<div class="mv-card overflow-hidden">
  <div class="p-4 border-b border-slate-200 dark:border-navy-700 flex flex-wrap items-center justify-between gap-3">
    <div class="relative w-full sm:w-72">
      <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="text"
        bind:value={query}
        on:input={() => (page = 1)}
        placeholder={searchPlaceholder}
        class="mv-input pl-9 py-2 text-xs"
      />
    </div>
    <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
      <span>{filtered.length} record(s)</span>
      <slot name="toolbar" />
    </div>
  </div>

  {#if loading}
    <div class="p-5">
      <Skeleton rows={5} />
    </div>
  {:else if filtered.length === 0}
    <div class="p-5">
      <EmptyState title={emptyTitle} />
    </div>
  {:else}
    <div class="overflow-x-auto">
      <table class="min-w-full divide-y divide-slate-200 dark:divide-navy-700 text-sm">
        <thead class="bg-slate-50 dark:bg-navy-950/60">
          <tr>
            {#each columns as col}
              <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {col.label}
              </th>
            {/each}
            {#if $$slots.actions}
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Actions
              </th>
            {/if}
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 dark:divide-navy-800 bg-white dark:bg-navy-900">
          {#each paged as row}
            <tr class="hover:bg-slate-50/80 dark:hover:bg-navy-800/50 transition-colors">
              {#each columns as col}
                <td class="px-4 py-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  <slot name="cell" {row} {col}>
                    {row[col.key] ?? '—'}
                  </slot>
                </td>
              {/each}
              {#if $$slots.actions}
                <td class="px-4 py-3 text-right whitespace-nowrap">
                  <slot name="actions" {row} />
                </td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    {#if totalPages > 1}
      <div class="px-4 py-3 border-t border-slate-200 dark:border-navy-700 flex items-center justify-between text-xs text-slate-500">
        <span>Page {page} of {totalPages}</span>
        <div class="flex items-center gap-1">
          <button
            class="mv-btn-secondary px-2.5 py-1.5"
            disabled={page <= 1}
            on:click={() => (page -= 1)}
          >
            <ChevronLeft class="w-4 h-4" />
          </button>
          <button
            class="mv-btn-secondary px-2.5 py-1.5"
            disabled={page >= totalPages}
            on:click={() => (page += 1)}
          >
            <ChevronRight class="w-4 h-4" />
          </button>
        </div>
      </div>
    {/if}
  {/if}
</div>
