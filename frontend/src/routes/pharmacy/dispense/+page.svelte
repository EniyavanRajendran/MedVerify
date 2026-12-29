<script>
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import AppShell from '$lib/components/AppShell.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import QrCameraVerifier from '$lib/components/QrCameraVerifier.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let unitUuid = '';
  let prescriptionNumber = '';
  let patientPseudonymousId = '';
  let preCheck = null;
  let dispensed = null;
  let error = '';

  onMount(() => {
    const u = $page.url.searchParams.get('uuid');
    if (u) unitUuid = u;
  });

  async function runVerification() {
    error = '';
    dispensed = null;
    try {
      const res = await api.post('/pharmacy/dispense/verify', { unitUuid, prescriptionNumber });
      preCheck = res.data;
    } catch (e) {
      error = e.message;
    }
  }

  async function executeDispense() {
    error = '';
    try {
      const res = await api.post('/pharmacy/dispense', {
        unitUuid,
        prescriptionNumber,
        patientPseudonymousId
      });
      dispensed = res.data;
      pushToast({ title: 'Dispensed & Locked SOLD', message: `Unit ${unitUuid} marked SOLD on Fabric.`, type: 'success' });
      await runVerification();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="PHARMACY" pageTitle="10-Step Medicine Dispensing & Reuse Prevention">
  <ErrorBanner message={error} />

  <div class="mv-card p-6 space-y-4">
    <QrCameraVerifier
      readerId="pharmacy-dispense-qr"
      buttonLabel="Open Camera to Scan & Verify"
      onScan={(uuid) => {
        unitUuid = uuid;
        runVerification();
      }}
    />

    <div class="grid sm:grid-cols-3 gap-4">
      <div>
        <label for="ph-uuid" class="mv-label">Medicine Unit UUID</label>
        <input id="ph-uuid" bind:value={unitUuid} class="mv-input font-mono text-xs" placeholder="Unit UUID..." />
      </div>
      <div>
        <label for="ph-rx" class="mv-label">HL7 FHIR Prescription # (if Rx)</label>
        <input id="ph-rx" bind:value={prescriptionNumber} class="mv-input font-mono text-xs" placeholder="RX-..." />
      </div>
      <div>
        <label for="ph-pid" class="mv-label">Patient Pseudonymous ID (optional)</label>
        <input id="ph-pid" bind:value={patientPseudonymousId} class="mv-input font-mono text-xs" placeholder="PID-..." />
      </div>
    </div>

    <div class="flex flex-wrap gap-3">
      <button on:click={runVerification} disabled={!unitUuid} class="mv-btn-secondary text-xs">
        Steps 1–7: Run Pre-Dispense Verification
      </button>
      <button on:click={executeDispense} disabled={!preCheck?.eligible} class="mv-btn-primary text-xs">
        Steps 8–10: Dispense &amp; Permanently Mark SOLD
      </button>
    </div>

    {#if preCheck}
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <span class="font-bold">Dispense Gate Verdict</span>
          <StatusBadge status={preCheck.eligible ? 'GENUINE' : 'FAILED'} />
        </div>
        <div class="grid sm:grid-cols-4 gap-2">
          {#each Object.entries(preCheck.checks || {}) as [k, v]}
            <div class="p-2 rounded bg-white dark:bg-navy-900 border flex items-center justify-between">
              <span>{k}</span>
              <StatusBadge status={v ? 'SUCCESS' : 'FAILED'} />
            </div>
          {/each}
        </div>
      </div>
    {/if}

    {#if dispensed}
      <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1">
        <p class="font-bold">Dispense Recorded: {dispensed.dispense.dispenseNumber}</p>
        <p class="font-mono">Fabric Tx: {dispensed.dispense.fabricTxId} | Unit Status: {dispensed.unit.status}</p>
      </div>
    {/if}
  </div>
</AppShell>
