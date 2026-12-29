<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import QrCameraVerifier from '$lib/components/QrCameraVerifier.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let unitUuid = '';
  let data = null;
  let error = '';
  let loading = false;

  async function lookup(uuid = unitUuid) {
    const clean = String(uuid || '').trim();
    if (!clean) return;
    unitUuid = clean;
    error = '';
    loading = true;
    try {
      const res = await api.post('/public/verify', { unitUuid: clean });
      data = res.data;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
</script>

<AppShell portalRole="CONSUMER" pageTitle="Medicine Details & Custody Timeline">
  <ErrorBanner message={error} />
  <div class="mv-card p-5 space-y-4 max-w-2xl">
    <QrCameraVerifier
      readerId="consumer-details-qr"
      buttonLabel="Open Camera to Verify Directly"
      onScan={(uuid) => lookup(uuid)}
    />

    <form on:submit|preventDefault={() => lookup()} class="flex gap-3 items-end">
      <div class="flex-1">
        <label for="cd-u" class="mv-label">Unit UUID</label>
        <input id="cd-u" bind:value={unitUuid} required class="mv-input font-mono text-xs" />
      </div>
      <button type="submit" disabled={loading} class="mv-btn-primary text-xs">
        {loading ? 'Checking...' : 'Lookup Details'}
      </button>
    </form>
  </div>

  {#if data?.unit}
    <div class="mv-card p-5 text-xs space-y-3 max-w-2xl">
      <div class="flex justify-between">
        <span class="font-bold text-sm">{data.unit.medicine?.name} ({data.unit.medicine?.strength})</span>
        <StatusBadge status={data.verdict} />
      </div>
      <p>Manufacturer: <strong>{data.unit.manufacturer?.name}</strong> | Batch: <strong>{data.unit.batch?.batchNumber}</strong></p>
      <p>Expiry: {new Date(data.unit.expiryDate).toLocaleDateString()} | Blockchain Tx: <span class="font-mono">{data.unit.fabricTxId}</span></p>
    </div>
  {/if}
</AppShell>
