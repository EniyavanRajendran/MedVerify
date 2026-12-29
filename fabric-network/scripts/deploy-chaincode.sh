#!/usr/bin/env bash
set -euo pipefail

# Hyperledger Fabric 2.5 Test-Network Deployment Script for MEDVERIFY
# Prerequisites: Fabric 2.5 binaries & fabric-samples/test-network in WSL2 / Ubuntu

FABRIC_SAMPLES_DIR="${FABRIC_SAMPLES_DIR:-$HOME/fabric-samples}"
TEST_NET_DIR="${FABRIC_SAMPLES_DIR}/test-network"
CHANNEL_NAME="${FABRIC_CHANNEL_NAME:-medverify-channel}"
CHAINCODE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../chaincode" && pwd)"

if [ ! -d "$TEST_NET_DIR" ]; then
  echo "Error: fabric-samples/test-network not found at $TEST_NET_DIR"
  echo "Install Fabric 2.5 samples: curl -sSLO https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh && chmod +x install-fabric.sh && ./install-fabric.sh d s b"
  exit 1
fi

pushd "$TEST_NET_DIR" >/dev/null
./network.sh down
./network.sh up createChannel -c "$CHANNEL_NAME" -ca

# Package & deploy unified Node.js chaincode containing DrugContract and PatientRecordContract
./network.sh deployCC -c "$CHANNEL_NAME" -ccn drugContract -ccp "$CHAINCODE_DIR" -ccl javascript
./network.sh deployCC -c "$CHANNEL_NAME" -ccn patientRecordContract -ccp "$CHAINCODE_DIR" -ccl javascript
popd >/dev/null

echo "MEDVERIFY chaincodes deployed on channel $CHANNEL_NAME"
