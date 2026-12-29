<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let patients = [];
  let medicines = [];
  let prescriptions = [];
  let patientId = '';
  let medicineId = '';
  let dosageInstruction = '1 tablet twice daily after meals';
  let quantityPrescribed = 1;
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const [pRes, opsRes, rxRes] = await Promise.all([
        api.get('/hospital/patients'),
        api.get('/hospital/operations'),
        api.get('/hospital/prescriptions')
      ]);
      patients = pRes.data || [];
      const inv = opsRes.data?.inventory || [];
      medicines = inv.map((i) => i.medicineId).filter(Boolean);
      prescriptions = rxRes.data || [];
      if (!patientId && patients.length) patientId = patients[0]._id;
      if (!medicineId && medicines.length) medicineId = medicines[0]._id;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function createRx() {
    error = '';
    try {
      await api.post('/hospital/prescriptions', {
        patientId,
        medicineId,
        dosageInstruction,
        quantityPrescribed: Number(quantityPrescribed)
      });
      pushToast({
        title: 'Prescription Created (PRESCRIBED)',
        message: 'Hospital stock unchanged until medication administration.',
        type: 'success'
      });
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Hospital Prescriptions (HL7 FHIR R4)">
  <ErrorBanner message={error} />
  <div class="mv-card p-4 bg-medical-50/50 dark:bg-navy-900 border-medical-200 text-xs">
    <strong>Inventory Rule:</strong> Creating a prescription sets state to <code>PRESCRIBED</code> and does <strong>not</strong> reduce hospital inventory. Inventory decrements only upon Medication Administration.
  </div>

  <form on:submit|preventDefault={createRx} class="mv-card p-5 grid sm:grid-cols-4 gap-3 items-end">
    <div>
      <label for="rx-p" class="mv-label">Patient</label>
      <select id="rx-p" bind:value={patientId} class="mv-input text-xs" required>
        {#each patients as p}
          <option value={p._id}>{p.pseudonymousId} — {p.decryptedDemographics?.fullName}</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="rx-m" class="mv-label">Medicine</label>
      <select id="rx-m" bind:value={medicineId} class="mv-input text-xs" required>
        {#each medicines as m}
          <option value={m._id}>{m.name} ({m.strength})</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="rx-d" class="mv-label">Dosage Instruction</label>
      <input id="rx-d" bind:value={dosageInstruction} class="mv-input text-xs" required />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Create Prescription</button>
  </form>

  <DataTable
    {loading}
    columns={[
      { key: 'prescriptionNumber', label: 'Rx #' },
      { key: 'pseudonymousId', label: 'Patient ID' },
      { key: 'medicineName', label: 'Medicine' },
      { key: 'dosageInstruction', label: 'Dosage' },
      { key: 'status', label: 'State' }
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
  </DataTable>
</AppShell>
