<script>
  import { onMount } from 'svelte';
  import { Factory, Boxes, PackageCheck, Truck, AlertTriangle } from 'lucide-svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import KpiCard from '$lib/components/KpiCard.svelte';
  import DataTable from '$lib/components/DataTable.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let loading = true;
  let error = '';
  let dashboard = null;

  onMount(async () => {
    try {
      const res = await api.get('/manufacturer/dashboard');
      dashboard = res.data;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  });
</script>

<AppShell portalRole="MANUFACTURER" pageTitle="Manufacturer Dashboard">
  <ErrorBanner message={error} />

  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
    <KpiCard label="Medicines" value={dashboard?.kpis?.medicinesCount ?? 0} tone="navy">
      <Factory slot="icon" class="w-5 h-5 text-navy-600" />
    </KpiCard>
    <KpiCard label="Batches" value={dashboard?.kpis?.batchesCount ?? 0} tone="teal">
      <Boxes slot="icon" class="w-5 h-5 text-tealaccent-600" />
    </KpiCard>
    <KpiCard label="Tokenized Units" value={dashboard?.kpis?.unitsCount ?? 0} tone="green">
      <PackageCheck slot="icon" class="w-5 h-5 text-emerald-600" />
    </KpiCard>
    <KpiCard label="Shipments" value={dashboard?.kpis?.shipmentsCount ?? 0} tone="navy">
      <Truck slot="icon" class="w-5 h-5 text-medical-600" />
    </KpiCard>
    <KpiCard label="Active Recalls" value={dashboard?.kpis?.activeRecalls ?? 0} tone="red">
      <AlertTriangle slot="icon" class="w-5 h-5 text-red-600" />
    </KpiCard>
  </div>

  <div class="grid sm:grid-cols-4 gap-3">
    <a href="/manufacturer/medicines" class="mv-btn-secondary text-xs">Manage Medicine Catalogue</a>
    <a href="/manufacturer/batches/create" class="mv-btn-primary text-xs">Create New Batch</a>
    <a href="/manufacturer/units" class="mv-btn-accent text-xs">Register Individual Units</a>
    <a href="/manufacturer/zkp" class="mv-btn-secondary text-xs">Generate ZKP Compliance</a>
  </div>

  <DataTable
    {loading}
    columns={[
      { key: 'batchNumber', label: 'Batch Number' },
      { key: 'medicineName', label: 'Medicine' },
      { key: 'plannedQuantity', label: 'Planned Qty' },
      { key: 'registeredUnitsCount', label: 'Units Registered' },
      { key: 'complianceStatus', label: 'Compliance' }
    ]}
    rows={(dashboard?.recentBatches || []).map((b) => ({
      ...b,
      medicineName: b.medicineId?.name || '—'
    }))}
    searchPlaceholder="Filter recent batches..."
  >
    <svelte:fragment slot="cell" let:row let:col>
      {#if col.key === 'complianceStatus'}
        <StatusBadge status={row.complianceStatus} />
      {:else}
        {row[col.key] ?? '—'}
      {/if}
    </svelte:fragment>
  </DataTable>
</AppShell>
