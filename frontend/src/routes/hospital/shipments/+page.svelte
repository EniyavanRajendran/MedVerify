<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let shipments = [];
  let loading = true;

  async function load() {
    loading = true;
    const res = await api.get('/hospital/operations');
    shipments = res.data?.shipments || [];
    loading = false;
  }
  onMount(load);

  async function receive(id) {
    await api.post(`/hospital/shipments/${id}/receive`, {});
    pushToast({ title: 'Hospital Shipment Received', type: 'success' });
    await load();
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Hospital Incoming Shipments">
  <DataTable
    {loading}
    columns={[
      { key: 'shipmentNumber', label: 'Shipment #' },
      { key: 'senderName', label: 'Distributor' },
      { key: 'batchNo', label: 'Batch' },
      { key: 'unitCount', label: 'Units' },
      { key: 'status', label: 'Status' }
    ]}
    rows={shipments.map((s) => ({
      ...s,
      senderName: s.senderOrganisationId?.name || '—',
      batchNo: s.batchId?.batchNumber || '—',
      unitCount: s.unitUuids?.length || 0
    }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      {#if row.status !== 'VERIFIED_RECEIPT'}
        <button on:click={() => receive(row._id)} class="mv-btn-primary text-xs py-1 px-2.5">Receive</button>
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
