<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import AnalyticsPortalView from '$lib/components/AnalyticsPortalView.svelte';
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Hospital Analytics">
  <AnalyticsPortalView role="HOSPITAL" />
</AppShell>
