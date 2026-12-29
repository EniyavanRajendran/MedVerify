<script>
  export let rows = 4;
</script>

<div class="animate-pulse space-y-3">
  {#each Array(rows) as _, idx}
    <div class="h-10 rounded-lg bg-slate-200 dark:bg-navy-800/80" style="opacity: {1 - idx * 0.12}"></div>
  {/each}
</div>
