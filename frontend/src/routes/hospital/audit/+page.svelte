<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let logs = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/hospital/operations');
      logs = res.data?.auditLogs || [];
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Hospital Audit History">
  <DataTable
    {loading}
    columns={[
      { key: 'action', label: 'Action' },
      { key: 'resourceType', label: 'Resource' },
      { key: 'resourceId', label: 'Reference' },
      { key: 'outcome', label: 'Outcome' },
      { key: 'createdAt', label: 'Timestamp' }
    ]}
    rows={logs}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'outcome'}
        <StatusBadge status={row.outcome} />
      {:else if col.key === 'createdAt'}
        {new Date(row.createdAt).toLocaleString()}
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
