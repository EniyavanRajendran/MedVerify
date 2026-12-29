<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import {
    Menu,
    X,
    Sun,
    Moon,
    Bell,
    LogOut,
    ChevronRight,
    Shield,
    User as UserIcon,
    CheckCircle2
  } from 'lucide-svelte';
  import * as Icons from 'lucide-svelte';
  import { authStore, clearAuthSession } from '../stores/auth.js';
  import { themeStore, toggleTheme } from '../stores/theme.js';
  import { toastStore, dismissToast } from '../stores/toast.js';
  import {
    notificationsStore,
    loadNotifications,
    connectNotificationSocket,
    disconnectNotificationSocket,
    markAsRead
  } from '../stores/notifications.js';
  import { PORTAL_NAV, ROLE_META } from '../utils/navigation.js';

  export let portalRole = '';
  export let pageTitle = 'Dashboard';

  let mobileOpen = false;
  let notifOpen = false;
  let profileOpen = false;
  let mounted = false;

  $: user = $authStore?.user;
  $: effectiveRole = portalRole || user?.role || 'CONSUMER';
  $: navItems = PORTAL_NAV[effectiveRole] || PORTAL_NAV.CONSUMER;
  $: roleMeta = ROLE_META[effectiveRole] || ROLE_META.CONSUMER;
  $: unreadCount = ($notificationsStore || []).filter((n) => !n.isRead).length;
  $: breadcrumbs = $page.url.pathname.split('/').filter(Boolean);

  onMount(() => {
    mounted = true;
    if ($authStore?.accessToken) {
      loadNotifications();
      connectNotificationSocket($authStore.accessToken);
    }
  });

  function handleLogout() {
    disconnectNotificationSocket();
    clearAuthSession();
    goto('/login');
  }

  function resolveIcon(name) {
    return Icons[name] || Icons.CircleDot;
  }
</script>

