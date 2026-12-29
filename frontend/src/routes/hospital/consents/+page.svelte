<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let patients = [];
  let consents = [];
  let patientId = '';
  let granteeOrganisationId = '';
  let purpose = 'Regulatory Pharmacovigilance Review';
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const [pRes, oRes] = await Promise.all([api.get('/hospital/patients'), api.get('/hospital/operations')]);
      patients = pRes.data || [];
      consents = oRes.data?.consents || [];
      if (!patientId && patients.length) patientId = patients[0]._id;
      if (!granteeOrganisationId && consents.length) {
        granteeOrganisationId = consents[0].granteeOrganisationId?._id || '';
      }
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function grantConsent() {
    error = '';
    try {
      await api.post('/hospital/consents', { patientId, granteeOrganisationId, purpose, validDays: 14 });
      pushToast({ title: 'Consent Granted', message: 'Reference anchored on Fabric.', type: 'success' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  async function revokeConsent(id) {
    await api.post(`/hospital/consents/${id}/revoke`, { reason: 'Revoked by patient' });
    pushToast({ title: 'Consent Revoked', type: 'warning' });
    await load();
  }
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Patient Consent Management">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={grantConsent} class="mv-card p-5 grid sm:grid-cols-4 gap-3 items-end">
    <div>
      <label for="co-p" class="mv-label">Patient</label>
      <select id="co-p" bind:value={patientId} class="mv-input text-xs" required>
        {#each patients as p}
          <option value={p._id}>{p.pseudonymousId}</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="co-g" class="mv-label">Grantee Organisation ID</label>
      <input id="co-g" bind:value={granteeOrganisationId} required class="mv-input font-mono text-xs" placeholder="Organisation ObjectId" />
    </div>
    <div>
      <label for="co-pur" class="mv-label">Access Purpose</label>
      <input id="co-pur" bind:value={purpose} required class="mv-input text-xs" />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Grant Consent</button>
  </form>

  <DataTable
    {loading}
    columns={[
      { key: 'pseudonymousId', label: 'Patient ID' },
      { key: 'granteeName', label: 'Grantee' },
      { key: 'purpose', label: 'Purpose' },
      { key: 'status', label: 'Status' }
    ]}
    rows={consents.map((c) => ({ ...c, granteeName: c.granteeOrganisationId?.name || '—' }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      {#if row.status === 'ACTIVE'}
        <button on:click={() => revokeConsent(row._id)} class="mv-btn-danger text-[11px] py-1 px-2">Revoke</button>
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
