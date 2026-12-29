<script>
  import { X } from 'lucide-svelte';
  export let open = false;
  export let title = 'Confirm Action';
  export let confirmLabel = 'Confirm';
  export let danger = false;
  export let onConfirm = () => {};
  export let onClose = () => {
    open = false;
  };
</script>

{#if open}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 backdrop-blur-sm p-4">
    <div class="mv-card w-full max-w-lg p-6 shadow-elevated">
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-navy-700">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
        <button on:click={onClose} class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800">
          <X class="w-4 h-4" />
        </button>
      </div>
      <div class="py-4 text-sm text-slate-600 dark:text-slate-300">
        <slot />
      </div>
      <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-navy-700">
        <button type="button" on:click={onClose} class="mv-btn-secondary">Cancel</button>
        <button
          type="button"
          on:click={() => {
            onConfirm();
          }}
          class={danger ? 'mv-btn-danger' : 'mv-btn-primary'}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </div>
{/if}
