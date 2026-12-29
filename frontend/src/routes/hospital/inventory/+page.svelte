<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import { api } from '$lib/services/api.js';

  let inventory = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/hospital/operations');
      inventory = (res.data?.inventory || []).map((i) => ({
        ...i,
        med: i.medicineId?.name || '—',
        batch: i.batchId?.batchNumber || '—',
        exp: new Date(i.expiryDate).toLocaleDateString()
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Hospital Medicine Inventory">
  <DataTable
    {loading}
    columns={[
      { key: 'med', label: 'Medicine' },
      { key: 'batch', label: 'Batch' },
      { key: 'quantityOnHand', label: 'Available' },
      { key: 'administeredQuantity', label: 'Administered' },
      { key: 'exp', label: 'Expiry' }
    ]}
    rows={inventory}
  />
</AppShell>
