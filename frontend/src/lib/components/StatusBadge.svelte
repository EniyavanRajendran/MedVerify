<script>
  export let status = '';
  const norm = String(status || '').toUpperCase();

  $: badgeClass = (() => {
    if (
      [
        'GENUINE',
        'APPROVED',
        'VERIFIED',
        'VERIFIED_RECEIPT',
        'ACTIVE',
        'NORMAL_APPEARANCE',
        'RELEASED',
        'ADMINISTERED',
        'CLAIMED_BY_CONSUMER',
        'SUCCESS'
      ].includes(norm)
    ) {
      return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
    }
    if (
      [
        'PENDING',
        'IN_TRANSIT',
        'DISPATCHED',
        'CREATED',
        'PREPARED',
        'PRESCRIBED',
        'LOCKED',
        'PARTIALLY_SLASHED',
        'ALREADY_SOLD',
        'SOLD',
        'WARNING',
        'CLASS_II_MODERATE'
      ].includes(norm)
    ) {
      return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
    }
    if (
      [
        'RECALLED',
        'REJECTED',
        'REVOKED',
        'FAILED',
        'INVALID',
        'DUPLICATE',
        'EXPIRED',
        'AUTHENTICATION_FAILED',
        'ANOMALY_SUSPECTED',
        'SLASHED',
        'CRITICAL',
        'CLASS_I_CRITICAL',
        'CANCELLED'
      ].includes(norm)
    ) {
      return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-navy-800 dark:text-slate-300 dark:border-navy-700';
  })();
</script>

<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border {badgeClass}">
  {status || 'N/A'}
</span>
