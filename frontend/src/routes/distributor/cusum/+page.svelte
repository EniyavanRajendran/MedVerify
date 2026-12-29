<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ColdChainSpcPanel from '$lib/components/ColdChainSpcPanel.svelte';
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="CUSUM Statistical Drift Dashboard">
  <ColdChainSpcPanel view="cusum" />
</AppShell>
