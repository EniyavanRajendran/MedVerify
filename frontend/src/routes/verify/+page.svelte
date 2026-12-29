<script>
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import { ShieldCheck, QrCode, Nfc, KeyRound, Camera, Flag } from 'lucide-svelte';
  import { api } from '$lib/services/api.js';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import QrCameraVerifier from '$lib/components/QrCameraVerifier.svelte';

  let unitUuid = '';
  let city = 'Erode';
  let stateName = 'Tamil Nadu';
  let result = null;
  let error = '';
  let loading = false;

  // NFC Challenge-Response
  let nfcChallenge = null;
  let nfcSignatureHex = '';
  let nfcVerdict = null;

  // Hash-Chain PIN
  let scratchPin = '';
  let pinResult = null;

  // AI Packaging Inspection
  let aiFile = null;
  let aiResult = null;

  // Suspicious report
  let reportNotes = '';
  let reportSuccess = '';

  onMount(() => {
    const qUuid = $page.url.searchParams.get('uuid');
    if (qUuid) {
      unitUuid = qUuid;
      verifyQr();
    }
  });

  async function verifyQr() {
    if (!unitUuid.trim()) return;
    loading = true;
    error = '';
    try {
      const res = await api.post('/public/verify', { unitUuid: unitUuid.trim(), city, state: stateName });
      result = res.data;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }

  async function requestNfcChallenge() {
    error = '';
    nfcVerdict = null;
    try {
      const res = await api.post('/public/nfc/challenge', { unitUuid: unitUuid.trim() });
      nfcChallenge = res.data;
      nfcSignatureHex = '';
    } catch (e) {
      error = e.message;
    }
  }

  async function simulateNfcSign(tamper = false) {
    try {
      const res = await api.post('/public/nfc/simulate-sign', {
        challengeId: nfcChallenge.challengeId,
        tamperSignature: tamper
      });
      nfcSignatureHex = res.data.signatureHex;
    } catch (e) {
      error = e.message;
    }
  }

  async function verifyNfcSignature() {
    try {
      const res = await api.post('/public/nfc/verify', {
        challengeId: nfcChallenge.challengeId,
        signatureHex: nfcSignatureHex
      });
      nfcVerdict = res.data;
    } catch (e) {
      nfcVerdict = { verified: false, verdict: 'AUTHENTICATION_FAILED', message: e.message };
    }
  }

  async function verifyPin() {
    error = '';
    pinResult = null;
    try {
      const res = await api.post('/public/pin/verify', { unitUuid: unitUuid.trim(), scratchPin });
      pinResult = res.data;
    } catch (e) {
      pinResult = { verified: false, message: e.message };
    }
  }

  async function runAiInspection() {
    if (!aiFile) return;
    error = '';
    try {
      const fd = new FormData();
      fd.append('image', aiFile);
      if (unitUuid) fd.append('unitUuid', unitUuid.trim());
      const res = await api.upload('/public/ai-scan', fd);
      aiResult = res.data;
    } catch (e) {
      error = e.message;
    }
  }

  async function submitSuspiciousReport() {
    try {
      await api.post('/public/report-suspicious', {
        unitUuid: unitUuid.trim(),
        notes: reportNotes,
        city,
        state: stateName
      });
      reportSuccess = 'Suspicious pack report logged and routed to Government Authority.';
      reportNotes = '';
    } catch (e) {
      error = e.message;
    }
  }
</script>

<div class="min-h-screen bg-[#f4f7fb] dark:bg-navy-950 text-slate-900 dark:text-slate-100">
  <header class="bg-navy-900 text-white px-6 py-4 flex items-center justify-between">
    <a href="/" class="flex items-center gap-2 font-extrabold text-lg">
      <ShieldCheck class="w-5 h-5 text-tealaccent-400" /> MEDVERIFY Public Verification
    </a>
    <div class="flex items-center gap-3 text-xs">
      <a href="/login" class="hover:text-tealaccent-300">Portal Sign In</a>
      <a href="/consumer" class="mv-btn-accent py-1.5 px-3 text-xs">Consumer Portal</a>
    </div>
  </header>

  <main class="max-w-5xl mx-auto px-4 py-8 space-y-6">
    <div class="mv-card p-6 space-y-4">
      <div class="flex items-center gap-2">
        <QrCode class="w-5 h-5 text-medical-600" />
        <h1 class="text-lg font-bold">Public QR &amp; Blockchain Unit Verification (No Login Required)</h1>
      </div>

      <ErrorBanner message={error} />

      <form on:submit|preventDefault={verifyQr} class="grid sm:grid-cols-4 gap-3">
        <div class="sm:col-span-2">
          <label for="pub-uuid" class="mv-label">Medicine Unit UUID</label>
          <input id="pub-uuid" bind:value={unitUuid} required class="mv-input font-mono text-xs" placeholder="Enter or scan unit UUID..." />
        </div>
        <div>
          <label for="pub-city" class="mv-label">Scan City</label>
          <input id="pub-city" bind:value={city} class="mv-input text-xs" />
        </div>
        <div class="flex items-end">
          <button type="submit" disabled={loading} class="mv-btn-primary w-full">
            {loading ? 'Verifying...' : 'Verify Unit'}
          </button>
        </div>
      </form>

      <div class="pt-1">
        <QrCameraVerifier
          readerId="public-qr-reader"
          buttonLabel="Open Camera to Verify Directly"
          onScan={(uuid) => {
            unitUuid = uuid;
            verifyQr();
          }}
        />
      </div>

      {#if result}
        <div class="rounded-xl border border-slate-200 dark:border-navy-700 p-5 bg-slate-50 dark:bg-navy-950 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="text-xs uppercase tracking-wider text-slate-500">Verification Verdict</p>
              <div class="mt-1 flex items-center gap-2">
                <StatusBadge status={result.verdict} />
                <span class="text-sm font-semibold">{result.reason}</span>
              </div>
            </div>
            {#if result.unit?.fabricTxId}
              <span class="font-mono text-[11px] bg-white dark:bg-navy-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-navy-700">
                Tx: {result.unit.fabricTxId}
              </span>
            {/if}
          </div>

          {#if result.nearbyAdvisories?.length > 0}
            <div class="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3 text-xs text-red-800 dark:text-red-200">
              <strong>Geo-Fenced Advisory Active:</strong> {result.nearbyAdvisories[0].title} — {result.nearbyAdvisories[0].message}
            </div>
          {/if}

          {#if result.unit}
            <div class="grid sm:grid-cols-3 gap-4 text-xs">
              <div class="mv-card p-3.5">
                <p class="text-slate-500">Medicine</p>
                <p class="font-bold mt-0.5">{result.unit.medicine?.name} ({result.unit.medicine?.strength})</p>
                <p class="text-slate-500 mt-1">GTIN: {result.unit.medicine?.gtin}</p>
              </div>
              <div class="mv-card p-3.5">
                <p class="text-slate-500">Batch &amp; Expiry</p>
                <p class="font-bold mt-0.5">{result.unit.batch?.batchNumber}</p>
                <p class="text-slate-500 mt-1">Exp: {new Date(result.unit.expiryDate).toLocaleDateString()}</p>
              </div>
              <div class="mv-card p-3.5">
                <p class="text-slate-500">Manufacturer &amp; Scans</p>
                <p class="font-bold mt-0.5">{result.unit.manufacturer?.name}</p>
                <p class="text-slate-500 mt-1">Total Scans: {result.unit.scanCount}</p>
              </div>
            </div>

            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Custody Timeline</p>
              <div class="space-y-1.5">
                {#each result.unit.ownershipTimeline as ev}
                  <div class="text-xs flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800">
                    <span><strong>{ev.action}</strong> — {ev.actorName} ({ev.actorRole})</span>
                    <span class="text-slate-400">{new Date(ev.timestamp).toLocaleString()}</span>
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        </div>
      {/if}
    </div>

    <!-- Multi-Factor Anti-Counterfeit Verification Tools -->
    <div class="grid lg:grid-cols-3 gap-5">
      <!-- Ed25519 NFC Simulator -->
      <div class="mv-card p-5 space-y-3">
        <div class="flex items-center gap-2">
          <Nfc class="w-4 h-4 text-medical-600" />
          <h2 class="font-bold text-sm">Ed25519 NFC Challenge-Response</h2>
        </div>
        <button type="button" on:click={requestNfcChallenge} disabled={!unitUuid} class="mv-btn-secondary w-full text-xs">
          1. Issue Nonce Challenge
        </button>
        {#if nfcChallenge}
          <p class="text-[11px] font-mono break-all bg-slate-100 dark:bg-navy-950 p-2 rounded">
            Nonce: {nfcChallenge.nonceHex}
          </p>
          <div class="flex gap-2">
            <button type="button" on:click={() => simulateNfcSign(false)} class="mv-btn-accent flex-1 text-xs py-1.5">
              2. Tap Tag (Valid)
            </button>
            <button type="button" on:click={() => simulateNfcSign(true)} class="mv-btn-danger flex-1 text-xs py-1.5">
              Tamper Sig
            </button>
          </div>
          {#if nfcSignatureHex}
            <button type="button" on:click={verifyNfcSignature} class="mv-btn-primary w-full text-xs">
              3. Verify Ed25519 Signature
            </button>
          {/if}
        {/if}
        {#if nfcVerdict}
          <div class="p-2.5 rounded-lg border text-xs flex items-center justify-between">
            <span>NFC Result:</span>
            <StatusBadge status={nfcVerdict.verdict} />
          </div>
        {/if}
      </div>

      <!-- Hash-Chain One-Time PIN -->
      <div class="mv-card p-5 space-y-3">
        <div class="flex items-center gap-2">
          <KeyRound class="w-4 h-4 text-tealaccent-600" />
          <h2 class="font-bold text-sm">One-Time Hash-Chain Scratch PIN</h2>
        </div>
        <input bind:value={scratchPin} placeholder="Enter scratch PIN hex..." class="mv-input font-mono text-xs" />
        <button type="button" on:click={verifyPin} disabled={!unitUuid || !scratchPin} class="mv-btn-primary w-full text-xs">
          Verify &amp; Consume PIN
        </button>
        {#if pinResult}
          <div class="p-2.5 rounded-lg border text-xs {pinResult.verified ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}">
            {pinResult.message}
          </div>
        {/if}
      </div>

      <!-- PatchCore AI Packaging Scanner -->
      <div class="mv-card p-5 space-y-3">
        <div class="flex items-center gap-2">
          <Camera class="w-4 h-4 text-amber-600" />
          <h2 class="font-bold text-sm">PatchCore AI Packaging Inspection</h2>
        </div>
        <input
          type="file"
          accept=".png,.jpg,.jpeg,.webp"
          class="mv-input text-xs py-1.5"
          on:change={(e) => (aiFile = e.currentTarget.files?.[0] || null)}
        />
        <button type="button" on:click={runAiInspection} disabled={!aiFile} class="mv-btn-accent w-full text-xs">
          Run ONNX Visual Inspection
        </button>
        {#if aiResult}
          <div class="space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span>Score: <strong>{aiResult.anomalyScore}</strong> (thr {aiResult.threshold})</span>
              <StatusBadge status={aiResult.classification} />
            </div>
            {#if aiResult.heatmapDataUrl}
              <img src={aiResult.heatmapDataUrl} alt="PatchCore anomaly heatmap" class="rounded-lg border w-full max-h-48 object-contain" />
            {/if}
            <p class="text-[11px] text-slate-500 italic">{aiResult.advisoryDisclaimer}</p>
          </div>
        {/if}
      </div>
    </div>

    <!-- Suspicious Pack Report -->
    <div class="mv-card p-5 space-y-3">
      <div class="flex items-center gap-2">
        <Flag class="w-4 h-4 text-red-600" />
        <h2 class="font-bold text-sm">Report Suspicious Packaging or Tampering</h2>
      </div>
      {#if reportSuccess}
        <p class="text-xs text-emerald-700 font-semibold">{reportSuccess}</p>
      {/if}
      <div class="flex flex-col sm:flex-row gap-3">
        <input bind:value={reportNotes} placeholder="Describe broken seal, blurred micro-print, or wrong colour..." class="mv-input text-xs flex-1" />
        <button type="button" on:click={submitSuspiciousReport} disabled={!reportNotes} class="mv-btn-danger text-xs">
          Submit Regulatory Report
        </button>
      </div>
    </div>
  </main>
</div>
