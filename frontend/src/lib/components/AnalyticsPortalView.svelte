<script>
  import { onMount } from 'svelte';
  import { Download, FileText } from 'lucide-svelte';
  import { api } from '../services/api.js';
  import KpiCard from './KpiCard.svelte';
  import ChartPanel from './ChartPanel.svelte';
  import DataTable from './DataTable.svelte';
  import ErrorBanner from './ErrorBanner.svelte';
  import { exportRowsToCsv, exportTableToPdf } from '../utils/export.js';

  export let role = 'MANUFACTURER';

  let days = 30;
  let loading = true;
  let error = '';
  let data = null;

  async function load() {
    loading = true;
    error = '';
    try {
      const res = await api.get(`/analytics/${role}?days=${days}`);
      data = res.data;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }

  onMount(load);

  $: unitLabels = (data?.unitStatusCounts || []).map((x) => x._id);
  $: unitValues = (data?.unitStatusCounts || []).map((x) => x.count);
  $: verdictLabels = (data?.verdictCounts || []).map((x) => x._id);
  $: verdictValues = (data?.verdictCounts || []).map((x) => x.count);
  $: dailyLabels = (data?.dailyScans || []).map((x) => x._id);
  $: dailyTotals = (data?.dailyScans || []).map((x) => x.total);
  $: dailySuspicious = (data?.dailyScans || []).map((x) => x.suspicious);

  function downloadCsv() {
    const rows = (data?.dailyScans || []).map((d) => [d._id, d.total, d.suspicious]);
    exportRowsToCsv(`medverify-${role.toLowerCase()}-analytics.csv`, ['Date', 'Total Scans', 'Suspicious'], rows);
  }

  function downloadPdf() {
    const rows = (data?.verdictCounts || []).map((v) => [v._id, String(v.count)]);
    exportTableToPdf(`medverify-${role.toLowerCase()}-report.pdf`, `${role} Analytics Summary`, ['Verdict', 'Count'], rows);
  }
</script>

<ErrorBanner message={error} />

<div class="flex flex-wrap items-center justify-between gap-3">
  <div class="flex items-center gap-2">
    <label for="analytics-days" class="text-xs font-semibold text-slate-600 dark:text-slate-300">Time Window:</label>
    <select id="analytics-days" bind:value={days} on:change={load} class="mv-input w-40 py-1.5 text-xs">
      <option value={7}>Last 7 days</option>
      <option value={30}>Last 30 days</option>
      <option value={90}>Last 90 days</option>
    </select>
  </div>

  <div class="flex items-center gap-2">
    <button on:click={downloadCsv} class="mv-btn-secondary text-xs py-2">
      <Download class="w-3.5 h-3.5" /> Export CSV
    </button>
    <button on:click={downloadPdf} class="mv-btn-primary text-xs py-2">
      <FileText class="w-3.5 h-3.5" /> Export PDF
    </button>
  </div>
</div>

<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
  <KpiCard label="Total Tracked Units" value={unitValues.reduce((a, b) => a + b, 0)} tone="navy" />
  <KpiCard label="Verification Scans" value={verdictValues.reduce((a, b) => a + b, 0)} tone="teal" />
  <KpiCard label="ZKP Proofs Logged" value={(data?.zkpSummary || []).reduce((a, b) => a + b.count, 0)} tone="green" />
  <KpiCard label="AI Packaging Scans" value={(data?.aiSummary || []).reduce((a, b) => a + b.count, 0)} tone="amber" />
</div>

<div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
  <ChartPanel
    type="bar"
    title="Unit Lifecycle Distribution"
    labels={unitLabels}
    datasets={[{ label: 'Units', data: unitValues, backgroundColor: '#0b6bcb' }]}
  />
  <ChartPanel
    type="line"
    title="Daily Scans vs Suspicious Events"
    labels={dailyLabels}
    datasets={[
      { label: 'Total Scans', data: dailyTotals, borderColor: '#0d9488', tension: 0.3 },
      { label: 'Suspicious', data: dailySuspicious, borderColor: '#dc2626', tension: 0.3 }
    ]}
  />
  <ChartPanel
    type="doughnut"
    title="Verification Verdicts"
    labels={verdictLabels}
    datasets={[
      {
        label: 'Verdicts',
        data: verdictValues,
        backgroundColor: ['#10b981', '#0b6bcb', '#f59e0b', '#ef4444', '#6366f1', '#14b8a6']
      }
    ]}
  />
</div>

<DataTable
  {loading}
  columns={[
    { key: '_id', label: 'Verdict Category' },
    { key: 'count', label: 'Observed Events' }
  ]}
  rows={data?.verdictCounts || []}
  searchPlaceholder="Filter verdict breakdown..."
/>
