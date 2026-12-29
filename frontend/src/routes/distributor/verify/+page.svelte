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
    const res = await api.get('/distributor/shipments/incoming');
    shipments = res.data || [];
    loading = false;
  }
  onMount(load);

  async function verify(id) {
    const res = await api.post(`/distributor/shipments/${id}/verify`, {});
    pushToast({ title: res.data.verified ? 'Fabric Check Passed' : 'Flagged', type: res.data.verified ? 'success' : 'warning' });
    await load();
  }
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Blockchain Shipment Verification">
  <DataTable
    {loading}
    columns={[
      { key: 'shipmentNumber', label: 'Shipment #' },
      { key: 'fabricTxId', label: 'Fabric Tx' },
      { key: 'blockchainVerified', label: 'Verified' },
      { key: 'status', label: 'Status' }
    ]}
    rows={shipments}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'blockchainVerified'}
        <StatusBadge status={row.blockchainVerified ? 'VERIFIED' : 'PENDING'} />
      {:else if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      <button on:click={() => verify(row._id)} class="mv-btn-primary text-xs py-1 px-3">Verify on Fabric</button>
    </svelte:fragment>
  </DataTable>
</AppShell>
