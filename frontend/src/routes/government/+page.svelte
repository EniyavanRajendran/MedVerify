<script>
  import { onMount } from 'svelte';
  import { ClipboardList, Building2, AlertTriangle, Radar, Scale, BellRing } from 'lucide-svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import KpiCard from '$lib/components/KpiCard.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let dashboard = null;
  let error = '';

  onMount(async () => {
    try {
      const res = await api.get('/government/dashboard');
      dashboard = res.data;
    } catch (e) {
      error = e.message;
    }
  });
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Government Regulatory Command Dashboard">
  <ErrorBanner message={error} />
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
    <KpiCard label="Pending Approvals" value={dashboard?.kpis?.pendingApprovals ?? 0} tone="amber">
      <ClipboardList slot="icon" class="w-5 h-5 text-amber-600" />
    </KpiCard>
    <KpiCard label="Approved Orgs" value={dashboard?.kpis?.approvedOrgs ?? 0} tone="green">
      <Building2 slot="icon" class="w-5 h-5 text-emerald-600" />
    </KpiCard>
    <KpiCard label="Active Recalls" value={dashboard?.kpis?.activeRecalls ?? 0} tone="red">
      <AlertTriangle slot="icon" class="w-5 h-5 text-red-600" />
    </KpiCard>
    <KpiCard label="Suspicious Scans" value={dashboard?.kpis?.suspiciousScans ?? 0} tone="red">
      <Radar slot="icon" class="w-5 h-5 text-red-600" />
    </KpiCard>
    <KpiCard label="SLA Violations" value={dashboard?.kpis?.slaViolations ?? 0} tone="amber">
      <Scale slot="icon" class="w-5 h-5 text-amber-600" />
    </KpiCard>
    <KpiCard label="Geo-Advisories" value={dashboard?.kpis?.activeAdvisories ?? 0} tone="teal">
      <BellRing slot="icon" class="w-5 h-5 text-tealaccent-600" />
    </KpiCard>
  </div>

  <div class="grid sm:grid-cols-4 gap-3">
    <a href="/government/requests" class="mv-btn-primary text-xs">Review Pending Organisations</a>
    <a href="/government/recalls" class="mv-btn-danger text-xs">Issue Recall &amp; Patient Impact</a>
    <a href="/government/ehr-audit" class="mv-btn-secondary text-xs">Purpose-Based EHR Audit</a>
    <a href="/government/hotspots" class="mv-btn-accent text-xs">ST-DBSCAN Hotspot Map</a>
  </div>
</AppShell>
