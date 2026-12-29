<script>
  import { AlertOctagon } from 'lucide-svelte';
  export let message = '';
</script>

{#if message}
  <div class="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 flex items-start gap-3 text-red-800 dark:text-red-200">
    <AlertOctagon class="w-5 h-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
    <div class="text-sm">
      <p class="font-semibold">Operation Notice</p>
      <p class="mt-0.5 text-xs opacity-90">{message}</p>
    </div>
  </div>
{/if}
