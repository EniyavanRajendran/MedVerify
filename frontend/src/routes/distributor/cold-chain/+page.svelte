<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ColdChainSpcPanel from '$lib/components/ColdChainSpcPanel.svelte';
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Cold-Chain Telemetry & Sensor Simulator">
  <ColdChainSpcPanel view="cold-chain" />
</AppShell>
