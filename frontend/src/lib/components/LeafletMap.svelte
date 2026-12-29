<script>
  import { onMount, onDestroy } from 'svelte';
  import { browser } from '$app/environment';

  export let center = [11.341, 77.7172]; // Erode region
  export let zoom = 7;
  export let clusters = [];
  export let noisePoints = [];
  export let advisories = [];
  export let height = '420px';

  let mapEl;
  let map;
  let layerGroup;

  async function initOrUpdate() {
    if (!browser || !mapEl) return;
    const L = (await import('leaflet')).default;
    if (!map) {
      map = L.map(mapEl).setView(center, zoom);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      layerGroup = L.layerGroup().addTo(map);
    }
    layerGroup.clearLayers();

    for (const c of clusters) {
      const marker = L.circleMarker([c.centroid.lat, c.centroid.lng], {
        radius: Math.min(24, 9 + c.pointCount * 1.5),
        color: '#dc2626',
        fillColor: '#ef4444',
        fillOpacity: 0.45,
        weight: 2
      });
      marker.bindPopup(
        `<strong>Cluster #${c.clusterId}</strong><br/>Suspicious Scans: ${c.pointCount}<br/>Radius: ${c.recommendedRadiusKm} km`
      );
      marker.addTo(layerGroup);

      for (const m of c.members || []) {
        L.circleMarker([m.lat, m.lng], {
          radius: 5,
          color: '#b91c1c',
          fillColor: '#f87171',
          fillOpacity: 0.85
        })
          .bindPopup(`${m.meta?.verdict || 'SUSPICIOUS'} — ${m.meta?.city || ''}`)
          .addTo(layerGroup);
      }
    }

    for (const n of noisePoints) {
      L.circleMarker([n.lat, n.lng], {
        radius: 4,
        color: '#d97706',
        fillColor: '#fbbf24',
        fillOpacity: 0.7
      })
        .bindPopup(`Noise Point — ${n.meta?.city || ''} (${n.meta?.verdict || ''})`)
        .addTo(layerGroup);
    }

    for (const adv of advisories) {
      const [lng, lat] = adv.centerLocation.coordinates;
      L.circle([lat, lng], {
        radius: (adv.radiusKm || 10) * 1000,
        color: '#0d9488',
        fillColor: '#14b8a6',
        fillOpacity: 0.16,
        weight: 2
      })
        .bindPopup(`<strong>${adv.title}</strong><br/>${adv.message}<br/>Radius: ${adv.radiusKm} km`)
        .addTo(layerGroup);
    }
  }

  onMount(initOrUpdate);
  $: if (map && (clusters || noisePoints || advisories)) {
    initOrUpdate();
  }
  onDestroy(() => {
    if (map) {
      map.remove();
      map = null;
    }
  });
</script>

<div class="mv-card overflow-hidden">
  <div bind:this={mapEl} style="height: {height}; width: 100%;"></div>
</div>
