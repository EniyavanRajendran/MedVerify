<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import GovStDbscanHotspotPanel from '$lib/components/GovStDbscanHotspotPanel.svelte';
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="ST-DBSCAN Outbreak & Counterfeit Cluster Monitoring">
  <GovStDbscanHotspotPanel mode="outbreaks" />
</AppShell>
