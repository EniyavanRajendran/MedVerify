<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let certs = [];
  let loading = true;
  let error = '';

  onMount(async () => {
    try {
      const res = await api.get('/manufacturer/certificates');
      certs = res.data || [];
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="X.509 Certificate Management">
  <ErrorBanner message={error} />
  <DataTable
    {loading}
    columns={[
      { key: 'serialNumber', label: 'Serial Number' },
      { key: 'commonName', label: 'Common Name' },
      { key: 'issuedBy', label: 'Issuer CA' },
      { key: 'fingerprintSha256', label: 'SHA-256 Fingerprint' },
      { key: 'status', label: 'Status' }
    ]}
    rows={certs}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else if col.key === 'fingerprintSha256'}
        <span class="font-mono text-[11px]">{row.fingerprintSha256?.slice(0, 24)}...</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
