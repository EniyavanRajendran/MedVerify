<script>
  import { onMount } from 'svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import ChartPanel from '$lib/components/ChartPanel.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { api } from '$lib/services/api.js';

  let readings = [];
  let loading = true;

  onMount(async () => {
    try {
      const res = await api.get('/government/compliance-explorer');
      readings = res.data?.readings || [];
    } finally {
      loading = false;
    }
  });

  $: ordered = [...readings].reverse();
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="CUSUM / EWMA Cold-Chain Regulatory Monitoring">
  <ChartPanel
    type="line"
    title="Network-Wide Cold-Chain CUSUM+ & EWMA Control Trends"
    labels={ordered.map((r) => new Date(r.recordedAt).toLocaleTimeString())}
    datasets={[
      { label: 'EWMA Temp (°C)', data: ordered.map((r) => r.ewmaTemp), borderColor: '#0b6bcb', tension: 0.3 },
      { label: 'CUSUM+', data: ordered.map((r) => r.cusumPos), borderColor: '#dc2626', tension: 0.3 }
    ]}
  />
  <DataTable
    {loading}
    columns={[
      { key: 'sensorId', label: 'Sensor' },
      { key: 'temperatureC', label: 'Temp (°C)' },
      { key: 'cusumPos', label: 'CUSUM+' },
      { key: 'ewmaTemp', label: 'EWMA' },
      { key: 'breach', label: 'Status' }
    ]}
    rows={readings.map((r) => ({ ...r, breach: r.isSustainedBreach ? 'CRITICAL' : r.isBriefSpike ? 'WARNING' : 'GENUINE' }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'breach'}
        <StatusBadge status={row.breach} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
