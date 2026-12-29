<script>
  import {
    ShieldCheck,
    Factory,
    Truck,
    Store,
    Hospital,
    Landmark,
    UserCheck,
    QrCode,
    Lock,
    Cpu,
    ArrowRight
  } from 'lucide-svelte';

  const portals = [
    { title: 'Manufacturer', desc: 'Batch tokenization, UUIDs, QR/NFC/PIN provisioning & ZKP compliance', href: '/login?role=MANUFACTURER', icon: Factory, color: 'bg-navy-800' },
    { title: 'Distributor', desc: 'Blockchain shipment receipt, CUSUM/EWMA cold-chain & SLA escrow', href: '/login?role=DISTRIBUTOR', icon: Truck, color: 'bg-medical-700' },
    { title: 'Pharmacy', desc: '10-step dispensing verification, FHIR Rx validation & SOLD lock', href: '/login?role=PHARMACY', icon: Store, color: 'bg-tealaccent-600' },
    { title: 'Hospital EHR', desc: 'HKDF + AES-256-GCM records, Merkle anchoring & medication rule', href: '/login?role=HOSPITAL', icon: Hospital, color: 'bg-indigo-700' },
    { title: 'Government Authority', desc: 'Org approvals, X.509 CA, recalls, purpose-based audit & ST-DBSCAN', href: '/login?role=GOVERNMENT', icon: Landmark, color: 'bg-amber-700' },
    { title: 'Consumer', desc: 'Public QR verify, NFC challenge-response, PIN & ownership claim', href: '/login?role=CONSUMER', icon: UserCheck, color: 'bg-emerald-700' }
  ];
</script>

<div class="min-h-screen bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 text-white">
  <header class="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between border-b border-navy-800">
    <div class="flex items-center gap-3">
      <div class="h-10 w-10 rounded-xl bg-gradient-to-br from-medical-500 to-tealaccent-500 flex items-center justify-center shadow-lg">
        <ShieldCheck class="w-6 h-6 text-white" />
      </div>
      <div>
        <span class="font-extrabold text-xl tracking-tight">MEDVERIFY</span>
        <p class="text-[11px] text-tealaccent-300 uppercase tracking-widest">
          Hyperledger Fabric • ZKP • HKDF • PatchCore AI
        </p>
      </div>
    </div>
    <div class="flex items-center gap-3">
      <a href="/verify" class="mv-btn-accent text-xs py-2">
        <QrCode class="w-4 h-4" /> Public Verify
      </a>
      <a href="/login" class="mv-btn-secondary text-xs py-2 bg-navy-800 border-navy-700 text-white hover:bg-navy-700">
        Sign In
      </a>
      <a href="/register" class="mv-btn-primary text-xs py-2 bg-medical-600 hover:bg-medical-500">
        Register
      </a>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-6 py-14 space-y-16">
    <section class="grid lg:grid-cols-12 gap-10 items-center">
      <div class="lg:col-span-7 space-y-6">
        <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-tealaccent-500/15 border border-tealaccent-400/30 text-tealaccent-300 text-xs font-semibold">
          Nandha Engineering College, Erode — Dept. of CSE (Cyber Security)
        </span>
        <h1 class="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
          End-to-End Pharmaceutical Traceability &amp; Privacy-Preserving Healthcare
        </h1>
        <p class="text-slate-300 text-base leading-relaxed max-w-2xl">
          Enterprise anti-counterfeiting and encrypted EHR architecture uniting Hyperledger Fabric 2.5,
          Circom Plonk Zero-Knowledge Proofs, Ed25519 NFC authentication, Hash-Chain scratch PINs,
          PatchCore ONNX visual inspection, CUSUM/EWMA cold-chain analytics, and ST-DBSCAN hotspot mapping.
        </p>
        <div class="flex flex-wrap gap-3">
          <a href="/verify" class="mv-btn-accent px-6 py-3">
            Verify Medicine Now <ArrowRight class="w-4 h-4" />
          </a>
          <a href="/login" class="mv-btn-secondary bg-navy-800/80 border-navy-700 text-white hover:bg-navy-800 px-6 py-3">
            Open Portal Sign In
          </a>
        </div>
      </div>

      <div class="lg:col-span-5 grid grid-cols-2 gap-4">
        <div class="rounded-2xl bg-navy-900/90 border border-navy-700 p-5 space-y-2">
          <Lock class="w-6 h-6 text-tealaccent-400" />
          <p class="font-bold text-sm">HKDF + AES-256-GCM</p>
          <p class="text-xs text-slate-400">Per-patient derived keys, append-only versions &amp; Merkle anchoring.</p>
        </div>
        <div class="rounded-2xl bg-navy-900/90 border border-navy-700 p-5 space-y-2">
          <ShieldCheck class="w-6 h-6 text-medical-400" />
          <p class="font-bold text-sm">Circom Plonk ZKP</p>
          <p class="text-xs text-slate-400">Poseidon batch compliance proofs without leaking private manufacturing cost.</p>
        </div>
        <div class="rounded-2xl bg-navy-900/90 border border-navy-700 p-5 space-y-2">
          <Cpu class="w-6 h-6 text-amber-400" />
          <p class="font-bold text-sm">PatchCore ONNX</p>
          <p class="text-xs text-slate-400">Few-shot packaging anomaly scoring with spatial heatmaps.</p>
        </div>
        <div class="rounded-2xl bg-navy-900/90 border border-navy-700 p-5 space-y-2">
          <QrCode class="w-6 h-6 text-emerald-400" />
          <p class="font-bold text-sm">Ed25519 + Hash PIN</p>
          <p class="text-xs text-slate-400">Challenge-response NFC and one-time replay-proof scratch PINs.</p>
        </div>
      </div>
    </section>

    <section class="space-y-6">
      <div>
        <h2 class="text-2xl font-bold">Six Independent Operational Portals</h2>
        <p class="text-sm text-slate-400 mt-1">Select a role portal to sign in with JWT, TOTP MFA, and X.509 governance.</p>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {#each portals as p}
          <a
            href={p.href}
            class="group rounded-2xl bg-navy-900/80 border border-navy-800 hover:border-medical-500 p-6 transition flex flex-col justify-between gap-4"
          >
            <div class="flex items-start gap-4">
              <div class="h-11 w-11 rounded-xl {p.color} flex items-center justify-center shrink-0">
                <svelte:component this={p.icon} class="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 class="font-bold text-base group-hover:text-tealaccent-300 transition">{p.title}</h3>
                <p class="text-xs text-slate-400 mt-1 leading-relaxed">{p.desc}</p>
              </div>
            </div>
            <span class="text-xs font-semibold text-medical-400 inline-flex items-center gap-1">
              Enter {p.title} Portal <ArrowRight class="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </span>
          </a>
        {/each}
      </div>
    </section>
  </main>

  <footer class="border-t border-navy-800 py-6 text-center text-xs text-slate-400">
    MEDVERIFY Academic Engineering Platform • Team: Eniyavan R (23CC013), Deepakkumar E (23CC009), Priyadharshini K (23CC042) • Supervisor: Mr. R. Klothungasuryapandi, M.E.
  </footer>
</div>
