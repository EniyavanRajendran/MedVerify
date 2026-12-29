<script>
  import { goto } from '$app/navigation';
  import AppShell from '$lib/components/AppShell.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let form = {
    fullName: '',
    dateOfBirth: '1992-05-14',
    gender: 'Female',
    phone: '+91 9876500112',
    address: '42 Perundurai Road, Erode',
    emergencyContact: '+91 9876500113',
    ageBand: '30-40',
    bloodGroup: 'O+'
  };
  let error = '';
  let loading = false;

  async function registerPatient() {
    loading = true;
    error = '';
    try {
      const res = await api.post('/hospital/patients', form);
      pushToast({
        title: 'Patient Registered',
        message: `Pseudonymous ID ${res.data.patient.pseudonymousId} encrypted with per-patient HKDF.`,
        type: 'success'
      });
      goto('/hospital/patients');
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Patient Registration (HKDF + AES-256-GCM)">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={registerPatient} class="mv-card p-6 max-w-2xl space-y-4">
    <div class="grid sm:grid-cols-2 gap-4">
      <div>
        <label for="pr-name" class="mv-label">Patient Full Name</label>
        <input id="pr-name" required bind:value={form.fullName} class="mv-input text-xs" />
      </div>
      <div>
        <label for="pr-dob" class="mv-label">Date of Birth</label>
        <input id="pr-dob" type="date" required bind:value={form.dateOfBirth} class="mv-input text-xs" />
      </div>
      <div>
        <label for="pr-gen" class="mv-label">Gender</label>
        <select id="pr-gen" bind:value={form.gender} class="mv-input text-xs">
          <option>Female</option>
          <option>Male</option>
          <option>Other</option>
        </select>
      </div>
      <div>
        <label for="pr-bg" class="mv-label">Blood Group</label>
        <input id="pr-bg" bind:value={form.bloodGroup} class="mv-input text-xs" />
      </div>
      <div>
        <label for="pr-ph" class="mv-label">Phone</label>
        <input id="pr-ph" bind:value={form.phone} class="mv-input text-xs" />
      </div>
      <div>
        <label for="pr-ab" class="mv-label">Age Band</label>
        <input id="pr-ab" bind:value={form.ageBand} class="mv-input text-xs" />
      </div>
    </div>
    <div>
      <label for="pr-addr" class="mv-label">Residential Address</label>
      <input id="pr-addr" bind:value={form.address} class="mv-input text-xs" />
    </div>
    <button type="submit" disabled={loading} class="mv-btn-primary text-xs">
      {loading ? 'Encrypting & Generating FHIR Patient...' : 'Register Patient with Per-Patient HKDF'}
    </button>
  </form>
</AppShell>
