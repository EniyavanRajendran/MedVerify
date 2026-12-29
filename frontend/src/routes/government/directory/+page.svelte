<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let orgs = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/government/organisations');
      orgs = (res.data || []).map((o) => ({
        ...o,
        city: o.address?.city || '—',
        certSerial: o.activeCertificateId?.serialNumber || 'NONE'
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Authorised Organisation Directory">
  <DataTable
    {loading}
    columns={[
      { key: 'name', label: 'Organisation' },
      { key: 'registrationCode', label: 'Reg Code' },
      { key: 'role', label: 'Role' },
      { key: 'city', label: 'City' },
      { key: 'reputationScore', label: 'Reputation' },
      { key: 'certSerial', label: 'X.509 Serial' },
      { key: 'approvalStatus', label: 'Status' }
    ]}
    rows={orgs}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'approvalStatus'}
        <StatusBadge status={row.approvalStatus} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
