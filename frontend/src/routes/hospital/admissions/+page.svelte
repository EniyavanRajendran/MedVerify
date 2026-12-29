<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let patients = [];
  let ward = 'Cardiology Ward 2';
  let bedNumber = 'B-204';
  let loading = true;

  async function load() {
    loading = true;
    const res = await api.get('/hospital/patients');
    patients = res.data || [];
    loading = false;
  }
  onMount(load);

  async function admit(id) {
    await api.post(`/hospital/patients/${id}/admission`, { action: 'ADMIT', ward, bedNumber });
    pushToast({ title: 'Patient Admitted', type: 'success' });
    await load();
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Admission Management">
  <div class="mv-card p-4 grid sm:grid-cols-2 gap-3 max-w-lg">
    <div>
      <label for="adm-w" class="mv-label">Default Ward</label>
      <input id="adm-w" bind:value={ward} class="mv-input text-xs" />
    </div>
    <div>
      <label for="adm-b" class="mv-label">Default Bed</label>
      <input id="adm-b" bind:value={bedNumber} class="mv-input text-xs" />
    </div>
  </div>
  <DataTable
    {loading}
    columns={[
      { key: 'pseudonymousId', label: 'Patient ID' },
      { key: 'ward', label: 'Ward' },
      { key: 'bedNumber', label: 'Bed' },
      { key: 'admissionStatus', label: 'Status' }
    ]}
    rows={patients}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'admissionStatus'}
        <StatusBadge status={row.admissionStatus} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      {#if row.admissionStatus !== 'ADMITTED'}
        <button on:click={() => admit(row._id)} class="mv-btn-primary text-xs py-1 px-2.5">Admit</button>
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
