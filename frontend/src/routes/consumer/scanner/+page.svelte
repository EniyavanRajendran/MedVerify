<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import QrCameraVerifier from '$lib/components/QrCameraVerifier.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let unitUuid = '';
  let result = null;
  let loading = false;
  let error = '';

  async function verifyDirectly(uuid = unitUuid) {
    const clean = String(uuid || '').trim();
    if (!clean) return;
    unitUuid = clean;
    loading = true;
    error = '';
    try {
      const res = await api.post('/public/verify', { unitUuid: clean });
      result = res.data;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
</script>

<AppShell portalRole="CONSUMER" pageTitle="Consumer QR Scanner & Direct Verification">
  <div class="mv-card p-6 space-y-5 max-w-3xl">
    <ErrorBanner message={error} />

    <QrCameraVerifier
      readerId="consumer-qr-reader"
      buttonLabel="Open Camera to Verify Directly"
      onScan={(uuid) => verifyDirectly(uuid)}
    />

    <form on:submit|preventDefault={() => verifyDirectly()} class="flex flex-col sm:flex-row gap-3 items-end">
      <div class="flex-1 w-full">
        <label for="cs-uuid" class="mv-label">Scanned or Manual Unit UUID</label>
        <input id="cs-uuid" bind:value={unitUuid} placeholder="Paste QR URL or UUID..." class="mv-input font-mono text-xs" />
      </div>
      <button type="submit" disabled={loading || !unitUuid.trim()} class="mv-btn-primary text-xs">
        {loading ? 'Verifying...' : 'Verify Directly'}
      </button>
    </form>

    {#if result}
      <div class="rounded-xl border border-slate-200 dark:border-navy-700 p-4 bg-slate-50 dark:bg-navy-950 space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <StatusBadge status={result.verdict} />
            <span class="font-semibold">{result.reason}</span>
          </div>
          <a href="/verify?uuid={encodeURIComponent(unitUuid)}" class="text-medical-600 hover:underline font-semibold">
            Open Full NFC / PIN / AI Tools →
          </a>
        </div>
        {#if result.unit}
          <div class="grid sm:grid-cols-3 gap-3">
            <div class="mv-card p-3">
              <p class="text-slate-500">Medicine</p>
              <p class="font-bold">{result.unit.medicine?.name} ({result.unit.medicine?.strength})</p>
            </div>
            <div class="mv-card p-3">
              <p class="text-slate-500">Batch</p>
              <p class="font-bold">{result.unit.batch?.batchNumber}</p>
            </div>
            <div class="mv-card p-3">
              <p class="text-slate-500">Manufacturer</p>
              <p class="font-bold">{result.unit.manufacturer?.name}</p>
            </div>
          </div>
        {/if}
      </div>
    {/if}
  </div>
</AppShell>
