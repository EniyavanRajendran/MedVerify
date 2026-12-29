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
      const res = await api.get('/government/compliance-explorer');
      logs = (res.data?.auditLogs || []).map((l) => ({
        ...l,
        actor: l.actorUserId?.email || l.actorRole
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Immutable SHA-256 Hash-Chained Audit Trail">
  <DataTable
    {loading}
    columns={[
      { key: 'action', label: 'Action' },
      { key: 'actor', label: 'Actor' },
      { key: 'resourceType', label: 'Resource' },
      { key: 'outcome', label: 'Outcome' },
      { key: 'entrySha256', label: 'Chain SHA-256' },
      { key: 'createdAt', label: 'Timestamp' }
    ]}
    rows={logs}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'outcome'}
        <StatusBadge status={row.outcome} />
      {:else if col.key === 'entrySha256'}
        <span class="font-mono text-[11px]">{row.entrySha256?.slice(0, 20)}...</span>
      {:else if col.key === 'createdAt'}
        {new Date(row.createdAt).toLocaleString()}
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
