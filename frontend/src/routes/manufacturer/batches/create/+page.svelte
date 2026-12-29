<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import AppShell from '$lib/components/AppShell.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let medicines = [];
  let medicineId = '';
  let batchNumber = `BCH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  let manufactureDate = new Date().toISOString().slice(0, 10);
  let expiryDate = new Date(Date.now() + 730 * 86400_000).toISOString().slice(0, 10);
  let plannedQuantity = 100;
  let potencyPct = 99.2;
  let storageTempC = 20;
  let loading = false;
  let error = '';

  onMount(async () => {
    const res = await api.get('/manufacturer/medicines');
    medicines = res.data || [];
    if (medicines.length) medicineId = medicines[0]._id;
  });

  async function submitBatch() {
    loading = true;
    error = '';
    try {
      await api.post('/manufacturer/batches', {
        batchNumber,
        medicineId,
        manufactureDate,
        expiryDate,
        plannedQuantity: Number(plannedQuantity),
        potencyPct: Number(potencyPct),
        storageTempC: Number(storageTempC)
      });
      pushToast({ title: 'Batch Created', message: `${batchNumber} committed to Fabric.`, type: 'success' });
      goto('/manufacturer/batches');
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Create Pharmaceutical Batch">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={submitBatch} class="mv-card p-6 max-w-2xl space-y-4">
    <div class="grid sm:grid-cols-2 gap-4">
      <div>
        <label for="cb-med" class="mv-label">Medicine</label>
        <select id="cb-med" bind:value={medicineId} required class="mv-input text-xs">
          {#each medicines as m}
            <option value={m._id}>{m.name} ({m.strength})</option>
          {/each}
        </select>
      </div>
      <div>
        <label for="cb-num" class="mv-label">Batch Number</label>
        <input id="cb-num" bind:value={batchNumber} required class="mv-input text-xs font-mono" />
      </div>
      <div>
        <label for="cb-mfg" class="mv-label">Manufacture Date</label>
        <input id="cb-mfg" type="date" bind:value={manufactureDate} required class="mv-input text-xs" />
      </div>
      <div>
        <label for="cb-exp" class="mv-label">Expiry Date</label>
        <input id="cb-exp" type="date" bind:value={expiryDate} required class="mv-input text-xs" />
      </div>
      <div>
        <label for="cb-qty" class="mv-label">Planned Quantity</label>
        <input id="cb-qty" type="number" min="1" bind:value={plannedQuantity} required class="mv-input text-xs" />
      </div>
      <div>
        <label for="cb-pot" class="mv-label">Assay Potency (%)</label>
        <input id="cb-pot" type="number" step="0.1" bind:value={potencyPct} class="mv-input text-xs" />
      </div>
    </div>
    <button type="submit" disabled={loading} class="mv-btn-primary text-xs">
      {loading ? 'Submitting to Fabric...' : 'Execute createBatch() & Anchor Poseidon'}
    </button>
  </form>
</AppShell>
