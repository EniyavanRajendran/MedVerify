<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import DistributorTransferPanel from '$lib/components/DistributorTransferPanel.svelte';
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Approved Hospital Transfers">
  <DistributorTransferPanel roleFilter="HOSPITAL" />
</AppShell>
