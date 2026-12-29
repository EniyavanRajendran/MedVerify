<script>
  import { goto } from '$app/navigation';
  import AppShell from '$lib/components/AppShell.svelte';
  import QrCameraVerifier from '$lib/components/QrCameraVerifier.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let unitUuid = '';
  let result = null;
  let error = '';
  let loading = false;

  async function verifyDirectly(uuid = unitUuid) {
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

<AppShell portalRole="PHARMACY" pageTitle="Pharmacy QR Scanner & Direct Verification">
  <div class="mv-card p-6 space-y-4 max-w-3xl">
    <ErrorBanner message={error} />

    <QrCameraVerifier
      readerId="pharmacy-qr-reader"
      buttonLabel="Open Camera to Verify Directly"
      onScan={(uuid) => verifyDirectly(uuid)}
    />

    <form on:submit|preventDefault={() => verifyDirectly()} class="flex flex-col sm:flex-row gap-3 items-end">
      <div class="flex-1 w-full">
        <label for="sc-res" class="mv-label">Scanned QR / Unit UUID</label>
        <input id="sc-res" bind:value={unitUuid} class="mv-input font-mono text-xs" placeholder="Paste scanned URL or UUID..." />
      </div>
      <button type="submit" disabled={loading || !unitUuid.trim()} class="mv-btn-primary text-xs">
        {loading ? 'Verifying...' : 'Verify Directly'}
      </button>
    </form>

    {#if result}
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <span class="font-bold">Pharmacy Authenticity &amp; Dispense Eligibility</span>
          <StatusBadge status={result.eligible ? 'GENUINE' : 'FAILED'} />
        </div>
        <div class="grid sm:grid-cols-4 gap-2">
          {#each Object.entries(result.checks || {}) as [k, v]}
            <div class="p-2 rounded bg-white dark:bg-navy-900 border flex items-center justify-between">
              <span>{k}</span>
              <StatusBadge status={v ? 'SUCCESS' : 'FAILED'} />
            </div>
          {/each}
        </div>
        <button
          on:click={() => goto(`/pharmacy/dispense?uuid=${encodeURIComponent(unitUuid)}`)}
          class="mv-btn-accent text-xs"
        >
          Proceed to 10-Step Dispense Gate →
        </button>
      </div>
    {/if}
  </div>
</AppShell>
