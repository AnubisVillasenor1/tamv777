import type {
  CameraPresetId,
  TopologyEdgeSpec,
  TopologyNodeSpec,
  TrkiSubsystemSummary,
} from './topologyTypes';

export const FEDERATION_IDS = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'] as const;

export const FEDERATION_COLORS: Record<(typeof FEDERATION_IDS)[number], number> = {
  F1: 0xd4a853, // Sovereign Gold — Gobernanza / CROWN / SCL
  F2: 0x38bdf8, // Sky — Isabella / TNIR / Veritas
  F3: 0x2dd4bf, // Teal — TSLEP/1 Multimodal
  F4: 0xf59e0b, // Amber — HyperCore / HAAL V3.2
  F5: 0x4ade80, // Emerald — RDM-TOS / Drive / PII
  F6: 0xe5c47b, // Pale Gold — BookPI / MSR
  F7: 0xa78bfa, // Soft Violet — SSAC 1/14 / Planes A–D
};

export const FALLBACK_SUBSYSTEMS_24: TrkiSubsystemSummary[] = [
  { id: 'SUB-01', federationId: 'F1', name: 'Identity & Authn Core', role: 'Principales verificados e identidades SPIFFE', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-02', federationId: 'F1', name: 'CROWN Policy Engine', role: 'Autorización deny-by-default y tokens HMAC', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-03', federationId: 'F1', name: 'Sovereign Capability Lease', role: 'Autoridad delegada acotada por firma Ed25519', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-04', federationId: 'F1', name: 'TAMV-IW Watermark & Crypto', role: 'AES-256-GCM + Ed25519 + SHA-512 real', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-05', federationId: 'F2', name: 'Isabella Cognitive Router', role: 'Planificación, Gemini y segunda opinión dual', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-06', federationId: 'F2', name: 'TNIR Deterministic Engine', role: 'Evaluación estricta choice / noul / score', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-07', federationId: 'F2', name: 'Veritas Independent Fan-Out', role: 'Verificadores separados sin auto-certificación', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-08', federationId: 'F2', name: 'Governed Cache', role: 'Caché posterior a política con clave HMAC', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-09', federationId: 'F3', name: 'Multimodal Intake Guard', role: 'Contratos de texto, visión, audio y espacial', status: 'CONTRACT_WIRED' },
  { id: 'SUB-10', federationId: 'F3', name: 'TSLEP/1 Latent Transport', role: 'Intercambio cifrado con HKDF y anti-replay', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-11', federationId: 'F3', name: 'OCR & Spatial Extractor', role: 'Adaptador OCR/visión con confianza por campo', status: 'SPECIFIED' },
  { id: 'SUB-12', federationId: 'F3', name: 'Acoustic/Temporal Pipeline', role: 'Procesamiento temporal y voz ES-MX', status: 'SPECIFIED' },
  { id: 'SUB-13', federationId: 'F4', name: 'HyperCore Turbo Scheduler', role: 'Planificador Fase A+B con coste J(r)', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-14', federationId: 'F4', name: 'HAAL V3.2 Hardware Layer', role: 'Detección real CPU/RAM firmada y admisión', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-15', federationId: 'F4', name: 'Bounded Deadline Guard', role: 'Promise.race estricto contra adapters colgados', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-16', federationId: 'F4', name: 'External Inference Adapters', role: 'Interfaces llama.cpp, ONNX, vLLM, SGLang', status: 'CONTRACT_WIRED' },
  { id: 'SUB-17', federationId: 'F5', name: 'RDM-TOS Territorial Engine', role: 'Expedientes, alertas y economía local MXN', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-18', federationId: 'F5', name: 'Mexican PII Redaction Shield', role: 'Máscara CURP, RFC, CLABE, correo y teléfono', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-19', federationId: 'F5', name: 'Google Drive Sovereign Vault', role: 'Conector real Drive v3 + respaldo BookPI', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-20', federationId: 'F6', name: 'BookPI / MSR Hash Chain', role: 'Recibos SHA-256 + HMAC-SHA256 + Merkle Root', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-21', federationId: 'F6', name: 'Audit Export Bundle', role: 'Paquetes descargables firmados JSON/CSV', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-22', federationId: 'F6', name: 'PostgreSQL + pgvector Schema', role: 'Contrato de almacenamiento relacional/vectorial', status: 'SPECIFIED' },
  { id: 'SUB-23', federationId: 'F7', name: 'SSAC 1/14 Survival Protocol', role: 'Aislamiento masivo sin consenso mayoritario falso', status: 'OPERATIONAL_LOCAL' },
  { id: 'SUB-24', federationId: 'F7', name: 'Emergency Plans A–D & 14 Tests', role: 'Degradación, failover, fail-closed y rotación', status: 'OPERATIONAL_LOCAL' },
];

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPresetConfig[] = [
  { id: 'orbital', label: 'Orbital', position: [15.8, 10.6, 20.5], target: [0, 0.3, 0] },
  { id: 'causal', label: 'Cadena causal', position: [0, 6.2, 18.2], target: [0, 4.1, -1.8] },
  { id: 'heptafederation', label: 'Heptafederación', position: [0, 6.8, 18.5], target: [0, -0.6, 0] },
  { id: 'subsystems', label: 'Subsistemas', position: [12.5, 2.2, 15.8], target: [0, -3.2, 0] },
  { id: 'topdown', label: 'Cenital', position: [0, 30.5, 0.9], target: [0, -0.4, 0] },
];

const FEDERATION_DESCRIPTIONS: Record<(typeof FEDERATION_IDS)[number], { name: string; desc: string }> = {
  F1: { name: 'Identidad & Gobernanza', desc: 'Emite tokens HMAC firmados, políticas deny-by-default CROWN, leases SCL Ed25519 y marcas TAMV-IW/2.2.' },
  F2: { name: 'Cognición Isabella', desc: 'Orquesta Isabella IA (Gemini), evaluación determinista TNIR (choice/noul/score), Veritas y caché gobernada.' },
  F3: { name: 'Transporte TSLEP/1', desc: 'Gestiona sobres cifrados AES-256-GCM + HKDF-SHA256, aislamiento entre organizaciones y anti-replay.' },
  F4: { name: 'Cómputo HAAL V3.2', desc: 'Admisión estricta de 6 reglas, coste J(r), hardware real firmado y deadline acotado con Promise.race.' },
  F5: { name: 'Territorio RDM-TOS', desc: 'Expedientes comunitarios, alertas, tesorería MXN, redacción PII mexicana y bóveda Google Drive.' },
  F6: { name: 'Evidencia BookPI', desc: 'Cadena de recibos SHA-256 + HMAC-SHA256, raíz Merkle verificable y exportación auditada JSON/CSV.' },
  F7: { name: 'Resiliencia SSAC 1/14', desc: 'Supervivencia en aislamiento, planes de emergencia A–D y suite multiplataforma de 14 pruebas.' },
};

const FEDERATION_TARGETS: Record<(typeof FEDERATION_IDS)[number], TopologyNodeSpec['targetSection']> = {
  F1: 'hypercore',
  F2: 'isabella',
  F3: 'hypercore',
  F4: 'hypercore',
  F5: 'rdm',
  F6: 'ecosistema',
  F7: 'federacion',
};

export function buildTopologyGraph(
  subsystems: TrkiSubsystemSummary[] = FALLBACK_SUBSYSTEMS_24,
  repoCount = 163
): { nodes: TopologyNodeSpec[]; edges: TopologyEdgeSpec[] } {
  const nodes: TopologyNodeSpec[] = [];
  const edges: TopologyEdgeSpec[] = [];

  // 1. Central Core: MD-X4 / HyperCore HAAL Hub
  nodes.push({
    id: 'CORE',
    label: 'MD-X4 · HyperCore HAAL',
    shortLabel: 'MD-X4 / HAAL',
    subLabel: 'Router central · J(r)',
    kind: 'core',
    layer: 'all',
    position: [0, 0.55, 0],
    accentHex: 0xd4a853,
    targetSection: 'hypercore',
    description:
      'Núcleo soberano de enrutamiento causal MD-X4 y capa de abstracción de hardware HAAL V3.2. Coordina la Heptafederación F1–F7, los 14 runtimes duales y el bus cifrado TSLEP/1.',
  });

  // 2. Upper Causal Pipeline Ring (Y = +4.8, graceful arc framing the crown of the vault)
  const causalStages: {
    id: string;
    stageKey: string;
    label: string;
    shortLabel: string;
    sub: string;
    pos: [number, number, number];
    color: number;
    target: TopologyNodeSpec['targetSection'];
    desc: string;
  }[] = [
    {
      id: 'CAUSAL-TERR',
      stageKey: 'Territorio',
      label: 'Territorio · Señal',
      shortLabel: 'Territorio',
      sub: 'Ingreso + PII MX',
      pos: [-9.2, 4.9, -2.2],
      color: 0x4ade80,
      target: 'rdm',
      desc: 'Entrada de señales comunitarias desde Mineral del Monte con redacción automática de PII mexicana (CURP, RFC, CLABE, correo, teléfono).',
    },
    {
      id: 'CAUSAL-ISA',
      stageKey: 'Isabella AI',
      label: 'Isabella IA',
      shortLabel: 'Isabella IA',
      sub: 'Gemini · Veritas',
      pos: [-4.6, 5.45, -3.5],
      color: 0x38bdf8,
      target: 'isabella',
      desc: 'Razonamiento gobernado con propuestas HITL, segunda opinión dual F2-A/F2-B, verificación independiente y caché posterior a política.',
    },
    {
      id: 'CAUSAL-MDX4',
      stageKey: 'MD-X4',
      label: 'MD-X4 Fail-Closed',
      shortLabel: 'MD-X4',
      sub: 'Contrato + F1–F7',
      pos: [0, 5.8, -3.9],
      color: 0xd4a853,
      target: 'federacion',
      desc: 'Validador soberano de contratos fail-closed, circuit breakers por federación y control estricto de consentimiento ML.',
    },
    {
      id: 'CAUSAL-RDM',
      stageKey: 'RDM-TOS',
      label: 'RDM-TOS',
      shortLabel: 'RDM-TOS',
      sub: 'Expediente + MXN',
      pos: [4.6, 5.45, -3.5],
      color: 0x2dd4bf,
      target: 'rdm',
      desc: 'Motor territorial con expedientes versionados, alertas comunitarias, roles RBAC y tesorería transparente en MXN.',
    },
    {
      id: 'CAUSAL-BPI',
      stageKey: 'MSR / BookPI',
      label: 'BookPI / MSR',
      shortLabel: 'BookPI',
      sub: 'SHA-256 + HMAC',
      pos: [9.2, 4.9, -2.2],
      color: 0xe5c47b,
      target: 'ecosistema',
      desc: 'Ledger inmutable encadenado por SHA-256 y HMAC-SHA256 con raíz Merkle verificable y exportación firmada JSON/CSV.',
    },
  ];

  for (const s of causalStages) {
    nodes.push({
      id: s.id,
      label: s.label,
      shortLabel: s.shortLabel,
      subLabel: s.sub,
      kind: 'causal',
      layer: 'causal',
      position: s.pos,
      accentHex: s.color,
      targetSection: s.target,
      stageKey: s.stageKey,
      description: s.desc,
    });
  }

  // Causal pipeline spine edges
  for (let i = 0; i < causalStages.length - 1; i++) {
    edges.push({
      id: `E-CAUSAL-${i}`,
      from: causalStages[i].id,
      to: causalStages[i + 1].id,
      channel: 'causal',
      colorHex: 0xd4a853,
      arcHeight: 0.7,
      baseSpeed: 0.42,
      packetsCount: 4,
      thickness: 0.065,
      stagePair: [causalStages[i].stageKey, causalStages[i + 1].stageKey],
    });
  }

  // Feedback return arc BookPI -> Territorio
  edges.push({
    id: 'E-FEEDBACK-LOOP',
    from: 'CAUSAL-BPI',
    to: 'CAUSAL-TERR',
    channel: 'feedback',
    colorHex: 0x2dd4bf,
    arcHeight: 2.35,
    baseSpeed: 0.16,
    packetsCount: 3,
    thickness: 0.038,
  });

  // Connect Causal Spine down to Central Core (MD-X4 Hub)
  edges.push({
    id: 'E-SPINE-TO-CORE',
    from: 'CAUSAL-MDX4',
    to: 'CORE',
    channel: 'causal',
    colorHex: 0xd4a853,
    arcHeight: 0.2,
    baseSpeed: 0.36,
    packetsCount: 3,
    thickness: 0.055,
  });

  // 3. Heptafederation Ring (F1..F7, radius = 7.4, Y = -0.25)
  const fedPositions: Record<string, [number, number, number]> = {};
  const FED_RADIUS = 7.4;

  FEDERATION_IDS.forEach((fid, idx) => {
    // Rotate so F1 sits gracefully toward front-left/back arc symmetrically
    const angle = (idx / FEDERATION_IDS.length) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * FED_RADIUS;
    const z = Math.sin(angle) * FED_RADIUS;
    const y = -0.25;
    fedPositions[fid] = [x, y, z];

    const info = FEDERATION_DESCRIPTIONS[fid];
    nodes.push({
      id: fid,
      label: `${fid} · ${info.name}`,
      shortLabel: fid,
      subLabel: info.name,
      kind: 'federation',
      layer: 'federations',
      position: [x, y, z],
      accentHex: FEDERATION_COLORS[fid],
      targetSection: FEDERATION_TARGETS[fid],
      federationId: fid,
      description: info.desc,
    });

    // Core -> Federation spoke
    edges.push({
      id: `E-CORE-${fid}`,
      from: 'CORE',
      to: fid,
      channel: 'federation',
      colorHex: FEDERATION_COLORS[fid],
      arcHeight: 1.15,
      baseSpeed: 0.28 + (idx % 3) * 0.04,
      packetsCount: 3,
      thickness: 0.048,
      federationId: fid,
    });

    // Inter-federation TSLEP/1 ring conduit F(i) -> F(i+1)
    const nextFid = FEDERATION_IDS[(idx + 1) % FEDERATION_IDS.length];
    edges.push({
      id: `E-TSLEP-${fid}-${nextFid}`,
      from: fid,
      to: nextFid,
      channel: 'tslep',
      colorHex: 0x2dd4bf,
      arcHeight: 0.55,
      baseSpeed: 0.2,
      packetsCount: 2,
      thickness: 0.028,
      federationId: fid,
    });

    // Cross-link key federations to their matching causal stage
    if (fid === 'F2') {
      edges.push({
        id: 'E-LINK-ISA-F2',
        from: 'CAUSAL-ISA',
        to: 'F2',
        channel: 'causal',
        colorHex: 0x38bdf8,
        arcHeight: 0.85,
        baseSpeed: 0.28,
        packetsCount: 2,
        thickness: 0.032,
        federationId: 'F2',
      });
    } else if (fid === 'F5') {
      edges.push({
        id: 'E-LINK-RDM-F5',
        from: 'CAUSAL-RDM',
        to: 'F5',
        channel: 'causal',
        colorHex: 0x4ade80,
        arcHeight: 0.85,
        baseSpeed: 0.28,
        packetsCount: 2,
        thickness: 0.032,
        federationId: 'F5',
      });
    } else if (fid === 'F6') {
      edges.push({
        id: 'E-LINK-BPI-F6',
        from: 'F6',
        to: 'CAUSAL-BPI',
        channel: 'bookpi',
        colorHex: 0xe5c47b,
        arcHeight: 0.9,
        baseSpeed: 0.26,
        packetsCount: 2,
        thickness: 0.032,
        federationId: 'F6',
      });
    } else if (fid === 'F1') {
      edges.push({
        id: 'E-LINK-F1-MDX4',
        from: 'F1',
        to: 'CAUSAL-MDX4',
        channel: 'causal',
        colorHex: 0xd4a853,
        arcHeight: 1.0,
        baseSpeed: 0.26,
        packetsCount: 2,
        thickness: 0.032,
        federationId: 'F1',
      });
    }

    // 4. Dual Runtimes per Federation (14 Specialized Runtimes: F1-A/B .. F7-A/B)
    const RT_RADIUS = 10.35;
    const angularOffset = 0.145;
    (['A', 'B'] as const).forEach((pole) => {
      const a = angle + (pole === 'A' ? -angularOffset : angularOffset);
      const rx = Math.cos(a) * RT_RADIUS;
      const rz = Math.sin(a) * RT_RADIUS;
      const ry = pole === 'A' ? -1.4 : -2.15;
      const rtId = `${fid}-${pole}`;

      nodes.push({
        id: rtId,
        label: `Runtime ${rtId} (${pole === 'A' ? 'Polo Primario' : 'Polo Dual / Sombra'})`,
        shortLabel: rtId,
        subLabel: pole === 'A' ? 'Primario' : 'Dual / Sombra',
        kind: 'runtime',
        layer: 'runtimes',
        position: [rx, ry, rz],
        accentHex: pole === 'A' ? FEDERATION_COLORS[fid] : 0x2dd4bf,
        targetSection: 'hypercore',
        federationId: fid,
        pole,
        description:
          pole === 'A'
            ? `Instancia primaria del polo A en ${fid}, aislada con lease SCL Ed25519 y presupuesto HAAL.`
            : `Instancia sombra/dual del polo B en ${fid}, habilita segunda opinión, modo ISLAND y resiliencia SSAC 1/14.`,
      });

      edges.push({
        id: `E-DUAL-${fid}-${pole}`,
        from: fid,
        to: rtId,
        channel: 'duality',
        colorHex: pole === 'A' ? FEDERATION_COLORS[fid] : 0x2dd4bf,
        arcHeight: 0.42,
        baseSpeed: 0.34,
        packetsCount: 2,
        thickness: 0.025,
        federationId: fid,
      });
    });

    // Duality cross-bridge between A and B
    edges.push({
      id: `E-AB-${fid}`,
      from: `${fid}-A`,
      to: `${fid}-B`,
      channel: 'duality',
      colorHex: 0x93a1b3,
      arcHeight: 0.25,
      baseSpeed: 0.22,
      packetsCount: 1,
      thickness: 0.018,
      federationId: fid,
    });
  });

  // 5. 24 TRKI Subsystems anchored beneath their parent federation towers (Y = -4.2)
  FEDERATION_IDS.forEach((fid) => {
    const group = subsystems.filter((s) => s.federationId === fid);
    const parentPos = fedPositions[fid];
    const baseAngle = Math.atan2(parentPos[2], parentPos[0]);

    group.forEach((sub, sIdx) => {
      const spread = (sIdx - (group.length - 1) / 2) * 0.2;
      const r = 6.2 + (sIdx % 2) * 1.45;
      const sx = Math.cos(baseAngle + spread) * r;
      const sz = Math.sin(baseAngle + spread) * r;
      const sy = -4.05 - (sIdx % 2) * 0.45;

      nodes.push({
        id: sub.id,
        label: `${sub.id} · ${sub.name}`,
        shortLabel: sub.id,
        subLabel: sub.name,
        kind: 'subsystem',
        layer: 'subsystems',
        position: [sx, sy, sz],
        accentHex:
          sub.status === 'OPERATIONAL_LOCAL'
            ? FEDERATION_COLORS[fid]
            : sub.status === 'CONTRACT_WIRED'
            ? 0x38bdf8
            : 0x66758a,
        targetSection: 'hypercore',
        federationId: fid,
        description: `${sub.role} (${sub.status}).`,
      });

      edges.push({
        id: `E-SUB-${sub.id}`,
        from: fid,
        to: sub.id,
        channel: 'subsystem',
        colorHex: FEDERATION_COLORS[fid],
        arcHeight: 0.15,
        baseSpeed: 0.18 + (sIdx % 2) * 0.04,
        packetsCount: 1,
        thickness: 0.014,
        federationId: fid,
      });
    });
  });

  // 6. External Ecosystem Satellites (Google Drive OAuth, GitHub Archive, Crypto TSLEP/TAMV-IW)
  const externals: TopologyNodeSpec[] = [
    {
      id: 'EXT-DRIVE',
      label: 'Google Drive OAuth v3',
      shortLabel: 'Google Drive',
      subLabel: '13 scopes · bóveda',
      kind: 'external',
      layer: 'external',
      position: [12.3, 1.35, 6.2],
      accentHex: 0x4ade80,
      targetSection: 'drive',
      federationId: 'F5',
      description: 'Integración real de Google Drive con token en memoria, confirmación humana y auditoría en BookPI.',
    },
    {
      id: 'EXT-GITHUB',
      label: `Archivo GitHub · ${repoCount} repos`,
      shortLabel: 'GitHub',
      subLabel: `${repoCount} repos · 27 proy.`,
      kind: 'external',
      layer: 'external',
      position: [-12.3, 1.35, 6.2],
      accentHex: 0xeef2f6,
      targetSection: 'archivo',
      federationId: 'F6',
      description: 'Instantánea y sincronización viva de OsoPanda1 y AnubisVillasenor1 (analisis-de-perfil-github).',
    },
    {
      id: 'EXT-CRYPTO',
      label: 'Bóveda Cripto · TSLEP/1 · TAMV-IW/2.2',
      shortLabel: 'TSLEP / IW 2.2',
      subLabel: 'Ed25519 · AES-GCM',
      kind: 'external',
      layer: 'external',
      position: [0, 1.1, 12.2],
      accentHex: 0x2dd4bf,
      targetSection: 'hypercore',
      federationId: 'F3',
      description: 'Motor criptográfico real: HKDF-SHA256, AES-256-GCM con AAD, Ed25519, SHA-512 y control de época de claves.',
    },
  ];

  nodes.push(...externals);

  edges.push(
    {
      id: 'E-EXT-DRIVE',
      from: 'EXT-DRIVE',
      to: 'F5',
      channel: 'external',
      colorHex: 0x4ade80,
      arcHeight: 1.4,
      baseSpeed: 0.24,
      packetsCount: 2,
      thickness: 0.032,
      federationId: 'F5',
    },
    {
      id: 'E-EXT-GITHUB',
      from: 'EXT-GITHUB',
      to: 'F6',
      channel: 'external',
      colorHex: 0x93a1b3,
      arcHeight: 1.4,
      baseSpeed: 0.22,
      packetsCount: 2,
      thickness: 0.032,
      federationId: 'F6',
    },
    {
      id: 'E-EXT-CRYPTO-F3',
      from: 'EXT-CRYPTO',
      to: 'F3',
      channel: 'tslep',
      colorHex: 0x2dd4bf,
      arcHeight: 1.45,
      baseSpeed: 0.3,
      packetsCount: 3,
      thickness: 0.036,
      federationId: 'F3',
    },
    {
      id: 'E-EXT-CRYPTO-F1',
      from: 'EXT-CRYPTO',
      to: 'F1',
      channel: 'external',
      colorHex: 0xd4a853,
      arcHeight: 1.85,
      baseSpeed: 0.2,
      packetsCount: 2,
      thickness: 0.026,
      federationId: 'F1',
    }
  );

  return { nodes, edges };
}
