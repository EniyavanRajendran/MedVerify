<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let docs = [];
  let docType = 'WHO_GMP_CERTIFICATE';
  let licenceNumber = '';
  let file = null;
  let error = '';
  let loading = true;

  async function load() {
    loading = true;
    try {
      const res = await api.get('/auth/me');
      docs = res.data?.organisation?.licenceDocuments || [];
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function uploadDoc() {
    if (!file) return;
    error = '';
    try {
      const fd = new FormData();
      fd.append('licenceFile', file);
      fd.append('docType', docType);
      fd.append('licenceNumber', licenceNumber);
      const res = await api.upload('/manufacturer/licences', fd);
      docs = res.data;
      pushToast({ title: 'Licence Uploaded', type: 'success' });
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Licence Documents">
  <ErrorBanner message={error} />
  <form on:submit|preventDefault={uploadDoc} class="mv-card p-5 grid sm:grid-cols-4 gap-3 items-end">
    <div>
      <label for="lic-type" class="mv-label">Document Type</label>
      <input id="lic-type" bind:value={docType} class="mv-input text-xs" required />
    </div>
    <div>
      <label for="lic-num" class="mv-label">Licence Number</label>
      <input id="lic-num" bind:value={licenceNumber} class="mv-input text-xs" required />
    </div>
    <div>
      <label for="lic-f" class="mv-label">Document File</label>
      <input id="lic-f" type="file" accept=".pdf,.png,.jpg" class="mv-input text-xs py-1.5" on:change={(e) => (file = e.currentTarget.files?.[0])} />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Upload Licence</button>
  </form>

  <DataTable
    {loading}
    columns={[
      { key: 'docType', label: 'Document Type' },
      { key: 'licenceNumber', label: 'Licence No.' },
      { key: 'fileName', label: 'File' },
      { key: 'sha256Hash', label: 'SHA-256 Digest' }
    ]}
    rows={docs}
  />
</AppShell>
