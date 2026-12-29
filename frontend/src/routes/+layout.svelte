<script>
  import '../app.css';
  import { onMount } from 'svelte';
  import { themeStore } from '$lib/stores/theme.js';

  onMount(() => {
    document.documentElement.classList.toggle('dark', $themeStore === 'dark');
  });
</script>

<slot />
