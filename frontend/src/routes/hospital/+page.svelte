<script>
  import { onMount } from 'svelte';
  import { Users, BedDouble, Lock, FileText, Syringe, Warehouse } from 'lucide-svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import KpiCard from '$lib/components/KpiCard.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let dashboard = null;
  let error = '';

  onMount(async () => {
    try {
      const res = await api.get('/hospital/dashboard');
      dashboard = res.data;
    } catch (e) {
      error = e.message;
    }
  });
</script>

<AppShell portalRole="HOSPITAL" pageTitle="Hospital EHR & Pharmacy Dashboard">
  <ErrorBanner message={error} />
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
    <KpiCard label="Patients" value={dashboard?.kpis?.patientsCount ?? 0} tone="navy">
      <Users slot="icon" class="w-5 h-5 text-navy-600" />
    </KpiCard>
    <KpiCard label="Admitted" value={dashboard?.kpis?.admittedCount ?? 0} tone="amber">
      <BedDouble slot="icon" class="w-5 h-5 text-amber-600" />
    </KpiCard>
    <KpiCard label="Encrypted EHRs" value={dashboard?.kpis?.recordsCount ?? 0} tone="teal">
      <Lock slot="icon" class="w-5 h-5 text-tealaccent-600" />
    </KpiCard>
    <KpiCard label="Prescriptions" value={dashboard?.kpis?.prescriptionsCount ?? 0} tone="navy">
      <FileText slot="icon" class="w-5 h-5 text-medical-600" />
    </KpiCard>
    <KpiCard label="Administered" value={dashboard?.kpis?.administrationsCount ?? 0} tone="green">
      <Syringe slot="icon" class="w-5 h-5 text-emerald-600" />
    </KpiCard>
    <KpiCard label="Hospital Stock" value={dashboard?.kpis?.medicineStockCount ?? 0} tone="teal">
      <Warehouse slot="icon" class="w-5 h-5 text-tealaccent-600" />
    </KpiCard>
  </div>

  <div class="grid sm:grid-cols-4 gap-3">
    <a href="/hospital/patients/register" class="mv-btn-primary text-xs">Register Encrypted Patient</a>
    <a href="/hospital/prescriptions" class="mv-btn-secondary text-xs">Prescriptions (No Stock Deduction)</a>
    <a href="/hospital/administration" class="mv-btn-accent text-xs">Medication Administration</a>
    <a href="/hospital/merkle" class="mv-btn-secondary text-xs">Anchor Merkle Batch on Fabric</a>
  </div>
</AppShell>
