<script>
  import { onMount } from 'svelte';
  import { Inbox, Warehouse, Receipt, AlertTriangle, Clock } from 'lucide-svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import KpiCard from '$lib/components/KpiCard.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let dashboard = null;
  let error = '';

  onMount(async () => {
    try {
      const res = await api.get('/pharmacy/dashboard');
      dashboard = res.data;
    } catch (e) {
      error = e.message;
    }
  });
</script>

<AppShell portalRole="PHARMACY" pageTitle="Pharmacy Dashboard">
  <ErrorBanner message={error} />
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
    <KpiCard label="Incoming Shipments" value={dashboard?.kpis?.incomingCount ?? 0} tone="navy">
      <Inbox slot="icon" class="w-5 h-5 text-navy-600" />
    </KpiCard>
    <KpiCard label="Stock Units" value={dashboard?.kpis?.totalUnits ?? 0} tone="teal">
      <Warehouse slot="icon" class="w-5 h-5 text-tealaccent-600" />
    </KpiCard>
    <KpiCard label="Dispensed / Sold" value={dashboard?.kpis?.salesCount ?? 0} tone="green">
      <Receipt slot="icon" class="w-5 h-5 text-emerald-600" />
    </KpiCard>
    <KpiCard label="Active Recalls" value={dashboard?.kpis?.activeRecalls ?? 0} tone="red">
      <AlertTriangle slot="icon" class="w-5 h-5 text-red-600" />
    </KpiCard>
    <KpiCard label="Expiring <= 60d" value={dashboard?.kpis?.expiringCount ?? 0} tone="amber">
      <Clock slot="icon" class="w-5 h-5 text-amber-600" />
    </KpiCard>
  </div>

  <div class="grid sm:grid-cols-4 gap-3">
    <a href="/pharmacy/shipments" class="mv-btn-secondary text-xs">Receive Incoming Stock</a>
    <a href="/pharmacy/dispense" class="mv-btn-primary text-xs">10-Step Dispense Workflow</a>
    <a href="/pharmacy/scanner" class="mv-btn-accent text-xs">Open QR Scanner</a>
    <a href="/pharmacy/sales" class="mv-btn-secondary text-xs">Sales &amp; FHIR History</a>
  </div>
</AppShell>
