<script>
  import { onMount } from 'svelte';
  import { ShieldCheck, Key } from 'lucide-svelte';
  import { api } from '../services/api.js';
  import { pushToast } from '../stores/toast.js';
  import StatusBadge from './StatusBadge.svelte';
  import ErrorBanner from './ErrorBanner.svelte';

  let profile = null;
  let sessions = [];
  let mfaSetup = null;
  let totpCode = '';
  let error = '';

  async function load() {
    try {
      const [meRes, sessRes] = await Promise.all([api.get('/auth/me'), api.get('/auth/sessions')]);
      profile = meRes.data;
      sessions = sessRes.data || [];
    } catch (e) {
      error = e.message;
    }
  }

  onMount(load);

  async function revokeSession(index) {
    try {
      await api.del(`/auth/sessions/${index}`);
      pushToast({ title: 'Session Revoked', type: 'info' });
      await load();
    } catch (e) {
      error = e.message;
    }
  }

  async function startMfaSetup() {
    error = '';
    try {
      const res = await api.post('/auth/mfa/setup', {});
      mfaSetup = res.data;
    } catch (e) {
      error = e.message;
    }
  }

  async function confirmMfa() {
    error = '';
    try {
      await api.post('/auth/mfa/verify', { totpCode });
      pushToast({ title: 'MFA Enabled', message: 'TOTP MFA is now active.', type: 'success' });
      mfaSetup = null;
      totpCode = '';
      await load();
    } catch (e) {
      error = e.message;
    }
  }
</script>

<ErrorBanner message={error} />

{#if profile}
  <div class="grid lg:grid-cols-2 gap-6">
    <div class="mv-card p-6 space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="font-bold text-base">Account &amp; Organisation Details</h2>
        <StatusBadge status={profile.organisation?.approvalStatus || profile.user.approvalStatus} />
      </div>
      <dl class="grid grid-cols-2 gap-3 text-xs">
        <div><dt class="text-slate-500">Full Name</dt><dd class="font-semibold">{profile.user.fullName}</dd></div>
        <div><dt class="text-slate-500">Email</dt><dd class="font-semibold">{profile.user.email}</dd></div>
        <div><dt class="text-slate-500">Role</dt><dd class="font-semibold">{profile.user.role}</dd></div>
        {#if profile.organisation}
          <div><dt class="text-slate-500">Organisation</dt><dd class="font-semibold">{profile.organisation.name}</dd></div>
          <div><dt class="text-slate-500">Registration Code</dt><dd class="font-mono">{profile.organisation.registrationCode}</dd></div>
          <div><dt class="text-slate-500">Reputation Score</dt><dd class="font-bold">{profile.organisation.reputationScore} / 100</dd></div>
        {/if}
      </dl>

      {#if profile.registrationRequest?.rejectionReason}
        <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <strong>Rejection Reason:</strong> {profile.registrationRequest.rejectionReason}
        </div>
      {/if}
    </div>

    <div class="mv-card p-6 space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <Key class="w-4 h-4 text-medical-600" />
          <h2 class="font-bold text-base">TOTP Multi-Factor Authentication</h2>
        </div>
        <StatusBadge status={profile.user.mfaEnabled ? 'ACTIVE' : 'PENDING'} />
      </div>

      {#if profile.user.mfaEnabled}
        <p class="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <ShieldCheck class="w-4 h-4" /> TOTP MFA is active on this account.
        </p>
      {:else if !mfaSetup}
        <p class="text-xs text-slate-500">Protect portal actions with an authenticator app (TOTP RFC 6238).</p>
        <button on:click={startMfaSetup} class="mv-btn-primary text-xs">Enable TOTP MFA</button>
      {:else}
        <div class="space-y-3 text-xs">
          <img src={mfaSetup.qrDataUrl} alt="MFA QR Code" class="w-40 h-40 border rounded-lg bg-white p-1" />
          <p class="font-mono text-[11px] break-all">Secret: {mfaSetup.secret}</p>
          <div class="flex gap-2">
            <input bind:value={totpCode} placeholder="6-digit code" class="mv-input font-mono w-36" />
            <button on:click={confirmMfa} class="mv-btn-accent text-xs">Verify &amp; Activate</button>
          </div>
        </div>
      {/if}
    </div>
  </div>

  <div class="mv-card p-6 space-y-3">
    <h2 class="font-bold text-sm">Active Refresh Sessions ({sessions.length})</h2>
    <div class="space-y-2 text-xs">
      {#each sessions as s}
        <div class="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-navy-800">
          <div class="min-w-0">
            <p class="font-semibold truncate">{s.userAgent}</p>
            <p class="text-slate-500">IP: {s.ipAddress} • Expires: {new Date(s.expiresAt).toLocaleDateString()}</p>
          </div>
          <button on:click={() => revokeSession(s.index)} class="mv-btn-danger text-[11px] py-1 px-2.5 shrink-0">
            Revoke
          </button>
        </div>
      {/each}
    </div>
  </div>
{/if}
