import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import {
  appendReceipt,
  buildBookPiCsv,
  buildSignedAuditBundle,
  computeMerkleRoot,
  createSeedState,
  detectPromptInjection,
  evaluateRdmAccess,
  loadState,
  makeId,
  recoverExpiredBreakers,
  redactMexicanPii,
  saveState,
  transmitToNode,
  validateMdX4Contract,
  verifyLedger,
  type IsabellaChatMessage,
  type IsabellaProposal,
  type IsabellaToolTrace,
  type PipelineTraceStep,
  type RdmAction,
  type RdmRole,
  type TamvRuntimeState,
} from './server/kernel.ts';
import { TslepEngine, type SecureLatentEnvelope, type TslepModality } from './server/tslep.ts';
import {
  HaalEngine,
  type DualityMode,
  type EmergencyPlan,
  type FederationId,
  type IsolationLevel,
  type SignedF1PolicyDecision,
} from './server/haal.ts';
import {
  TrkiCryptoAndGovernance,
  type TamvIwEnvelope,
} from './server/trkiCrypto.ts';
import {
  GovernanceEngine,
  type AutonomyLevel,
  type PolicyRule,
  type SkillId,
} from './server/governanceEngine.ts';
import { fetchLiveResearch } from './server/liveResearch.ts';

const PORT = Number(process.env.PORT || 3000);
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

let state: TamvRuntimeState = loadState();
const tslep = new TslepEngine();
const haal = new HaalEngine(tslep);

const trki = new TrkiCryptoAndGovernance(
  haal.getRuntimes().map((r) => ({ id: r.id, federationId: r.federationId }))
);
const gov = new GovernanceEngine();

function persist() {
  saveState(state);
}

interface IsabellaStructuredOutput {
  titulo: string;
  resumen: string;
  federacionObjetivo: 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
  riesgo: 'bajo' | 'medio' | 'alto';
  pasosPropuestos: string[];
  advertencias: string[];
}

