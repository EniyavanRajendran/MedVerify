<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let violations = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/government/compliance-explorer');
      violations = (res.data?.violations || []).map((v) => ({
        ...v,
        dist: v.distributorId?.name || '—',
        ship: v.shipmentId?.shipmentNumber || '—'
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="SLA Management">
  <DataTable
    {loading}
    columns={[
      { key: 'ship', label: 'Shipment #' },
      { key: 'dist', label: 'Distributor' },
      { key: 'violationType', label: 'Violation' },
      { key: 'penaltyPoints', label: 'Penalty Pts' },
      { key: 'slashAmount', label: 'Escrow Slashed' },
      { key: 'severity', label: 'Severity' }
    ]}
    rows={violations}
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
