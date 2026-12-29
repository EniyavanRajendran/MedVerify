import crypto from 'crypto';

function hashPair(leftHex, rightHex) {
  const combined = leftHex <= rightHex ? `${leftHex}${rightHex}` : `${rightHex}${leftHex}`;
  return crypto.createHash('sha256').update(combined, 'hex').digest('hex');
}

/**
 * Builds a deterministic SHA-256 Merkle tree and generates inclusion proofs for every leaf.
 */
export function buildMerkleTree(leafHashes) {
  if (!Array.isArray(leafHashes) || leafHashes.length === 0) {
    throw new Error('Cannot build Merkle tree from empty leaf set');
  }

  const normalizedLeaves = leafHashes.map((h) => h.toLowerCase());
  const levels = [normalizedLeaves];

  let current = normalizedLeaves;
  while (current.length > 1) {
    const next = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = i + 1 < current.length ? current[i + 1] : current[i];
      next.push(hashPair(left, right));
    }
    levels.push(next);
    current = next;
  }

  const root = current[0];

  function getProof(leafIndex) {
    const proof = [];
    let idx = leafIndex;
    for (let level = 0; level < levels.length - 1; level++) {
      const layer = levels[level];
      const isRightNode = idx % 2 === 1;
      const siblingIdx = isRightNode ? idx - 1 : idx + 1;
      const siblingHash = siblingIdx < layer.length ? layer[siblingIdx] : layer[idx];
      proof.push({
        position: isRightNode ? 'left' : 'right',
        hash: siblingHash
      });
      idx = Math.floor(idx / 2);
    }
    return proof;
  }

  return {
    root,
    levels,
    proofs: normalizedLeaves.map((_, idx) => getProof(idx))
  };
}

export function verifyMerkleProof(leafHash, proof, expectedRoot) {
  let computed = leafHash.toLowerCase();
  for (const step of proof) {
    computed = hashPair(computed, step.hash.toLowerCase());
  }
  return computed === expectedRoot.toLowerCase();
}
