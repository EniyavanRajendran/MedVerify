<script>
  import AppShell from '$lib/components/AppShell.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';
  import { api } from '$lib/services/api.js';

  let unitUuid = '';
  let challenge = null;
  let signatureHex = '';
  let verdict = null;
  let error = '';

  async function issueChallenge() {
    error = '';
    verdict = null;
    try {
      const res = await api.post('/public/nfc/challenge', { unitUuid: unitUuid.trim() });
      challenge = res.data;
      signatureHex = '';
    } catch (e) {
      error = e.message;
    }
  }

  async function tapTag(tamper = false) {
    const res = await api.post('/public/nfc/simulate-sign', {
      challengeId: challenge.challengeId,
      tamperSignature: tamper
    });
    signatureHex = res.data.signatureHex;
  }

  async function verify() {
    try {
      const res = await api.post('/public/nfc/verify', {
        challengeId: challenge.challengeId,
        signatureHex
      });
      verdict = res.data;
    } catch (e) {
      verdict = { verified: false, verdict: 'AUTHENTICATION_FAILED', message: e.message };
    }
  }
</script>

<AppShell portalRole="CONSUMER" pageTitle="Ed25519 NFC Authentication & Simulator">
  <ErrorBanner message={error} />
  <div class="mv-card p-6 max-w-xl space-y-4 text-xs">
    <div>
      <label for="nf-u" class="mv-label">Unit UUID</label>
      <input id="nf-u" bind:value={unitUuid} class="mv-input font-mono" placeholder="Unit UUID..." />
    </div>
    <button on:click={issueChallenge} disabled={!unitUuid} class="mv-btn-primary">1. Issue Nonce Challenge</button>
    {#if challenge}
      <p class="font-mono bg-slate-50 dark:bg-navy-950 p-2 rounded break-all">Tag: {challenge.tagUid} | Nonce: {challenge.nonceHex}</p>
      <div class="flex gap-2">
        <button on:click={() => tapTag(false)} class="mv-btn-accent flex-1">2a. Simulate Valid NFC Tap</button>
        <button on:click={() => tapTag(true)} class="mv-btn-danger flex-1">2b. Simulate Cloned/Bad Tag</button>
      </div>
      {#if signatureHex}
        <button on:click={verify} class="mv-btn-primary w-full">3. Verify Ed25519 Signature</button>
      {/if}
    {/if}
    {#if verdict}
      <div class="p-3 rounded border flex items-center justify-between">
        <span>Ed25519 Verification:</span>
        <StatusBadge status={verdict.verdict} />
      </div>
    {/if}
  </div>
</AppShell>
