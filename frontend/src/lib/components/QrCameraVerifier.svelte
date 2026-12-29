<script>
  import { onDestroy } from 'svelte';
  import { Camera, CameraOff, Upload } from 'lucide-svelte';

  export let readerId = 'medverify-qr-reader';
  export let autoStopOnScan = true;
  export let buttonLabel = 'Open Camera';
  export let onScan = (_uuid, _rawText) => {};

  let scanning = false;
  let showPanel = false;
  let error = '';
  let scanner = null;
  let fileInputEl;

  export function extractUuid(raw) {
    const match = String(raw || '').match(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
    );
    return match ? match[0] : String(raw || '').trim();
  }

  async function ensureInstance() {
    if (!scanner) {
      const { Html5Qrcode } = await import('html5-qrcode');
      scanner = new Html5Qrcode(readerId);
    }
    return scanner;
  }

  function handleDecoded(decodedText) {
    const uuid = extractUuid(decodedText);
    if (autoStopOnScan) {
      stopCamera();
    }
    onScan(uuid, decodedText);
  }

  export async function startCamera() {
    error = '';
    showPanel = true;
    // Wait one microtask so the container div is mounted in DOM
    await new Promise((r) => setTimeout(r, 40));

    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = await ensureInstance();
      scanning = true;

      let cameraConfig = { facingMode: 'environment' };
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (cameras && cameras.length > 0) {
          const backCam = cameras.find((c) => /back|rear|environment/i.test(c.label));
          cameraConfig = (backCam || cameras[0]).id;
        }
      } catch {
        // Fallback to facingMode constraint
      }

      try {
        await instance.start(cameraConfig, { fps: 10, qrbox: { width: 240, height: 240 } }, handleDecoded);
      } catch {
        // Fallback for desktop webcams that reject environment constraint
        await instance.start(
          { facingMode: 'user' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          handleDecoded
        );
      }
    } catch (e) {
      error =
        e?.message ||
        'Unable to access camera. Allow camera permission in browser or upload a QR image below.';
      scanning = false;
    }
  }

  export async function stopCamera() {
    if (scanner && scanning) {
      await scanner.stop().catch(() => {});
    }
    scanning = false;
  }

  async function scanQrImageFile(event) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    error = '';
    showPanel = true;
    await new Promise((r) => setTimeout(r, 40));
    try {
      if (scanning) await stopCamera();
      const instance = await ensureInstance();
      const decoded = await instance.scanFile(file, true);
      handleDecoded(decoded);
    } catch (e) {
      error = e?.message || 'Could not decode a QR code from the selected image.';
    } finally {
      if (fileInputEl) fileInputEl.value = '';
    }
  }

  onDestroy(() => {
    stopCamera();
  });
</script>

<div class="space-y-3">
  <div class="flex flex-wrap items-center gap-2">
    {#if !scanning}
      <button type="button" on:click={startCamera} class="mv-btn-accent text-xs">
        <Camera class="w-4 h-4" /> {buttonLabel}
      </button>
    {:else}
      <button type="button" on:click={stopCamera} class="mv-btn-danger text-xs">
        <CameraOff class="w-4 h-4" /> Stop Camera
      </button>
    {/if}

    <label class="mv-btn-secondary text-xs cursor-pointer">
      <Upload class="w-4 h-4" /> Scan QR Image
      <input
        bind:this={fileInputEl}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        class="hidden"
        on:change={scanQrImageFile}
      />
    </label>
  </div>

  {#if showPanel}
    <div class="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-950/95 p-3 space-y-2 max-w-md">
      {#if error}
        <p class="text-xs text-amber-200 bg-amber-950/70 border border-amber-700/60 p-2.5 rounded-lg">
          {error}
        </p>
      {/if}
      <div id={readerId} class="rounded-lg overflow-hidden min-h-[220px]"></div>
      <p class="text-[11px] text-slate-300 text-center">
        {scanning
          ? 'Point your camera at the MEDVERIFY medicine QR code to verify automatically.'
          : 'Camera paused. Click Open Camera or upload a QR image.'}
      </p>
    </div>
  {/if}
</div>
