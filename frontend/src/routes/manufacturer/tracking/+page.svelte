<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let shipments = [];
  let selectedEpcis = null;
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/manufacturer/shipments');
      shipments = res.data || [];
    } finally {
      loading = false;
    }
  });

  async function viewEpcis(shipmentNumber) {
    const res = await api.get(`/interop/epcis/shipments/${shipmentNumber}`);
    selectedEpcis = res.data;
  }
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Shipment Tracking & EPCIS 2.0">
  <DataTable
    {loading}
    columns={[
      { key: 'shipmentNumber', label: 'Shipment #' },
      { key: 'carrierName', label: 'Carrier' },
      { key: 'vehicleId', label: 'Vehicle' },
      { key: 'status', label: 'Status' },
      { key: 'slaScore', label: 'SLA Score' }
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
      <button on:click={() => viewEpcis(row.shipmentNumber)} class="mv-btn-secondary text-xs py-1 px-2.5">
        EPCIS 2.0 JSON-LD
      </button>
    </svelte:fragment>
  </DataTable>

  {#if selectedEpcis}
    <div class="mv-card p-4">
      <h3 class="font-bold text-xs uppercase tracking-wider mb-2">GS1 EPCIS 2.0 ObjectEvent</h3>
      <pre class="text-[11px] font-mono overflow-x-auto bg-slate-50 dark:bg-navy-950 p-3 rounded-lg">{JSON.stringify(selectedEpcis, null, 2)}</pre>
    </div>
  {/if}
</AppShell>
