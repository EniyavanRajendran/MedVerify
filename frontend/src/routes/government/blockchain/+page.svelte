<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import { api } from '$lib/services/api.js';

  let ledger = [];
  let fabricMode = '';
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/government/compliance-explorer');
      ledger = res.data?.devLedger || [];
      fabricMode = res.data?.fabricMode || '';
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Hyperledger Fabric Blockchain Explorer">
  <div class="mv-card p-4 text-xs">
    Active Fabric Mode: <strong class="font-mono">{fabricMode}</strong> — Showing committed chaincode invocations and SHA-256 block hashes.
  </div>
  <DataTable
    {loading}
    columns={[
      { key: 'blockNumber', label: 'Block #' },
      { key: 'contractName', label: 'Chaincode' },
      { key: 'fnName', label: 'Function' },
      { key: 'txId', label: 'Tx ID' },
      { key: 'timestamp', label: 'Committed At' }
    ]}
    rows={ledger}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'txId'}
        <span class="font-mono text-[11px]">{row.txId}</span>
      {:else if col.key === 'timestamp'}
        {new Date(row.timestamp).toLocaleString()}
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
