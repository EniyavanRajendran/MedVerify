<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let shipments = [];
  let verifyResult = null;
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const res = await api.get('/distributor/shipments/incoming');
      shipments = res.data || [];
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function verifyShipment(id) {
    error = '';
    try {
      const res = await api.post(`/distributor/shipments/${id}/verify`, {});
      verifyResult = res.data;
      pushToast({
        title: res.data.verified ? 'Blockchain Verified' : 'Verification Flagged',
        type: res.data.verified ? 'success' : 'warning'
      });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  async function receiveShipment(id) {
    error = '';
    try {
      await api.post(`/distributor/shipments/${id}/receive`, {});
      pushToast({ title: 'Shipment Received', message: 'Inventory updated & escrow settled.', type: 'success' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Incoming Shipments">
  <ErrorBanner message={error} />

  {#if verifyResult}
    <div class="mv-card p-4 bg-slate-50 dark:bg-navy-900 text-xs space-y-1">
      <p class="font-bold">Blockchain Verification Result: <StatusBadge status={verifyResult.verified ? 'VERIFIED' : 'FAILED'} /></p>
      <p>Units: {verifyResult.unitCount} | Recalled: {verifyResult.recalledUnitsCount} | Expired: {verifyResult.expiredUnitsCount}</p>
      <p class="font-mono text-[11px]">Fabric Tx: {verifyResult.fabricTxId}</p>
    </div>
  {/if}

  <DataTable
    {loading}
    columns={[
      { key: 'shipmentNumber', label: 'Shipment #' },
      { key: 'senderName', label: 'Manufacturer' },
      { key: 'batchNo', label: 'Batch' },
      { key: 'unitCount', label: 'Units' },
      { key: 'blockchainVerified', label: 'Chain Verified' },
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
      {:else if col.key === 'blockchainVerified'}
        <StatusBadge status={row.blockchainVerified ? 'VERIFIED' : 'PENDING'} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      <div class="flex items-center justify-end gap-2">
        <button on:click={() => verifyShipment(row._id)} class="mv-btn-secondary text-[11px] py-1 px-2.5">
          Verify Chain
        </button>
        {#if row.status !== 'VERIFIED_RECEIPT'}
          <button on:click={() => receiveShipment(row._id)} class="mv-btn-primary text-[11px] py-1 px-2.5">
            Receive
          </button>
        {/if}
      </div>
    </svelte:fragment>
  </DataTable>
</AppShell>
