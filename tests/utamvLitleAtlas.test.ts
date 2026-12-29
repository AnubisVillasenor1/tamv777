import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ULA_SOURCE_REPOS,
  UtamvLitleAtlasEngine,
  buildLitleId,
  evaluateAtlasPolicy,
  isValidLitleId,
  resolveUtamvLevel,
} from '../server/utamvLitleAtlas.ts';

test('ULA covers all 13 matched UTAMV, LITLE, and ATLAS repos', () => {
  assert.equal(ULA_SOURCE_REPOS.length, 13);
  const pillars = new Set(ULA_SOURCE_REPOS.map((r) => r.pillar));
  assert.ok(pillars.has('UTAMV'));
  assert.ok(pillars.has('LITLE'));
  assert.ok(pillars.has('ATLAS'));
});

test('UTAMV progress, certification levels, and CSV SHA-256 certificate verification work', () => {
  const engine = new UtamvLitleAtlasEngine();
  assert.equal(resolveUtamvLevel(1), 'Nivel I — Operador');
  assert.equal(resolveUtamvLevel(6), 'Nivel II — Diseñador');
  assert.equal(resolveUtamvLevel(10), 'Nivel III — Arquitecto');
  assert.equal(resolveUtamvLevel(15), 'Nivel IV — Centinela');

  const issued = engine.issueCertificate('Edwin Castillo');
  assert.equal(issued.ok, true);
  if (issued.ok) {
    const check = engine.verifyCertificate(issued.certificate.csv);
    assert.equal(check.valid, true);
    assert.equal(check.hashMatches, true);
  }
  const missing = engine.verifyCertificate('NO-EXISTE');
  assert.equal(missing.valid, false);
});

test('LITLE-ID generator produces valid RFC-0001/0002 identifiers', () => {
  const id = buildLitleId('SW', 'Método 4L Núcleo', 42, 2026);
  assert.equal(id, 'LTL-2026-SW-METODO-4L-NUCLEO-0042');
  assert.equal(isValidLitleId(id), true);
  assert.equal(isValidLitleId('INVALID-ID'), false);

  const engine = new UtamvLitleAtlasEngine();
  const rec = engine.generateLitleId({
    title: 'Atlas Freeze Spec',
    workType: 'RQ',
    aiAssisted: true,
    hasEvidenceChain: true,
  });
  assert.equal(isValidLitleId(rec.litleId), true);
  assert.equal(rec.workType, 'RQ');
});

test('ATLAS decision policy and 5-criteria freeze gate enforce thresholds accurately', () => {
  assert.equal(evaluateAtlasPolicy({ confidence: 0.72, shannonEntropy: 1.1 }).decision, 'EXECUTE');
  assert.equal(evaluateAtlasPolicy({ confidence: 0.72, shannonEntropy: 1.9 }).decision, 'HUMAN_REVIEW');
  assert.equal(evaluateAtlasPolicy({ confidence: 0.5, shannonEntropy: 1.0 }).decision, 'HUMAN_REVIEW');
  assert.equal(evaluateAtlasPolicy({ confidence: 0.3, shannonEntropy: 0.5 }).decision, 'BLOCK');

  const engine = new UtamvLitleAtlasEngine();
  const t1 = engine.toggleFreezeCriterion('tamv-core-atlas', 'closure_review_approved');
  assert.equal(t1.ok, true);
  if (t1.ok) assert.equal(t1.module.moduleState, 'frozen');

  const t2 = engine.toggleFreezeCriterion('tamv-core-atlas', 'tests_documented');
  assert.equal(t2.ok, true);
  if (t2.ok) assert.equal(t2.module.moduleState, 'open');
});
