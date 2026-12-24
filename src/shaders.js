import * as THREE from 'three';

/**
 * Refined Clair Obscur post-processing pass:
 * - Restrained painterly contrast & vignette (never blinds the player!)
 * - Softened crimson-obsidian / gold-noir impact tint capped below blowout
 * - Subtle lens chromatic aberration spike
 * - Gentle warm grain
 */
export const ClairObscurPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uImpact: { value: 0 },
    uImpactInvert: { value: 0 },
    uChroma: { value: 0 },
    uVignette: { value: 0.44 },
    uTintColor: { value: new THREE.Color(0xd9a648) },
    uTintAmount: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uImpact;
    uniform float uImpactInvert;
    uniform float uChroma;
    uniform float uVignette;
    uniform vec3 uTintColor;
    uniform float uTintAmount;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);
      vec2 dir = dist > 0.0001 ? center / dist : vec2(0.0);

      // Restrained cinema lens chromatic fringe
      float ca = uChroma * 0.0055 * smoothstep(0.08, 0.78, dist);
      float r = texture2D(tDiffuse, vUv + dir * ca).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir * ca).b;
      vec3 col = vec3(r, g, b);

      // Dramatic inked impact grade (capped cleanly so it never flashes blinding white!)
      if (uImpact > 0.001) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        float poster = smoothstep(0.22, 0.65, lum);
        vec3 goldNoir = mix(vec3(0.05, 0.03, 0.06), vec3(0.86, 0.68, 0.34), poster);
        vec3 crimsonNoir = mix(vec3(0.14, 0.02, 0.05), vec3(0.92, 0.32, 0.42), poster);
        vec3 impCol = mix(goldNoir, crimsonNoir, uImpactInvert);
        col = mix(col, impCol, min(uImpact * 0.52, 0.52));
      }

      // Soft mood tint wash
      col = mix(col, col + uTintColor * 0.2, min(uTintAmount, 0.24));

      // Painted vignette
      float vig = smoothstep(0.32, 0.98, dist) * uVignette;
      col *= (1.0 - vig);

      // Subtle film grain
      float grain = (rand(vUv * 360.0 + fract(uTime * 11.0)) - 0.5) * 0.016;
      col += grain;

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};

/**
 * Inlaid cathedral floor sigil shader — rich gold glow without white blowout.
 */
export function createSigilFloorMaterial(initialColor = 0xe8b84b) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(initialColor) },
      uPulsePos: { value: -1.0 },
      uPulseAmp: { value: 0.0 },
      uDanger: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uPulsePos;
      uniform float uPulseAmp;
      uniform float uDanger;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x);

        float ring1 = 1.0 - smoothstep(0.006, 0.016, abs(r - 0.42));
        float ring2 = 1.0 - smoothstep(0.008, 0.020, abs(r - 0.72));
        float ring3 = 1.0 - smoothstep(0.006, 0.016, abs(r - 0.90));
        float tickRing = step(0.45, fract(a * 12.0 / 6.283185 + uTime * 0.03))
                       * (1.0 - smoothstep(0.014, 0.026, abs(r - 0.81)));

        float spoke = pow(abs(sin(a * 4.0 + uTime * 0.06)), 26.0)
                    * smoothstep(0.18, 0.25, r) * (1.0 - smoothstep(0.69, 0.74, r));

        float core = pow(max(0.0, 1.0 - r * 3.8), 3.0) * (0.35 + 0.12 * sin(uTime * 2.2));

        float ripple = 0.0;
        if (uPulseAmp > 0.005) {
          ripple = (1.0 - smoothstep(0.0, 0.08, abs(r - uPulsePos))) * uPulseAmp;
        }

        float alpha = (ring1 * 0.42 + ring2 * 0.56 + ring3 * 0.44 + tickRing * 0.42 + spoke * 0.36 + core * 0.45);
        vec3 base = mix(uColor, vec3(0.95, 0.18, 0.32), uDanger * 0.7);
        vec3 col = base * (alpha * (0.7 + 0.18 * sin(uTime * 1.4))) + vec3(1.0, 0.84, 0.48) * ripple * 0.92;

        float mask = 1.0 - smoothstep(0.92, 0.99, r);
        float outAlpha = clamp(alpha * 0.65 + ripple * 0.78, 0.0, 0.9) * mask;
        gl_FragColor = vec4(col, outAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createGodRayMaterial(colorHex = 0xffe4ad, opacity = 0.065) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float edge = pow(abs(dot(normalize(vNormalView), viewDir)), 1.7);
        float vert = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float shimmer = 0.82 + 0.18 * sin(vUv.y * 10.0 - uTime * 0.9 + vUv.x * 6.28);
        float alpha = edge * vert * shimmer * uOpacity;
        gl_FragColor = vec4(uColor * 0.95, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createSlashArcMaterial(colorHex = 0xffdf7a, accentHex = 0xffffff) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uAccent: { value: new THREE.Color(accentHex) },
      uOpacity: { value: 0.88 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uProgress;
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float width = sin(vUv.y * 3.14159265);
        float head = uProgress * 1.35;
        float tail = head - 0.65;
        float along = smoothstep(tail, head - 0.08, vUv.x) * (1.0 - smoothstep(head - 0.06, head, vUv.x));
        float core = pow(max(0.0, width), 2.4) * pow(max(0.0, along), 0.8);
        float edge = pow(max(0.0, width), 0.85) * along;
        vec3 col = mix(uColor, uAccent, core * 0.72) * (edge * 1.05 + core * 0.95);
        gl_FragColor = vec4(col, clamp(edge * uOpacity * 0.82, 0.0, 0.85));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createSkyDomeMaterial(topHex = 0x0b0714, horizonHex = 0x3b2232) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(topHex) },
      uHorizonColor: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldPos;

      void main() {
        vec3 d = normalize(vWorldPos);
        float h = clamp(d.y * 0.9 + 0.16, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.65));
        float swirl = sin(d.x * 5.0 + uTime * 0.08) * cos(d.z * 5.0 - uTime * 0.06);
        col += uHorizonColor * max(0.0, swirl) * 0.08 * (1.0 - h);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}
