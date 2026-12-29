<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import { api } from '$lib/services/api.js';

  let sales = [];
  let selectedFhir = null;
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/pharmacy/sales');
      sales = (res.data || []).map((s) => ({
        ...s,
        medicineName: s.medicineId?.name || '—',
        batchNo: s.batchId?.batchNumber || '—',
        dispensedTime: new Date(s.dispensedAt).toLocaleString()
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="PHARMACY" pageTitle="Pharmacy Sales History">
  <DataTable
    {loading}
    columns={[
      { key: 'dispenseNumber', label: 'Dispense #' },
      { key: 'medicineName', label: 'Medicine' },
      { key: 'batchNo', label: 'Batch' },
      { key: 'unitUuid', label: 'Unit UUID' },
      { key: 'prescriptionNumber', label: 'Rx #' },
      { key: 'dispensedTime', label: 'Dispensed At' }
    ]}
    rows={sales}
  >
    <svelte:fragment slot="actions" let:row>
      <button on:click={() => (selectedFhir = row.fhirMedicationDispense)} class="mv-btn-secondary text-[11px] py-1 px-2">
        FHIR Dispense
      </button>
    </svelte:fragment>
  </DataTable>

  {#if selectedFhir}
    <div class="mv-card p-4">
      <pre class="text-[11px] font-mono overflow-x-auto bg-slate-50 dark:bg-navy-950 p-3 rounded">{JSON.stringify(selectedFhir, null, 2)}</pre>
    </div>
  {/if}
</AppShell>
