<script>
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';

  onMount(() => {
    goto('/register');
  });
</script>

<div class="p-8 text-center text-xs text-slate-500">Redirecting to Consumer Registration...</div>
