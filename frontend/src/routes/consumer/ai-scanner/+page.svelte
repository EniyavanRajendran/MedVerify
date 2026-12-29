<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let unitUuid = '';
  let file = null;
  let result = null;
  let error = '';
  let loading = false;

  async function scan() {
    if (!file) return;
    loading = true;
    error = '';
    try {
      const fd = new FormData();
      fd.append('image', file);
      if (unitUuid) fd.append('unitUuid', unitUuid.trim());
      const res = await api.upload('/public/ai-scan', fd);
      result = res.data;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
</script>

<AppShell portalRole="CONSUMER" pageTitle="PatchCore ONNX AI Packaging Scanner">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={scan} class="mv-card p-6 max-w-xl space-y-4">
    <div>
      <label for="ai-u" class="mv-label">Unit UUID (optional)</label>
      <input id="ai-u" bind:value={unitUuid} class="mv-input font-mono text-xs" />
    </div>
    <div>
      <label for="ai-f" class="mv-label">Medicine Packaging / Blister Photo</label>
      <input id="ai-f" type="file" accept=".png,.jpg,.jpeg,.webp" required class="mv-input text-xs py-1.5" on:change={(e) => (file = e.currentTarget.files?.[0])} />
    </div>
    <button type="submit" disabled={loading} class="mv-btn-accent text-xs">
      {loading ? 'Running PatchCore ONNX Inference...' : 'Inspect Packaging Image'}
    </button>
  </form>

  {#if result}
    <div class="mv-card p-6 max-w-xl space-y-3 text-xs">
      <div class="flex items-center justify-between">
        <span>Anomaly Score: <strong>{result.anomalyScore}</strong> (Threshold {result.threshold})</span>
        <StatusBadge status={result.classification} />
      </div>
      {#if result.suspectedDefects?.length}
        <p class="text-red-700 font-semibold">Detected Regions: {result.suspectedDefects.join(', ')}</p>
      {/if}
      {#if result.heatmapDataUrl}
        <img src={result.heatmapDataUrl} alt="Anomaly heatmap" class="rounded-lg border max-h-72 object-contain" />
      {/if}
      <p class="text-[11px] text-slate-500 italic">{result.advisoryDisclaimer}</p>
    </div>
  {/if}
</AppShell>
