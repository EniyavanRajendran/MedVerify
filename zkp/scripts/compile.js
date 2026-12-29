import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const zkpRoot = path.resolve(__dirname, '..');
const circuitsDir = path.join(zkpRoot, 'circuits');
const buildDir = path.join(zkpRoot, 'build');
const circomCli = path.join(zkpRoot, 'node_modules', 'circom2', 'cli.js');

fs.mkdirSync(buildDir, { recursive: true });

// Clean up any leftover artifacts inside circuits/
for (const leftover of ['batchCompliance.r1cs', 'batchCompliance.sym', 'batchCompliance_js']) {
  const p = path.join(circuitsDir, leftover);
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

const tempCircom = path.join(zkpRoot, 'batchCompliance.circom');
fs.copyFileSync(path.join(circuitsDir, 'batchCompliance.circom'), tempCircom);
fs.mkdirSync(path.join(zkpRoot, 'batchCompliance_js'), { recursive: true });

try {
  console.log('Compiling batchCompliance.circom with circom2...');
  execFileSync(
    process.execPath,
    [circomCli, 'batchCompliance.circom', '-l', 'node_modules', '--r1cs', '--wasm', '--sym', '-o', '.'],
    { cwd: zkpRoot, stdio: 'inherit' }
  );

  for (const entry of ['batchCompliance.r1cs', 'batchCompliance.sym', 'batchCompliance_js']) {
    const src = path.join(zkpRoot, entry);
    const dst = path.join(buildDir, entry);
    if (fs.existsSync(dst)) {
      fs.rmSync(dst, { recursive: true, force: true });
    }
    if (fs.existsSync(src)) {
      fs.renameSync(src, dst);
    }
  }
} finally {
  if (fs.existsSync(tempCircom)) fs.unlinkSync(tempCircom);
}

console.log('ZKP build artifacts ready in', buildDir);
