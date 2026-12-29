<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let batches = [];
  let recalls = [];
  let batchId = '';
  let severity = 'CLASS_I_CRITICAL';
  let reason = 'Detected sub-potent stability drift during post-market surveillance';
  let impactData = null;
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const [bRes, rRes] = await Promise.all([api.get('/government/batches'), api.get('/government/recalls')]);
      batches = bRes.data || [];
      recalls = (rRes.data || []).map((r) => ({
        ...r,
        med: r.medicineId?.name || '—',
        batch: r.batchId?.batchNumber || '—'
      }));
      if (!batchId && batches.length) batchId = batches[0]._id;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function issueRecall() {
    error = '';
    try {
      const b = batches.find((x) => x._id === batchId);
      await api.post('/government/recalls', {
        medicineId: b?.medicineId?._id,
        batchId,
        severity,
        reason
      });
      pushToast({ title: 'Recall Issued & Anchored on Fabric', type: 'warning' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  async function viewImpact(id) {
    const res = await api.get(`/government/recalls/${id}/impact`);
    impactData = res.data;
  }
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Recall Management & Recall-to-Patient Impact Tracking">
  <ErrorBanner message={error} />

  <form on:submit|preventDefault={issueRecall} class="mv-card p-5 grid sm:grid-cols-4 gap-3 items-end">
    <div>
      <label for="rc-b" class="mv-label">Select Batch</label>
      <select id="rc-b" bind:value={batchId} class="mv-input text-xs" required>
        {#each batches as b}
          <option value={b._id}>{b.batchNumber} — {b.medicineId?.name}</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="rc-s" class="mv-label">Severity</label>
      <select id="rc-s" bind:value={severity} class="mv-input text-xs">
        <option value="CLASS_I_CRITICAL">CLASS_I_CRITICAL</option>
        <option value="CLASS_II_MODERATE">CLASS_II_MODERATE</option>
        <option value="CLASS_III_LOW">CLASS_III_LOW</option>
      </select>
    </div>
    <div>
      <label for="rc-r" class="mv-label">Regulatory Reason</label>
      <input id="rc-r" bind:value={reason} required class="mv-input text-xs" />
    </div>
    <button type="submit" class="mv-btn-danger text-xs">Issue Recall &amp; Notify Network</button>
  </form>

  <DataTable
    {loading}
    columns={[
      { key: 'recallNumber', label: 'Recall #' },
      { key: 'med', label: 'Medicine' },
      { key: 'batch', label: 'Batch' },
      { key: 'severity', label: 'Severity' },
      { key: 'impactedPatientsCount', label: 'Impacted Patients' },
      { key: 'status', label: 'Status' }
    ]}
    rows={recalls}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'severity' || col.key === 'status'}
        <StatusBadge status={row[col.key]} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      <button on:click={() => viewImpact(row._id)} class="mv-btn-secondary text-[11px] py-1 px-2.5">
        Patient Impact Trace
      </button>
    </svelte:fragment>
  </DataTable>

  {#if impactData}
    <div class="mv-card p-5 space-y-3 text-xs">
      <h3 class="font-bold text-sm">Recall-to-Patient Impact Trace ({impactData.recall.recallNumber})</h3>
      <p>
        Affected Units: <strong>{impactData.affectedUnits.length}</strong> | Pharmacy Dispenses: <strong>{impactData.pharmacyDispenses.length}</strong> | Hospital Administrations: <strong>{impactData.hospitalAdministrations.length}</strong>
      </p>
      <div class="grid sm:grid-cols-2 gap-3">
        <div>
          <p class="font-semibold mb-1">Hospital Administrations (Pseudonymous Patients)</p>
          {#each impactData.hospitalAdministrations as a}
            <div class="p-2 border rounded bg-slate-50 dark:bg-navy-950 font-mono">
              Patient {a.pseudonymousId} • Unit {a.unitUuid} • {a.hospitalId?.name}
            </div>
          {/each}
        </div>
        <div>
          <p class="font-semibold mb-1">Pharmacy Dispenses</p>
          {#each impactData.pharmacyDispenses as d}
            <div class="p-2 border rounded bg-slate-50 dark:bg-navy-950 font-mono">
              {d.dispenseNumber} • Patient {d.patientPseudonymousId} • {d.pharmacyId?.name}
            </div>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</AppShell>
