<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let unitUuid = '';
  let scratchPin = '';
  let result = null;
  let error = '';

  async function verifyPin() {
    error = '';
    result = null;
    try {
      const res = await api.post('/public/pin/verify', { unitUuid: unitUuid.trim(), scratchPin: scratchPin.trim() });
      result = res.data;
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="CONSUMER" pageTitle="Hash-Chain One-Time Scratch PIN">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={verifyPin} class="mv-card p-6 max-w-xl space-y-4">
    <div>
      <label for="hp-u" class="mv-label">Unit UUID</label>
      <input id="hp-u" bind:value={unitUuid} required class="mv-input font-mono text-xs" />
    </div>
    <div>
      <label for="hp-p" class="mv-label">Scratch PIN Pre-Image</label>
      <input id="hp-p" bind:value={scratchPin} required class="mv-input font-mono text-xs" />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Verify &amp; Consume One-Time PIN</button>
    {#if result}
      <div class="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
        {result.message} (Tx: <span class="font-mono">{result.fabricTxId}</span>)
      </div>
    {/if}
  </form>
</AppShell>
