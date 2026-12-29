<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let items = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/notifications');
      items = (res.data || []).filter((n) => n.eventType === 'RECALL');
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Recall Notifications">
  <DataTable
    {loading}
    columns={[
      { key: 'title', label: 'Recall Alert' },
      { key: 'message', label: 'Details' },
      { key: 'severity', label: 'Severity' },
      { key: 'createdAt', label: 'Timestamp' }
    ]}
    rows={items}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'severity'}
        <StatusBadge status={row.severity} />
      {:else if col.key === 'createdAt'}
        {new Date(row.createdAt).toLocaleString()}
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
