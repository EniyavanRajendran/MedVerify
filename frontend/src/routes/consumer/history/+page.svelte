<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let scans = [];
  let claims = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/consumer/history');
      scans = res.data?.scans || [];
      claims = (res.data?.claimedUnits || []).map((c) => ({
        ...c,
        med: c.medicineId?.name || '—',
        batch: c.batchId?.batchNumber || '—'
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="CONSUMER" pageTitle="Scan History & Claimed Ownership">
  <DataTable
    {loading}
    columns={[
      { key: 'unitUuid', label: 'Unit UUID' },
      { key: 'scanType', label: 'Method' },
      { key: 'verdict', label: 'Verdict' },
      { key: 'city', label: 'City' },
      { key: 'scannedAt', label: 'Timestamp' }
    ]}
    rows={scans}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'verdict'}
        <StatusBadge status={row.verdict} />
      {:else if col.key === 'scannedAt'}
        {new Date(row.scannedAt).toLocaleString()}
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>

  <DataTable
    {loading}
    columns={[
      { key: 'serialCode', label: 'Claimed Serial' },
      { key: 'med', label: 'Medicine' },
      { key: 'batch', label: 'Batch' },
      { key: 'uuid', label: 'Unit UUID' }
    ]}
    rows={claims}
  />
</AppShell>
