import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { isMobileDevice } from './device.js';

/**
 * Physical Full-Frame (36x24mm) Linear-HDR Optical Bokeh Pass.
 * Runs in HalfFloat linear HDR space BEFORE UnrealBloomPass & OutputPass (ACES Filmic)
 * so out-of-focus streetlamps, traffic lights, neon, and wet-asphalt specular glints
 * expand into bright circular optical bokeh discs instead of muddy sRGB blur.
 */
const LinearHdrOpticalBokehShader = {
  uniforms: {
    tColor: { value: null },
    tDepth: { value: null },
    uNear: { value: 0.1 },
    uFar: { value: 1000.0 },
    uAspect: { value: 1.777 },
    uFocalLengthMm: { value: 85.0 },
    uFStop: { value: 1.2 },
    uFocusDistance: { value: 5.5 },
    uBokehBoost: { value: 1.45 },
    uMaxCocUv: { value: 0.026 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    #include <packing>

    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform float uNear;
    uniform float uFar;
    uniform float uAspect;
    uniform float uFocalLengthMm;
    uniform float uFStop;
    uniform float uFocusDistance;
    uniform float uBokehBoost;
    uniform float uMaxCocUv;

    varying vec2 vUv;

    float getLinearDepthMeters(const in vec2 uv) {
      float fragCoordZ = unpackRGBAToDepth(texture2D(tDepth, uv));
      // Perspective viewZ is negative in Three.js
      float viewZ = perspectiveDepthToViewZ(fragCoordZ, uNear, uFar);
      return clamp(-viewZ, uNear, uFar);
    }

    // Physical thin-lens Circle of Confusion radius in normalized vertical UV units (24mm full-frame sensor height)
    float computeSignedCocUv(float depthM) {
      float fMm = uFocalLengthMm;
      float s1Mm = max(fMm + 80.0, uFocusDistance * 1000.0);
      float s2Mm = max(fMm + 50.0, depthM * 1000.0);
      float apertureMm = fMm / max(0.95, uFStop);
      // Signed CoC: positive = background (behind focus), negative = foreground (in front of focus)
      float cocDiameterMm = apertureMm * (fMm / (s1Mm - fMm)) * ((s2Mm - s1Mm) / s2Mm);
      float cocRadiusUv = 0.5 * (cocDiameterMm / 24.0);
      return clamp(cocRadiusUv, -uMaxCocUv, uMaxCocUv);
    }

    void main() {
      vec4 baseSample = texture2D(tColor, vUv);
      float centerDepth = getLinearDepthMeters(vUv);
      float centerSignedCoc = computeSignedCocUv(centerDepth);
      float centerCoc = abs(centerSignedCoc);

      // Fast path for razor-sharp in-focus subject pixels (unless foreground blur overlaps)
      vec3 accumColor = baseSample.rgb;
      float accumWeight = 1.0;

      // Golden-angle optical aperture disc in Linear HDR (tap count dynamically scaled for mobile)
      #ifndef NUM_TAPS
      #define NUM_TAPS 48
      #endif
      const float GOLDEN_ANGLE = 2.39996323;

      // Probe max nearby CoC slightly larger than centerCoc so foreground out-of-focus edges stay smooth
      float searchRadius = max(centerCoc, min(uMaxCocUv, 0.0045));
      if (centerCoc < 0.00055) {
        gl_FragColor = baseSample;
        return;
      }

      searchRadius = centerCoc;

      for (int i = 0; i < NUM_TAPS; i++) {
        float fi = float(i);
        float rNorm = sqrt((fi + 0.5) / float(NUM_TAPS));
        float theta = fi * GOLDEN_ANGLE;
        vec2 unitOffset = vec2(cos(theta), sin(theta)) * rNorm;
        vec2 sampleUv = vUv + vec2(unitOffset.x / max(0.001, uAspect), unitOffset.y) * searchRadius;

        if (sampleUv.x < 0.0 || sampleUv.x > 1.0 || sampleUv.y < 0.0 || sampleUv.y > 1.0) {
          continue;
        }

        float sDepth = getLinearDepthMeters(sampleUv);
        float sSignedCoc = computeSignedCocUv(sDepth);
        float sCoc = abs(sSignedCoc);

        // Prevent sharp foreground car silhouette from bleeding onto out-of-focus background bokeh
        if (sDepth < centerDepth - 0.18 && sCoc < centerCoc * 0.45) {
          continue;
        }

        // Aperture disc coverage check
        float distUv = rNorm * searchRadius;
        float accept = smoothstep(distUv - 0.0008, distUv + 0.0008, max(sCoc, centerCoc * 0.85));
        if (accept <= 0.001) {
          continue;
        }

        vec3 sCol = texture2D(tColor, sampleUv).rgb;
        float luma = dot(sCol, vec3(0.2126, 0.7152, 0.0722));

        // Linear-HDR optical bokeh highlight emphasis + subtle spherical aberration rim ring
        float hdrPop = 1.0 + pow(clamp(luma - 0.65, 0.0, 28.0), 1.12) * uBokehBoost * smoothstep(0.0015, 0.010, sCoc);
        float rimAccent = mix(1.0, 1.18, smoothstep(0.72, 0.98, rNorm));
        float w = accept * hdrPop * rimAccent;

        accumColor += sCol * w;
        accumWeight += w;
      }

      gl_FragColor = vec4(accumColor / max(0.0001, accumWeight), baseSample.a);
    }
  `,
};

class OpticalBokehPass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.enabled = false;

    // RGBADepthPacking packs 32-bit depth into 4 8-bit channels; UnsignedByteType avoids
    // mobile floating-point framebuffer crashes and cuts depth target memory by 50%
    this.renderTargetDepth = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type: THREE.UnsignedByteType,
    });
    this.renderTargetDepth.texture.name = 'OpticalBokehPass.depth';

    this.materialDepth = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      blending: THREE.NoBlending,
    });

    this.uniforms = THREE.UniformsUtils.clone(LinearHdrOpticalBokehShader.uniforms);
    this.uniforms.tDepth.value = this.renderTargetDepth.texture;

    const isMobile = isMobileDevice();
    this.materialBokeh = new THREE.ShaderMaterial({
      defines: {
        NUM_TAPS: isMobile ? 16 : 48,
      },
      uniforms: this.uniforms,
      vertexShader: LinearHdrOpticalBokehShader.vertexShader,
      fragmentShader: LinearHdrOpticalBokehShader.fragmentShader,
      depthWrite: false,
      depthTest: false,
    });

    this.fsQuad = new FullScreenQuad(this.materialBokeh);
    this._oldClearColor = new THREE.Color();
  }

  render(renderer, writeBuffer, readBuffer) {
    // 1. Render linearizable scene depth into non-MSAA depth packing buffer
    const prevOverride = this.scene.overrideMaterial;
    this.scene.overrideMaterial = this.materialDepth;

    renderer.getClearColor(this._oldClearColor);
    const oldClearAlpha = renderer.getClearAlpha();
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = false;

    renderer.setClearColor(0xffffff);
    renderer.setClearAlpha(1.0);
    renderer.setRenderTarget(this.renderTargetDepth);
    renderer.clear();
    renderer.render(this.scene, this.camera);

    this.scene.overrideMaterial = prevOverride;
    renderer.setClearColor(this._oldClearColor);
    renderer.setClearAlpha(oldClearAlpha);
    renderer.autoClear = oldAutoClear;

    // 2. Composite Linear-HDR Circle of Confusion bokeh
    this.uniforms.tColor.value = readBuffer.texture;
    this.uniforms.uNear.value = this.camera.near;
    this.uniforms.uFar.value = this.camera.far;
    this.uniforms.uAspect.value = this.camera.aspect || 1.777;

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
      this.fsQuad.render(renderer);
    } else {
      renderer.setRenderTarget(writeBuffer);
      renderer.clear();
      this.fsQuad.render(renderer);
    }
  }

  setSize(width, height) {
    this._targetW = width;
    this._targetH = height;
    if (!this.enabled) return;
    const isMobile = isMobileDevice();
    const depthScale = isMobile ? 0.5 : 1.0;
    const w = Math.max(1, Math.floor(width * depthScale));
    const h = Math.max(1, Math.floor(height * depthScale));
    this.renderTargetDepth.setSize(w, h);
    this.uniforms.uAspect.value = width / height;
  }

  dispose() {
    this.renderTargetDepth.dispose();
    this.materialDepth.dispose();
    this.materialBokeh.dispose();
    this.fsQuad.dispose();
  }
}

const OpticalLensFlareShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAspect: { value: 1.777 },
    uLightScreenPos: { value: new THREE.Vector2(0.5, 0.5) },
    uLightColor: { value: new THREE.Color('#ffd49e') },
    uIntensity: { value: 0.0 },
    uStyle: { value: 0.0 }, // 0=canon_spherical, 1=blue_anamorphic, 2=gold_anamorphic, 3=sunstar_f11
    uFStop: { value: 2.8 },
    uStreakLength: { value: 1.0 },
    uGhostDispersal: { value: 1.0 },
    uHaloScale: { value: 1.0 },
    uAudioBoost: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform float uAspect;
    uniform vec2 uLightScreenPos;
    uniform vec3 uLightColor;
    uniform float uIntensity;
    uniform float uStyle;
    uniform float uFStop;
    uniform float uStreakLength;
    uniform float uGhostDispersal;
    uniform float uHaloScale;
    uniform float uAudioBoost;

    varying vec2 vUv;

    float irisDisc(vec2 uv, vec2 center, float radius, float aspect, float stopNorm) {
      vec2 d = (uv - center) * vec2(aspect, 1.0);
      float a = atan(d.y, d.x);
      float poly = mix(1.0, 0.91 + 0.09 * cos(a * 7.0), stopNorm);
      float r = length(d) / max(0.004, radius * poly);
      if (r >= 1.0) return 0.0;
      float edge = smoothstep(1.0, 0.72, r);
      float ring = mix(0.32, 1.0, smoothstep(0.45, 0.93, r));
      return edge * ring;
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.001) {
        gl_FragColor = tex;
        return;
      }

      vec2 aspectScale = vec2(uAspect, 1.0);
      vec2 delta = (vUv - uLightScreenPos) * aspectScale;
      float dist = length(delta);
      float angle = atan(delta.y, delta.x);
      float stopNorm = clamp((uFStop - 1.2) / 14.8, 0.0, 1.0);

      bool isBlueAna = (abs(uStyle - 1.0) < 0.25);
      bool isGoldAna = (abs(uStyle - 2.0) < 0.25);
      bool isSunstar = (abs(uStyle - 3.0) < 0.25);

      // 1. Solar / Emitter Core Halation + Contre-Jour Veiling Glare
      float haloS = max(0.35, uHaloScale);
      float coreGlow = exp(-dist * 13.5 / haloS) * 0.65;
      float veilGlare = exp(-dist * 2.5 / haloS) * 0.14;
      vec3 flareCol = uLightColor * (coreGlow + veilGlare);

      // Rainbow Fresnel outer halo ring
      float ringDist = abs(dist - 0.34 * haloS);
      float outerRing = exp(-ringDist * ringDist * 190.0) * 0.22;
      vec3 spectrumHalo = vec3(
        exp(-pow((dist - 0.355 * haloS) * 16.0, 2.0)),
        exp(-pow((dist - 0.340 * haloS) * 16.0, 2.0)),
        exp(-pow((dist - 0.325 * haloS) * 16.0, 2.0))
      );
      flareCol += spectrumHalo * uLightColor * 0.18 + uLightColor * outerRing;

      // 2. 18-Blade Aperture Diffraction Sunstar (tightens at narrow f-stops)
      float effectiveStop = max(stopNorm, isSunstar ? 0.88 : 0.0);
      float starPower = mix(6.0, 42.0, effectiveStop);
      float starDecay = mix(7.5, 2.9, effectiveStop);
      float starRays = pow(abs(cos(angle * 9.0)), starPower) * exp(-dist * starDecay);
      vec3 starCol = mix(uLightColor, vec3(1.0, 0.95, 0.88), 0.42);
      flareCol += starCol * starRays * (0.26 + 1.05 * effectiveStop);

      // 3. Anamorphic Optical Streak (ARRI Blue / Panavision Gold / Subtle Spherical)
      float streakBias = (isBlueAna || isGoldAna) ? 1.0 : (isSunstar ? 0.16 : 0.32);
      float sLen = max(0.15, uStreakLength * ((isBlueAna || isGoldAna) ? 0.88 : 0.38));
      float sx = abs(delta.x) / sLen;
      float sy = abs(delta.y) / ((isBlueAna || isGoldAna) ? 0.0085 : 0.015);
      float streakCore = exp(-sy * 1.8) * exp(-sx * 2.6);
      float streakWide = exp(-abs(delta.y) * 26.0) * exp(-sx * 1.4) * 0.42;
      vec3 streakTint = isBlueAna
        ? vec3(0.24, 0.65, 1.38)
        : (isGoldAna ? vec3(1.38, 0.78, 0.24) : mix(uLightColor, vec3(0.86, 0.93, 1.0), 0.48));
      flareCol += streakTint * (streakCore + streakWide) * streakBias * 0.76;

      // 4. 7 Multi-Coated Internal Lens Element Iris Ghosts along optical axis
      vec2 axis = vec2(0.5) - uLightScreenPos;
      float disp = max(0.25, uGhostDispersal);

      float gOffset[7];
      gOffset[0] = 0.35; gOffset[1] = 0.62; gOffset[2] = 0.88;
      gOffset[3] = 1.24; gOffset[4] = 1.56; gOffset[5] = 1.92; gOffset[6] = 2.35;

      float gSize[7];
      gSize[0] = 0.042; gSize[1] = 0.072; gSize[2] = 0.028;
      gSize[3] = 0.095; gSize[4] = 0.052; gSize[5] = 0.135; gSize[6] = 0.068;

      vec3 gTint[7];
      gTint[0] = vec3(0.32, 0.75, 1.05);
      gTint[1] = vec3(0.45, 0.95, 0.72);
      gTint[2] = vec3(1.05, 0.72, 0.35);
      gTint[3] = vec3(0.65, 0.48, 1.05);
      gTint[4] = vec3(0.35, 0.88, 0.95);
      gTint[5] = vec3(0.95, 0.52, 0.65);
      gTint[6] = vec3(0.55, 0.82, 1.05);

      for (int i = 0; i < 7; i++) {
        float t = gOffset[i] * disp;
        vec2 cR = uLightScreenPos + axis * (t * 0.975);
        vec2 cG = uLightScreenPos + axis * t;
        vec2 cB = uLightScreenPos + axis * (t * 1.025);
        float rad = gSize[i] * haloS;
        vec3 disc = vec3(
          irisDisc(vUv, cR, rad, uAspect, stopNorm),
          irisDisc(vUv, cG, rad, uAspect, stopNorm),
          irisDisc(vUv, cB, rad, uAspect, stopNorm)
        );
        flareCol += disc * gTint[i] * uLightColor * 0.22;
      }

      float gain = uIntensity * (1.0 + uAudioBoost * 0.55);
      gl_FragColor = vec4(tex.rgb + flareCol * gain, tex.a);
    }
  `,
};

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.05 },
    uExposure: { value: 1.0 },
    uBlackLevel: { value: 0.006 },
    uVignette: { value: 0.24 },
    uGrain: { value: 0.006 },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uExposure;
    uniform float uBlackLevel;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    varying vec2 vUv;

    // Pseudo-random film grain hash
    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb * uExposure;

      // Gentle black-point floor in post-tonemapped sRGB space (preserves shadow detail)
      col = max(vec3(0.0), (col - vec3(uBlackLevel)) / max(0.001, 1.0 - uBlackLevel));

      // Filmic pivot contrast around mid-grey so highlights & white liveries stay crisp
      vec3 centered = col - vec3(0.5);
      col = clamp(vec3(0.5) + centered * uContrast, 0.0, 1.0);

      // Subtle anamorphic film grain to eliminate banding in dark gradients
      if (uGrain > 0.001) {
        float noise = (rand(vUv + fract(uTime)) - 0.5) * uGrain;
        col += noise;
      }

      // Smooth cinematic lens vignette
      if (uVignette > 0.01) {
        vec2 uvCenter = (vUv - 0.5) * vec2(1.15, 1.0);
        float dist = dot(uvCenter, uvCenter);
        float vig = 1.0 - smoothstep(0.28, 0.92, dist) * uVignette;
        col *= vig;
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

export class PostProcessingPipeline {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    const size = renderer.getSize(new THREE.Vector2());
    const dpr = renderer.getPixelRatio ? renderer.getPixelRatio() : 1;
    const effW = Math.max(1, Math.floor(size.x * dpr));
    const effH = Math.max(1, Math.floor(size.y * dpr));

    const isMobile = isMobileDevice();
    // On mobile devices (Metal, Adreno, Mali), WebGL2 multisample HalfFloatType render targets
    // often exhaust VRAM or fail framebuffer status with FRAMEBUFFER_INCOMPLETE_MULTISAMPLE.
    // UnsignedByteType with 0 samples is lightweight, stable, and uses 75% less framebuffer memory.
    const samples = isMobile ? 0 : 4;
    const targetType = isMobile ? THREE.UnsignedByteType : THREE.HalfFloatType;

    let renderTarget;
    try {
      renderTarget = new THREE.WebGLRenderTarget(effW, effH, {
        type: targetType,
        samples: samples,
      });
    } catch (err) {
      console.warn('Primary render target creation failed, falling back to basic UnsignedByteType:', err);
      renderTarget = new THREE.WebGLRenderTarget(effW, effH, {
        type: THREE.UnsignedByteType,
        samples: 0,
      });
    }

    this.composer = new EffectComposer(renderer, renderTarget);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // Physical Linear-HDR Optical Bokeh Pass (runs BEFORE Bloom & ACES Tone Mapping!)
    this.bokehPass = new OpticalBokehPass(scene, camera);
    this.bokehPass.setSize(effW, effH);
    this.composer.addPass(this.bokehPass);

    // Subtle HDR bloom strictly on real emissive light sources > 1.08
    // On mobile, scale bloom resolution down to 40% to save 10 full/half-res mip buffers
    const bloomRes = isMobile
      ? new THREE.Vector2(Math.max(1, Math.floor(size.x * 0.4)), Math.max(1, Math.floor(size.y * 0.4)))
      : new THREE.Vector2(size.x, size.y);
    this.bloomPass = new UnrealBloomPass(
      bloomRes,
      0.12,
      0.2,
      1.08
    );
    this.composer.addPass(this.bloomPass);

    // Linear-HDR Optical Cinema Lens Flare Pass (runs BEFORE ACES OutputPass!)
    this.lensFlarePass = new ShaderPass(OpticalLensFlareShader);
    this.lensFlarePass.enabled = false;
    this.lensFlarePass.uniforms.uAspect.value = size.x / Math.max(1, size.y);
    this.composer.addPass(this.lensFlarePass);

    // Tone-map linear HDR -> sRGB via ACES Filmic BEFORE display-referred film grading
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // Post-tonemap Cinematic Grade & Lens Vignette Pass
    this.gradePass = new ShaderPass(CinematicGradeShader);
    this.composer.addPass(this.gradePass);

    this.enabled = true;
  }

  setSize(width, height) {
    this.composer.setSize(width, height);
    const dpr = this.renderer.getPixelRatio ? this.renderer.getPixelRatio() : 1;
    this.bokehPass.setSize(width * dpr, height * dpr);
    const isMobile = isMobileDevice();
    if (isMobile) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(width * 0.4)),
        Math.max(1, Math.floor(height * 0.4))
      );
    } else {
      this.bloomPass.resolution.set(width, height);
    }
    if (this.lensFlarePass) {
      this.lensFlarePass.uniforms.uAspect.value = width / Math.max(1, height);
    }
  }

  setDofConfig({
    enabled,
    focalLengthMm,
    fStop,
    focusDistance,
    bokehBoost,
    maxCocUv,
  } = {}) {
    if (typeof enabled === 'boolean') {
      const prev = this.bokehPass.enabled;
      this.bokehPass.enabled = enabled;
      if (enabled && !prev && this.bokehPass._targetW && this.bokehPass._targetH) {
        this.bokehPass.setSize(this.bokehPass._targetW, this.bokehPass._targetH);
      }
    }
    if (typeof focalLengthMm === 'number' && Number.isFinite(focalLengthMm)) {
      this.bokehPass.uniforms.uFocalLengthMm.value = Math.max(12, Math.min(600, focalLengthMm));
    }
    if (typeof fStop === 'number' && Number.isFinite(fStop)) {
      this.bokehPass.uniforms.uFStop.value = Math.max(0.95, Math.min(22.0, fStop));
    }
    if (typeof focusDistance === 'number' && Number.isFinite(focusDistance)) {
      this.bokehPass.uniforms.uFocusDistance.value = Math.max(0.3, Math.min(500.0, focusDistance));
    }
    if (typeof bokehBoost === 'number' && Number.isFinite(bokehBoost)) {
      this.bokehPass.uniforms.uBokehBoost.value = Math.max(0.0, Math.min(4.0, bokehBoost));
    }
    if (typeof maxCocUv === 'number' && Number.isFinite(maxCocUv)) {
      this.bokehPass.uniforms.uMaxCocUv.value = Math.max(0.005, Math.min(0.055, maxCocUv));
    }
  }

  getDofState() {
    return {
      enabled: this.bokehPass.enabled,
      focalLengthMm: this.bokehPass.uniforms.uFocalLengthMm.value,
      fStop: this.bokehPass.uniforms.uFStop.value,
      focusDistance: this.bokehPass.uniforms.uFocusDistance.value,
      bokehBoost: this.bokehPass.uniforms.uBokehBoost.value,
    };
  }

  setBloom(strength, radius = 0.22, threshold = 1.08) {
    this.bloomPass.strength = strength;
    this.bloomPass.radius = radius;
    this.bloomPass.threshold = threshold;
  }

  setVignette(val) {
    this.gradePass.uniforms.uVignette.value = val;
  }

  setContrast(val) {
    this.gradePass.uniforms.uContrast.value = val;
  }

  setExposure(val) {
    this.gradePass.uniforms.uExposure.value = val;
  }

  setBlackLevel(val) {
    this.gradePass.uniforms.uBlackLevel.value = val;
  }

  setLensFlareConfig({
    enabled,
    screenX,
    screenY,
    color,
    effectiveIntensity,
    style,
    fStop,
    streakLength,
    ghostDispersal,
    haloScale,
    audioBoost,
  } = {}) {
    if (!this.lensFlarePass) return;
    const u = this.lensFlarePass.uniforms;
    if (typeof enabled === 'boolean') {
      this.lensFlarePass.enabled = enabled;
    }
    if (typeof screenX === 'number' && typeof screenY === 'number') {
      u.uLightScreenPos.value.set(screenX, screenY);
    }
    if (color) {
      u.uLightColor.value.copy(color);
    }
    if (typeof effectiveIntensity === 'number' && Number.isFinite(effectiveIntensity)) {
      u.uIntensity.value = Math.max(0, effectiveIntensity);
    }
    if (typeof style === 'string') {
      const styleMap = {
        canon_spherical: 0,
        blue_anamorphic: 1,
        gold_anamorphic: 2,
        sunstar_f11: 3,
      };
      u.uStyle.value = styleMap[style] ?? 0;
    } else if (typeof style === 'number') {
      u.uStyle.value = style;
    }
    if (typeof fStop === 'number' && Number.isFinite(fStop)) {
      u.uFStop.value = Math.max(1.2, Math.min(22.0, fStop));
    }
    if (typeof streakLength === 'number' && Number.isFinite(streakLength)) {
      u.uStreakLength.value = Math.max(0.1, Math.min(2.5, streakLength));
    }
    if (typeof ghostDispersal === 'number' && Number.isFinite(ghostDispersal)) {
      u.uGhostDispersal.value = Math.max(0.2, Math.min(2.5, ghostDispersal));
    }
    if (typeof haloScale === 'number' && Number.isFinite(haloScale)) {
      u.uHaloScale.value = Math.max(0.3, Math.min(2.5, haloScale));
    }
    if (typeof audioBoost === 'number' && Number.isFinite(audioBoost)) {
      u.uAudioBoost.value = Math.max(0, Math.min(2.0, audioBoost));
    }
  }

  getLensFlareState() {
    const u = this.lensFlarePass?.uniforms;
    return {
      enabled: Boolean(this.lensFlarePass?.enabled),
      intensity: u?.uIntensity?.value ?? 0,
      style: u?.uStyle?.value ?? 0,
      fStop: u?.uFStop?.value ?? 2.8,
    };
  }

  dispose() {
    this.bokehPass.dispose();
    if (this.bloomPass) {
      this.bloomPass.dispose?.();
    }
    if (this.composer) {
      this.composer.renderTarget1?.dispose();
      this.composer.renderTarget2?.dispose();
    }
  }

  render(deltaTime = 0.016) {
    if (!this.enabled) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    try {
      this.gradePass.uniforms.uTime.value += deltaTime;
      this.composer.render();
    } catch (err) {
      console.warn('[PostProcessingPipeline] Framebuffer / composer render error, falling back to direct render:', err);
      this.enabled = false;
      this.renderer.render(this.scene, this.camera);
    }
  }
}
