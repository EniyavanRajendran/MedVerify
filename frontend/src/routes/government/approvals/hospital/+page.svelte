<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import GovRegistrationReviewPanel from '$lib/components/GovRegistrationReviewPanel.svelte';
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Hospital Approvals">
  <GovRegistrationReviewPanel roleFilter="HOSPITAL" />
</AppShell>
