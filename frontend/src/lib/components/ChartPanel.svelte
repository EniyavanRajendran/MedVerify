<script>
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  export let type = 'bar';
  export let title = '';
  export let labels = [];
  export let datasets = [];
  export let height = '260px';

  let canvas;
  let chart;

  function renderChart() {
    if (!canvas) return;
    if (chart) chart.destroy();
    chart = new Chart(canvas, {
      type,
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }
        }
      }
    });
  }

  onMount(renderChart);
  $: if (canvas && labels && datasets) {
    renderChart();
  }
  onDestroy(() => chart?.destroy());
</script>

<div class="mv-card p-5">
  {#if title}
    <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100 mb-3">{title}</h3>
  {/if}
  <div style="height: {height};">
    <canvas bind:this={canvas}></canvas>
  </div>
</div>
