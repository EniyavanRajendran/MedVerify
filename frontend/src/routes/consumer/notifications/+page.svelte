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
      items = res.data || [];
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="CONSUMER" pageTitle="Consumer Notifications & Safety Alerts">
  <DataTable
    {loading}
    columns={[
      { key: 'title', label: 'Title' },
      { key: 'message', label: 'Message' },
      { key: 'severity', label: 'Severity' },
      { key: 'createdAt', label: 'Received' }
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
