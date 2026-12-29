<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let batches = [];
  let records = [];
  let verificationResult = null;
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const res = await api.get('/hospital/operations');
      batches = res.data?.merkleBatches || [];
      records = res.data?.records || [];
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function anchorBatch() {
    error = '';
    try {
      const res = await api.post('/hospital/merkle/anchor', {});
      pushToast({ title: 'Merkle Root Anchored', message: `Batch ${res.data.batchCode} anchored on Fabric.`, type: 'success' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  async function verifyRecord(recordId) {
    error = '';
    try {
      const res = await api.get(`/hospital/merkle/verify/${recordId}`);
      verificationResult = res.data;
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Merkle Tree Anchoring & Inclusion Verification">
  <ErrorBanner message={error} />
  <div class="flex justify-between items-center mv-card p-5">
    <p class="text-xs text-slate-600 dark:text-slate-300">
      Batches unanchored EHR SHA-256 digests into a Merkle tree and anchors the root on Hyperledger Fabric <code>patientRecordContract</code>.
    </p>
    <button on:click={anchorBatch} class="mv-btn-primary text-xs shrink-0">Anchor Pending EHR Records</button>
  </div>

  {#if verificationResult}
    <div class="mv-card p-5 text-xs space-y-2 bg-emerald-50/40 dark:bg-emerald-950/20">
      <div class="flex items-center justify-between">
        <span class="font-bold">Merkle Inclusion Proof Verification</span>
        <StatusBadge status={verificationResult.locallyValid ? 'VERIFIED' : 'FAILED'} />
      </div>
      <p class="font-mono">Root: {verificationResult.merkleRoot}</p>
      <p class="font-mono">Leaf SHA-256: {verificationResult.recordSha256}</p>
    </div>
  {/if}

  <DataTable
    {loading}
    columns={[
      { key: 'batchCode', label: 'Merkle Batch' },
      { key: 'merkleRoot', label: 'Merkle Root' },
      { key: 'leafCount', label: 'Leaves' },
      { key: 'fabricTxId', label: 'Fabric Tx' }
    ]}
    rows={batches.map((b) => ({ ...b, leafCount: b.leafHashes?.length || 0 }))}
  />

  <DataTable
    {loading}
    columns={[
      { key: 'pseudonymousId', label: 'Patient' },
      { key: 'recordType', label: 'Record Type' },
      { key: 'version', label: 'Ver' },
      { key: 'recordSha256', label: 'Record SHA-256' }
    ]}
    rows={records.filter((r) => r.anchoredOnFabric)}
  >
    <svelte:fragment slot="actions" let:row>
      <button on:click={() => verifyRecord(row._id)} class="mv-btn-accent text-[11px] py-1 px-2.5">
        Verify Merkle Proof
      </button>
    </svelte:fragment>
  </DataTable>
</AppShell>
