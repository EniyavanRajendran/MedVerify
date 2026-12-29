<script>
  import { onMount } from 'svelte';
  import LeafletMap from './LeafletMap.svelte';
  import DataTable from './DataTable.svelte';
  import StatusBadge from './StatusBadge.svelte';
  import ErrorBanner from './ErrorBanner.svelte';
  import { api } from '../services/api.js';
  import { pushToast } from '../stores/toast.js';

  export let mode = 'hotspots'; // hotspots | outbreaks | advisories

  let eps1Km = 20;
  let eps2Hours = 72;
  let minPts = 3;
  let result = null;
  let loading = true;
  let error = '';

  let advTitle = 'Counterfeit Cluster Alert — Erode Sector';
  let advType = 'COUNTERFEIT_HOTSPOT';
  let advSeverity = 'CRITICAL';
  let advMessage = 'Multiple duplicate/invalid QR scans detected. Verify via NFC and scratch PIN.';
  let advLat = 11.341;
  let advLng = 77.7172;
  let advRadiusKm = 15;
  let advRegion = 'Erode District, Tamil Nadu';

  async function runClustering() {
    loading = true;
    error = '';
    try {
      const res = await api.post('/telemetry/st-dbscan/run', {
        eps1Km: Number(eps1Km),
        eps2Hours: Number(eps2Hours),
        minPts: Number(minPts)
      });
      result = res.data;
      if (result.clusters?.length > 0) {
        advLat = result.clusters[0].centroid.lat;
        advLng = result.clusters[0].centroid.lng;
        advRadiusKm = result.clusters[0].recommendedRadiusKm;
      }
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(runClustering);

  async function publishAdvisory() {
    error = '';
    try {
      await api.post('/telemetry/advisories', {
        title: advTitle,
        advisoryType: advType,
        severity: advSeverity,
        message: advMessage,
        lng: Number(advLng),
        lat: Number(advLat),
        radiusKm: Number(advRadiusKm),
        clusterPointCount: result?.clusters?.[0]?.pointCount || 3,
        affectedRegionLabel: advRegion
      });
      pushToast({ title: 'Geo-Fenced Advisory Published', type: 'warning' });
      await runClustering();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<ErrorBanner message={error} />

<div class="mv-card p-5 grid sm:grid-cols-4 gap-3 items-end">
  <div>
    <label for="st-e1" class="mv-label">Spatial Epsilon (km)</label>
    <input id="st-e1" type="number" bind:value={eps1Km} class="mv-input text-xs" />
  </div>
  <div>
    <label for="st-e2" class="mv-label">Temporal Epsilon (hours)</label>
    <input id="st-e2" type="number" bind:value={eps2Hours} class="mv-input text-xs" />
  </div>
  <div>
    <label for="st-mp" class="mv-label">Min Cluster Points</label>
    <input id="st-mp" type="number" bind:value={minPts} class="mv-input text-xs" />
  </div>
  <button on:click={runClustering} class="mv-btn-primary text-xs">Execute ST-DBSCAN (Haversine)</button>
</div>

{#if result}
  <div class="grid sm:grid-cols-4 gap-4 text-xs">
    <div class="mv-card p-4"><p class="text-slate-500">Suspicious Points</p><p class="text-xl font-bold">{result.totalPoints}</p></div>
    <div class="mv-card p-4"><p class="text-slate-500">Detected Clusters</p><p class="text-xl font-bold text-red-600">{result.clusterCount}</p></div>
    <div class="mv-card p-4"><p class="text-slate-500">Noise Outliers</p><p class="text-xl font-bold text-amber-600">{result.noiseCount}</p></div>
    <div class="mv-card p-4"><p class="text-slate-500">Active Geo-Advisories</p><p class="text-xl font-bold text-tealaccent-600">{result.activeAdvisories?.length || 0}</p></div>
  </div>

  {#if mode !== 'advisories'}
    <LeafletMap
      clusters={result.clusters || []}
      noisePoints={result.noisePoints || []}
      advisories={result.activeAdvisories || []}
    />
  {/if}
{/if}

{#if mode === 'advisories' || mode === 'hotspots'}
  <form on:submit|preventDefault={publishAdvisory} class="mv-card p-5 space-y-3">
    <h2 class="text-sm font-bold">Issue Geo-Fenced Regulatory Advisory</h2>
    <div class="grid sm:grid-cols-4 gap-3">
      <div class="sm:col-span-2">
        <label for="adv-t" class="mv-label">Advisory Title</label>
        <input id="adv-t" bind:value={advTitle} required class="mv-input text-xs" />
      </div>
      <div>
        <label for="adv-ty" class="mv-label">Type</label>
        <select id="adv-ty" bind:value={advType} class="mv-input text-xs">
          <option value="COUNTERFEIT_HOTSPOT">COUNTERFEIT_HOTSPOT</option>
          <option value="OUTBREAK_CLUSTER">OUTBREAK_CLUSTER</option>
          <option value="RECALL_ZONE">RECALL_ZONE</option>
        </select>
      </div>
      <div>
        <label for="adv-sev" class="mv-label">Severity</label>
        <select id="adv-sev" bind:value={advSeverity} class="mv-input text-xs">
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MODERATE">MODERATE</option>
        </select>
      </div>
      <div>
        <label for="adv-lat" class="mv-label">Center Latitude</label>
        <input id="adv-lat" type="number" step="0.0001" bind:value={advLat} class="mv-input text-xs" />
      </div>
      <div>
        <label for="adv-lng" class="mv-label">Center Longitude</label>
        <input id="adv-lng" type="number" step="0.0001" bind:value={advLng} class="mv-input text-xs" />
      </div>
      <div>
        <label for="adv-rad" class="mv-label">Radius (km)</label>
        <input id="adv-rad" type="number" step="0.5" bind:value={advRadiusKm} class="mv-input text-xs" />
      </div>
      <div>
        <label for="adv-reg" class="mv-label">Region Label</label>
        <input id="adv-reg" bind:value={advRegion} class="mv-input text-xs" />
      </div>
    </div>
    <div>
      <label for="adv-msg" class="mv-label">Advisory Message</label>
      <input id="adv-msg" bind:value={advMessage} required class="mv-input text-xs" />
    </div>
    <button type="submit" class="mv-btn-danger text-xs">Broadcast Geo-Fenced Advisory</button>
  </form>
{/if}

<DataTable
  {loading}
  columns={[
    { key: 'advisoryCode', label: 'Code' },
    { key: 'title', label: 'Advisory' },
    { key: 'advisoryType', label: 'Type' },
    { key: 'severity', label: 'Severity' },
    { key: 'radiusKm', label: 'Radius (km)' },
    { key: 'affectedRegionLabel', label: 'Region' }
  ]}
  rows={result?.activeAdvisories || []}
>
  <svelte:fragment slot="cell" let:row let:col>
    {#if col.key === 'severity'}
      <StatusBadge status={row.severity} />
    {:else}
      {row[col.key] ?? '—'}
    {/if}
  </svelte:fragment>
</DataTable>
