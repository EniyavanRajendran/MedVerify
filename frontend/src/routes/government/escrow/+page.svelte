<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let escrows = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/government/compliance-explorer');
      escrows = (res.data?.escrows || []).map((e) => ({
        ...e,
        ship: e.shipmentId?.shipmentNumber || '—',
        stakeholder: e.stakeholderOrganisationId?.name || '—'
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Smart-Contract Escrow Monitoring">
  <DataTable
    {loading}
    columns={[
      { key: 'ship', label: 'Shipment #' },
      { key: 'stakeholder', label: 'Stakeholder' },
      { key: 'lockedAmount', label: 'Locked' },
      { key: 'releasedAmount', label: 'Released' },
      { key: 'slashedAmount', label: 'Slashed' },
      { key: 'slaCompliancePct', label: 'SLA %' },
      { key: 'status', label: 'State' }
    ]}
    rows={escrows}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
