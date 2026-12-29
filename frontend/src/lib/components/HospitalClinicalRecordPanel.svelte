<script>
  import { onMount } from 'svelte';
  import DataTable from './DataTable.svelte';
  import StatusBadge from './StatusBadge.svelte';
  import ErrorBanner from './ErrorBanner.svelte';
  import { api } from '../services/api.js';
  import { pushToast } from '../stores/toast.js';

  export let recordType = 'CONSULTATION'; // CONSULTATION | DIAGNOSIS | LAB_REPORT

  let patients = [];
  let records = [];
  let patientId = '';
  let summary = '';
  let primaryCode = '';
  let clinicalNotes = '';
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const [pRes, oRes] = await Promise.all([api.get('/hospital/patients'), api.get('/hospital/operations')]);
      patients = pRes.data || [];
      records = (oRes.data?.records || []).filter((r) => r.recordType === recordType);
      if (!patientId && patients.length) patientId = patients[0]._id;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function saveEncryptedRecord() {
    error = '';
    try {
      await api.post('/hospital/ehr', {
        patientId,
        recordType,
        clinicalData: {
          summary,
          primaryCode,
          clinicalNotes,
          recordedAt: new Date().toISOString()
        }
      });
      pushToast({
        title: `${recordType} Encrypted & Anchored`,
        message: 'HKDF + AES-256-GCM cipher stored; SHA-256 hash committed to Fabric.',
        type: 'success'
      });
      summary = '';
      primaryCode = '';
      clinicalNotes = '';
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<ErrorBanner message={error} />

<form on:submit|preventDefault={saveEncryptedRecord} class="mv-card p-5 space-y-4">
  <h2 class="text-sm font-bold">New Append-Only Encrypted {recordType.replace('_', ' ')}</h2>
  <div class="grid sm:grid-cols-3 gap-3">
    <div>
      <label for="ehr-pat" class="mv-label">Patient (Pseudonymous ID)</label>
      <select id="ehr-pat" bind:value={patientId} class="mv-input text-xs" required>
        {#each patients as p}
          <option value={p._id}>{p.pseudonymousId} — {p.decryptedDemographics?.fullName || 'Patient'}</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="ehr-sum" class="mv-label">{recordType === 'LAB_REPORT' ? 'Test Panel Name' : 'Clinical Summary'}</label>
      <input id="ehr-sum" bind:value={summary} required class="mv-input text-xs" />
    </div>
    <div>
      <label for="ehr-code" class="mv-label">{recordType === 'DIAGNOSIS' ? 'ICD-10 Code' : 'LOINC / Reference Code'}</label>
      <input id="ehr-code" bind:value={primaryCode} class="mv-input text-xs font-mono" placeholder="ICD10 / LOINC" />
    </div>
  </div>
  <div>
    <label for="ehr-notes" class="mv-label">Clinical Findings / Observations (Encrypted via Per-Patient HKDF)</label>
    <textarea id="ehr-notes" rows="3" bind:value={clinicalNotes} required class="mv-input text-xs"></textarea>
  </div>
  <button type="submit" class="mv-btn-primary text-xs">Encrypt (AES-256-GCM) &amp; Record Version on Fabric</button>
</form>

<DataTable
  {loading}
  columns={[
    { key: 'pseudonymousId', label: 'Patient ID' },
    { key: 'recordType', label: 'Type' },
    { key: 'version', label: 'Version' },
    { key: 'recordSha256', label: 'SHA-256 Digest' },
    { key: 'anchored', label: 'Merkle Anchored' }
  ]}
  rows={records.map((r) => ({ ...r, anchored: r.anchoredOnFabric ? 'VERIFIED' : 'PENDING' }))}
>
  <svelte:fragment slot="cell" let:row let:col>
    {#if col.key === 'anchored'}
      <StatusBadge status={row.anchored} />
    {:else if col.key === 'recordSha256'}
      <span class="font-mono text-[11px]">{row.recordSha256?.slice(0, 24)}...</span>
    {:else}
      {row[col.key] ?? '—'}
    {/if}
  </svelte:fragment>
</DataTable>
