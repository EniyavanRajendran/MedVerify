<script>
  import { onMount } from 'svelte';
  import DataTable from './DataTable.svelte';
  import StatusBadge from './StatusBadge.svelte';
  import ErrorBanner from './ErrorBanner.svelte';
  import { api } from '../services/api.js';
  import { pushToast } from '../stores/toast.js';

  export let roleFilter = ''; // '' | 'PHARMACY' | 'HOSPITAL'

  let receivers = [];
  let inventory = [];
  let transfers = [];
  let receiverOrganisationId = '';
  let batchId = '';
  let quantity = 2;
  let carrierName = 'SwiftMed ColdFleet';
  let vehicleId = 'TN-33-SW-9001';
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const q = roleFilter ? `?role=${roleFilter}` : '';
      const [rRes, iRes, tRes] = await Promise.all([
        api.get(`/distributor/receivers${q}`),
        api.get('/distributor/inventory'),
        api.get('/distributor/transfers')
      ]);
      receivers = rRes.data || [];
      inventory = (iRes.data || []).filter((i) => i.quantityOnHand > 0);
      transfers = (tRes.data || []).filter((t) => !roleFilter || t.receiverRole === roleFilter);
      if (!receiverOrganisationId && receivers.length) receiverOrganisationId = receivers[0]._id;
      if (!batchId && inventory.length) batchId = inventory[0].batchId?._id;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function submitTransfer() {
    error = '';
    try {
      await api.post('/distributor/transfers', {
        receiverOrganisationId,
        batchId,
        quantity: Number(quantity),
        carrierName,
        vehicleId
      });
      pushToast({ title: 'Transfer Dispatched', message: 'Stock transferred on Fabric.', type: 'success' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<ErrorBanner message={error} />

<form on:submit|preventDefault={submitTransfer} class="mv-card p-5 grid sm:grid-cols-5 gap-3 items-end">
  <div class="sm:col-span-2">
    <label for="tr-rec" class="mv-label">Approved Recipient ({roleFilter || 'Pharmacy / Hospital'})</label>
    <select id="tr-rec" bind:value={receiverOrganisationId} class="mv-input text-xs" required>
      {#each receivers as r}
        <option value={r._id}>{r.name} ({r.role} • {r.registrationCode})</option>
      {/each}
    </select>
  </div>
  <div class="sm:col-span-2">
    <label for="tr-batch" class="mv-label">Available Batch</label>
    <select id="tr-batch" bind:value={batchId} class="mv-input text-xs" required>
      {#each inventory as inv}
        <option value={inv.batchId?._id}>{inv.batchId?.batchNumber} — {inv.medicineId?.name} ({inv.quantityOnHand} avail)</option>
      {/each}
    </select>
  </div>
  <div>
    <label for="tr-qty" class="mv-label">Quantity</label>
    <input id="tr-qty" type="number" min="1" bind:value={quantity} class="mv-input text-xs" required />
  </div>
  <div class="sm:col-span-2">
    <label for="tr-car" class="mv-label">Carrier</label>
    <input id="tr-car" bind:value={carrierName} class="mv-input text-xs" />
  </div>
  <div class="sm:col-span-2">
    <label for="tr-veh" class="mv-label">Vehicle ID</label>
    <input id="tr-veh" bind:value={vehicleId} class="mv-input text-xs" />
  </div>
  <button type="submit" class="mv-btn-primary text-xs">Transfer Stock</button>
</form>

<DataTable
  {loading}
  columns={[
    { key: 'shipmentNumber', label: 'Transfer #' },
    { key: 'receiverName', label: 'Recipient' },
    { key: 'receiverRole', label: 'Role' },
    { key: 'batchNo', label: 'Batch' },
    { key: 'unitCount', label: 'Units' },
    { key: 'status', label: 'Status' }
  ]}
  rows={transfers.map((t) => ({
    ...t,
    receiverName: t.receiverOrganisationId?.name || '—',
    batchNo: t.batchId?.batchNumber || '—',
    unitCount: t.unitUuids?.length || 0
  }))}
>
  <svelte:fragment slot="cell" let:row let:col>
    {#if col.key === 'status'}
      <StatusBadge status={row.status} />
    {:else}
      {row[col.key] ?? '—'}
    {/if}
  </svelte:fragment>
</DataTable>
