<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import GovRegistrationReviewPanel from '$lib/components/GovRegistrationReviewPanel.svelte';
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Manufacturer Approvals">
  <GovRegistrationReviewPanel roleFilter="MANUFACTURER" />
</AppShell>
