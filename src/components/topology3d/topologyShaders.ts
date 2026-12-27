import * as THREE from 'three';

/**
 * Atmospheric gradient sky dome so the 3D scene has rich studio depth instead of a black void.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x070d18) },
      uHorizon: { value: new THREE.Color(0x16243a) },
      uNadir: { value: new THREE.Color(0x05080f) },
      uGlow: { value: new THREE.Color(0xd4a853) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uGlow;
      varying vec3 vWorldDir;
      void main() {
        float h = vWorldDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.65))
          : mix(uHorizon, uNadir, pow(clamp(-h, 0.0, 1.0), 0.55));
        float horizonBand = exp(-pow(h * 5.2, 2.0));
        col += uGlow * horizonBand * 0.055;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Fresnel plasma shader for the central MD-X4 / HyperCore sovereign core.
 */
export function createFresnelCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorInner: { value: new THREE.Color(0xf6d388) },
      uColorRim: { value: new THREE.Color(0x2dd4bf) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorInner;
      uniform vec3 uColorRim;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), V), 0.0), 2.35);
        float scan = 0.5 + 0.5 * sin(vLocalPos.y * 14.0 - uTime * 3.2);
        float band = 0.65 + 0.35 * sin(vLocalPos.x * 7.0 + vLocalPos.z * 7.0 + uTime * 1.8);
        vec3 col = mix(uColorInner, uColorRim, clamp(fresnel * 1.15, 0.0, 1.0));
        float alpha = clamp(0.18 + fresnel * 0.85 + scan * 0.14, 0.0, 0.95);
        gl_FragColor = vec4(col * (1.1 + 0.35 * band), alpha);
      }
    `,
  });
}

/**
 * Custom GLSL flowing optical fiber shader for every curved conduit connecting the ecosystem.
 */
export function createConduitShaderMaterial(
  hexColor: number,
  speed: number,
  baseOpacity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
      uSpeed: { value: speed },
      uOpacity: { value: baseOpacity },
      uBlocked: { value: 0 },
      uBoosted: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSpeed;
      uniform float uOpacity;
      uniform float uBlocked;
      uniform float uBoosted;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        // Core tube softness (bright spine, softer edges)
        float facing = abs(dot(normalize(vNormal), normalize(vViewPos)));
        float coreMask = pow(facing, 0.65);

        // Two traveling harmonic energy pulses along vUv.x
        float flow1 = fract(vUv.x * 2.0 - uTime * uSpeed);
        float pulse1 = exp(-pow((flow1 - 0.5) * 6.0, 2.0));

        float flow2 = fract(vUv.x * 3.0 - uTime * (uSpeed * 0.65) + 0.35);
        float pulse2 = exp(-pow((flow2 - 0.5) * 8.0, 2.0)) * 0.55;

        float baseLine = 0.28 + 0.12 * uBoosted;
        float energy = baseLine + (pulse1 + pulse2) * (1.0 - uBlocked) * (0.95 + 0.85 * uBoosted);

        // Blocked strobe/dash warning
        float dash = step(0.45, fract(vUv.x * 16.0));
        float strobe = 0.55 + 0.45 * sin(uTime * 8.0);
        float blockedEnergy = (0.35 + 0.65 * dash) * strobe * 1.15;

        float finalEnergy = mix(energy, blockedEnergy, uBlocked);
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.88), clamp(pulse1 * 0.55 * (1.0 - uBlocked), 0.0, 1.0));
        float alpha = clamp(coreMask * uOpacity * finalEnergy, 0.0, 0.98);
        gl_FragColor = vec4(col * (1.0 + pulse1 * 0.65 + uBoosted * 0.4), alpha);
      }
    `,
  });
}

/**
 * Grounded radial glow ring beneath each Federation tower on the machined deck.
 */
export function createGroundPoolMaterial(hexColor: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uIntensity: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float glow = exp(-d * d * 4.2);
        float ring = exp(-pow((d - 0.62) * 14.0, 2.0)) * 0.65;
        float alpha = clamp((glow * 0.48 + ring * 0.5) * uIntensity, 0.0, 0.85);
        gl_FragColor = vec4(uColor * 1.15, alpha);
      }
    `,
  });
}
