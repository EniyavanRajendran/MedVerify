<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import QrCameraVerifier from '$lib/components/QrCameraVerifier.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let unitUuid = '';
  let result = null;
  let error = '';
  let loading = false;

  async function verifyUnit(uuid = unitUuid) {
    const clean = String(uuid || '').trim();
    if (!clean) return;
    unitUuid = clean;
    error = '';
    loading = true;
    try {
      const res = await api.post('/pharmacy/dispense/verify', { unitUuid: clean });
      result = res.data;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
</script>

<AppShell portalRole="PHARMACY" pageTitle="Pharmacy Medicine Verification">
  <ErrorBanner message={error} />
  <div class="mv-card p-5 space-y-4">
    <QrCameraVerifier
      readerId="pharmacy-verify-qr"
      buttonLabel="Open Camera to Verify Directly"
      onScan={(uuid) => verifyUnit(uuid)}
    />

    <form on:submit|preventDefault={() => verifyUnit()} class="flex gap-3 items-end">
      <div class="flex-1">
        <label for="pv-uuid" class="mv-label">Unit UUID</label>
        <input id="pv-uuid" bind:value={unitUuid} required class="mv-input font-mono text-xs" />
      </div>
      <button type="submit" disabled={loading} class="mv-btn-primary text-xs">
        {loading ? 'Verifying...' : 'Verify Authenticity'}
      </button>
    </form>
  </div>
  {#if result}
    <div class="mv-card p-5 text-xs space-y-2">
      <StatusBadge status={result.eligible ? 'GENUINE' : 'FAILED'} />
      <pre class="bg-slate-50 dark:bg-navy-950 p-3 rounded overflow-x-auto">{JSON.stringify(result.checks, null, 2)}</pre>
    </div>
  {/if}
</AppShell>
