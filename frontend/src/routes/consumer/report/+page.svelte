<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let unitUuid = '';
  let city = 'Erode';
  let stateName = 'Tamil Nadu';
  let notes = '';
  let error = '';

  async function submitReport() {
    error = '';
    try {
      await api.post('/public/report-suspicious', { unitUuid, city, state: stateName, notes });
      pushToast({ title: 'Report Submitted', message: 'Alert sent to Government Authority.', type: 'success' });
      notes = '';
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="CONSUMER" pageTitle="Report Suspicious Medicine Pack">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={submitReport} class="mv-card p-6 max-w-xl space-y-4">
    <div>
      <label for="rp-u" class="mv-label">Unit UUID (if visible)</label>
      <input id="rp-u" bind:value={unitUuid} class="mv-input font-mono text-xs" />
    </div>
    <div class="grid grid-cols-2 gap-3">
      <div><label for="rp-c" class="mv-label">City</label><input id="rp-c" bind:value={city} class="mv-input text-xs" /></div>
      <div><label for="rp-s" class="mv-label">State</label><input id="rp-s" bind:value={stateName} class="mv-input text-xs" /></div>
    </div>
    <div>
      <label for="rp-n" class="mv-label">Suspicion Details</label>
      <textarea id="rp-n" rows="3" required bind:value={notes} class="mv-input text-xs"></textarea>
    </div>
    <button type="submit" class="mv-btn-danger text-xs">Submit Suspicious Report</button>
  </form>
</AppShell>
