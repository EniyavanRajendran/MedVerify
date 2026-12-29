<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';
  import { pushToast } from '$lib/stores/toast.js';

  let pseudonymousId = '';
  let purpose = 'Recall Safety Impact & Pharmacovigilance Audit';
  let lawfulBasis = 'STATUTORY_RECALL_SAFETY_INVESTIGATION';
  let consentId = '';
  let auditResult = null;
  let error = '';

  async function inspectWithPurpose() {
    error = '';
    auditResult = null;
    try {
      const res = await api.post('/government/ehr-audit/inspect', {
        pseudonymousId: pseudonymousId.trim(),
        purpose,
        lawfulBasis,
        consentId: consentId.trim() || undefined
      });
      auditResult = res.data;
      pushToast({ title: 'Audited EHR Access Recorded', message: `Fabric Tx ${res.data.fabricTxId}`, type: 'info' });
    } catch (e) {
      error = e.message;
    }
  }
</script>

<AppShell portalRole="GOVERNMENT" pageTitle="Purpose-Based Patient Record Auditing">
  <div class="mv-card p-4 bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 text-xs">
    <strong>Privacy Governance:</strong> Unrestricted access to hospital EHRs is prohibited. Regulatory inspection requires a documented purpose, valid <code>PatientConsent</code> or statutory recall authority, and commits an immutable audit entry to Fabric <code>patientRecordContract</code>.
  </div>

  <ErrorBanner message={error} />

  <form on:submit|preventDefault={inspectWithPurpose} class="mv-card p-5 grid sm:grid-cols-4 gap-3 items-end">
    <div>
      <label for="ea-pid" class="mv-label">Patient Pseudonymous ID</label>
      <input id="ea-pid" bind:value={pseudonymousId} required class="mv-input font-mono text-xs" placeholder="PID-..." />
    </div>
    <div>
      <label for="ea-lb" class="mv-label">Lawful Basis</label>
      <select id="ea-lb" bind:value={lawfulBasis} class="mv-input text-xs">
        <option value="STATUTORY_RECALL_SAFETY_INVESTIGATION">STATUTORY_RECALL_SAFETY_INVESTIGATION</option>
        <option value="PATIENT_EXPLICIT_CONSENT">PATIENT_EXPLICIT_CONSENT</option>
        <option value="UNAUTHORISED_TEST">UNAUTHORISED_TEST (Verify Denial)</option>
      </select>
    </div>
    <div>
      <label for="ea-pur" class="mv-label">Audit Purpose</label>
      <input id="ea-pur" bind:value={purpose} required class="mv-input text-xs" />
    </div>
    <button type="submit" class="mv-btn-primary text-xs">Execute Audited Inspection</button>
  </form>

  {#if auditResult}
    <div class="mv-card p-5 space-y-3 text-xs">
      <p class="font-bold">Patient {auditResult.pseudonymousId} — Fabric Audit Tx: <span class="font-mono">{auditResult.fabricTxId}</span></p>
      {#each auditResult.records as r}
        <div class="p-3 rounded-lg border bg-slate-50 dark:bg-navy-950">
          <p class="font-bold">{r.recordType} v{r.version} (SHA-256: {r.recordSha256.slice(0, 20)}...)</p>
          <pre class="mt-1 text-[11px] overflow-x-auto">{JSON.stringify(r.clinicalData, null, 2)}</pre>
        </div>
      {/each}
    </div>
  {/if}
</AppShell>
