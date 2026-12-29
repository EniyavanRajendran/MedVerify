<script>
  import { onMount } from 'svelte';
  import ChartPanel from './ChartPanel.svelte';
  import DataTable from './DataTable.svelte';
  import StatusBadge from './StatusBadge.svelte';
  import ErrorBanner from './ErrorBanner.svelte';
  import { api } from '../services/api.js';
  import { pushToast } from '../stores/toast.js';

  export let view = 'cold-chain'; // cold-chain | cusum | ewma | sla | escrow | expiry | recalls

  let compliance = null;
  let shipments = [];
  let shipmentId = '';
  let pattern = 'SUSTAINED_DRIFT';
  let loading = true;
  let error = '';

  async function load() {
    loading = true;
    try {
      const [cRes, sRes] = await Promise.all([
        api.get('/distributor/compliance'),
        api.get('/distributor/shipments/incoming')
      ]);
      compliance = cRes.data;
      shipments = sRes.data || [];
      if (!shipmentId && shipments.length) shipmentId = shipments[0]._id;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);

  async function runSimulator() {
    if (!shipmentId) return;
    error = '';
    try {
      const res = await api.post('/telemetry/cold-chain/simulate', { shipmentId, pattern, count: 10 });
      pushToast({
        title: 'Sensor Simulation Complete',
        message: `Generated ${res.data.generated} readings (${res.data.breaches} sustained breaches).`,
        type: res.data.breaches > 0 ? 'warning' : 'success'
      });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  $: orderedReadings = [...(compliance?.readings || [])].reverse();
  $: labels = orderedReadings.map((r) => new Date(r.recordedAt).toLocaleTimeString());
</script>

<ErrorBanner message={error} />

{#if ['cold-chain', 'cusum', 'ewma'].includes(view)}
  <div class="mv-card p-5 flex flex-wrap items-end gap-3">
    <div class="flex-1 min-w-[200px]">
      <label for="sim-ship" class="mv-label">Monitored Shipment</label>
      <select id="sim-ship" bind:value={shipmentId} class="mv-input text-xs">
        {#each shipments as s}
          <option value={s._id}>{s.shipmentNumber} ({s.carrierName})</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="sim-pat" class="mv-label">Sensor Pattern</label>
      <select id="sim-pat" bind:value={pattern} class="mv-input text-xs">
        <option value="NORMAL">Normal Range</option>
        <option value="BRIEF_SPIKE">Brief Door-Open Spike (Filtered)</option>
        <option value="SUSTAINED_DRIFT">Sustained Drift (CUSUM/EWMA Breach)</option>
      </select>
    </div>
    <button on:click={runSimulator} class="mv-btn-primary text-xs">Run Cold-Chain Sensor Simulator</button>
  </div>
{/if}

{#if view === 'cold-chain'}
  <ChartPanel
    type="line"
    title="Temperature (°C) vs EWMA Control Curve"
    {labels}
    datasets={[
      { label: 'Raw Temp (°C)', data: orderedReadings.map((r) => r.temperatureC), borderColor: '#0b6bcb', tension: 0.25 },
      { label: 'EWMA Temp (°C)', data: orderedReadings.map((r) => r.ewmaTemp), borderColor: '#0d9488', tension: 0.25 }
    ]}
  />
  <DataTable
    {loading}
    columns={[
      { key: 'sensorId', label: 'Sensor' },
      { key: 'temperatureC', label: 'Temp (°C)' },
      { key: 'humidityPct', label: 'Humidity (%)' },
      { key: 'cusumPos', label: 'CUSUM+' },
      { key: 'ewmaTemp', label: 'EWMA' },
      { key: 'spikeFlag', label: 'Spike / Breach' }
    ]}
    rows={(compliance?.readings || []).map((r) => ({
      ...r,
      spikeFlag: r.isSustainedBreach ? 'SUSTAINED_BREACH' : r.isBriefSpike ? 'BRIEF_SPIKE_FILTERED' : 'NORMAL'
    }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'spikeFlag'}
        <StatusBadge status={row.spikeFlag === 'SUSTAINED_BREACH' ? 'CRITICAL' : row.spikeFlag === 'BRIEF_SPIKE_FILTERED' ? 'WARNING' : 'GENUINE'} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
{:else if view === 'cusum'}
  <ChartPanel
    type="line"
    title="Tabular CUSUM Upper (C+) & Lower (C-) Drift Statistics"
    {labels}
    datasets={[
      { label: 'CUSUM+ (Warm Drift)', data: orderedReadings.map((r) => r.cusumPos), borderColor: '#dc2626', tension: 0.2 },
      { label: 'CUSUM- (Cold Drift)', data: orderedReadings.map((r) => r.cusumNeg), borderColor: '#0b6bcb', tension: 0.2 }
    ]}
  />
{:else if view === 'ewma'}
  <ChartPanel
    type="line"
    title="EWMA Temperature & Humidity Smoothing"
    {labels}
    datasets={[
      { label: 'EWMA Temp (°C)', data: orderedReadings.map((r) => r.ewmaTemp), borderColor: '#0d9488', tension: 0.3 },
      { label: 'EWMA Humidity (%)', data: orderedReadings.map((r) => r.ewmaHumidity), borderColor: '#6366f1', tension: 0.3 }
    ]}
  />
{:else if view === 'sla'}
  <DataTable
    {loading}
    columns={[
      { key: 'violationType', label: 'Violation Type' },
      { key: 'severity', label: 'Severity' },
      { key: 'metricValue', label: 'Observed' },
      { key: 'thresholdValue', label: 'Limit' },
      { key: 'slashAmount', label: 'Penalty' },
      { key: 'details', label: 'Details' }
    ]}
    rows={compliance?.violations || []}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'severity'}
        <StatusBadge status={row.severity} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
{:else if view === 'escrow'}
  <DataTable
    {loading}
    columns={[
      { key: 'shipmentNo', label: 'Shipment #' },
      { key: 'lockedAmount', label: 'Locked' },
      { key: 'releasedAmount', label: 'Released' },
      { key: 'slashedAmount', label: 'Slashed' },
      { key: 'slaCompliancePct', label: 'SLA %' },
      { key: 'status', label: 'Escrow State' }
    ]}
    rows={(compliance?.escrows || []).map((e) => ({ ...e, shipmentNo: e.shipmentId?.shipmentNumber || '—' }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'status'}
        <StatusBadge status={row.status} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
{:else if view === 'expiry'}
  <DataTable
    {loading}
    columns={[
      { key: 'med', label: 'Medicine' },
      { key: 'batch', label: 'Batch' },
      { key: 'quantityOnHand', label: 'Qty' },
      { key: 'exp', label: 'Expiry Date' }
    ]}
    rows={(compliance?.expiryAlerts || []).map((a) => ({
      med: a.medicineId?.name || '—',
      batch: a.batchId?.batchNumber || '—',
      quantityOnHand: a.quantityOnHand,
      exp: new Date(a.expiryDate).toLocaleDateString()
    }))}
  />
{:else if view === 'recalls'}
  <DataTable
    {loading}
    columns={[
      { key: 'recallNumber', label: 'Recall #' },
      { key: 'med', label: 'Medicine' },
      { key: 'batch', label: 'Batch' },
      { key: 'severity', label: 'Severity' },
      { key: 'reason', label: 'Reason' }
    ]}
    rows={(compliance?.recalls || []).map((r) => ({
      ...r,
      med: r.medicineId?.name || '—',
      batch: r.batchId?.batchNumber || '—'
    }))}
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'severity'}
        <StatusBadge status={row.severity} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
{/if}
