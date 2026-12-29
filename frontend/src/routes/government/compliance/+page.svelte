<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let data = null;
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/government/compliance-explorer');
      data = res.data;
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Regulatory Compliance Monitoring">
  <DataTable
    {loading}
    columns={[
      { key: 'violationType', label: 'Violation Type' },
      { key: 'distName', label: 'Distributor' },
      { key: 'severity', label: 'Severity' },
      { key: 'details', label: 'Details' }
    ]}
    rows={(data?.violations || []).map((v) => ({ ...v, distName: v.distributorId?.name || '—' }))}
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
