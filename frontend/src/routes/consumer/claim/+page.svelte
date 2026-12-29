<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let unitUuid = '';
  let claimed = null;
  let error = '';

  async function claim() {
    error = '';
    try {
      const res = await api.post('/consumer/claim', { unitUuid: unitUuid.trim() });
      claimed = res.data;
      pushToast({ title: 'Ownership Claimed', message: `Fabric Tx ${res.data.fabricTxId}`, type: 'success' });
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="CONSUMER" pageTitle="Consumer Medicine Ownership Claim">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={claim} class="mv-card p-6 max-w-xl space-y-4">
    <div>
      <label for="cl-u" class="mv-label">Medicine Unit UUID</label>
      <input id="cl-u" bind:value={unitUuid} required class="mv-input font-mono text-xs" />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Execute claimByConsumer() on Fabric</button>
    {#if claimed}
      <div class="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
        Claimed successfully! Fabric Tx: <span class="font-mono">{claimed.fabricTxId}</span>
      </div>
    {/if}
  </form>
</AppShell>
