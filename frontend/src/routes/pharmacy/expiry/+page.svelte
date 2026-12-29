<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import { api } from '$lib/services/api.js';

  let expiring = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/pharmacy/alerts');
      expiring = (res.data?.expiring || []).map((i) => ({
        med: i.medicineId?.name || '—',
        batch: i.batchId?.batchNumber || '—',
        quantityOnHand: i.quantityOnHand,
        exp: new Date(i.expiryDate).toLocaleDateString()
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="PHARMACY" pageTitle="Pharmacy Expiry Management">
  <DataTable
    {loading}
    columns={[
      { key: 'med', label: 'Medicine' },
      { key: 'batch', label: 'Batch' },
      { key: 'quantityOnHand', label: 'Qty' },
      { key: 'exp', label: 'Expiry Date' }
    ]}
    rows={expiring}
  />
</AppShell>
