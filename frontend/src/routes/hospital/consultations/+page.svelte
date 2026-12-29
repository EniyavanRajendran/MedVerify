<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import HospitalClinicalRecordPanel from '$lib/components/HospitalClinicalRecordPanel.svelte';
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Encrypted Consultations">
  <HospitalClinicalRecordPanel recordType="CONSULTATION" />
</AppShell>
