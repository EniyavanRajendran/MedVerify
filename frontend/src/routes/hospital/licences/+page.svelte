<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import { api } from '$lib/services/api.js';

  let docs = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/auth/me');
      docs = res.data?.organisation?.licenceDocuments || [];
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Hospital Licence Management">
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
