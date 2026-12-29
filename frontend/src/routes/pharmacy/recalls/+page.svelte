<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let recalls = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/pharmacy/alerts');
      recalls = (res.data?.recalls || []).map((r) => ({
        ...r,
        med: r.medicineId?.name || '—',
        batch: r.batchId?.batchNumber || '—'
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="PHARMACY" pageTitle="Pharmacy Recall Management">
  <DataTable
    {loading}
    columns={[
      { key: 'recallNumber', label: 'Recall #' },
      { key: 'med', label: 'Medicine' },
      { key: 'batch', label: 'Batch' },
      { key: 'severity', label: 'Severity' },
      { key: 'reason', label: 'Reason' }
    ]}
    rows={recalls}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'severity'}
        <StatusBadge status={row.severity} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
