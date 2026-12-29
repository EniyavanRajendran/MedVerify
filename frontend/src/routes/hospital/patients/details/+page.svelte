<script>
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import AppShell from '$lib/components/AppShell.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let patients = [];
  let selectedId = '';
  let details = null;
  let error = '';

  onMount(async () => {
    try {
      const res = await api.get('/hospital/patients');
      patients = res.data || [];
      selectedId = $page.url.searchParams.get('id') || patients[0]?._id || '';
      if (selectedId) await loadDetails();
    } catch (e) {
      error = e.message;
    }
  });

  async function loadDetails() {
    if (!selectedId) return;
    error = '';
    try {
      const res = await api.get(`/hospital/patients/${selectedId}`);
      details = res.data;
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Patient EHR Details">
  <ErrorBanner message={error} />
  <div class="mv-card p-4 flex gap-3 items-end">
    <div class="flex-1">
      <label for="pd-sel" class="mv-label">Select Patient</label>
      <select id="pd-sel" bind:value={selectedId} on:change={loadDetails} class="mv-input text-xs">
        {#each patients as p}
          <option value={p._id}>{p.pseudonymousId} — {p.decryptedDemographics?.fullName}</option>
        {/each}
      </select>
    </div>
  </div>

  {#if details}
    <div class="grid lg:grid-cols-2 gap-5">
      <div class="mv-card p-5 space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <h2 class="font-bold text-sm">Decrypted Demographics ({details.patient.pseudonymousId})</h2>
          <StatusBadge status={details.patient.admissionStatus} />
        </div>
        <p><strong>Name:</strong> {details.patient.decryptedDemographics.fullName}</p>
        <p><strong>DOB:</strong> {details.patient.decryptedDemographics.dateOfBirth} | <strong>Blood:</strong> {details.patient.bloodGroup}</p>
        <p><strong>Phone:</strong> {details.patient.decryptedDemographics.phone}</p>
        <p><strong>Address:</strong> {details.patient.decryptedDemographics.address}</p>
      </div>

      <div class="mv-card p-5 space-y-2 text-xs">
        <h2 class="font-bold text-sm">HL7 FHIR R4 Patient Resource</h2>
        <pre class="bg-slate-50 dark:bg-navy-950 p-3 rounded text-[11px] overflow-x-auto">{JSON.stringify(details.fhirPatient, null, 2)}</pre>
      </div>
    </div>

    <div class="mv-card p-5 space-y-3">
      <h2 class="font-bold text-sm">Decrypted Append-Only EHR Timeline</h2>
      {#each details.records as r}
        <div class="p-3 rounded-lg border text-xs space-y-1">
          <div class="flex justify-between">
            <span class="font-bold">{r.recordType} (v{r.version})</span>
            <span class="font-mono text-[11px] text-slate-400">SHA-256: {r.recordSha256.slice(0, 18)}...</span>
          </div>
          <pre class="bg-slate-50 dark:bg-navy-950 p-2 rounded text-[11px] overflow-x-auto">{JSON.stringify(r.decryptedPayload, null, 2)}</pre>
        </div>
      {/each}
    </div>
  {/if}
</AppShell>
