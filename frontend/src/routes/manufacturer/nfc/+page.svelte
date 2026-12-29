<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let units = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/manufacturer/units');
      units = (res.data || []).filter((u) => u.nfcDeviceId);
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Ed25519 NFC Key Management">
  <DataTable
    {loading}
    columns={[
      { key: 'serialCode', label: 'Unit Serial' },
      { key: 'tagUid', label: 'NFC Tag UID' },
      { key: 'publicKeyHex', label: 'Ed25519 Public Key (Hex)' },
      { key: 'nfcStatus', label: 'Tag Status' }
    ]}
    rows={units.map((u) => ({
      ...u,
      tagUid: u.nfcDeviceId?.tagUid,
      publicKeyHex: u.nfcDeviceId?.publicKeyHex,
      nfcStatus: u.nfcDeviceId?.status
    }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'nfcStatus'}
        <StatusBadge status={row.nfcStatus} />
      {:else if col.key === 'publicKeyHex'}
        <span class="font-mono text-[11px]">{row.publicKeyHex?.slice(0, 32)}...</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
