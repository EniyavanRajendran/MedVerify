<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let batches = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/government/batches');
      batches = (res.data || []).map((b) => ({
        ...b,
        med: b.medicineId?.name || '—',
        mfg: b.manufacturerId?.name || '—'
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Regulatory Batch Monitoring">
  <DataTable
    {loading}
    columns={[
      { key: 'batchNumber', label: 'Batch #' },
      { key: 'med', label: 'Medicine' },
      { key: 'mfg', label: 'Manufacturer' },
      { key: 'registeredUnitsCount', label: 'Units' },
      { key: 'zkpVerified', label: 'ZKP Verified' },
      { key: 'complianceStatus', label: 'Compliance' }
    ]}
    rows={batches}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'complianceStatus'}
        <StatusBadge status={row.complianceStatus} />
      {:else if col.key === 'zkpVerified'}
        <StatusBadge status={row.zkpVerified ? 'VERIFIED' : 'PENDING'} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
