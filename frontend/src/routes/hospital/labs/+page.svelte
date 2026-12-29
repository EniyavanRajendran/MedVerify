<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import HospitalClinicalRecordPanel from '$lib/components/HospitalClinicalRecordPanel.svelte';
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Encrypted Laboratory Reports">
  <HospitalClinicalRecordPanel recordType="LAB_REPORT" />
</AppShell>
