<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import { api } from '$lib/services/api.js';

  let items = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/distributor/inventory');
      items = (res.data || []).map((i) => ({
        ...i,
        medicineName: i.medicineId?.name || '—',
        batchNumber: i.batchId?.batchNumber || '—',
        expiry: new Date(i.expiryDate).toLocaleDateString()
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Distributor Inventory">
  <DataTable
    {loading}
    columns={[
      { key: 'medicineName', label: 'Medicine' },
      { key: 'batchNumber', label: 'Batch' },
      { key: 'quantityOnHand', label: 'Available Units' },
      { key: 'expiry', label: 'Expiry Date' }
    ]}
    rows={items}
  />
</AppShell>