<div class="min-h-screen flex bg-[#f4f7fb] dark:bg-navy-950 text-slate-900 dark:text-slate-100">
  <!-- Mobile Backdrop -->
  {#if mobileOpen}
    <button
      aria-label="Close navigation"
      class="fixed inset-0 z-30 bg-navy-950/60 lg:hidden"
      on:click={() => (mobileOpen = false)}
    ></button>
  {/if}

  <!-- Sidebar -->
  <aside
    class="fixed lg:sticky top-0 left-0 z-40 h-screen w-68 shrink-0 bg-navy-900 text-slate-100 flex flex-col border-r border-navy-800 transition-transform duration-200 {mobileOpen
      ? 'translate-x-0'
      : '-translate-x-full lg:translate-x-0'}"
  >
    <div class="px-5 py-4 border-b border-navy-800 flex items-center justify-between">
      <a href="/" class="flex items-center gap-2.5">
        <div class="h-9 w-9 rounded-lg bg-gradient-to-br from-medical-500 to-tealaccent-500 flex items-center justify-center shadow">
          <Shield class="w-5 h-5 text-white" />
        </div>
        <div>
          <span class="font-extrabold tracking-tight text-white text-base block leading-none">
            MEDVERIFY
          </span>
          <span class="text-[10px] uppercase tracking-widest text-tealaccent-300 font-semibold">
            {roleMeta.label}
          </span>
        </div>
      </a>
      <button class="lg:hidden p-1.5 rounded-lg hover:bg-navy-800" on:click={() => (mobileOpen = false)}>
        <X class="w-5 h-5" />
      </button>
    </div>

    <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {#each navItems as item}
        {@const active = $page.url.pathname === item.href}
        {@const IconCmp = resolveIcon(item.icon)}
        <a
          href={item.href}
          on:click={() => (mobileOpen = false)}
          class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors {active
            ? 'bg-medical-600 text-white shadow-sm'
            : 'text-slate-300 hover:bg-navy-800 hover:text-white'}"
        >
          <svelte:component this={IconCmp} class="w-4 h-4 shrink-0" />
          <span class="truncate">{item.label}</span>
        </a>
      {/each}
    </nav>

    <div class="p-4 border-t border-navy-800 text-[11px] text-slate-400">
      <p class="font-semibold text-slate-300 truncate">{user?.organisationName || user?.fullName || 'Public Session'}</p>
      <p class="mt-0.5">Fabric 2.5 • ZKP • HKDF • AI</p>
    </div>
  </aside>

  <!-- Main Column -->
  <div class="flex-1 min-w-0 flex flex-col">
    <!-- Top Header -->
    <header class="sticky top-0 z-20 bg-white/90 dark:bg-navy-900/90 backdrop-blur border-b border-slate-200 dark:border-navy-800 px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
      <div class="flex items-center gap-3 min-w-0">
        <button
          class="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-navy-700"
          on:click={() => (mobileOpen = true)}
        >
          <Menu class="w-5 h-5" />
        </button>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <a href="/" class="hover:text-medical-600">Home</a>
            {#each breadcrumbs as crumb}
              <ChevronRight class="w-3 h-3" />
              <span class="capitalize truncate">{crumb.replaceAll('-', ' ')}</span>
            {/each}
          </div>
          <h1 class="text-base font-bold text-slate-900 dark:text-white truncate">{pageTitle}</h1>
        </div>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          on:click={toggleTheme}
          aria-label="Toggle theme"
          class="p-2 rounded-lg border border-slate-200 dark:border-navy-700 hover:bg-slate-100 dark:hover:bg-navy-800"
        >
          {#if $themeStore === 'dark'}
            <Sun class="w-4 h-4 text-amber-400" />
          {:else}
            <Moon class="w-4 h-4 text-navy-700" />
          {/if}
        </button>

        <!-- Notification Center -->
        <div class="relative">
          <button
            on:click={() => {
              notifOpen = !notifOpen;
              profileOpen = false;
            }}
            class="relative p-2 rounded-lg border border-slate-200 dark:border-navy-700 hover:bg-slate-100 dark:hover:bg-navy-800"
          >
            <Bell class="w-4 h-4" />
            {#if unreadCount > 0}
              <span class="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            {/if}
          </button>

          {#if notifOpen}
            <div class="absolute right-0 mt-2 w-80 sm:w-96 mv-card shadow-elevated z-50 overflow-hidden">
              <div class="px-4 py-3 border-b border-slate-200 dark:border-navy-700 flex items-center justify-between">
                <span class="text-xs font-bold uppercase tracking-wider">Notification Center</span>
                <span class="text-[11px] text-slate-500">{unreadCount} unread</span>
              </div>
              <div class="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-navy-800">
                {#if ($notificationsStore || []).length === 0}
                  <p class="p-4 text-xs text-slate-500 text-center">No alerts yet.</p>
                {:else}
                  {#each $notificationsStore.slice(0, 10) as n}
                    <div class="p-3 text-xs {n.isRead ? 'opacity-65' : 'bg-medical-50/40 dark:bg-navy-800/40'}">
                      <div class="flex items-start justify-between gap-2">
                        <p class="font-semibold text-slate-800 dark:text-white">{n.title}</p>
                        {#if !n.isRead}
                          <button
                            on:click={() => markAsRead(n._id)}
                            class="text-medical-600 hover:underline shrink-0 flex items-center gap-0.5"
                          >
                            <CheckCircle2 class="w-3.5 h-3.5" /> Read
                          </button>
                        {/if}
                      </div>
                      <p class="mt-1 text-slate-600 dark:text-slate-300">{n.message}</p>
                    </div>
                  {/each}
                {/if}
              </div>
            </div>
          {/if}
        </div>

        <!-- Profile Dropdown -->
        <div class="relative">
          <button
            on:click={() => {
              profileOpen = !profileOpen;
              notifOpen = false;
            }}
            class="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-navy-700 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-navy-800"
          >
            <div class="h-6 w-6 rounded-full bg-navy-800 text-white text-xs font-bold flex items-center justify-center">
              {(user?.fullName || 'P')[0]}
            </div>
            <div class="hidden sm:block text-left">
              <p class="text-xs font-semibold leading-none">{user?.fullName || (mounted ? 'Public Verifier' : 'Session')}</p>
              <p class="text-[10px] text-slate-500 mt-0.5">{effectiveRole}</p>
            </div>
          </button>

          {#if profileOpen}
            <div class="absolute right-0 mt-2 w-56 mv-card shadow-elevated z-50 p-2 text-xs">
              {#if user}
                <div class="px-3 py-2 border-b border-slate-100 dark:border-navy-800">
                  <p class="font-semibold truncate">{user.email}</p>
                  <p class="text-[11px] text-slate-500">Status: {user.approvalStatus}</p>
                </div>
                <a href="/verify" class="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800">
                  <UserIcon class="w-3.5 h-3.5" /> Public QR Verification
                </a>
                <button
                  on:click={handleLogout}
                  class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <LogOut class="w-3.5 h-3.5" /> Sign Out
                </button>
              {:else}
                <a href="/login" class="block px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800">Sign In</a>
                <a href="/register" class="block px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800">Register</a>
              {/if}
            </div>
          {/if}
        </div>
      </div>
    </header>

    <!-- Page Body -->
    <main class="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto space-y-6">
      <slot />
    </main>
  </div>

  <!-- Toast Stack -->
  <div class="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
    {#each $toastStore as t (t.id)}
      <div
        class="pointer-events-auto mv-card p-3.5 shadow-elevated border-l-4 flex items-start justify-between gap-3 {t.type ===
        'error'
          ? 'border-l-red-600'
          : t.type === 'warning'
            ? 'border-l-amber-500'
            : t.type === 'success'
              ? 'border-l-emerald-500'
              : 'border-l-medical-600'}"
      >
        <div class="text-xs">
          <p class="font-bold text-slate-900 dark:text-white">{t.title}</p>
          {#if t.message}
            <p class="mt-0.5 text-slate-600 dark:text-slate-300">{t.message}</p>
          {/if}
        </div>
        <button on:click={() => dismissToast(t.id)} class="text-slate-400 hover:text-slate-700">
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    {/each}
  </div>
</div>
