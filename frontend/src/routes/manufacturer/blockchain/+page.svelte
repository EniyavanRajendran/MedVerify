<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import { api } from '$lib/services/api.js';

  let rows = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/manufacturer/blockchain-history');
      const d = res.data;
      rows = [
        ...(d.batches || []).map((b) => ({ type: 'BATCH', ref: b.batchNumber, txId: b.fabricTxId, ts: b.createdAt })),
        ...(d.units || []).map((u) => ({ type: 'UNIT', ref: u.serialCode, txId: u.fabricTxId, ts: u.createdAt })),
        ...(d.shipments || []).map((s) => ({ type: 'SHIPMENT', ref: s.shipmentNumber, txId: s.fabricTxId, ts: s.createdAt })),
        ...(d.proofs || []).map((p) => ({ type: 'ZKP_PROOF', ref: p.batchNumber, txId: p.fabricTxId, ts: p.createdAt }))
      ];
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Hyperledger Fabric Blockchain History">
  <DataTable
    {loading}
    columns={[
      { key: 'type', label: 'Ledger Operation' },
      { key: 'ref', label: 'Reference' },
      { key: 'txId', label: 'Fabric Transaction ID' },
      { key: 'ts', label: 'Timestamp' }
    ]}
    rows={rows}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'ts'}
        {new Date(row.ts).toLocaleString()}
      {:else if col.key === 'txId'}
        <span class="font-mono text-[11px]">{row.txId}</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
