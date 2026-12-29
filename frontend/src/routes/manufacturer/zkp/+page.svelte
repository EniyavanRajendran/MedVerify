<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let batches = [];
  let proofs = [];
  let batchId = '';
  let potencyPct = 99.1;
  let storageTempC = 19.5;
  let unitCostPrivate = 1240;
  let licenceValidFlag = 1;
  let loading = true;
  let proving = false;
  let error = '';

  async function load() {
    loading = true;
    try {
      const [bRes, pRes] = await Promise.all([api.get('/manufacturer/batches'), api.get('/zkp')]);
      batches = bRes.data || [];
      proofs = pRes.data || [];
      if (!batchId && batches.length) batchId = batches[0]._id;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function runProver() {
    proving = true;
    error = '';
    try {
      const res = await api.post('/zkp/generate', {
        batchId,
        potencyPct: Number(potencyPct),
        storageTempC: Number(storageTempC),
        unitCostPrivate: Number(unitCostPrivate),
        licenceValidFlag: Number(licenceValidFlag)
      });
      pushToast({
        title: res.data.verified ? 'Plonk ZKP Verified' : 'ZKP Verification Failed',
        message: `Poseidon commitment anchored on Fabric (${res.data.fabricTxId}).`,
        type: res.data.verified ? 'success' : 'error'
      });
      await load();
    } catch (e) {
      error = e.message;
    } finally {
      proving = false;
    }
  }
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Circom Plonk Zero-Knowledge Proof Verification">
  <ErrorBanner message={error} />

  <form on:submit|preventDefault={runProver} class="mv-card p-5 space-y-4">
    <p class="text-xs text-slate-500">
      Generates a real Circom 2.0 + Poseidon + Plonk proof attesting potency, temperature bounds, active licence, and expiry validity without revealing confidential manufacturing cost or raw assay values.
    </p>
    <div class="grid sm:grid-cols-5 gap-3 items-end">
      <div class="sm:col-span-2">
        <label for="zkp-batch" class="mv-label">Batch</label>
        <select id="zkp-batch" bind:value={batchId} class="mv-input text-xs">
          {#each batches as b}
            <option value={b._id}>{b.batchNumber} ({b.medicineId?.name})</option>
          {/each}
        </select>
      </div>
      <div>
        <label for="zkp-pot" class="mv-label">Private Potency (%)</label>
        <input id="zkp-pot" type="number" step="0.1" bind:value={potencyPct} class="mv-input text-xs" />
      </div>
      <div>
        <label for="zkp-tmp" class="mv-label">Private Temp (°C)</label>
        <input id="zkp-tmp" type="number" step="0.1" bind:value={storageTempC} class="mv-input text-xs" />
      </div>
      <div>
        <label for="zkp-cost" class="mv-label">Private Unit Cost</label>
        <input id="zkp-cost" type="number" bind:value={unitCostPrivate} class="mv-input text-xs" />
      </div>
    </div>
    <button type="submit" disabled={proving} class="mv-btn-primary text-xs">
      {proving ? 'Generating Plonk Witness & Proof...' : 'Generate & Verify Plonk ZKP'}
    </button>
  </form>

  <DataTable
    {loading}
    columns={[
      { key: 'batchNumber', label: 'Batch' },
      { key: 'protocol', label: 'Protocol' },
      { key: 'poseidonCommitment', label: 'Poseidon Commitment' },
      { key: 'verifiedLabel', label: 'Result' },
      { key: 'fabricTxId', label: 'Fabric Tx' }
    ]}
    rows={proofs.map((p) => ({ ...p, verifiedLabel: p.verified ? 'VERIFIED' : 'FAILED' }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'verifiedLabel'}
        <StatusBadge status={row.verifiedLabel} />
      {:else if col.key === 'poseidonCommitment'}
        <span class="font-mono text-[11px]">{row.poseidonCommitment?.slice(0, 22)}...</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
