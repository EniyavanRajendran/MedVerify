<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let medicines = [];
  let loading = true;
  let error = '';

  let form = {
    name: '',
    genericName: '',
    gtin: '',
    dosageForm: 'CAPSULE',
    strength: '500 mg',
    composition: '',
    requiresPrescription: true,
    coldChainRequired: false,
    minTempC: 15,
    maxTempC: 25
  };

  async function load() {
    loading = true;
    try {
      const res = await api.get('/manufacturer/medicines');
      medicines = res.data || [];
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function addMedicine() {
    error = '';
    try {
      await api.post('/manufacturer/medicines', {
        ...form,
        storageLimits: {
          minTempC: Number(form.minTempC),
          maxTempC: Number(form.maxTempC),
          minHumidityPct: 30,
          maxHumidityPct: 65
        }
      });
      pushToast({ title: 'Medicine Registered', message: form.name, type: 'success' });
      form.name = '';
      form.genericName = '';
      form.gtin = '';
      form.composition = '';
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Medicine Catalogue">
  <ErrorBanner message={error} />

  <form on:submit|preventDefault={addMedicine} class="mv-card p-5 space-y-4">
    <h2 class="text-sm font-bold">Register New Medicine Product</h2>
    <div class="grid sm:grid-cols-4 gap-3">
      <div>
        <label for="m-name" class="mv-label">Brand Name</label>
        <input id="m-name" required bind:value={form.name} class="mv-input text-xs" placeholder="MediMox 500" />
      </div>
      <div>
        <label for="m-gen" class="mv-label">Generic Name</label>
        <input id="m-gen" required bind:value={form.genericName} class="mv-input text-xs" placeholder="Amoxicillin" />
      </div>
      <div>
        <label for="m-gtin" class="mv-label">GS1 GTIN (14 digits)</label>
        <input id="m-gtin" required bind:value={form.gtin} class="mv-input text-xs font-mono" placeholder="08901234567899" />
      </div>
      <div>
        <label for="m-form" class="mv-label">Dosage Form</label>
        <select id="m-form" bind:value={form.dosageForm} class="mv-input text-xs">
          <option value="TABLET">TABLET</option>
          <option value="CAPSULE">CAPSULE</option>
          <option value="SYRUP">SYRUP</option>
          <option value="INJECTION">INJECTION</option>
          <option value="VACCINE">VACCINE</option>
        </select>
      </div>
      <div>
        <label for="m-str" class="mv-label">Strength</label>
        <input id="m-str" required bind:value={form.strength} class="mv-input text-xs" />
      </div>
      <div class="sm:col-span-2">
        <label for="m-comp" class="mv-label">Active Composition</label>
        <input id="m-comp" required bind:value={form.composition} class="mv-input text-xs" placeholder="Amoxicillin Trihydrate IP 500mg" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label for="m-tmin" class="mv-label">Min °C</label>
          <input id="m-tmin" type="number" bind:value={form.minTempC} class="mv-input text-xs" />
        </div>
        <div>
          <label for="m-tmax" class="mv-label">Max °C</label>
          <input id="m-tmax" type="number" bind:value={form.maxTempC} class="mv-input text-xs" />
        </div>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-6 text-xs">
      <label class="flex items-center gap-2"><input type="checkbox" bind:checked={form.requiresPrescription} /> Prescription Required (Rx)</label>
      <label class="flex items-center gap-2"><input type="checkbox" bind:checked={form.coldChainRequired} /> Cold-Chain Monitored</label>
      <button type="submit" class="mv-btn-primary text-xs ml-auto">Register Medicine</button>
    </div>
  </form>

  <DataTable
    {loading}
    columns={[
      { key: 'name', label: 'Medicine' },
      { key: 'genericName', label: 'Generic' },
      { key: 'gtin', label: 'GTIN' },
      { key: 'dosageForm', label: 'Form' },
      { key: 'strength', label: 'Strength' },
      { key: 'coldChainRequired', label: 'Cold-Chain' }
    ]}
    rows={medicines}
  />
</AppShell>
