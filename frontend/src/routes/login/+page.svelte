<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { ShieldCheck, Lock } from 'lucide-svelte';
  import { api } from '$lib/services/api.js';
  import { setAuthSession } from '$lib/stores/auth.js';
  import { pushToast } from '$lib/stores/toast.js';
  import ErrorBanner from '$lib/components/ErrorBanner.svelte';

  let email = '';
  let password = '';
  let totpCode = '';
  let mfaRequired = false;
  let resetMode = false;
  let resetToken = '';
  let resetNewPassword = '';
  let resetInfo = '';
  let loading = false;
  let error = '';

  $: preselectedRole = $page.url.searchParams.get('role') || '';

  const roleHome = {
    MANUFACTURER: '/manufacturer',
    DISTRIBUTOR: '/distributor',
    PHARMACY: '/pharmacy',
    HOSPITAL: '/hospital',
    GOVERNMENT: '/government',
    CONSUMER: '/consumer'
  };

  const demoAccounts = [
    { role: 'MANUFACTURER', label: 'MediCraft Pharma', email: 'manufacturer@medicraft.demo' },
    { role: 'DISTRIBUTOR', label: 'SwiftMed Logistics', email: 'distributor@swiftmed.demo' },
    { role: 'PHARMACY', label: 'HealthFirst Pharmacy', email: 'pharmacy@healthfirst.demo' },
    { role: 'HOSPITAL', label: 'CityCare Hospital', email: 'hospital@citycare.demo' },
    { role: 'GOVERNMENT', label: 'CDSCO Authority', email: 'regulator@cdsco.demo' },
    { role: 'CONSUMER', label: 'Demo Consumer', email: 'consumer@medverify.demo' }
  ];

  function fillDemo(acc) {
    email = acc.email;
    password = 'MedVerify@2026!';
  }

  async function requestReset() {
    error = '';
    resetInfo = '';
    try {
      const res = await api.post('/auth/password-reset/request', { email });
      resetInfo = res.resetTokenPreview
        ? `Dev Reset Token: ${res.resetTokenPreview}`
        : res.message;
    } catch (e) {
      error = e.message;
    }
  }

  async function confirmReset() {
    error = '';
    try {
      await api.post('/auth/password-reset/confirm', {
        email,
        token: resetToken,
        newPassword: resetNewPassword
      });
      pushToast({ title: 'Password Updated', message: 'Sign in with your new password.', type: 'success' });
      resetMode = false;
      resetToken = '';
      resetNewPassword = '';
      resetInfo = '';
    } catch (e) {
      error = e.message;
    }
  }

  async function handleLogin() {
    loading = true;
    error = '';
    try {
      const res = await api.post('/auth/login', {
        email,
        password,
        totpCode: mfaRequired ? totpCode : undefined,
        expectedRole: preselectedRole || undefined
      });

      if (res.mfaRequired) {
        mfaRequired = true;
        loading = false;
        return;
      }

      setAuthSession(res.data);
      pushToast({ title: 'Signed in', message: `Welcome, ${res.data.user.fullName}`, type: 'success' });

      const userRole = res.data.user.role;
      const approval = res.data.user.approvalStatus;
      if (userRole !== 'CONSUMER' && userRole !== 'GOVERNMENT' && approval !== 'APPROVED') {
        goto(`/${userRole.toLowerCase()}/registration-status`);
        return;
      }
      goto(roleHome[userRole] || '/');
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
</script>

<div class="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-navy-950 p-4">
  <div class="w-full max-w-md space-y-5">
    <div class="text-center space-y-2">
      <a href="/" class="inline-flex items-center gap-2 text-navy-900 dark:text-white font-extrabold text-xl">
        <ShieldCheck class="w-6 h-6 text-medical-600" /> MEDVERIFY
      </a>
      <p class="text-xs text-slate-500">
        {preselectedRole ? `${preselectedRole} Portal Sign In` : 'Sign in to your MEDVERIFY portal'}
      </p>
    </div>

    <div class="mv-card p-6 space-y-4">
      <ErrorBanner message={error} />

      <form on:submit|preventDefault={handleLogin} class="space-y-4">
        <div>
          <label for="login-email" class="mv-label">Email Address</label>
          <input id="login-email" type="email" required bind:value={email} class="mv-input" placeholder="name@organisation.demo" />
        </div>
        <div>
          <label for="login-password" class="mv-label">Password</label>
          <input id="login-password" type="password" required bind:value={password} class="mv-input" placeholder="••••••••" />
        </div>

        {#if mfaRequired}
          <div>
            <label for="login-totp" class="mv-label">TOTP MFA Code</label>
            <input id="login-totp" type="text" required bind:value={totpCode} class="mv-input font-mono" placeholder="123456" />
          </div>
        {/if}

        <button type="submit" disabled={loading} class="mv-btn-primary w-full">
          <Lock class="w-4 h-4" /> {loading ? 'Signing In...' : 'Sign In'}
        </button>
      </form>

      <div class="pt-3 border-t border-slate-200 dark:border-navy-800">
        <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Fictional Demo Credentials (Quick Fill)
        </p>
        <div class="grid grid-cols-2 gap-1.5">
          {#each demoAccounts as acc}
            <button
              type="button"
              on:click={() => fillDemo(acc)}
              class="text-left px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-800 text-[11px]"
            >
              <span class="font-semibold block truncate">{acc.label}</span>
              <span class="text-slate-500 text-[10px]">{acc.role}</span>
            </button>
          {/each}
        </div>
      </div>

      <div class="flex items-center justify-between text-xs pt-2">
        <a href="/register" class="text-medical-600 hover:underline">Register</a>
        <button type="button" on:click={() => (resetMode = !resetMode)} class="text-slate-500 hover:underline">
          {resetMode ? 'Hide Reset' : 'Forgot Password?'}
        </button>
        <a href="/verify" class="text-tealaccent-600 hover:underline">Public QR Verify</a>
      </div>

      {#if resetMode}
        <div class="pt-3 border-t border-slate-200 dark:border-navy-800 space-y-2.5 text-xs">
          <p class="font-bold">Password Reset</p>
          <button type="button" on:click={requestReset} disabled={!email} class="mv-btn-secondary w-full text-xs">
            1. Request Reset Token for Email Above
          </button>
          {#if resetInfo}
            <p class="font-mono text-[11px] bg-slate-100 dark:bg-navy-950 p-2 rounded break-all">{resetInfo}</p>
          {/if}
          <input bind:value={resetToken} placeholder="Reset token..." class="mv-input font-mono text-xs" />
          <input type="password" bind:value={resetNewPassword} placeholder="New password (min 8 chars)..." class="mv-input text-xs" />
          <button type="button" on:click={confirmReset} class="mv-btn-accent w-full text-xs">
            2. Confirm Password Reset
          </button>
        </div>
      {/if}
    </div>
  </div>
</div>
