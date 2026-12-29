<script>
  import { onMount } from 'svelte';
  import { Inbox, Warehouse, Truck, Scale, Award } from 'lucide-svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import KpiCard from '$lib/components/KpiCard.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let dashboard = null;
  let error = '';

  onMount(async () => {
    try {
      const res = await api.get('/distributor/dashboard');
      dashboard = res.data;
    } catch (e) {
      error = e.message;
    }
  });
</script>

<AppShell portalRole="DISTRIBUTOR" pageTitle="Distributor Dashboard">
  <ErrorBanner message={error} />
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
    <KpiCard label="Incoming Shipments" value={dashboard?.kpis?.incomingCount ?? 0} tone="navy">
      <Inbox slot="icon" class="w-5 h-5 text-navy-600" />
    </KpiCard>
    <KpiCard label="Units On Hand" value={dashboard?.kpis?.totalUnits ?? 0} tone="teal">
      <Warehouse slot="icon" class="w-5 h-5 text-tealaccent-600" />
    </KpiCard>
    <KpiCard label="Outgoing Transfers" value={dashboard?.kpis?.outgoingCount ?? 0} tone="green">
      <Truck slot="icon" class="w-5 h-5 text-emerald-600" />
    </KpiCard>
    <KpiCard label="Open SLA Violations" value={dashboard?.kpis?.violationsCount ?? 0} tone="red">
      <Scale slot="icon" class="w-5 h-5 text-red-600" />
    </KpiCard>
    <KpiCard label="Reputation Score" value={`${dashboard?.kpis?.reputationScore ?? 100}/100`} tone="amber">
      <Award slot="icon" class="w-5 h-5 text-amber-600" />
    </KpiCard>
  </div>

  <div class="grid sm:grid-cols-4 gap-3">
    <a href="/distributor/shipments" class="mv-btn-primary text-xs">Verify &amp; Receive Shipments</a>
    <a href="/distributor/transfers" class="mv-btn-accent text-xs">Transfer to Pharmacy / Hospital</a>
    <a href="/distributor/cold-chain" class="mv-btn-secondary text-xs">Cold-Chain &amp; Simulator</a>
    <a href="/distributor/cusum" class="mv-btn-secondary text-xs">CUSUM / EWMA Analytics</a>
  </div>
</AppShell>
