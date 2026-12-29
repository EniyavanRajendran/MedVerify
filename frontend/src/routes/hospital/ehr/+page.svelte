<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let records = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/hospital/operations');
      records = (res.data?.records || []).map((r) => ({
        ...r,
        anchored: r.anchoredOnFabric ? 'VERIFIED' : 'PENDING'
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Encrypted EHR HKDF + AES-256-GCM Version Ledger">
  <DataTable
    {loading}
    columns={[
      { key: 'pseudonymousId', label: 'Patient Pseudonym' },
      { key: 'recordType', label: 'Record Type' },
      { key: 'version', label: 'Append-Only Version' },
      { key: 'recordSha256', label: 'SHA-256 Digest' },
      { key: 'anchored', label: 'Merkle Status' }
    ]}
    rows={records}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'anchored'}
        <StatusBadge status={row.anchored} />
      {:else if col.key === 'recordSha256'}
        <span class="font-mono text-[11px]">{row.recordSha256}</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
