<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ColdChainSpcPanel from '$lib/components/ColdChainSpcPanel.svelte';
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="EWMA Control Dashboard">
  <ColdChainSpcPanel view="ewma" />
</AppShell>
