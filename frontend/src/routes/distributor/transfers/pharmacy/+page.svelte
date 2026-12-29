<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import DistributorTransferPanel from '$lib/components/DistributorTransferPanel.svelte';
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Approved Pharmacy Transfers">
  <DistributorTransferPanel roleFilter="PHARMACY" />
</AppShell>
