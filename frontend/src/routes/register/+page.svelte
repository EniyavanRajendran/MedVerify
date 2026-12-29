<script>
  import { goto } from '$app/navigation';
  import { ShieldCheck, Upload } from 'lucide-svelte';
  import { api } from '$lib/services/api.js';
  import { setAuthSession } from '$lib/stores/auth.js';
  import { pushToast } from '$lib/stores/toast.js';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';

  let mode = 'ORGANISATION'; // CONSUMER | ORGANISATION
  let role = 'MANUFACTURER';
  let fullName = '';
  let email = '';
  let password = '';
  let phone = '+91 9876543210';
  let organisationName = '';
  let registrationCode = '';
  let licenceNumber = '';
  let city = 'Erode';
  let state = 'Tamil Nadu';
  let line1 = '100 Pharma Park Road';
  let licenceFile = null;
  let loading = false;
  let error = '';
  let pendingSuccess = '';

  async function submitForm() {
    loading = true;
    error = '';
    pendingSuccess = '';
    try {
      if (mode === 'CONSUMER') {
        const res = await api.post('/auth/register/consumer', { fullName, email, password, phone });
        setAuthSession(res.data);
        pushToast({ title: 'Consumer Registered', message: 'Self-registration complete.', type: 'success' });
        goto('/consumer');
      } else {
        const fd = new FormData();
        fd.append('fullName', fullName);
        fd.append('email', email);
        fd.append('password', password);
        fd.append('phone', phone);
        fd.append('role', role);
        fd.append('organisationName', organisationName);
        fd.append('registrationCode', registrationCode);
        fd.append('licenceNumber', licenceNumber || `LIC-${Date.now().toString().slice(-6)}`);
        fd.append('address', JSON.stringify({ line1, city, state, country: 'India' }));
        if (licenceFile) fd.append('licenceFile', licenceFile);

        const res = await api.upload('/auth/register/organisation', fd);
        pendingSuccess = `${res.data.organisation.name} submitted! Status is PENDING Government Authority review.`;
        pushToast({ title: 'Registration Submitted', message: 'Awaiting Government approval.', type: 'info' });
      }
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
</script>

<div class="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-navy-950 p-4">
  <div class="w-full max-w-xl mv-card p-6 space-y-5">
    <div class="flex items-center justify-between">
      <a href="/" class="inline-flex items-center gap-2 font-extrabold text-lg text-navy-900 dark:text-white">
        <ShieldCheck class="w-5 h-5 text-medical-600" /> MEDVERIFY Registration
      </a>
      <a href="/login" class="text-xs text-medical-600 hover:underline">Back to Sign In</a>
    </div>

    <div class="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-navy-800">
      <button
        type="button"
        on:click={() => (mode = 'ORGANISATION')}
        class="py-2 rounded-md text-xs font-semibold {mode === 'ORGANISATION' ? 'bg-white dark:bg-navy-900 shadow-sm' : 'text-slate-500'}"
      >
        Organisation (Gov Approval)
      </button>
      <button
        type="button"
        on:click={() => (mode = 'CONSUMER')}
        class="py-2 rounded-md text-xs font-semibold {mode === 'CONSUMER' ? 'bg-white dark:bg-navy-900 shadow-sm' : 'text-slate-500'}"
      >
        Consumer (Instant)
      </button>
    </div>

    <ErrorBanner message={error} />
    {#if pendingSuccess}
      <div class="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 text-sm text-emerald-800 dark:text-emerald-200">
        {pendingSuccess}
      </div>
    {/if}

    <form on:submit|preventDefault={submitForm} class="space-y-4">
      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label for="reg-name" class="mv-label">Full Name</label>
          <input id="reg-name" required bind:value={fullName} class="mv-input" />
        </div>
        <div>
          <label for="reg-email" class="mv-label">Email</label>
          <input id="reg-email" type="email" required bind:value={email} class="mv-input" />
        </div>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label for="reg-pass" class="mv-label">Password (min 8 chars)</label>
          <input id="reg-pass" type="password" minlength="8" required bind:value={password} class="mv-input" />
        </div>
        <div>
          <label for="reg-phone" class="mv-label">Phone</label>
          <input id="reg-phone" required bind:value={phone} class="mv-input" />
        </div>
      </div>

      {#if mode === 'ORGANISATION'}
        <div class="grid sm:grid-cols-3 gap-4">
          <div>
            <label for="reg-role" class="mv-label">Organisation Role</label>
            <select id="reg-role" bind:value={role} class="mv-input">
              <option value="MANUFACTURER">Manufacturer</option>
              <option value="DISTRIBUTOR">Distributor</option>
              <option value="PHARMACY">Pharmacy</option>
              <option value="HOSPITAL">Hospital</option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label for="reg-org" class="mv-label">Organisation Legal Name</label>
            <input id="reg-org" required bind:value={organisationName} class="mv-input" />
          </div>
        </div>

        <div class="grid sm:grid-cols-2 gap-4">
          <div>
            <label for="reg-code" class="mv-label">Registration Code</label>
            <input id="reg-code" required bind:value={registrationCode} class="mv-input" placeholder="REG-MFG-2026-01" />
          </div>
          <div>
            <label for="reg-lic" class="mv-label">Licence Number</label>
            <input id="reg-lic" bind:value={licenceNumber} class="mv-input" placeholder="DL-TN-2026-009" />
          </div>
        </div>

        <div class="grid sm:grid-cols-3 gap-4">
          <div class="sm:col-span-1">
            <label for="reg-city" class="mv-label">City</label>
            <input id="reg-city" required bind:value={city} class="mv-input" />
          </div>
          <div class="sm:col-span-2">
            <label for="reg-addr" class="mv-label">Street Address</label>
            <input id="reg-addr" required bind:value={line1} class="mv-input" />
          </div>
        </div>

        <div>
          <label for="reg-file" class="mv-label">Regulatory Licence Document (PDF / PNG / JPG)</label>
          <label class="flex items-center gap-2 mv-input cursor-pointer">
            <Upload class="w-4 h-4 text-medical-600" />
            <span class="text-xs">{licenceFile ? licenceFile.name : 'Choose licence file...'}</span>
            <input
              id="reg-file"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              class="hidden"
              on:change={(e) => (licenceFile = e.currentTarget.files?.[0] || null)}
            />
          </label>
        </div>
      {/if}

      <button type="submit" disabled={loading} class="mv-btn-primary w-full">
        {loading ? 'Submitting...' : mode === 'CONSUMER' ? 'Create Consumer Account' : 'Submit Organisation Registration'}
      </button>
    </form>
  </div>
</div>
