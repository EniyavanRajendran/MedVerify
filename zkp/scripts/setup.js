import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const zkpRoot = path.resolve(__dirname, '..');
const buildDir = path.join(zkpRoot, 'build');
const keysDir = path.join(zkpRoot, 'keys');
const snarkjsCli = path.join(zkpRoot, 'node_modules', 'snarkjs', 'build', 'cli.cjs');
const r1csPath = path.join(buildDir, 'batchCompliance.r1cs');

if (!fs.existsSync(r1csPath)) {
  throw new Error('R1CS missing at ' + r1csPath);
}

fs.mkdirSync(keysDir, { recursive: true });

function runSnark(args) {
  execFileSync(process.execPath, [snarkjsCli, ...args], {
    cwd: zkpRoot,
    stdio: 'inherit'
  });
}

const power = 12;
const ptau0 = path.join(keysDir, `pot${power}_0000.ptau`);
const ptau1 = path.join(keysDir, `pot${power}_0001.ptau`);
const ptauFinal = path.join(keysDir, `pot${power}_final.ptau`);

if (!fs.existsSync(ptauFinal)) {
  console.log('1/4 Generating Powers of Tau...');
  runSnark(['powersoftau', 'new', 'bn128', String(power), ptau0]);
  console.log('2/4 Contributing entropy...');
  runSnark([
    'powersoftau',
    'contribute',
    ptau0,
    ptau1,
    '--name=MEDVERIFY',
    `-e=${crypto.randomBytes(24).toString('hex')}`
  ]);
  console.log('3/4 Preparing Phase 2...');
  runSnark(['powersoftau', 'prepare', 'phase2', ptau1, ptauFinal]);
  if (fs.existsSync(ptau0)) fs.unlinkSync(ptau0);
  if (fs.existsSync(ptau1)) fs.unlinkSync(ptau1);
}

const plonkZkey = path.join(keysDir, 'batchCompliance_plonk.zkey');
const plonkVkey = path.join(keysDir, 'batchCompliance_plonk_vkey.json');

console.log('4/4 Running Plonk setup and exporting verification key...');
runSnark(['plonk', 'setup', r1csPath, ptauFinal, plonkZkey]);
runSnark(['zkey', 'export', 'verificationkey', plonkZkey, plonkVkey]);
console.log('ZKP Plonk setup complete:', plonkZkey);
