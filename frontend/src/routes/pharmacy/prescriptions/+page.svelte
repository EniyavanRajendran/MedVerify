<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let prescriptionNumber = '';
  let fhirResource = null;
  let error = '';

  async function lookupRx() {
    error = '';
    try {
      const res = await api.get(`/interop/fhir/MedicationRequest/${prescriptionNumber.trim()}`);
      fhirResource = res.data;
    } catch (e) {
      error = e.message;
      fhirResource = null;
    }
  }
</script>

<AppShell portalRole="PHARMACY" pageTitle="HL7 FHIR R4 Prescription Validation">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={lookupRx} class="mv-card p-5 flex gap-3 items-end max-w-xl">
    <div class="flex-1">
      <label for="rx-num" class="mv-label">Prescription Number</label>
      <input id="rx-num" bind:value={prescriptionNumber} required class="mv-input font-mono text-xs" placeholder="RX-..." />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Validate FHIR MedicationRequest</button>
  </form>

  {#if fhirResource}
    <div class="mv-card p-5">
      <h3 class="text-xs font-bold uppercase tracking-wider mb-2">HL7 FHIR R4 MedicationRequest</h3>
      <pre class="text-[11px] font-mono bg-slate-50 dark:bg-navy-950 p-3 rounded overflow-x-auto">{JSON.stringify(fhirResource, null, 2)}</pre>
    </div>
  {/if}
</AppShell>
