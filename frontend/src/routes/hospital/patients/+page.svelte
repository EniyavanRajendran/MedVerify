<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let patients = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/hospital/patients');
      patients = (res.data || []).map((p) => ({
        ...p,
        fullName: p.decryptedDemographics?.fullName || '—',
        phone: p.decryptedDemographics?.phone || '—'
      }));
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Patient Management (Tenant Isolated)">
  <div class="flex justify-end">
    <a href="/hospital/patients/register" class="mv-btn-primary text-xs">+ Register New Patient</a>
  </div>
  <DataTable
    {loading}
    columns={[
      { key: 'pseudonymousId', label: 'Pseudonymous ID' },
      { key: 'fullName', label: 'Decrypted Name' },
      { key: 'ageBand', label: 'Age Band' },
      { key: 'bloodGroup', label: 'Blood Group' },
      { key: 'admissionStatus', label: 'Status' }
    ]}
    rows={patients}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'admissionStatus'}
        <StatusBadge status={row.admissionStatus} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      <a href="/hospital/patients/details?id={row._id}" class="mv-btn-secondary text-[11px] py-1 px-2.5">
        View EHR
      </a>
    </svelte:fragment>
  </DataTable>
</AppShell>
