import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FrontierCoreEngine,
  buildInclusionProof,
  calculateBlobEconomics,
  calculateMoeQuantVram,
  isValidTraceparent,
  leafDigest,
  makeTraceparent,
  queryGraphRag,
  verifyInclusionProof,
} from '../server/frontierCore.ts';

test('RFC 6962 Merkle transparency log builds and verifies inclusion proofs and detects tampering', () => {
  const leaves = ['a', 'b', 'c', 'd', 'e'].map(leafDigest);
  const engine = new FrontierCoreEngine();
  for (let i = 0; i < 4; i += 1) {
    engine.appendEntry(`item-${i}`, 'tester', `payload-${i}`);
  }
  const verifyRes = engine.verifyTransparencyIndex(2);
  assert.equal(verifyRes.ok, true);
  assert.equal(verifyRes.inclusionValid, true);
  assert.equal(verifyRes.signatureValid, true);

  const proof = buildInclusionProof(leaves, 2);
  assert.ok(proof.length >= 2);
  const root = engine.getCurrentMerkleRoot();
  assert.equal(verifyInclusionProof(leaves[2], proof, root), false);
});

test('C2PA-style Ed25519 provenance seal verifies cleanly and detects modified manifest hash', () => {
  const engine = new FrontierCoreEngine();
  const seal = engine.createProvenanceSeal({
    creator: 'Edwin Castillo',
    action: 'c2pa.created',
    content: 'Documento científico verificable',
    aiGenerated: false,
  });
  assert.equal(engine.verifySealSignature(seal), true);
  assert.equal(seal.quantumCommitmentSha3_512.length, 128);
  assert.equal(engine.verifySealSignature({ ...seal, manifestHash: '0'.repeat(64) }), false);
});

test('Antifragility engine tightens thresholds after stress cycles', () => {
  const engine = new FrontierCoreEngine();
  const before = engine.getSnapshot().hardeningLevel;
  const decision = engine.evaluateAdaptiveResilience(
    {
      errorRatePct: 9.5,
      tokenVelocityRatio: 2.1,
      semanticDriftScore: 0.4,
      latencyP95Ms: 1200,
      sloTargetPct: 99.5,
      budgetWindowCalls: 1000,
      budgetWindowErrors: 95,
    },
    true
  );
  assert.ok(decision.action === 'TRIP_BREAKER' || decision.action === 'ISOLATE_NODE');
  assert.ok(decision.hardeningLevel > before);
});

test('EIP-4844 blob economics, MoE VRAM calculator, W3C traceparent, GraphRAG, and MCP JSON-RPC work', () => {
  const blob = calculateBlobEconomics({ payloadKb: 512, compressionRatio: 4 });
  assert.equal(blob.compressedKb, 128);
  assert.equal(blob.blobsNeeded, 1);
  assert.equal(blob.fitsSingleBlock, true);

  const vram = calculateMoeQuantVram({ totalParamsB: 32, activeParamsB: 8, quantBits: 4, contextTokens: 16384 });
  assert.equal(vram.activationSavingsPct, 75);
  assert.ok(vram.totalVramGb > 16 && vram.totalVramGb < 25);

  const tp = makeTraceparent();
  assert.equal(isValidTraceparent(tp.traceparent), true);

  const rag = queryGraphRag('FIPS 204 Rekor OTel', 2);
  assert.ok(rag.matchedEntities.length >= 3);
  assert.ok(rag.traversedPaths.length >= 2);

  const engine = new FrontierCoreEngine();
  const listRes = engine.handleMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok('result' in listRes);
  const callRes = engine.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'tamv_graphrag_query', arguments: { query: 'MCP A2A', hops: 1 } },
  });
  assert.ok('result' in callRes);
});
