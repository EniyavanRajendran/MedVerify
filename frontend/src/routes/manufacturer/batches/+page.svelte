<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let batches = [];
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const res = await api.get('/manufacturer/batches');
      batches = res.data || [];
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function generateZkp(batchId) {
    try {
      await api.post('/zkp/generate', { batchId, potencyPct: 99.1, storageTempC: 19.5 });
      pushToast({ title: 'ZKP Verified', message: 'Plonk proof anchored on Fabric.', type: 'success' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Batch Management">
  <ErrorBanner message={error} />
  <div class="flex justify-end">
    <a href="/manufacturer/batches/create" class="mv-btn-primary text-xs">+ Create New Batch</a>
  </div>
  <DataTable
    {loading}
    columns={[
      { key: 'batchNumber', label: 'Batch No.' },
      { key: 'medicineName', label: 'Medicine' },
      { key: 'plannedQuantity', label: 'Planned' },
      { key: 'registeredUnitsCount', label: 'Units' },
      { key: 'zkpVerified', label: 'ZKP Proof' },
      { key: 'complianceStatus', label: 'Status' }
    ]}
    rows={batches.map((b) => ({ ...b, medicineName: b.medicineId?.name || '—' }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'complianceStatus'}
        <StatusBadge status={row.complianceStatus} />
      {:else if col.key === 'zkpVerified'}
        <StatusBadge status={row.zkpVerified ? 'VERIFIED' : 'PENDING'} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      {#if !row.zkpVerified}
        <button on:click={() => generateZkp(row._id)} class="mv-btn-accent text-[11px] py-1 px-2.5">
          Prove ZKP
        </button>
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
