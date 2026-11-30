#!/usr/bin/env node
/**
 * Verification Suite for:
 * 1. Physical Kelvin Color Temperature (1800K - 10000K) & Solar Atmosphere Transitions
 * 2. AtmosphereSystem (Sky Dome, Volumetric Clouds, Rolling Mist, God Rays, 64-Bar 3D Equalizer Ring)
 * 3. MusicEngine 4-Band Perceptual FFT Decomposition, Beat Transient & Refractory Window
 * 4. VehicleDynamics Audio-Reactive Suspension Bounce & Baseline Non-Reactive Plane Preservation
 * 5. PostProcessingPipeline MSAA-Safe OpticalLensFlarePass & MusicEngine Blob Upload Guard
 */

import fs from 'node:fs';
import * as THREE from 'three';
import {
  kelvinToRGB,
  kelvinToSRGBHex,
  computeSolarAtmosphereColors,
  ATMOSPHERE_PRESETS,
  AUDIO_REACTIVE_PRESETS,
  AtmosphereSystem,
} from '../src/engine/AtmosphereSystem.js';
import { MusicEngine } from '../src/audio/MusicEngine.js';
import { VehicleDynamics } from '../src/engine/VehicleDynamics.js';

let passed = 0;
let failed = 0;

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function main() {
  console.log('\n=== Verification: Atmosphere, Clouds, Mist, Lens Flares, Upload & Music Reactivity ===\n');

  // 1. Kelvin Color Temperature Science
  const k1800 = kelvinToRGB(1800);
  const hex1800 = kelvinToSRGBHex(1800);
  check(
    'kelvinToSRGBHex(1800) produces fiery amber sunrise (R > G > B)',
    /^#[0-9a-f]{6}$/i.test(hex1800) && k1800.r > k1800.g && k1800.g > k1800.b,
    `${hex1800} rgb=[${k1800.r.toFixed(2)}, ${k1800.g.toFixed(2)}, ${k1800.b.toFixed(2)}]`
  );

  const k5600 = kelvinToRGB(5600);
  const hex5600 = kelvinToSRGBHex(5600);
  check(
    'kelvinToSRGBHex(5600) produces balanced HMI daylight',
    /^#[0-9a-f]{6}$/i.test(hex5600) && k5600.r > 0.9 && k5600.g > 0.88 && k5600.b > 0.82,
    `${hex5600}`
  );

  const k10000 = kelvinToRGB(10000);
  const hex10000 = kelvinToSRGBHex(10000);
  check(
    'kelvinToSRGBHex(10000) produces cool arctic/twilight blue (B > R)',
    /^#[0-9a-f]{6}$/i.test(hex10000) && k10000.b > k10000.r,
    `${hex10000} rgb=[${k10000.r.toFixed(2)}, ${k10000.g.toFixed(2)}, ${k10000.b.toFixed(2)}]`
  );

  // 2. Solar Atmosphere Transitions
  const blueHour = computeSolarAtmosphereColors(-4.0, 3.5);
  const sunset = computeSolarAtmosphereColors(2.0, 6.0);
  const daylight = computeSolarAtmosphereColors(45.0, 2.2);

  check(
    'Solar Blue Hour (-4 deg) has dim sun & deep indigo sky',
    blueHour.sunIntensity < 0.5 && blueHour.skyZenithColor.b > blueHour.skyZenithColor.r,
    `sunInt=${blueHour.sunIntensity.toFixed(2)}`
  );
  check(
    'Solar Sunrise/Sunset (2 deg) has warm horizon & strong amber sun',
    sunset.sunColor.r > sunset.sunColor.b && sunset.skyHorizonColor.r > sunset.skyHorizonColor.b,
    `sun=#${sunset.sunColor.getHexString()}, horizon=#${sunset.skyHorizonColor.getHexString()}`
  );
  check(
    'Solar Daylight (45 deg) has higher sun intensity & crisp blue zenith',
    daylight.sunIntensity > sunset.sunIntensity && daylight.skyZenithColor.b > daylight.skyZenithColor.r,
    `sunInt=${daylight.sunIntensity.toFixed(2)}`
  );

  // 3. AtmosphereSystem Node Instantiation, Presets, Mist, God Rays & 3D EQ Ring
  const mockScene = new THREE.Scene();
  const atmos = new AtmosphereSystem(mockScene);
  check(
    'AtmosphereSystem instantiates sky dome, 5 mist layers, 2 god-ray shafts & 64 EQ bars',
    atmos.skyDomeMesh.isMesh &&
      atmos.mistLayers.length === 5 &&
      atmos.godRayShafts.length === 2 &&
      atmos.eqBars.length === 64,
    `bars=${atmos.eqBars.length}, mistLayers=${atmos.mistLayers.length}`
  );

  let allPresetsOk = true;
  for (const preset of ATMOSPHERE_PRESETS) {
    atmos.applyAtmosphereState(preset);
    atmos.setVolumetricRays(preset.volumetricRays || 0);
    if (preset.enabled && !atmos.skyDomeMesh.visible) allPresetsOk = false;
    if (preset.mistEnabled && !atmos.mistGroup.visible) allPresetsOk = false;
  }
  check(
    `All ${ATMOSPHERE_PRESETS.length} ATMOSPHERE_PRESETS apply cleanly to sky, clouds, mist & rays`,
    allPresetsOk && AUDIO_REACTIVE_PRESETS.length === 5,
    `atmosPresets=${ATMOSPHERE_PRESETS.length}, audioPresets=${AUDIO_REACTIVE_PRESETS.length}`
  );

  atmos.applyAtmosphereState({
    enabled: true,
    cloudCoverage: 0.72,
    cloudDensity: 1.25,
    mistEnabled: true,
    mistDensity: 0.6,
    mistHeight: 2.2,
  });
  check(
    'AtmosphereSystem pushes cloud & mist shader uniforms accurately',
    Math.abs(atmos.skyUniforms.uCloudCoverage.value - 0.72) < 1e-4 &&
      Math.abs(atmos.mistLayers[0].mat.uniforms.uMistDensity.value - 0.6) < 1e-4 &&
      atmos.mistLayers[4].mesh.position.y > 2.0,
    `cloudCov=${atmos.skyUniforms.uCloudCoverage.value}, topMistY=${atmos.mistLayers[4].mesh.position.y.toFixed(2)}m`
  );

  atmos.setSubjectBounds({ w: 2.4, h: 1.5, d: 5.2 });
  const carEqRadius = atmos.eqRadius;
  atmos.setSubjectBounds({ w: 28.0, h: 6.5, d: 30.0 });
  const planeEqRadius = atmos.eqRadius;
  check(
    '3D Equalizer Ring scales radius dynamically between cars and widebody planes',
    planeEqRadius > carEqRadius * 2.5,
    `carR=${carEqRadius.toFixed(2)}m -> planeR=${planeEqRadius.toFixed(2)}m`
  );

  atmos.setEqualizerEnabled(true);
  const synthBars = new Uint8Array(32).fill(0);
  synthBars[2] = 240;
  synthBars[28] = 180;
  atmos.update(0.05, 1.0, { bars: synthBars, subBass: 0.9, mid: 0.4, treble: 0.7, beatImpulse: 0.8 }, { equalizerRing: true, atmosphere: true });
  check(
    '3D Equalizer Ring animates bar heights from 32-bin audio spectrum',
    atmos.equalizerGroup.visible && atmos.eqBars[2].mesh.scale.y > 0.5 && atmos.eqBars[61].mesh.scale.y > 0.5,
    `bar2Y=${atmos.eqBars[2].mesh.scale.y.toFixed(2)}, mirroredBar61Y=${atmos.eqBars[61].mesh.scale.y.toFixed(2)}`
  );

  // 4. MusicEngine 4-Band FFT & Transient Beat Detection
  const engine = new MusicEngine();
  const subSpike = new Uint8Array(256).fill(0);
  subSpike[1] = 245;
  subSpike[2] = 240;
  subSpike[3] = 230;
  const resSub = MusicEngine.prototype.analyzeFrequencyBins.call(engine, subSpike, 0.016, 1000);
  check(
    'MusicEngine separates synthetic sub-bass spike from mid/treble & triggers beat hit',
    resSub.subBass > 0.45 && resSub.mid < 0.05 && resSub.treble < 0.05 && resSub.isBeatHit && resSub.beatImpulse === 1.0,
    `sub=${resSub.subBass.toFixed(2)}, mid=${resSub.mid.toFixed(2)}, treb=${resSub.treble.toFixed(2)}, beat=${resSub.isBeatHit}`
  );

  // Refractory cooldown check within 185ms
  const resRefractory = engine.analyzeFrequencyBins(subSpike, 0.016, 1050);
  check(
    'Beat transient respects 185ms refractory cooldown and decays impulse smoothly',
    !resRefractory.isBeatHit && resRefractory.beatImpulse < 1.0 && resRefractory.beatImpulse > 0.7,
    `beat=${resRefractory.isBeatHit}, impulse=${resRefractory.beatImpulse.toFixed(3)}`
  );

  const trebleSpike = new Uint8Array(256).fill(0);
  for (let i = 45; i <= 95; i++) trebleSpike[i] = 235;
  const resTreb = engine.analyzeFrequencyBins(trebleSpike, 0.016, 1500);
  check(
    'MusicEngine separates high-frequency treble spike cleanly',
    resTreb.treble > 0.25 && resTreb.treble > resTreb.mid,
    `treb=${resTreb.treble.toFixed(2)}, mid=${resTreb.mid.toFixed(2)}`
  );

  // 5. VehicleDynamics Audio Suspension Bounce vs Baseline Preservation
  const dyn = new VehicleDynamics(mockScene);
  const carRoot = new THREE.Group();
  const carHolder = new THREE.Group();
  carHolder.add(carRoot);
  dyn.bindSubject(carRoot, 'cars', { w: 2.0, h: 1.3, d: 4.6 }, carHolder);
  dyn.update(0.016, 1.0, null, 'pro_lighting_studio', 0);
  const baseCarY = carRoot.position.y;
  dyn.update(
    0.016,
    1.0,
    null,
    'pro_lighting_studio',
    0,
    { subBass: 0.9, mid: 0.5, treble: 0.4, beatImpulse: 0.85 },
    { suspension: true, vehicleLights: true }
  );
  check(
    'VehicleDynamics applies hydraulic bass bounce & headlight strobe when reactive targets enabled',
    baseCarY === 0 && carRoot.position.y > 0.03 && dyn.headlightL.intensity > 5.0,
    `baseY=${baseCarY}, reactiveY=${carRoot.position.y.toFixed(3)}m, headlightInt=${dyn.headlightL.intensity.toFixed(2)}`
  );

  // Non-reactive plane check
  const planeRoot = new THREE.Group();
  const planeHolder = new THREE.Group();
  planeHolder.add(planeRoot);
  dyn.bindSubject(planeRoot, 'planes', { w: 18, h: 5, d: 21 }, planeHolder);
  let maxRoll = 0;
  for (let t = 0; t < 20; t += 0.25) {
    dyn.update(0.016, t, null, 'cloud_deck', 0);
    maxRoll = Math.max(maxRoll, Math.abs(planeRoot.rotation.z));
  }
  check(
    'Baseline non-reactive plane banking roll remains <= 0.05 rad',
    maxRoll > 0.01 && maxRoll <= 0.05,
    `maxRoll=${maxRoll.toFixed(4)} rad`
  );

  // 6. Safety Source Audits (MSAA Lensflare guard + Blob crossOrigin guard)
  const pipelineSrc = fs.readFileSync('src/engine/PostProcessingPipeline.js', 'utf8');
  const musicSrc = fs.readFileSync('src/audio/MusicEngine.js', 'utf8');
  check(
    'PostProcessingPipeline uses custom OpticalLensFlareShader (never MSAA-breaking THREE.Lensflare)',
    pipelineSrc.includes('OpticalLensFlareShader') && !pipelineSrc.includes('objects/Lensflare'),
    'MSAA-safe linear-HDR lens flare pass verified'
  );
  check(
    'MusicEngine removes crossOrigin attribute for uploaded blob:/data: URLs',
    musicSrc.includes("removeAttribute('crossOrigin')") && musicSrc.includes('blob:|data:'),
    'Safari/WebKit blob upload audio guard verified'
  );

  console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
