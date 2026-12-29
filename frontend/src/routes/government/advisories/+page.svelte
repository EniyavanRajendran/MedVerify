<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import GovStDbscanHotspotPanel from '$lib/components/GovStDbscanHotspotPanel.svelte';
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Geo-Fenced Advisories">
  <GovStDbscanHotspotPanel mode="advisories" />
</AppShell>
