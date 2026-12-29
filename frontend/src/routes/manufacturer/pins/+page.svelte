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
      units = (res.data || []).filter((u) => u.hashChainPinId);
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Hash-Chain PIN Management">
  <DataTable
    {loading}
    columns={[
      { key: 'serialCode', label: 'Unit Serial' },
      { key: 'uuid', label: 'Unit UUID' },
      { key: 'anchorHashHex', label: 'SHA-256 Chain Anchor' },
      { key: 'pinState', label: 'Consumption Status' }
    ]}
    rows={units.map((u) => ({
      ...u,
      anchorHashHex: u.hashChainPinId?.anchorHashHex,
      pinState: u.hashChainPinId?.isConsumed ? 'CONSUMED' : 'ACTIVE'
    }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'pinState'}
        <StatusBadge status={row.pinState} />
      {:else if col.key === 'anchorHashHex'}
        <span class="font-mono text-[11px]">{row.anchorHashHex?.slice(0, 28)}...</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
