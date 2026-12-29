<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import GovStDbscanHotspotPanel from '$lib/components/GovStDbscanHotspotPanel.svelte';
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Geographic Hotspot Map (Leaflet + GeoJSON 2dsphere)">
  <GovStDbscanHotspotPanel mode="hotspots" />
</AppShell>
