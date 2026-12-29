<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let patients = [];
  let loading = true;

  async function load() {
    loading = true;
    const res = await api.get('/hospital/patients');
    patients = res.data || [];
    loading = false;
  }
  onMount(load);

  async function discharge(id) {
    await api.post(`/hospital/patients/${id}/admission`, {
      action: 'DISCHARGE',
      dischargeSummary: { outcome: 'Stable', followUpDays: 14 }
    });
    pushToast({ title: 'Patient Discharged', message: 'Discharge summary SHA-256 recorded.', type: 'success' });
    await load();
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Discharge Management">
  <DataTable
    {loading}
    columns={[
      { key: 'pseudonymousId', label: 'Patient ID' },
      { key: 'ward', label: 'Ward' },
      { key: 'admissionStatus', label: 'Status' },
      { key: 'dischargeSummaryHash', label: 'Summary SHA-256' }
    ]}
    rows={patients}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'admissionStatus'}
        <StatusBadge status={row.admissionStatus} />
      {:else if col.key === 'dischargeSummaryHash'}
        <span class="font-mono text-[11px]">{row.dischargeSummaryHash ? `${row.dischargeSummaryHash.slice(0, 20)}...` : '—'}</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      {#if row.admissionStatus === 'ADMITTED'}
        <button on:click={() => discharge(row._id)} class="mv-btn-accent text-xs py-1 px-2.5">Discharge</button>
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
