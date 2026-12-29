<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let prescriptions = [];
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const res = await api.get('/hospital/prescriptions');
      prescriptions = res.data || [];
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function prepare(id) {
    error = '';
    try {
      await api.post(`/hospital/prescriptions/${id}/prepare`, {});
      pushToast({ title: 'Medication Prepared', type: 'info' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  async function administer(id) {
    error = '';
    try {
      await api.post(`/hospital/prescriptions/${id}/administer`, { route: 'ORAL' });
      pushToast({
        title: 'Medication Administered',
        message: 'Hospital inventory decremented & Fabric dispense anchored.',
        type: 'success'
      });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  async function cancelRx(id) {
    error = '';
    try {
      await api.post(`/hospital/prescriptions/${id}/cancel`, { reason: 'Clinical review' });
      pushToast({ title: 'Prescription Cancelled', type: 'warning' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Medication Administration (Inventory Decrement Gate)">
  <ErrorBanner message={error} />
  <DataTable
    {loading}
    columns={[
      { key: 'prescriptionNumber', label: 'Rx #' },
      { key: 'pseudonymousId', label: 'Patient ID' },
      { key: 'medicineName', label: 'Medicine' },
      { key: 'status', label: 'Lifecycle State' }
    ]}
    rows={prescriptions.map((r) => ({ ...r, medicineName: r.medicineId?.name || '—' }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      <div class="flex items-center justify-end gap-1.5">
        {#if row.status === 'PRESCRIBED'}
          <button on:click={() => prepare(row._id)} class="mv-btn-secondary text-[11px] py-1 px-2">Prepare</button>
        {/if}
        {#if ['PRESCRIBED', 'PREPARED'].includes(row.status)}
          <button on:click={() => administer(row._id)} class="mv-btn-primary text-[11px] py-1 px-2">Administer</button>
          <button on:click={() => cancelRx(row._id)} class="mv-btn-danger text-[11px] py-1 px-2">Cancel</button>
        {/if}
      </div>
    </svelte:fragment>
  </DataTable>
</AppShell>
