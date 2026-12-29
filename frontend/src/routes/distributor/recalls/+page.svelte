<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ColdChainSpcPanel from '$lib/components/ColdChainSpcPanel.svelte';
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Recall Alerts">
  <ColdChainSpcPanel view="recalls" />
</AppShell>
