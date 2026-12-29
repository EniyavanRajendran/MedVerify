<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let batches = [];
  let units = [];
  let batchId = '';
  let count = 3;
  let lastCreated = [];
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const [bRes, uRes] = await Promise.all([api.get('/manufacturer/batches'), api.get('/manufacturer/units')]);
      batches = bRes.data || [];
      units = uRes.data || [];
      if (!batchId && batches.length) batchId = batches[0]._id;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function registerUnits() {
    error = '';
    try {
      const res = await api.post('/manufacturer/units', {
        batchId,
        count: Number(count),
        enableNfc: true,
        enableHashPin: true
      });
      lastCreated = res.data || [];
      pushToast({ title: 'Units Registered', message: `${lastCreated.length} UUIDs minted on Fabric.`, type: 'success' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Medicine Unit Registration">
  <ErrorBanner message={error} />

  <form on:submit|preventDefault={registerUnits} class="mv-card p-5 grid sm:grid-cols-3 gap-4 items-end">
    <div>
      <label for="ru-batch" class="mv-label">Select Batch</label>
      <select id="ru-batch" bind:value={batchId} class="mv-input text-xs">
        {#each batches as b}
          <option value={b._id}>{b.batchNumber} — {b.medicineId?.name}</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="ru-cnt" class="mv-label">Unit Count (1–50)</label>
      <input id="ru-cnt" type="number" min="1" max="50" bind:value={count} class="mv-input text-xs" />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Execute registerUnit() (UUID + QR + NFC + PIN)</button>
  </form>

  {#if lastCreated.length > 0}
    <div class="mv-card p-4 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 space-y-2 text-xs">
      <p class="font-bold text-emerald-800 dark:text-emerald-300">Newly Printed Scratch PINs (Save for packaging print):</p>
      {#each lastCreated as item}
        <div class="font-mono bg-white dark:bg-navy-900 p-2 rounded border">
          UUID: {item.unit.uuid} | Scratch PIN: <strong>{item.scratchPinPreview}</strong>
        </div>
      {/each}
    </div>
  {/if}

  <DataTable
    {loading}
    columns={[
      { key: 'serialCode', label: 'Serial' },
      { key: 'uuid', label: 'Unit UUID' },
      { key: 'batchNumber', label: 'Batch' },
      { key: 'status', label: 'Status' },
      { key: 'fabricTxId', label: 'Fabric Tx' }
    ]}
    rows={units}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else if col.key === 'uuid' || col.key === 'fabricTxId'}
        <span class="font-mono text-[11px]">{row[col.key]}</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
