<script>
  import { Inbox } from 'lucide-svelte';
  export let title = 'No records available';
  export let description = 'Records matching your current filter will appear here once created.';
</script>

<div class="flex flex-col items-center justify-center text-center py-12 px-4 border border-dashed border-slate-300 dark:border-navy-700 rounded-xl bg-slate-50/50 dark:bg-navy-950/40">
  <div class="h-12 w-12 rounded-full bg-slate-200/70 dark:bg-navy-800 flex items-center justify-center text-slate-500 dark:text-slate-300 mb-3">
    <Inbox class="w-6 h-6" />
  </div>
  <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md">{description}</p>
  <div class="mt-4">
    <slot />
  </div>
</div>
