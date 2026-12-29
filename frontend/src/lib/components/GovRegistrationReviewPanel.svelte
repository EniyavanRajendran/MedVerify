<script>
  import { onMount } from 'svelte';
  import DataTable from './DataTable.svelte';
  import StatusBadge from './StatusBadge.svelte';
  import Modal from './Modal.svelte';
  import ErrorBanner from './ErrorBanner.svelte';
  import { api } from '../services/api.js';
  import { pushToast } from '../stores/toast.js';

  export let roleFilter = '';

  let requests = [];
  let loading = true;
  let error = '';
  let rejectModalOpen = false;
  let rejectId = '';
  let rejectReason = '';

  async function load() {
    loading = true;
    try {
      const q = roleFilter ? `?role=${roleFilter}` : '';
      const res = await api.get(`/government/registrations${q}`);
      requests = (res.data || []).map((r) => ({
        ...r,
        orgName: r.organisationId?.name || '—',
        regCode: r.organisationId?.registrationCode || '—',
        applicant: r.applicantUserId?.email || '—'
      }));
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function approve(id) {
    error = '';
    try {
      const res = await api.post(`/government/registrations/${id}/approve`, {
        notes: 'Verified by CDSCO Regulatory Authority'
      });
      pushToast({
        title: 'Organisation Approved',
        message: `X.509 Certificate ${res.data.certificate.serialNumber} issued.`,
        type: 'success'
      });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  function openReject(id) {
    rejectId = id;
    rejectReason = 'Incomplete GMP/Drug Licence documentation';
    rejectModalOpen = true;
  }

  async function confirmReject() {
    error = '';
    try {
      await api.post(`/government/registrations/${rejectId}/reject`, { reason: rejectReason });
      rejectModalOpen = false;
      pushToast({ title: 'Registration Rejected', type: 'warning' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<ErrorBanner message={error} />

<DataTable
  {loading}
  columns={[
    { key: 'orgName', label: 'Organisation' },
    { key: 'regCode', label: 'Reg Code' },
    { key: 'requestedRole', label: 'Role' },
    { key: 'applicant', label: 'Applicant Email' },
    { key: 'status', label: 'Status' }
  ]}
  rows={requests}
>
  <svelte:fragment slot="cell" let:row let:col>
    {#if col.key === 'status'}
      <StatusBadge status={row.status} />
    {:else}
      {row[col.key] ?? '—'}
    {/if}
  </svelte:fragment>
  <svelte:fragment slot="actions" let:row>
    {#if row.status === 'PENDING'}
      <div class="flex items-center justify-end gap-2">
        <button on:click={() => approve(row._id)} class="mv-btn-primary text-[11px] py-1 px-2.5">
          Approve &amp; Issue X.509
        </button>
        <button on:click={() => openReject(row._id)} class="mv-btn-danger text-[11px] py-1 px-2.5">
          Reject
        </button>
      </div>
    {/if}
  </svelte:fragment>
</DataTable>

<Modal
  bind:open={rejectModalOpen}
  title="Reject Organisation Registration"
  confirmLabel="Confirm Rejection"
  danger={true}
  onConfirm={confirmReject}
>
  <label for="rej-rsn" class="mv-label">Rejection Reason</label>
  <textarea id="rej-rsn" rows="3" bind:value={rejectReason} class="mv-input text-xs"></textarea>
</Modal>
