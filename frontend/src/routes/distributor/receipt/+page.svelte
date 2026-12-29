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

  async function receive(id) {
    await api.post(`/distributor/shipments/${id}/receive`, {});
    pushToast({ title: 'Receipt Confirmed & Escrow Settled', type: 'success' });
    await load();
  }
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Shipment Receipt & Escrow Settlement">
  <DataTable
    {loading}
    columns={[
      { key: 'shipmentNumber', label: 'Shipment #' },
      { key: 'slaScore', label: 'SLA %' },
      { key: 'status', label: 'Status' }
    ]}
    rows={shipments}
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
        <button on:click={() => receive(row._id)} class="mv-btn-accent text-xs py-1 px-3">Confirm Receipt</button>
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