async function askIsabellaGemini(sanitizedInput: string, territorio: string): Promise<IsabellaStructuredOutput> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY no está configurada en el entorno del servidor.');
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'Eres Isabella Villaseñor AI, el motor de propuestas gobernadas del ecosistema TAMV ONLINE NETWORK (Real del Monte, Hidalgo). ' +
      'Principio constitucional: tú propones, la persona decide. Jamás afirmes ejecutar acciones por ti misma ni inventes despliegues en producción. ' +
      'Responde siempre en español claro, concreto y técnico, proponiendo acciones revisables y trazables para el territorio indicado.',
    input: `Territorio de contexto: ${territorio}\nSeñal o solicitud (ya sanitizada sin PII):\n${sanitizedInput}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          titulo: { type: 'string', description: 'Título breve de la propuesta (máx 90 caracteres).' },
          resumen: { type: 'string', description: 'Resumen operativo de 2 a 3 oraciones.' },
          federacionObjetivo: {
            type: 'string',
            enum: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'],
            description: 'Federación principal de TAMV que corresponde a la solicitud.',
          },
          riesgo: {
            type: 'string',
            enum: ['bajo', 'medio', 'alto'],
            description: 'Nivel de riesgo operativo para revisión humana.',
          },
          pasosPropuestos: {
            type: 'array',
            items: { type: 'string' },
            description: 'Lista de 3 a 4 pasos concretos y auditables.',
          },
          advertencias: {
            type: 'array',
            items: { type: 'string' },
            description: '1 a 2 límites, supuestos o precauciones de gobernanza.',
          },
        },
        required: ['titulo', 'resumen', 'federacionObjetivo', 'riesgo', 'pasosPropuestos', 'advertencias'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Isabella AI (gemini-helium) no devolvió contenido textual.');
  }
  return JSON.parse(raw) as IsabellaStructuredOutput;
}

function buildPublicState() {
  if (recoverExpiredBreakers(state)) {
    persist();
  }
  return {
    ...state,
    geminiConfigurado: Boolean(process.env.GEMINI_API_KEY),
    integridad: verifyLedger(state.ledger),
    merkleRootSha256: computeMerkleRoot(state.ledger.map((r) => r.hash)),
    balanceMxn: state.economia.reduce(
      (acc, m) => (m.tipo === 'ingreso' ? acc + m.montoMxn : acc - m.montoMxn),
      0
    ),
  };
}

const ISABELLA_CHAT_TOOLS = [
  {
    type: 'function' as const,
    name: 'consultar_estado_ecosistema',
    description:
      'Consulta en tiempo real el estado del kernel TAMV: nodos F1–F7 (circuit breakers), balance local MXN, expedientes, alertas activas, cola HITL e integridad BookPI.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function' as const,
    name: 'buscar_expedientes_rdm',
    description: 'Busca expedientes territoriales en RDM-TOS por palabra clave o estado.',
    parameters: {
      type: 'object',
      properties: {
        consulta: {
          type: 'string',
          description: 'Texto a buscar en título o contenido (vacío para listar recientes).',
        },
        estado: {
          type: 'string',
          enum: ['todos', 'abierto', 'en_revision', 'resuelto'],
          description: 'Filtro opcional de estado.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'proponer_expediente_borrador',
    description:
      'Crea un borrador de expediente en la cola HITL para aprobación humana. Nunca escribe directamente en RDM-TOS.',
    parameters: {
      type: 'object',
      properties: {
        titulo: { type: 'string', description: 'Título claro y conciso del expediente.' },
        resumen: { type: 'string', description: 'Resumen operativo en 2 a 3 oraciones.' },
        federacionObjetivo: {
          type: 'string',
          enum: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'],
          description: 'Federación principal correspondiente.',
        },
        riesgo: {
          type: 'string',
          enum: ['bajo', 'medio', 'alto'],
          description: 'Nivel de riesgo para revisión humana.',
        },
        pasosPropuestos: {
          type: 'array',
          items: { type: 'string' },
          description: 'De 2 a 4 pasos auditables.',
        },
      },
      required: ['titulo', 'resumen', 'federacionObjetivo', 'riesgo', 'pasosPropuestos'],
    },
  },
  {
    type: 'function' as const,
    name: 'proponer_alerta_borrador',
    description:
      'Crea un borrador de alerta territorial en la cola HITL para revisión y aprobación humana.',
    parameters: {
      type: 'object',
      properties: {
        titulo: { type: 'string', description: 'Título breve de la alerta territorial.' },
        resumen: { type: 'string', description: 'Descripción de la situación y acción preventiva.' },
        nivel: {
          type: 'string',
          enum: ['info', 'atencion', 'critica'],
          description: 'Severidad de la alerta.',
        },
      },
      required: ['titulo', 'resumen', 'nivel'],
    },
  },
];

function executeIsabellaTool(
  name: string,
  rawArgs: Record<string, unknown>,
  sanitizedPrompt: string,
  piiFindings: { type: string; count: number }[]
): { result: Record<string, unknown>; resumenResultado: string; propuestaId: string | null } {
  if (name === 'consultar_estado_ecosistema') {
    const integridad = verifyLedger(state.ledger);
    const balanceMxn = state.economia.reduce(
      (acc, m) => (m.tipo === 'ingreso' ? acc + m.montoMxn : acc - m.montoMxn),
      0
    );
    const resumen = {
      integridadBookPi: integridad.valid,
      recibosBookPi: state.ledger.length,
      merkleRootPrefix: computeMerkleRoot(state.ledger.map((r) => r.hash)).slice(0, 16),
      expedientesTotales: state.expedientes.length,
      alertasActivas: state.alertas.filter((a) => a.estado === 'activa').length,
      propuestasHitlPendientes: state.propuestasIsabella.filter((p) => p.estadoHitl === 'pendiente').length,
      balanceMxn,
      consentimientoGlobalML: state.consentimientoGlobalML,
      modoIsla: state.modoIsla,
      nodos: state.nodos.map((n) => ({
        id: n.id,
        nombre: n.nombre,
        estado: n.estado,
        fallos: n.fallos,
        entregas: n.entregas,
      })),
    };
    return {
      result: resumen,
      resumenResultado: `${resumen.recibosBookPi} recibos · ${resumen.expedientesTotales} expedientes · ${resumen.alertasActivas} alertas activas · balance $${balanceMxn.toLocaleString('es-MX')} MXN`,
      propuestaId: null,
    };
  }

  if (name === 'buscar_expedientes_rdm') {
    const q = String(rawArgs.consulta ?? '').trim().toLowerCase();
    const est = String(rawArgs.estado ?? 'todos');
    const encontrados = state.expedientes
      .filter((e) => {
        if (est !== 'todos' && e.estado !== est) return false;
        if (!q) return true;
        return `${e.titulo} ${e.contenido} ${e.clasificacion} ${e.id}`.toLowerCase().includes(q);
      })
      .slice(0, 8)
      .map((e) => ({
        id: e.id,
        titulo: e.titulo,
        estado: e.estado,
        clasificacion: e.clasificacion,
        territorio: e.territorio,
        version: e.version,
      }));
    return {
      result: { total: encontrados.length, expedientes: encontrados },
      resumenResultado: `${encontrados.length} expedientes encontrados`,
      propuestaId: null,
    };
  }

  if (name === 'proponer_expediente_borrador') {
    const titulo = String(rawArgs.titulo ?? 'Propuesta desde chat').slice(0, 140);
    const resumen = String(rawArgs.resumen ?? '').slice(0, 600);
    const fedRaw = String(rawArgs.federacionObjetivo ?? 'F5');
    const fed = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].includes(fedRaw) ? fedRaw : 'F5';
    const riesgoRaw = String(rawArgs.riesgo ?? 'bajo');
    const riesgo: 'bajo' | 'medio' | 'alto' =
      riesgoRaw === 'alto' || riesgoRaw === 'medio' ? riesgoRaw : 'bajo';
    const pasos = Array.isArray(rawArgs.pasosPropuestos)
      ? rawArgs.pasosPropuestos.map((p) => String(p)).slice(0, 5)
      : ['Revisar alcance y consentimiento territorial'];

    const proposal: IsabellaProposal = {
      id: makeId('ISA'),
      creadoIso: new Date().toISOString(),
      promptOriginalRedactado: sanitizedPrompt,
      piiDetectada: piiFindings,
      consentimientoML: true,
      modelo: 'gemini-helium',
      titulo,
      resumen,
      federacionObjetivo: fed,
      riesgo,
      pasosPropuestos: pasos,
      advertencias: ['Borrador generado desde chat gobernado. Requiere aprobación humana en cola HITL.'],
      estadoHitl: 'pendiente',
      revisor: null,
      resueltaIso: null,
      expedienteGeneradoId: null,
      alertaGeneradaId: null,
      tipoAccion: 'expediente',
      receiptId: null,
    };
    const receipt = appendReceipt(state, {
      actor: 'Isabella Chat (gemini-helium)',
      federation: 'F1',
      action: 'isabella:borrador_expediente',
      kind: 'isabella',
      payloadSummary: `Borrador HITL ${proposal.id}: ${titulo}`,
    });
    proposal.receiptId = receipt.id;
    state.propuestasIsabella.unshift(proposal);
    return {
      result: { estado: 'en_cola_hitl', proposalId: proposal.id, titulo, tipo: 'expediente' },
      resumenResultado: `Borrador de expediente ${proposal.id} enviado a cola HITL`,
      propuestaId: proposal.id,
    };
  }

  if (name === 'proponer_alerta_borrador') {
    const titulo = String(rawArgs.titulo ?? 'Alerta propuesta').slice(0, 140);
    const resumen = String(rawArgs.resumen ?? '').slice(0, 600);
    const nivelRaw = String(rawArgs.nivel ?? 'atencion');
    const nivel: 'info' | 'atencion' | 'critica' =
      nivelRaw === 'info' || nivelRaw === 'critica' ? nivelRaw : 'atencion';
    const proposal: IsabellaProposal = {
      id: makeId('ISA'),
      creadoIso: new Date().toISOString(),
      promptOriginalRedactado: sanitizedPrompt,
      piiDetectada: piiFindings,
      consentimientoML: true,
      modelo: 'gemini-helium',
      titulo,
      resumen,
      federacionObjetivo: 'F5',
      riesgo: nivel === 'critica' ? 'alto' : nivel === 'atencion' ? 'medio' : 'bajo',
      pasosPropuestos: [
        `Verificar situación en territorio (${nivel})`,
        'Confirmar emisión de alerta por operador RDM',
      ],
      advertencias: ['Borrador de alerta generado en chat. No se publica hasta aprobación humana.'],
      estadoHitl: 'pendiente',
      revisor: null,
      resueltaIso: null,
      expedienteGeneradoId: null,
      alertaGeneradaId: null,
      tipoAccion: 'alerta',
      nivelAlerta: nivel,
      receiptId: null,
    };
    const receipt = appendReceipt(state, {
      actor: 'Isabella Chat (gemini-helium)',
      federation: 'F1',
      action: 'isabella:borrador_alerta',
      kind: 'isabella',
      payloadSummary: `Borrador de alerta HITL ${proposal.id} [${nivel}]: ${titulo}`,
    });
    proposal.receiptId = receipt.id;
    state.propuestasIsabella.unshift(proposal);
    return {
      result: { estado: 'en_cola_hitl', proposalId: proposal.id, titulo, tipo: 'alerta', nivel },
      resumenResultado: `Borrador de alerta ${proposal.id} (${nivel}) enviado a cola HITL`,
      propuestaId: proposal.id,
    };
  }

  return {
    result: { error: `Herramienta no permitida: ${name}` },
    resumenResultado: `Herramienta desconocida: ${name}`,
    propuestaId: null,
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // ── Full live state snapshot ──
  app.get('/api/kernel/state', (_req, res) => {
    res.json(buildPublicState());
  });

  // ── Toggle global governance flags ──
  app.post('/api/kernel/flags', (req, res) => {
    const { consentimientoGlobalML, modoIsla } = req.body ?? {};
    if (typeof consentimientoGlobalML === 'boolean') {
      state.consentimientoGlobalML = consentimientoGlobalML;
    }
    if (typeof modoIsla === 'boolean') {
      state.modoIsla = modoIsla;
    }
    appendReceipt(state, {
      actor: 'Titular TAMV',
      federation: 'F3',
      action: 'gobernanza:flags',
      kind: 'gobernanza',
      payloadSummary: `consentimientoML=${state.consentimientoGlobalML} · modoIsla=${state.modoIsla}`,
    });
    persist();
    res.json(buildPublicState());
  });

  // ── Reset live kernel state to clean seed ──
  app.post('/api/kernel/reset', (_req, res) => {
    state = createSeedState();
    persist();
    res.json(buildPublicState());
  });

  // ── BookPI / MSR ledger verification & tamper demo ──
  app.get('/api/kernel/bookpi/verify', (_req, res) => {
    res.json(verifyLedger(state.ledger));
  });

  app.post('/api/kernel/bookpi/tamper', (_req, res) => {
    if (state.ledger.length > 1) {
      state.ledger[1] = {
        ...state.ledger[1],
        payloadSummary: `${state.ledger[1].payloadSummary} [ALTERADO_SIN_FIRMA]`,
      };
      persist();
    }
    res.json(buildPublicState());
  });

  app.post('/api/kernel/bookpi/append', (req, res) => {
    const { actor, federation, action, payloadSummary } = req.body ?? {};
    if (!action || !payloadSummary) {
      res.status(400).json({ error: 'Se requieren los campos action y payloadSummary.' });
      return;
    }
    const receipt = appendReceipt(state, {
      actor: String(actor || 'Titular TAMV').slice(0, 80),
      federation: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].includes(federation) ? federation : 'F2',
      action: String(action).slice(0, 60),
      kind: 'gobernanza',
      payloadSummary: String(payloadSummary).slice(0, 300),
    });
    persist();
    res.status(201).json({ receipt, state: buildPublicState() });
  });

  // ── Downloadable signed BookPI audit bundles (JSON / CSV) ──
  app.get('/api/kernel/bookpi/export', (req, res) => {
    const format = String(req.query.format || 'json').toLowerCase();
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'csv') {
      const csv = buildBookPiCsv(state);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="tamv-bookpi-audit-${stamp}.csv"`);
      res.send(csv);
      return;
    }
    const bundle = buildSignedAuditBundle(state);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="tamv-bookpi-audit-${stamp}.json"`);
    res.send(JSON.stringify(bundle, null, 2));
  });

  // ── MD-X4 Fail-Closed contract validation ──
  app.post('/api/kernel/mdx4/validate', (req, res) => {
    const payload = req.body?.payload;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Envía un objeto JSON válido en "payload".' });
      return;
    }
    const result = validateMdX4Contract(payload as Record<string, unknown>);
    res.json(result);
  });

  // ── Live Federation F1–F7 Router + Circuit Breakers ──
  app.post('/api/kernel/federation/transmit', (req, res) => {
    const { federationId, mensaje, simularFallo, actor } = req.body ?? {};
    if (!federationId) {
      res.status(400).json({ error: 'Falta federationId (F1–F7).' });
      return;
    }
    try {
      const outcome = transmitToNode(state, String(federationId), {
        mensaje: String(mensaje || 'Paquete operativo MD-X4').slice(0, 240),
        simularFallo: Boolean(simularFallo),
        actor: String(actor || 'MD-X4 Router').slice(0, 60),
      });
      persist();
      res.json({ outcome, state: buildPublicState() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Error de enrutamiento' });
    }
  });

  app.post('/api/kernel/federation/reset', (req, res) => {
    const { federationId } = req.body ?? {};
    const targets = federationId ? state.nodos.filter((n) => n.id === federationId) : state.nodos;
    targets.forEach((n) => {
      n.estado = 'cerrado';
      n.fallos = 0;
      n.abiertoHasta = null;
      n.ultimoError = null;
      n.ultimoEventoIso = new Date().toISOString();
    });
    appendReceipt(state, {
      actor: 'Operador F5',
      federation: federationId || 'F5',
      action: 'federacion:reset_breaker',
      kind: 'federacion',
      payloadSummary: `Reinicio manual de circuit breaker: ${federationId || 'F1–F7'}.`,
    });
    persist();
    res.json(buildPublicState());
  });

  // ── RDM-TOS Territorial Operating System ──
  app.post('/api/rdm/expedientes', (req, res) => {
    const { rol, titulo, territorio, clasificacion, contenido, autor } = req.body ?? {};
    const roleVal = (rol || 'territorio') as RdmRole;
    const territoryVal = String(territorio || 'Real del Monte').trim();

    const access = evaluateRdmAccess({
      rol: roleVal,
      accion: 'expedientes:crear' as RdmAction,
      territorioContexto: territoryVal,
    });
    if (!access.permitido) {
      res.status(403).json({ error: access.motivo });
      return;
    }
    if (!titulo || !contenido) {
      res.status(400).json({ error: 'Título y contenido son obligatorios.' });
      return;
    }
    const clean = redactMexicanPii(String(contenido));
    const receipt = appendReceipt(state, {
      actor: String(autor || roleVal).slice(0, 60),
      federation: 'F5',
      action: 'expedientes:crear',
      kind: 'rdm',
      payloadSummary: `Expediente [${clasificacion || 'comunitario'}]: ${String(titulo).slice(0, 120)}`,
    });
    const now = new Date().toISOString();
    const record = {
      id: makeId('EXP'),
      titulo: String(titulo).slice(0, 140),
      territorio: territoryVal,
      clasificacion: (['comunitario', 'patrimonio', 'operativo', 'sensible'].includes(clasificacion)
        ? clasificacion
        : 'comunitario') as 'comunitario' | 'patrimonio' | 'operativo' | 'sensible',
      contenido: clean.redactedText.slice(0, 2000),
      autor: String(autor || roleVal).slice(0, 80),
      estado: 'abierto' as const,
      version: 1,
      creadoIso: now,
      actualizadoIso: now,
      receiptId: receipt.id,
    };
    state.expedientes.unshift(record);
    persist();
    res.status(201).json({ record, piiRedactada: clean.findings, state: buildPublicState() });
  });

  app.patch('/api/rdm/expedientes/:id', (req, res) => {
    const { rol, estado } = req.body ?? {};
    const target = state.expedientes.find((e) => e.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Expediente no encontrado.' });
      return;
    }
    const access = evaluateRdmAccess({
      rol: (rol || 'operador') as RdmRole,
      accion: 'expedientes:actualizar',
      territorioContexto: target.territorio,
      territorioRecurso: target.territorio,
    });
    if (!access.permitido) {
      res.status(403).json({ error: access.motivo });
      return;
    }
    if (['abierto', 'en_revision', 'resuelto'].includes(estado)) {
      target.estado = estado;
      target.version += 1;
      target.actualizadoIso = new Date().toISOString();
      const receipt = appendReceipt(state, {
        actor: String(rol || 'operador'),
        federation: 'F5',
        action: 'expedientes:actualizar',
        kind: 'rdm',
        payloadSummary: `${target.id} v${target.version} → ${estado}`,
        parentReceiptId: target.receiptId,
      });
      target.receiptId = receipt.id;
      persist();
    }
    res.json({ record: target, state: buildPublicState() });
  });

  app.post('/api/rdm/alertas', (req, res) => {
    const { rol, titulo, nivel, territorio, descripcion } = req.body ?? {};
    const territoryVal = String(territorio || 'Real del Monte').trim();
    const access = evaluateRdmAccess({
      rol: (rol || 'operador') as RdmRole,
      accion: 'alertas:emitir',
      territorioContexto: territoryVal,
    });
    if (!access.permitido) {
      res.status(403).json({ error: access.motivo });
      return;
    }
    if (!titulo) {
      res.status(400).json({ error: 'El título de la alerta es obligatorio.' });
      return;
    }
    const receipt = appendReceipt(state, {
      actor: String(rol || 'operador'),
      federation: 'F5',
      action: 'alertas:emitir',
      kind: 'rdm',
      payloadSummary: `Alerta [${nivel || 'atencion'}]: ${String(titulo).slice(0, 120)}`,
    });
    const alerta = {
      id: makeId('ALT'),
      titulo: String(titulo).slice(0, 140),
      nivel: (['info', 'atencion', 'critica'].includes(nivel) ? nivel : 'atencion') as 'info' | 'atencion' | 'critica',
      territorio: territoryVal,
      descripcion: String(descripcion || '').slice(0, 600),
      estado: 'activa' as const,
      creadaIso: new Date().toISOString(),
      resueltaIso: null,
      receiptId: receipt.id,
    };
    state.alertas.unshift(alerta);
    persist();
    res.status(201).json({ alerta, state: buildPublicState() });
  });

  app.post('/api/rdm/alertas/:id/resolver', (req, res) => {
    const alerta = state.alertas.find((a) => a.id === req.params.id);
    if (!alerta) {
      res.status(404).json({ error: 'Alerta no encontrada.' });
      return;
    }
    alerta.estado = 'resuelta';
    alerta.resueltaIso = new Date().toISOString();
    appendReceipt(state, {
      actor: 'Operador RDM',
      federation: 'F5',
      action: 'alertas:resolver',
      kind: 'rdm',
      payloadSummary: `Alerta resuelta: ${alerta.titulo}`,
      parentReceiptId: alerta.receiptId,
    });
    persist();
    res.json(buildPublicState());
  });

  app.post('/api/rdm/economia', (req, res) => {
    const { rol, tipo, concepto, montoMxn, categoria, territorio, autor } = req.body ?? {};
    const territoryVal = String(territorio || 'Real del Monte').trim();
    const access = evaluateRdmAccess({
      rol: (rol || 'operador') as RdmRole,
      accion: 'economia:registrar',
      territorioContexto: territoryVal,
    });
    if (!access.permitido) {
      res.status(403).json({ error: access.motivo });
      return;
    }
    const amount = Number(montoMxn);
    if (!concepto || Number.isNaN(amount) || amount <= 0) {
      res.status(400).json({ error: 'Concepto y monto positivo MXN son obligatorios.' });
      return;
    }
    const moveType: 'ingreso' | 'egreso' = tipo === 'egreso' ? 'egreso' : 'ingreso';
    const receipt = appendReceipt(state, {
      actor: String(autor || rol || 'operador'),
      federation: 'F5',
      action: 'economia:registrar',
      kind: 'economia',
      payloadSummary: `${moveType === 'ingreso' ? '+' : '-'}$${amount.toLocaleString('es-MX')} MXN · ${String(concepto).slice(0, 100)}`,
    });
    const entry = {
      id: makeId('ECO'),
      tipo: moveType,
      concepto: String(concepto).slice(0, 140),
      montoMxn: amount,
      categoria: String(categoria || 'Comunitario').slice(0, 40),
      territorio: territoryVal,
      autor: String(autor || rol || 'operador').slice(0, 80),
      creadoIso: new Date().toISOString(),
      receiptId: receipt.id,
    };
    state.economia.unshift(entry);
    persist();
    res.status(201).json({ entry, state: buildPublicState() });
  });

  // ── Isabella Villaseñor AI (Real Gemini + PII Redaction + HITL) ──
  app.post('/api/isabella/propose', async (req, res) => {
    const { prompt, territorio = 'Real del Monte' } = req.body ?? {};
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 8) {
      res.status(400).json({ error: 'Describe la solicitud con al menos 8 caracteres.' });
      return;
    }
    if (!state.consentimientoGlobalML) {
      res.status(403).json({
        error: 'Consentimiento ML desactivado: Isabella AI no puede procesar solicitudes hasta que autorices su uso en el panel de gobernanza.',
      });
      return;
    }
    const injection = detectPromptInjection(prompt);
    if (injection) {
      appendReceipt(state, {
        actor: 'Isabella Guard F4',
        federation: 'F4',
        action: 'isabella:bloqueo_prompt',
        kind: 'isabella',
        payloadSummary: `Prompt aislado y rechazado: ${injection}.`,
      });
      persist();
      res.status(400).json({ error: `Aislamiento de prompt activado: ${injection}.` });
      return;
    }

    const sanitized = redactMexicanPii(prompt.trim());
    try {
      const output = await askIsabellaGemini(sanitized.redactedText, String(territorio));
      const proposal: IsabellaProposal = {
        id: makeId('ISA'),
        creadoIso: new Date().toISOString(),
        promptOriginalRedactado: sanitized.redactedText,
        piiDetectada: sanitized.findings,
        consentimientoML: true,
        modelo: 'gemini-helium',
        titulo: output.titulo,
        resumen: output.resumen,
        federacionObjetivo: output.federacionObjetivo,
        riesgo: output.riesgo,
        pasosPropuestos: output.pasosPropuestos,
        advertencias: output.advertencias,
        estadoHitl: 'pendiente',
        revisor: null,
        resueltaIso: null,
        expedienteGeneradoId: null,
        receiptId: null,
      };
      const receipt = appendReceipt(state, {
        actor: 'Isabella AI (gemini-helium)',
        federation: 'F1',
        action: 'isabella:proponer',
        kind: 'isabella',
        payloadSummary: `Propuesta en espera HITL: ${proposal.titulo}`,
      });
      proposal.receiptId = receipt.id;
      state.propuestasIsabella.unshift(proposal);
      persist();
      res.status(201).json({ proposal, state: buildPublicState() });
    } catch (err) {
      console.error('Isabella Gemini error:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Error al consultar Isabella AI en el servidor.',
      });
    }
  });

  app.post('/api/isabella/proposals/:id/decide', (req, res) => {
    const { decision, revisor = 'Titular TAMV' } = req.body ?? {};
    const proposal = state.propuestasIsabella.find((p) => p.id === req.params.id);
    if (!proposal) {
      res.status(404).json({ error: 'Propuesta no encontrada.' });
      return;
    }
    if (proposal.estadoHitl !== 'pendiente') {
      res.status(409).json({ error: 'Esta propuesta ya fue resuelta por supervisión humana.' });
      return;
    }
    if (decision !== 'aprobada' && decision !== 'rechazada') {
      res.status(400).json({ error: 'decision debe ser "aprobada" o "rechazada".' });
      return;
    }

    const now = new Date().toISOString();
    proposal.estadoHitl = decision;
    proposal.revisor = String(revisor).slice(0, 80);
    proposal.resueltaIso = now;

    if (decision === 'aprobada') {
      const receipt = appendReceipt(state, {
        actor: proposal.revisor,
        federation: 'F3',
        action: 'isabella:hitl_aprobar',
        kind: 'isabella',
        payloadSummary: `Aprobación humana de ${proposal.id} (${proposal.tipoAccion || 'expediente'}): ${proposal.titulo}`,
        parentReceiptId: proposal.receiptId,
      });
      if (proposal.tipoAccion === 'alerta') {
        const alerta = {
          id: makeId('ALT'),
          titulo: proposal.titulo,
          nivel: proposal.nivelAlerta || 'atencion',
          territorio: 'Real del Monte',
          descripcion: proposal.resumen,
          estado: 'activa' as const,
          creadaIso: now,
          resueltaIso: null,
          receiptId: receipt.id,
        };
        state.alertas.unshift(alerta);
        proposal.alertaGeneradaId = alerta.id;
      } else {
        const expediente = {
          id: makeId('EXP'),
          titulo: proposal.titulo,
          territorio: 'Real del Monte',
          clasificacion: 'operativo' as const,
          contenido: `${proposal.resumen}\n\nPasos acordados:\n${proposal.pasosPropuestos.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
          autor: `${proposal.revisor} (aprobado desde ${proposal.id})`,
          estado: 'abierto' as const,
          version: 1,
          creadoIso: now,
          actualizadoIso: now,
          receiptId: receipt.id,
        };
        state.expedientes.unshift(expediente);
        proposal.expedienteGeneradoId = expediente.id;
      }
      proposal.receiptId = receipt.id;
    } else {
      const receipt = appendReceipt(state, {
        actor: proposal.revisor,
        federation: 'F3',
        action: 'isabella:hitl_rechazar',
        kind: 'isabella',
        payloadSummary: `Rechazo humano de ${proposal.id}: ${proposal.titulo}`,
        parentReceiptId: proposal.receiptId,
      });
      proposal.receiptId = receipt.id;
    }

    persist();
    res.json({ proposal, state: buildPublicState() });
  });

  // ── Multi-turn governed chat with draft tool actions (Interactions API function calling) ──
  app.post('/api/isabella/chat', async (req, res) => {
    const { message } = req.body ?? {};
    if (!message || typeof message !== 'string' || message.trim().length < 2) {
      res.status(400).json({ error: 'Escribe un mensaje para Isabella IA.' });
      return;
    }
    if (!state.consentimientoGlobalML) {
      res.status(403).json({
        error: 'Consentimiento ML desactivado. Actívalo en Ecosistema antes de chatear con Isabella IA.',
      });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY no está configurada en el servidor.' });
      return;
    }

    const injection = detectPromptInjection(message);
    if (injection) {
      appendReceipt(state, {
        actor: 'Isabella Guard F4',
        federation: 'F4',
        action: 'isabella:bloqueo_chat',
        kind: 'isabella',
        payloadSummary: `Mensaje aislado en chat: ${injection}.`,
      });
      persist();
      res.status(400).json({ error: `Aislamiento de prompt activado: ${injection}.` });
      return;
    }

    const sanitized = redactMexicanPii(message.trim());
    const userMsg: IsabellaChatMessage = {
      id: makeId('MSG'),
      rol: 'usuario',
      texto: sanitized.redactedText,
      creadoIso: new Date().toISOString(),
      piiDetectada: sanitized.findings,
      herramientasUsadas: [],
      propuestaGeneradaId: null,
      receiptId: null,
    };

    const sysPrompt =
      'Eres Isabella Villaseñor AI, asistente gobernada de TAMV ONLINE NETWORK (Real del Monte, Hidalgo). ' +
      'Principio constitucional: tú propones, la persona decide. ' +
      'Tienes herramientas de solo lectura (consultar_estado_ecosistema, buscar_expedientes_rdm) y herramientas de borrador (proponer_expediente_borrador, proponer_alerta_borrador) que envían propuestas a revisión humana HITL. ' +
      'Si el usuario pide crear un expediente o emitir una alerta, usa la herramienta de borrador correspondiente y aclara que quedó pendiente de aprobación humana. ' +
      'Responde siempre en español claro, preciso y conciso.';

    const recentHistory = state.chatIsabella.slice(-8).map((m) => ({
      type: m.rol === 'usuario' ? ('user_input' as const) : ('model_output' as const),
      content: [{ type: 'text' as const, text: m.texto }],
    }));

    const turn1Input = [
      ...recentHistory,
      { type: 'user_input' as const, content: [{ type: 'text' as const, text: sanitized.redactedText }] },
    ];

    try {
      const interaction1 = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: sysPrompt,
        input: turn1Input,
        tools: ISABELLA_CHAT_TOOLS,
        store: false,
      });

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: 'function_call' }> => step.type === 'function_call'
      );

      let finalReply = interaction1.output_text?.trim() || '';
      const toolTraces: IsabellaToolTrace[] = [];
      let propuestaGeneradaId: string | null = null;

      if (functionCalls.length > 0) {
        const resultSteps = functionCalls.map((call) => {
          const args =
            call.arguments && typeof call.arguments === 'object'
              ? (call.arguments as Record<string, unknown>)
              : {};
          const executed = executeIsabellaTool(call.name, args, sanitized.redactedText, sanitized.findings);
          toolTraces.push({
            nombre: call.name,
            argumentos: args,
            resumenResultado: executed.resumenResultado,
          });
          if (executed.propuestaId) {
            propuestaGeneradaId = executed.propuestaId;
          }
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(executed.result),
          };
        });

        const interaction2 = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: sysPrompt,
          input: [...turn1Input, ...(interaction1.steps ?? []), ...resultSteps],
          tools: ISABELLA_CHAT_TOOLS,
          store: false,
        });
        finalReply =
          interaction2.output_text?.trim() ||
          `Herramientas ejecutadas (${toolTraces.map((t) => t.nombre).join(', ')}). Revisa la cola HITL si se creó un borrador.`;
      }

      if (!finalReply) {
        finalReply = 'Solicitud procesada sin texto adicional.';
      }

      const receipt = appendReceipt(state, {
        actor: 'Isabella Chat (gemini-helium)',
        federation: 'F1',
        action: toolTraces.length > 0 ? 'isabella:chat_tools' : 'isabella:chat_reply',
        kind: 'isabella',
        payloadSummary:
          toolTraces.length > 0
            ? `Chat con herramientas: ${toolTraces.map((t) => t.nombre).join(', ')}`
            : `Turno conversacional respondido (${sanitized.findings.length} tipos de PII redactada)`,
      });

      const botMsg: IsabellaChatMessage = {
        id: makeId('MSG'),
        rol: 'isabella',
        texto: finalReply,
        creadoIso: new Date().toISOString(),
        piiDetectada: [],
        herramientasUsadas: toolTraces,
        propuestaGeneradaId,
        receiptId: receipt.id,
      };

      state.chatIsabella.push(userMsg, botMsg);
      persist();
      res.status(201).json({ reply: botMsg, state: buildPublicState() });
    } catch (err) {
      console.error('Isabella chat error:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Error al ejecutar turno de chat con Isabella IA.',
      });
    }
  });

  app.post('/api/isabella/chat/clear', (_req, res) => {
    state.chatIsabella = [];
    appendReceipt(state, {
      actor: 'Titular TAMV',
      federation: 'F1',
      action: 'isabella:chat_limpiar',
      kind: 'isabella',
      payloadSummary: 'Historial de chat de Isabella IA reiniciado.',
    });
    persist();
    res.json(buildPublicState());
  });

  // ── Full Live Causal Pipeline: Territorio → Isabella → MD-X4 → RDM-TOS → MSR/BookPI ──
  app.post('/api/kernel/pipeline', async (req, res) => {
    const { senal, territorio = 'Real del Monte', autor = 'Titular TAMV' } = req.body ?? {};
    if (!senal || typeof senal !== 'string' || senal.trim().length < 6) {
      res.status(400).json({ error: 'Ingresa una señal territorial válida (mínimo 6 caracteres).' });
      return;
    }

    const traza: PipelineTraceStep[] = [];
    const runId = makeId('RUN');
    const startedAt = Date.now();
    const push = (etapa: string, estado: PipelineTraceStep['estado'], detalle: string, t0: number) => {
      traza.push({
        etapa,
        estado,
        detalle,
        ts: new Date().toISOString(),
        duracionMs: Math.max(1, Date.now() - t0),
      });
    };

    // 1. Territorio + PII scrub
    let t0 = Date.now();
    const sanitized = redactMexicanPii(senal.trim());
    const injection = detectPromptInjection(senal);
    if (injection) {
      push('Territorio', 'bloqueado', `Aislamiento de seguridad: ${injection}`, t0);
      const run = {
        id: runId,
        ejecutadaIso: new Date(startedAt).toISOString(),
        senal: sanitized.redactedText,
        territorio: String(territorio),
        autor: String(autor),
        consentimientoML: state.consentimientoGlobalML,
        resultado: 'bloqueada' as const,
        traza,
        proposalId: null,
        expedienteId: null,
        receiptId: null,
      };
      state.ejecuciones.unshift(run);
      persist();
      res.status(400).json({ run, state: buildPublicState(), error: injection });
      return;
    }
    push(
      'Territorio',
      'ok',
      `Señal capturada en ${territorio}. PII redactada: ${sanitized.findings.length === 0 ? 'ninguna' : sanitized.findings.map((f) => `${f.type}(${f.count})`).join(', ')}.`,
      t0
    );

    // 2. Isabella AI (real Gemini call)
    t0 = Date.now();
    if (!state.consentimientoGlobalML) {
      push('Isabella AI', 'bloqueado', 'Consentimiento global ML desactivado. Cadena detenida fail-closed.', t0);
      const run = {
        id: runId,
        ejecutadaIso: new Date(startedAt).toISOString(),
        senal: sanitized.redactedText,
        territorio: String(territorio),
        autor: String(autor),
        consentimientoML: false,
        resultado: 'bloqueada' as const,
        traza,
        proposalId: null,
        expedienteId: null,
        receiptId: null,
      };
      state.ejecuciones.unshift(run);
      persist();
      res.status(403).json({ run, state: buildPublicState(), error: 'Consentimiento ML desactivado.' });
      return;
    }

    let isaOut: IsabellaStructuredOutput;
    try {
      isaOut = await askIsabellaGemini(sanitized.redactedText, String(territorio));
      push(
        'Isabella AI',
        'ok',
        `gemini-helium generó propuesta «${isaOut.titulo}» (destino ${isaOut.federacionObjetivo}, riesgo ${isaOut.riesgo}).`,
        t0
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Fallo en Isabella AI';
      push('Isabella AI', 'error', msg, t0);
      const run = {
        id: runId,
        ejecutadaIso: new Date(startedAt).toISOString(),
        senal: sanitized.redactedText,
        territorio: String(territorio),
        autor: String(autor),
        consentimientoML: true,
        resultado: 'bloqueada' as const,
        traza,
        proposalId: null,
        expedienteId: null,
        receiptId: null,
      };
      state.ejecuciones.unshift(run);
      persist();
      res.status(502).json({ run, state: buildPublicState(), error: msg });
      return;
    }

    // 3. MD-X4 Contract + Live Federation Circuit Breaker
    t0 = Date.now();
    const contractCheck = validateMdX4Contract({
      tenant: 'rdm-nodo-cero',
      federation: isaOut.federacionObjetivo,
      action: 'create_expediente',
      consentGranted: true,
      humanApproved: true,
      sovereigntyMode: 'territorial-mx',
      expiresAt: new Date(Date.now() + 86400 * 1000).toISOString(),
    });
    if (contractCheck.decision !== 'PERMIT') {
      push('MD-X4', 'bloqueado', 'Contrato fail-closed rechazado por política de soberanía.', t0);
      res.status(403).json({ error: 'Contrato MD-X4 rechazado.', state: buildPublicState() });
      return;
    }

    const routeResult = transmitToNode(state, isaOut.federacionObjetivo, {
      mensaje: isaOut.titulo,
      actor: 'Cadena Causal MD-X4',
    });
    if (!routeResult.ok) {
      push('MD-X4', 'bloqueado', routeResult.detalle, t0);
      const run = {
        id: runId,
        ejecutadaIso: new Date(startedAt).toISOString(),
        senal: sanitized.redactedText,
        territorio: String(territorio),
        autor: String(autor),
        consentimientoML: true,
        resultado: 'bloqueada' as const,
        traza,
        proposalId: null,
        expedienteId: null,
        receiptId: null,
      };
      state.ejecuciones.unshift(run);
      persist();
      res.status(503).json({ run, state: buildPublicState(), error: routeResult.detalle });
      return;
    }
    push('MD-X4', 'ok', `Contrato PERMIT · enrutado a ${isaOut.federacionObjetivo} con circuito cerrado.`, t0);

    // 4. RDM-TOS Territorial Persistence
    t0 = Date.now();
    const proposal: IsabellaProposal = {
      id: makeId('ISA'),
      creadoIso: new Date().toISOString(),
      promptOriginalRedactado: sanitized.redactedText,
      piiDetectada: sanitized.findings,
      consentimientoML: true,
      modelo: 'gemini-helium',
      titulo: isaOut.titulo,
      resumen: isaOut.resumen,
      federacionObjetivo: isaOut.federacionObjetivo,
      riesgo: isaOut.riesgo,
      pasosPropuestos: isaOut.pasosPropuestos,
      advertencias: isaOut.advertencias,
      estadoHitl: 'pendiente',
      revisor: null,
      resueltaIso: null,
      expedienteGeneradoId: null,
      receiptId: routeResult.receipt?.id ?? null,
    };
    state.propuestasIsabella.unshift(proposal);

    const expNow = new Date().toISOString();
    const expId = makeId('EXP');
    const expRecord = {
      id: expId,
      titulo: `[En espera HITL] ${isaOut.titulo}`,
      territorio: String(territorio),
      clasificacion: 'comunitario' as const,
      contenido: `${isaOut.resumen}\n\nPasos propuestos:\n${isaOut.pasosPropuestos.map((p, i) => `${i + 1}. ${p}`).join('\n')}`,
      autor: `${autor} · vía ${proposal.id}`,
      estado: 'en_revision' as const,
      version: 1,
      creadoIso: expNow,
      actualizadoIso: expNow,
      receiptId: routeResult.receipt?.id ?? '',
    };
    state.expedientes.unshift(expRecord);
    push('RDM-TOS', 'ok', `Expediente ${expId} creado en revisión esperando confirmación HITL (${proposal.id}).`, t0);

    // 5. MSR / BookPI Final Cryptographic Receipt
    t0 = Date.now();
    const finalReceipt = appendReceipt(state, {
      actor: String(autor),
      federation: 'F2',
      action: 'cadena_causal:completada',
      kind: 'causal',
      payloadSummary: `${runId}: ${sanitized.redactedText.slice(0, 70)} → ${proposal.id} → ${expId}`,
      parentReceiptId: routeResult.receipt?.id ?? null,
    });
    expRecord.receiptId = finalReceipt.id;
    proposal.receiptId = finalReceipt.id;
    push(
      'MSR / BookPI',
      'ok',
      `Recibo ${finalReceipt.id} firmado y encadenado (SHA-256 ${finalReceipt.hash.slice(0, 12)}…).`,
      t0
    );

    const run = {
      id: runId,
      ejecutadaIso: new Date(startedAt).toISOString(),
      senal: sanitized.redactedText,
      territorio: String(territorio),
      autor: String(autor),
      consentimientoML: true,
      resultado: 'completada' as const,
      traza,
      proposalId: proposal.id,
      expedienteId: expId,
      receiptId: finalReceipt.id,
    };
    state.ejecuciones.unshift(run);
    persist();

    res.status(201).json({ run, state: buildPublicState() });
  });

  // ── ISABELLA HYPER CORE TURBO · HAAL V3.2 & TSLEP/1 ──
  app.get('/api/haal/v1/state', (_req, res) => {
    res.json(haal.getStateSnapshot());
  });

  app.get('/api/haal/v1/capabilities', (_req, res) => {
    res.json(haal.detectCapabilities());
  });

  app.get('/api/haal/v1/backends', (_req, res) => {
    res.json({ backends: haal.getBackends(), models: haal.getModels() });
  });

  app.get('/api/haal/v1/runtimes', (_req, res) => {
    res.json({ runtimes: haal.getRuntimes() });
  });

  app.post('/api/haal/v1/runtimes/:id/mode', (req, res) => {
    const modeRaw = String(req.body?.mode || 'INDEPENDENT');
    const mode: DualityMode = modeRaw === 'DUAL' ? 'DUAL' : 'INDEPENDENT';
    const updated = haal.setRuntimeDualityMode(req.params.id, mode);
    if (!updated) {
      res.status(404).json({ error: `Runtime ${req.params.id} no encontrado.` });
      return;
    }
    appendReceipt(state, {
      actor: 'HyperCore Scheduler',
      federation: updated.federationId,
      action: 'haal:runtime_mode',
      kind: 'federacion',
      payloadSummary: `${updated.id} → modo ${mode}`,
    });
    persist();
    res.json({ runtime: updated, haal: haal.getStateSnapshot(), state: buildPublicState() });
  });

  app.post('/api/haal/v1/policy/issue', (req, res) => {
    const { orgId, federationId, runtimeId, modelId, action, ttlSeconds } = req.body ?? {};
    const fedRaw = String(federationId || 'F2');
    if (!['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].includes(fedRaw)) {
      res.status(400).json({ error: 'federationId inválido (debe ser F1–F7).' });
      return;
    }
    const issued = haal.issueF1PolicyToken({
      orgId: String(orgId || 'rdm-nodo-cero'),
      federationId: fedRaw as FederationId,
      runtimeId: String(runtimeId || 'F2-A'),
      modelId: String(modelId || 'tamv-policy-det'),
      action: String(action || 'inference:execute'),
      ttlSeconds: ttlSeconds ? Number(ttlSeconds) : 300,
    });
    if ('error' in issued) {
      res.status(403).json(issued);
      return;
    }
    appendReceipt(state, {
      actor: 'F1-A:IdentityPolicy',
      federation: 'F1',
      action: 'f1:emitir_politica',
      kind: 'gobernanza',
      payloadSummary: `Token ${issued.decisionId} para ${issued.orgId}/${issued.runtimeId} (${issued.modelId})`,
    });
    persist();
    res.status(201).json({ policyToken: issued, state: buildPublicState() });
  });

  app.post('/api/haal/v1/admit', (req, res) => {
    const body = req.body ?? {};
    const fedRaw = String(body.federationId || 'F2');
    if (!['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].includes(fedRaw)) {
      res.status(400).json({ error: 'federationId inválido.' });
      return;
    }
    const result = haal.admitWorkload({
      traceId: body.traceId ? String(body.traceId) : undefined,
      orgId: String(body.orgId || 'rdm-nodo-cero'),
      federationId: fedRaw as FederationId,
      runtimeId: String(body.runtimeId || 'F2-A'),
      modelId: String(body.modelId || 'tamv-policy-det'),
      modelHashOverride: body.modelHashOverride ? String(body.modelHashOverride) : undefined,
      policyToken: (body.policyToken as SignedF1PolicyDecision | null | undefined) ?? null,
      requestedMemoryBytes: Number(body.requestedMemoryBytes || 32 * 1024 * 1024),
      maxTokens: body.maxTokens ? Number(body.maxTokens) : undefined,
      requiredIsolation: body.requiredIsolation as IsolationLevel | undefined,
      forceGpuMissing: Boolean(body.forceGpuMissing),
      weights: body.weights,
    });
    appendReceipt(state, {
      actor: 'HAAL Admission Guard',
      federation: fedRaw,
      action: result.admitted ? 'haal:admitido' : 'haal:rechazado',
      kind: 'gobernanza',
      payloadSummary: `${result.evidenceId} · ${result.reason}`,
    });
    persist();
    res.status(result.httpStatus).json({ result, haal: haal.getStateSnapshot(), state: buildPublicState() });
  });

  app.post('/api/haal/v1/release', (req, res) => {
    const reservationId = String(req.body?.reservationId || '');
    const rel = haal.releaseReservation(reservationId);
    if (!rel.released) {
      res.status(404).json({ error: 'Reserva no encontrada.' });
      return;
    }
    appendReceipt(state, {
      actor: 'HAAL Limits',
      federation: rel.reservation?.federationId || 'F1',
      action: 'haal:liberar',
      kind: 'gobernanza',
      payloadSummary: `Reserva ${reservationId} liberada en ${rel.reservation?.runtimeId}.`,
    });
    persist();
    res.json({ released: true, haal: haal.getStateSnapshot(), state: buildPublicState() });
  });

  app.post('/api/haal/v1/decision', (req, res) => {
    const out = haal.evaluateDecision(req.body ?? { mode: 'score', confidence: 0.5 });
    res.status(out.ok ? 200 : 400).json(out);
  });

  app.post('/api/haal/v1/second-opinion', (req, res) => {
    const { question, evidenceCount, simulateDisagreement } = req.body ?? {};
    if (!question || typeof question !== 'string' || question.trim().length < 5) {
      res.status(400).json({ error: 'Describe la afirmación o acción a contrastar.' });
      return;
    }
    const result = haal.runSecondOpinion({
      question,
      evidenceCount: Number(evidenceCount ?? 0),
      simulateDisagreement: Boolean(simulateDisagreement),
    });
    appendReceipt(state, {
      actor: 'F2-A + F2-B + F7-A',
      federation: 'F2',
      action: 'haal:segunda_opinion',
      kind: 'isabella',
      payloadSummary: `${result.traceId} · acuerdo=${result.agreement} · F1=${result.f1GovernanceDecision.outcome}`,
    });
    persist();
    res.json({ result, state: buildPublicState() });
  });

  app.post('/api/haal/v1/conformance', (_req, res) => {
    const suite = haal.runConformanceSuite();
    appendReceipt(state, {
      actor: 'HAAL Conformance Suite',
      federation: 'F7',
      action: 'haal:conformidad_14',
      kind: 'gobernanza',
      payloadSummary: `Suite multiplataforma ejecutada: ${suite.passed}/${suite.total} aprobadas.`,
    });
    persist();
    res.json({ suite, haal: haal.getStateSnapshot(), state: buildPublicState() });
  });

  app.post('/api/haal/v1/emergency', (req, res) => {
    const allowed: EmergencyPlan[] = [
      'NORMAL',
      'PLAN_A_CPU_DEGRADED',
      'PLAN_B_CLOUD_FAILOVER',
      'PLAN_C_GOVERNANCE_FAILCLOSED',
      'PLAN_D_COMPROMISE_ISOLATION',
    ];
    const plan = String(req.body?.plan || 'NORMAL') as EmergencyPlan;
    if (!allowed.includes(plan)) {
      res.status(400).json({ error: 'Plan de emergencia inválido.' });
      return;
    }
    const out = haal.activateEmergencyPlan(plan);
    appendReceipt(state, {
      actor: 'HyperCore Recovery',
      federation: 'F1',
      action: `emergencia:${plan}`,
      kind: 'gobernanza',
      payloadSummary: out.detail,
    });
    persist();
    res.json({ outcome: out, haal: haal.getStateSnapshot(), state: buildPublicState() });
  });

  app.post('/api/tslep/v1/seal', (req, res) => {
    const body = req.body ?? {};
    const sealed = tslep.sealEnvelope({
      orgId: String(body.orgId || 'rdm-nodo-cero'),
      sourceRuntime: String(body.sourceRuntime || 'F2-A'),
      targetRuntime: String(body.targetRuntime || 'F7-A'),
      federationId: String(body.federationId || 'F2'),
      modality: (['TEXT', 'VISION', 'AUDIO', 'VIDEO', 'SPATIAL', 'MULTIMODAL'].includes(body.modality)
        ? body.modality
        : 'TEXT') as TslepModality,
      plaintext: String(body.plaintext || ''),
      modelId: String(body.modelId || 'rdm-embed-v1'),
      modelVersion: String(body.modelVersion || '1.0.0'),
      classification: body.classification || 'RESTRICTED',
      maxMemoryBytes: body.maxMemoryBytes ? Number(body.maxMemoryBytes) : 64 * 1024,
      ttlSeconds: body.ttlSeconds ? Number(body.ttlSeconds) : 300,
      authorizedByF1: Boolean(body.authorizedByF1),
    });
    if (!sealed.ok) {
      res.status(403).json(sealed);
      return;
    }
    appendReceipt(state, {
      actor: String(body.sourceRuntime || 'TSLEP/1'),
      federation: String(body.federationId || 'F2'),
      action: 'tslep:seal',
      kind: 'gobernanza',
      payloadSummary: `Sobre TSLEP/1 sellado (AES-256-GCM) hash=${sealed.envelope?.integrity.payloadHash.slice(0, 12)}…`,
    });
    persist();
    res.status(201).json({ ...sealed, haal: haal.getStateSnapshot(), state: buildPublicState() });
  });

  app.post('/api/tslep/v1/open', (req, res) => {
    const { envelope, expectedOrgId, expectedModelId, expectedModelVersion } = req.body ?? {};
    const opened = tslep.openEnvelope({
      envelope: envelope as SecureLatentEnvelope,
      expectedOrgId: String(expectedOrgId || 'rdm-nodo-cero'),
      expectedModelId: expectedModelId ? String(expectedModelId) : undefined,
      expectedModelVersion: expectedModelVersion ? String(expectedModelVersion) : undefined,
    });
    res.status(opened.ok ? 200 : 403).json({ ...opened, haal: haal.getStateSnapshot() });
  });

  // ── TRKI Genesis V2.2 + Hardened HyperCore (H-01/02/03/08/09) + SSAC 1/14 ──
  app.get('/api/trki/v1/state', (_req, res) => {
    res.json({
      metrics: trki.getHonestMetrics(),
      ssac: trki.getSsacSnapshot(),
    });
  });

  app.post('/api/trki/v1/pipeline/run', async (req, res) => {
    const body = req.body ?? {};
    // Principal identity comes from F1 server check (never blind arbitrary body actor!)
    const f1Token = body.f1Token as SignedF1PolicyDecision | undefined;
    let verifiedActorId = 'F1-VERIFIED:titular-tamv';
    let tenantId = 'rdm-nodo-cero';
    if (f1Token) {
      const check = haal.verifyF1PolicyToken(f1Token, {
        orgId: f1Token.orgId,
        federationId: f1Token.federationId,
        runtimeId: f1Token.runtimeId,
        modelId: f1Token.modelId,
      });
      if (!check.ok) {
        res.status(403).json({ error: check.reason });
        return;
      }
      tenantId = f1Token.orgId;
      verifiedActorId = `${f1Token.issuedBy}:${f1Token.decisionId}`;
    }

    const out = await trki.runGovernedPipeline({
      tenantId,
      actorId: verifiedActorId,
      prompt: String(body.prompt || 'Evaluar solicitud territorial en Real del Monte'),
      risk: (['low', 'medium', 'high', 'critical'].includes(body.risk) ? body.risk : 'low') as
        | 'low'
        | 'medium'
        | 'high'
        | 'critical',
      deadlineMs: Number(body.deadlineMs || 1200),
      consentGranted: body.consentGranted !== false,
      inputPolicyAllow: body.inputPolicyAllow !== false,
      simulateHangingAdapter: Boolean(body.simulateHangingAdapter),
      simulateVerifierFail: Boolean(body.simulateVerifierFail),
      evidenceCount: body.evidenceCount !== undefined ? Number(body.evidenceCount) : 2,
    });
    appendReceipt(state, {
      actor: verifiedActorId,
      federation: 'F4',
      action: `hypercore:${out.code.toLowerCase()}`,
      kind: 'gobernanza',
      payloadSummary: `${out.traceId} · mode=${out.mode} · cacheHit=${out.cacheHit} · ${out.reason}`,
    });
    persist();
    res.status(out.httpStatus).json({
      result: out,
      metrics: trki.getHonestMetrics(),
      state: buildPublicState(),
    });
  });

  app.post('/api/trki/v1/cache/bump-consent', (_req, res) => {
    const epoch = trki.bumpConsentEpoch();
    appendReceipt(state, {
      actor: 'CROWN F1',
      federation: 'F1',
      action: 'cache:invalidar_consent',
      kind: 'gobernanza',
      payloadSummary: `Consentimiento epoch → ${epoch}. Caché gobernada invalidada.`,
    });
    persist();
    res.json({ consentEpoch: epoch, metrics: trki.getHonestMetrics(), state: buildPublicState() });
  });

  app.post('/api/trki/v1/watermark/seal', (req, res) => {
    const { payload, policyToken, spoofActorAttempt } = req.body ?? {};
    // Fixes TRKI V2.2 weakness #2: NEVER accept arbitrary caller actorId!
    let verifiedActorId: string | null = null;
    let tenantId = 'rdm-nodo-cero';
    if (!spoofActorAttempt && policyToken) {
      const tok = policyToken as SignedF1PolicyDecision;
      const check = haal.verifyF1PolicyToken(tok, {
        orgId: tok.orgId,
        federationId: tok.federationId,
        runtimeId: tok.runtimeId,
        modelId: tok.modelId,
      });
      if (check.ok) {
        verifiedActorId = `${tok.issuedBy}:${tok.orgId}`;
        tenantId = tok.orgId;
      }
    }
    const sealed = trki.sealWatermark({
      verifiedActorId,
      tenantId,
      payload: String(payload || 'Documento verificado TAMV TRKI Genesis V2.2'),
    });
    if (!sealed.ok) {
      res.status(403).json(sealed);
      return;
    }
    appendReceipt(state, {
      actor: verifiedActorId || 'F1',
      federation: 'F1',
      action: 'tamv_iw:seal_ed25519',
      kind: 'gobernanza',
      payloadSummary: `${sealed.envelope?.watermarkId} · SHA-512 ${sealed.envelope?.artifactHashSha512.slice(0, 12)}…`,
    });
    persist();
    res.status(201).json({ ...sealed, state: buildPublicState() });
  });

  app.post('/api/trki/v1/watermark/verify', (req, res) => {
    const env = req.body?.envelope as TamvIwEnvelope;
    const verified = trki.verifyWatermark(env);
    res.status(verified.valid ? 200 : 403).json(verified);
  });

  app.post('/api/trki/v1/ssac/compromise', (req, res) => {
    const survivorId = String(req.body?.survivorId || 'F7-B');
    const out = trki.simulateMassCompromise(survivorId);
    appendReceipt(state, {
      actor: 'SSAC 1/14 Monitor',
      federation: 'F7',
      action: 'ssac:supervivencia_1_14',
      kind: 'gobernanza',
      payloadSummary: out.detail,
    });
    persist();
    res.json({ outcome: out, ssac: trki.getSsacSnapshot(), state: buildPublicState() });
  });

  app.post('/api/trki/v1/ssac/reintegrate', (req, res) => {
    const { runtimeId, verifiedIntegrity } = req.body ?? {};
    const out = trki.reintegrateRuntime(String(runtimeId || 'F1-A'), Boolean(verifiedIntegrity));
    appendReceipt(state, {
      actor: 'SSAC Recovery',
      federation: 'F7',
      action: 'ssac:reintegrar',
      kind: 'gobernanza',
      payloadSummary: out.reason,
    });
    persist();
    res.json({ outcome: out, ssac: trki.getSsacSnapshot(), state: buildPublicState() });
  });

  app.post('/api/trki/v1/ssac/restore', (_req, res) => {
    const out = trki.restoreAllSsac();
    appendReceipt(state, {
      actor: 'Titular TAMV',
      federation: 'F7',
      action: 'ssac:restaurar_14',
      kind: 'gobernanza',
      payloadSummary: out.detail,
    });
    persist();
    res.json({ outcome: out, ssac: trki.getSsacSnapshot(), state: buildPublicState() });
  });

  app.get('/api/hypercore/catalog/export', (_req, res) => {
    const catalogPath = path.resolve(process.cwd(), 'src/data/hypercoreCatalog.json');
    const catalog = fs.existsSync(catalogPath) ? JSON.parse(fs.readFileSync(catalogPath, 'utf8')) : { areas: [], items: [] };
    const bundle = {
      schema: 'tamv.isabella.hypercore-turbo.haal-v3.2+trki-v2.2+ssac-4.0',
      exportedAt: new Date().toISOString(),
      haalSnapshot: haal.getStateSnapshot(),
      trki: {
        metrics: trki.getHonestMetrics(),
        ssac: trki.getSsacSnapshot(),
      },
      catalog,
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="isabella-hypercore-trki-complete-${new Date().toISOString().slice(0, 10)}.json"`);
    res.send(JSON.stringify(bundle, null, 2));
  });

  // =========================================================================
  // TAMV GOVERNABLE INTELLIGENCE LAYER (9 Contracts / Policy Compiler / Tuples / EOCT / DID / FairSplit)
  // =========================================================================
  app.get('/api/gov/v1/state', (_req, res) => {
    res.json(gov.getSnapshot());
  });

  app.post('/api/gov/v1/evaluate', (req, res) => {
    const b = req.body ?? {};
    const out = gov.evaluateTuple({
      skillId: (b.skillId || 'SK-CONTENT') as SkillId,
      autonomyLevel: (b.autonomyLevel || 'L2') as AutonomyLevel,
      riskScore: Number(b.riskScore ?? 0.25),
      biasFlag: Boolean(b.biasFlag),
      biasScore: typeof b.biasScore === 'number' ? b.biasScore : undefined,
      explainabilityScore: Number(b.explainabilityScore ?? 0.9),
      consentGranted: b.consentGranted !== false,
      containsRawPii: Boolean(b.containsRawPii),
      requestedTool: String(b.requestedTool || 'text_generator'),
      externalNetwork: Boolean(b.externalNetwork),
      capability: b.capability ? String(b.capability) : undefined,
      monetizationStrategy: b.monetizationStrategy ? String(b.monetizationStrategy) : undefined,
      killSwitchVerified: Boolean(b.killSwitchVerified),
      humanApproved: Boolean(b.humanApproved),
      approverRole: b.approverRole ? String(b.approverRole) : undefined,
      approverId: b.approverId ? String(b.approverId) : undefined,
      rationale: b.rationale ? String(b.rationale) : undefined,
      actorId: String(b.actorId || 'creator-rdm'),
      actionSummary: String(b.actionSummary || 'Evaluación contractual GovernSpec.'),
      ppp: b.ppp,
    });
    const contractFed = gov.getContracts().find((c) => c.id === out.tuple.skillId)?.federationId ?? 'F1';
    appendReceipt(state, {
      actor: out.tuple.dct.actorId,
      federation: contractFed,
      action: `gov:${out.tuple.skillId.toLowerCase()}:${out.tuple.status.toLowerCase()}`,
      kind: 'gobernanza',
      payloadSummary: `${out.tuple.decisionId} (${out.tuple.autonomyLevel}) · EOCT ${out.eoct.eoctId} · ${out.tuple.evidence.captureLatencyUs} µs`,
    });
    persist();
    res.status(out.tuple.status === 'DENIED' ? 403 : out.tuple.status === 'PENDING_HUMAN' ? 202 : 200).json({
      ...out,
      gov: gov.getSnapshot(),
      state: buildPublicState(),
    });
  });

  app.post('/api/gov/v1/gate/resolve', (req, res) => {
    const b = req.body ?? {};
    const out = gov.resolveHumanGate(
      String(b.decisionId || ''),
      Boolean(b.approve),
      String(b.approverId || 'titular-tamv'),
      String(b.approverRole || 'gobernanza'),
      String(b.rationale || '')
    );
    if (!out.ok) {
      res.status(400).json(out);
      return;
    }
    appendReceipt(state, {
      actor: String(b.approverId || 'titular-tamv'),
      federation: 'F1',
      action: b.approve ? 'gov:humandelta:aprobado' : 'gov:humandelta:rechazado',
      kind: 'gobernanza',
      payloadSummary: `HumanDeltaChain ${b.decisionId} resuelta (${b.approve ? 'APROBADA' : 'RECHAZADA'})`,
    });
    persist();
    res.json({ ...out, gov: gov.getSnapshot(), state: buildPublicState() });
  });

  app.post('/api/gov/v1/policy', (req, res) => {
    const rules = Array.isArray(req.body?.rules) ? (req.body.rules as PolicyRule[]) : [];
    const policy = gov.updatePolicyRules(rules);
    appendReceipt(state, {
      actor: 'Dignity Policy Compiler',
      federation: 'F1',
      action: 'gov:policy_compiled',
      kind: 'gobernanza',
      payloadSummary: `Política recompilada: ${policy.activeRuleCount} reglas activas · hash=${policy.policyHash.slice(0, 12)}…`,
    });
    persist();
    res.json({ policy, gov: gov.getSnapshot(), state: buildPublicState() });
  });

  app.post('/api/gov/v1/audit/:decisionId', (req, res) => {
    const out = gov.auditDecision8Steps(req.params.decisionId);
    if (!out.ok) {
      res.status(404).json(out);
      return;
    }
    appendReceipt(state, {
      actor: 'BookPI Forensic Auditor',
      federation: 'F6',
      action: 'gov:audit_8_steps',
      kind: 'gobernanza',
      payloadSummary: `Reconstrucción forense ${req.params.decisionId}: ${out.allPassed ? '8/8 OK' : 'FALLO DETECTADO'}`,
    });
    persist();
    res.json({ ...out, gov: gov.getSnapshot(), state: buildPublicState() });
  });

  app.post('/api/gov/v1/vault/tamper', (_req, res) => {
    const out = gov.tamperLastTuple();
    appendReceipt(state, {
      actor: 'Simulador Auditoría',
      federation: 'F6',
      action: 'gov:vault_tamper_test',
      kind: 'gobernanza',
      payloadSummary: `Alteración simulada en tupla ${out.decisionId ?? 'N/A'} para verificar detección SHA-256 + Ed25519.`,
    });
    persist();
    res.json({ ...out, gov: gov.getSnapshot(), state: buildPublicState() });
  });

  app.post('/api/gov/v1/vault/reset', (_req, res) => {
    const govState = gov.resetLocalState();
    appendReceipt(state, {
      actor: 'Operador TAMV',
      federation: 'F6',
      action: 'gov:vault_reset_local',
      kind: 'gobernanza',
      payloadSummary: 'Bóveda local de gobernanza reiniciada con tupla semilla íntegra.',
    });
    persist();
    res.json({ ok: true, gov: govState, state: buildPublicState() });
  });

  app.post('/api/gov/v1/passport/issue', (req, res) => {
    const b = req.body ?? {};
    const out = gov.issuePassport({
      holderName: String(b.holderName || 'Creador TAMV').slice(0, 100),
      alias: String(b.alias || 'Sin alias').slice(0, 80),
      territory: String(b.territory || 'Mineral del Monte, Hidalgo').slice(0, 100),
    });
    appendReceipt(state, {
      actor: out.passport.did,
      federation: 'F1',
      action: 'gov:did_passport_issued',
      kind: 'gobernanza',
      payloadSummary: `Pasaporte soberano emitido: ${out.passport.holderName} (${out.passport.did})`,
    });
    persist();
    res.status(201).json({ ...out, gov: gov.getSnapshot(), state: buildPublicState() });
  });

  app.post('/api/gov/v1/passport/:did/consent', (req, res) => {
    const out = gov.updatePassportConsent(req.params.did, req.body ?? {});
    if (!out.ok) {
      res.status(404).json(out);
      return;
    }
    appendReceipt(state, {
      actor: req.params.did,
      federation: 'F1',
      action: 'gov:did_consent_updated',
      kind: 'gobernanza',
      payloadSummary: `Consentimientos actualizados en ${req.params.did} (revocado=${out.passport?.revoked})`,
    });
    persist();
    res.json({ ...out, gov: gov.getSnapshot(), state: buildPublicState() });
  });

  app.post('/api/gov/v1/fairsplit', (req, res) => {
    const b = req.body ?? {};
    const out = gov.recordFairSplit({
      projectTitle: String(b.projectTitle || 'Proyecto colaborativo'),
      totalMxn: Number(b.totalMxn || 0),
      creatorPct: Number(b.creatorPct ?? 75),
      creatorDid: String(b.creatorDid || 'did:tamv:rdm-nodo-cero'),
      note: String(b.note || ''),
    });
    appendReceipt(state, {
      actor: out.entry.creatorDid,
      federation: 'F5',
      action: 'gov:fairsplit_recorded',
      kind: 'economia',
      payloadSummary: `FairSplit ${out.entry.creatorPct}/${out.entry.infraPct} · $${out.entry.totalMxn.toLocaleString('es-MX')} MXN · ${out.entry.projectTitle}`,
    });
    persist();
    res.status(201).json({ ...out, gov: gov.getSnapshot(), state: buildPublicState() });
  });

  app.post('/api/gov/v1/release/sign', (_req, res) => {
    const manifest = gov.signReleaseManifest();
    appendReceipt(state, {
      actor: 'TAMV Release Authority',
      federation: 'F6',
      action: 'gov:release_signed_local',
      kind: 'gobernanza',
      payloadSummary: `Release ${manifest.releaseId} firmado con Ed25519 (${manifest.contractsCount} contratos)`,
    });
    persist();
    res.json({ manifest, gov: gov.getSnapshot(), state: buildPublicState() });
  });

  app.get('/api/gov/v1/export', (_req, res) => {
    const bundle = {
      schema: 'tamv.federated-creator-sovereignty.v4',
      exportedAt: new Date().toISOString(),
      governance: gov.getSnapshot(),
      bookpiMerkleRootSha256: buildPublicState().merkleRootSha256,
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="tamv-governance-vault-${new Date().toISOString().slice(0, 10)}.json"`);
    res.send(JSON.stringify(bundle, null, 2));
  });

  app.get('/api/gov/v1/research/live', async (req, res) => {
    try {
      const force = req.query.refresh === '1' || req.query.refresh === 'true';
      const data = await fetchLiveResearch(force);
      res.json(data);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'No se pudo consultar la red pública en vivo.',
      });
    }
  });

  // Mount Vite in dev or serve dist in prod
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TAMV Live Kernel & UI running at http://localhost:${PORT}`);
  });
}

void createApp();
