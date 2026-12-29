<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let distributors = [];
  let batches = [];
  let units = [];
  let shipments = [];

  let receiverOrganisationId = '';
  let batchId = '';
  let selectedUnitCount = 2;
  let carrierName = 'MediCold Express';
  let vehicleId = 'TN-33-MC-2026';
  let escrowAmount = 10000;
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const [dRes, bRes, uRes, sRes] = await Promise.all([
        api.get('/manufacturer/distributors'),
        api.get('/manufacturer/batches'),
        api.get('/manufacturer/units'),
        api.get('/manufacturer/shipments')
      ]);
      distributors = dRes.data || [];
      batches = bRes.data || [];
      units = uRes.data || [];
      shipments = sRes.data || [];
      if (!receiverOrganisationId && distributors.length) receiverOrganisationId = distributors[0]._id;
      if (!batchId && batches.length) batchId = batches[0]._id;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  $: eligibleUnits = units.filter((u) => String(u.batchId) === String(batchId) && u.status === 'MANUFACTURED');

  async function dispatchShipment() {
    error = '';
    try {
      const chosen = eligibleUnits.slice(0, Number(selectedUnitCount)).map((u) => u._id);
      if (!chosen.length) {
        error = 'No MANUFACTURED units available in selected batch';
        return;
      }
      await api.post('/manufacturer/shipments', {
        receiverOrganisationId,
        batchId,
        unitIds: chosen,
        carrierName,
        vehicleId,
        escrowAmount: Number(escrowAmount)
      });
      pushToast({ title: 'Shipment Dispatched', message: 'Units transferred & SLA escrow locked.', type: 'success' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Shipment Management">
  <ErrorBanner message={error} />

  <form on:submit|preventDefault={dispatchShipment} class="mv-card p-5 grid sm:grid-cols-3 gap-4 items-end">
    <div>
      <label for="sh-dist" class="mv-label">Approved Distributor</label>
      <select id="sh-dist" bind:value={receiverOrganisationId} class="mv-input text-xs">
        {#each distributors as d}
          <option value={d._id}>{d.name} ({d.registrationCode})</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="sh-batch" class="mv-label">Batch ({eligibleUnits.length} ready)</label>
      <select id="sh-batch" bind:value={batchId} class="mv-input text-xs">
        {#each batches as b}
          <option value={b._id}>{b.batchNumber} — {b.medicineId?.name}</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="sh-cnt" class="mv-label">Units to Ship</label>
      <input id="sh-cnt" type="number" min="1" max={Math.max(1, eligibleUnits.length)} bind:value={selectedUnitCount} class="mv-input text-xs" />
    </div>
    <div>
      <label for="sh-car" class="mv-label">Carrier</label>
      <input id="sh-car" bind:value={carrierName} class="mv-input text-xs" />
    </div>
    <div>
      <label for="sh-veh" class="mv-label">Vehicle ID</label>
      <input id="sh-veh" bind:value={vehicleId} class="mv-input text-xs" />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Dispatch Shipment &amp; Lock Escrow</button>
  </form>

  <DataTable
    {loading}
    columns={[
      { key: 'shipmentNumber', label: 'Shipment #' },
      { key: 'receiverName', label: 'Distributor' },
      { key: 'batchNo', label: 'Batch' },
      { key: 'unitCount', label: 'Units' },
      { key: 'status', label: 'Status' },
      { key: 'fabricTxId', label: 'Fabric Tx' }
    ]}
    rows={shipments.map((s) => ({
      ...s,
      receiverName: s.receiverOrganisationId?.name || '—',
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
  </DataTable>
</AppShell>
