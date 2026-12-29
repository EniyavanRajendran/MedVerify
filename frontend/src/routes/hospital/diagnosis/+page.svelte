<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import HospitalClinicalRecordPanel from '$lib/components/HospitalClinicalRecordPanel.svelte';
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Encrypted Diagnosis Records">
  <HospitalClinicalRecordPanel recordType="DIAGNOSIS" />
</AppShell>
