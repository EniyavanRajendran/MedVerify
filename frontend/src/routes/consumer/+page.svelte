<script>
  import { onMount } from 'svelte';
  import { ScanLine, BadgeCheck, Camera, BellRing } from 'lucide-svelte';
  import AppShell from '$lib/components/AppShell.svelte';
  import KpiCard from '$lib/components/KpiCard.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let history = null;
  let error = '';

  onMount(async () => {
    try {
      const res = await api.get('/consumer/history');
      history = res.data;
    } catch (e) {
      error = e.message;
    }
  });
</script>

<AppShell portalRole="CONSUMER" pageTitle="Consumer Medicine Protection Dashboard">
  <ErrorBanner message={error} />
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <KpiCard label="My Scans" value={history?.scans?.length ?? 0} tone="navy">
      <ScanLine slot="icon" class="w-5 h-5 text-navy-600" />
    </KpiCard>
    <KpiCard label="Claimed Packs" value={history?.claimedUnits?.length ?? 0} tone="green">
      <BadgeCheck slot="icon" class="w-5 h-5 text-emerald-600" />
    </KpiCard>
    <KpiCard label="AI Inspections" value={history?.aiScans?.length ?? 0} tone="teal">
      <Camera slot="icon" class="w-5 h-5 text-tealaccent-600" />
    </KpiCard>
    <KpiCard label="Active Advisories" value={history?.advisories?.length ?? 0} tone="amber">
      <BellRing slot="icon" class="w-5 h-5 text-amber-600" />
    </KpiCard>
  </div>

  <div class="grid sm:grid-cols-4 gap-3">
    <a href="/verify" class="mv-btn-primary text-xs">Public QR Verification</a>
    <a href="/consumer/nfc" class="mv-btn-secondary text-xs">Ed25519 NFC Check</a>
    <a href="/consumer/claim" class="mv-btn-accent text-xs">Claim Ownership</a>
    <a href="/consumer/ai-scanner" class="mv-btn-secondary text-xs">AI Packaging Scanner</a>
  </div>
</AppShell>
