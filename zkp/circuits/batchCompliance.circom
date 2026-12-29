pragma circom 2.0.0;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/comparators.circom";

/*
 * MEDVERIFY Batch Compliance Zero-Knowledge Circuit
 * Proves that a pharmaceutical batch satisfies regulatory potency, cold-chain storage,
 * valid licence, and expiry invariants bound to a Poseidon commitment without revealing
 * private production salt, actual assay potency, storage setpoint, or unit manufacturing cost.
 */
template BatchCompliance() {
    // Private inputs
    signal input batchSecretSalt;
    signal input potencyScaled;       // e.g. 992 = 99.2%
    signal input storageTempScaled;   // e.g. 200 = 20.0 C (can be negative, shifted internally)
    signal input unitCostPrivate;     // confidential production cost
    signal input licenceValidFlag;    // 1 if active

    // Public inputs
    signal input expectedCommitment;
    signal input minPotencyScaled;
    signal input minTempScaled;
    signal input maxTempScaled;
    signal input manufactureTs;
    signal input expiryTs;

    // 1. Verify Poseidon(5) commitment matches public expectedCommitment
    component hasher = Poseidon(5);
    hasher.inputs[0] <== batchSecretSalt;
    hasher.inputs[1] <== potencyScaled;
    hasher.inputs[2] <== storageTempScaled;
    hasher.inputs[3] <== unitCostPrivate;
    hasher.inputs[4] <== licenceValidFlag;
    hasher.out === expectedCommitment;

    // 2. Active regulatory licence flag must equal 1
    licenceValidFlag === 1;

    // 3. Potency >= minPotencyScaled
    component potencyCheck = GreaterEqThan(32);
    potencyCheck.in[0] <== potencyScaled;
    potencyCheck.in[1] <== minPotencyScaled;
    potencyCheck.out === 1;

    // 4. Storage temp within [minTempScaled, maxTempScaled] (shifted by +10000 for sub-zero safety)
    component tempMinCheck = GreaterEqThan(32);
    tempMinCheck.in[0] <== storageTempScaled + 10000;
    tempMinCheck.in[1] <== minTempScaled + 10000;
    tempMinCheck.out === 1;

    component tempMaxCheck = LessEqThan(32);
    tempMaxCheck.in[0] <== storageTempScaled + 10000;
    tempMaxCheck.in[1] <== maxTempScaled + 10000;
    tempMaxCheck.out === 1;

    // 5. Expiry timestamp > manufacture timestamp
    component expiryCheck = GreaterThan(64);
    expiryCheck.in[0] <== expiryTs;
    expiryCheck.in[1] <== manufactureTs;
    expiryCheck.out === 1;
}

component main {
    public [
        expectedCommitment,
        minPotencyScaled,
        minTempScaled,
        maxTempScaled,
        manufactureTs,
        expiryTs
    ]
} = BatchCompliance();
