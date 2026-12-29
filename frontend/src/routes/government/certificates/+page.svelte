<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let certs = [];
  let loading = true;

  async function load() {
    loading = true;
    const res = await api.get('/government/certificates');
    certs = (res.data || []).map((c) => ({
      ...c,
      orgName: c.organisationId?.name || '—'
    }));
    loading = false;
  }
  onMount(load);

  async function revoke(id) {
    await api.post(`/government/certificates/${id}/revoke`, { reason: 'Regulatory suspension' });
    pushToast({ title: 'Certificate Revoked', type: 'warning' });
    await load();
  }
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="X.509 Certificate Management">
  <DataTable
    {loading}
    columns={[
      { key: 'serialNumber', label: 'Serial' },
      { key: 'orgName', label: 'Organisation' },
      { key: 'role', label: 'Role' },
      { key: 'fingerprintSha256', label: 'SHA-256 Fingerprint' },
      { key: 'status', label: 'Status' }
    ]}
    rows={certs}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else if col.key === 'fingerprintSha256'}
        <span class="font-mono text-[11px]">{row.fingerprintSha256?.slice(0, 22)}...</span>
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
    <svelte:fragment slot="actions" let:row>
      {#if row.status === 'ACTIVE'}
        <button on:click={() => revoke(row._id)} class="mv-btn-danger text-[11px] py-1 px-2.5">Revoke</button>
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
