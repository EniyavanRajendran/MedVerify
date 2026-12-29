<script>
  export let label = '';
  export let value = 0;
  export let subtitle = '';
  export let tone = 'navy';

  const toneClasses = {
    navy: 'border-l-4 border-l-navy-700 dark:border-l-medical-500',
    teal: 'border-l-4 border-l-tealaccent-500',
    green: 'border-l-4 border-l-emerald-500',
    amber: 'border-l-4 border-l-amber-500',
    red: 'border-l-4 border-l-red-500'
  };
</script>

<div class="mv-card p-5 {toneClasses[tone] || toneClasses.navy}">
  <div class="flex items-start justify-between gap-3">
    <div>
      <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p class="mt-2 text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
        {value}
      </p>
      {#if subtitle}
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      {/if}
    </div>
    <slot name="icon" />
  </div>
</div>
