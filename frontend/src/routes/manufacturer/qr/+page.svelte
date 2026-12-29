<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let units = [];
  let error = '';

  onMount(async () => {
    try {
      const res = await api.get('/manufacturer/units');
      units = res.data || [];
    } catch (e) {
      error = e.message;
    }
  });
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="QR Code Management">
  <ErrorBanner message={error} />
  <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
    {#each units.slice(0, 24) as u}
      <div class="mv-card p-4 flex items-center gap-4">
        {#if u.qrImageDataUrl}
          <img src={u.qrImageDataUrl} alt="QR {u.serialCode}" class="w-24 h-24 rounded border bg-white p-1 shrink-0" />
        {/if}
        <div class="min-w-0 text-xs space-y-1">
          <p class="font-bold truncate">{u.serialCode}</p>
          <p class="text-slate-500 truncate">{u.medicineId?.name}</p>
          <p class="font-mono text-[10px] break-all text-slate-400">{u.uuid}</p>
          <a href="/verify?uuid={u.uuid}" class="text-medical-600 hover:underline inline-block">Test Public Verify →</a>
        </div>
      </div>
    {/each}
  </div>
</AppShell>
