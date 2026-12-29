<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import { api } from '$lib/services/api.js';

  let items = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/pharmacy/inventory');
      items = (res.data || []).map((i) => ({
        ...i,
        medicineName: i.medicineId?.name || '—',
        batchNumber: i.batchId?.batchNumber || '—',
        sampleUuid: i.availableUnitIds?.[0]?.uuid || '—',
        expiry: new Date(i.expiryDate).toLocaleDateString()
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="PHARMACY" pageTitle="Pharmacy Inventory">
  <DataTable
    {loading}
    columns={[
      { key: 'medicineName', label: 'Medicine' },
      { key: 'batchNumber', label: 'Batch' },
      { key: 'quantityOnHand', label: 'On Hand' },
      { key: 'soldQuantity', label: 'Sold' },
      { key: 'sampleUuid', label: 'Next Available UUID' },
      { key: 'expiry', label: 'Expiry' }
    ]}
    rows={items}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'sampleUuid'}
        <span class="font-mono text-[11px]">{row.sampleUuid}</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
