import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OpenScienceRadarEngine,
  buildJsonLdGraph,
  classifyWorkPlatform,
  evaluateTamvDisambiguation,
  formatCitation,
} from '../server/openScienceRadar.ts';

test('disambiguation rejects biomedical false positives and recognizes authentic TAMV works', () => {
  assert.equal(evaluateTamvDisambiguation('A novel circulating tamiami mammarenavirus').verdict, 'FALSO_POSITIVO');
  assert.equal(evaluateTamvDisambiguation('Learning and verbal memory test TAMV-I').verdict, 'FALSO_POSITIVO');
  assert.equal(evaluateTamvDisambiguation('Transcranial Doppler time-averaged mean velocity').verdict, 'FALSO_POSITIVO');
  assert.equal(
    evaluateTamvDisambiguation('Compendium of Technological Sovereignty: The TAMV MD-X4 Heptafederated Kernel').verdict,
    'AUTENTICO_TAMV'
  );
  assert.equal(evaluateTamvDisambiguation('Un estudio genérico sin contexto').verdict, 'INCIERTO');
});

test('OpenScienceRadarEngine baseline includes all 11 platforms and 33 verified works', () => {
  const engine = new OpenScienceRadarEngine();
  const snap = engine.getBaseline();
  assert.equal(snap.platforms.length, 11);
  assert.equal(snap.works.length, 33);
  assert.equal(snap.author.orcid, '0009-0008-5050-1539');
  assert.equal(snap.author.loopId, '3117809');
  assert.equal(snap.osfNodes.length, 2);

  const avixa = snap.platforms.find((p) => p.id === 'avixa_xchange');
  const redhat = snap.platforms.find((p) => p.id === 'redhat_lounge');
  assert.equal(avixa?.status, 'SIN_REGISTROS');
  assert.equal(redhat?.status, 'SIN_REGISTROS');
  assert.equal(classifyWorkPlatform('10.5281/zenodo.19436662'), 'zenodo');
  assert.equal(classifyWorkPlatform('10.6084/m9.figshare.32508306'), 'figshare');
  assert.equal(classifyWorkPlatform('10.17605/osf.io/t3wmy'), 'osf');
});

test('citation exporters and JSON-LD graph produce valid scholarly metadata', () => {
  const engine = new OpenScienceRadarEngine();
  const snap = engine.getBaseline();
  const work = snap.works.find((w) => w.doi === '10.5281/zenodo.19436662');
  assert.ok(work);

  const apa = formatCitation(work, 'apa');
  assert.ok(apa.includes('Castillo Trejo, E. O.'));
  assert.ok(apa.includes('10.5281/zenodo.19436662'));

  const bib = formatCitation(work, 'bibtex');
  assert.ok(bib.startsWith('@misc{'));
  assert.ok(bib.includes('doi = {10.5281/zenodo.19436662}'));

  const ris = formatCitation(work, 'ris');
  assert.ok(ris.includes('DO  - 10.5281/zenodo.19436662'));

  const graph = buildJsonLdGraph(snap);
  assert.equal(graph['@context'], 'https://schema.org');
  assert.ok(graph['@graph'].length === snap.works.length + 1);
});
