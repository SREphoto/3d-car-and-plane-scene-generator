import * as THREE from 'three';

/**
 * Physical Blackbody Color Temperature (Planckian locus approximation, 1500K - 12000K)
 * Returns normalized sRGB channels { r, g, b } in [0..1].
 */
export function kelvinToRGB(kelvin = 5600) {
  const k = Math.max(1000, Math.min(40000, Number(kelvin) || 5600)) / 100.0;
  let r;
  let g;
  let b;

  if (k <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(k) - 161.1195681661;
    b = k <= 19 ? 0 : 138.5177312231 * Math.log(k - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(k - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(k - 60, -0.0755148492);
    b = 255;
  }

  return {
    r: THREE.MathUtils.clamp(r / 255, 0, 1),
    g: THREE.MathUtils.clamp(g / 255, 0, 1),
    b: THREE.MathUtils.clamp(b / 255, 0, 1),
  };
}

export function kelvinToSRGBHex(kelvin = 5600) {
  const { r, g, b } = kelvinToRGB(kelvin);
  const toHex = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Computes physically matched solar, sky zenith/horizon, ground bounce, and fog colors
 * across Blue Hour (-6..-2 deg), Sunrise/Sunset (-2..6 deg), Golden Hour (6..18 deg), and Daylight (>18 deg).
 */
export function computeSolarAtmosphereColors(elevationDeg = 12, turbidity = 3.5) {
  const el = THREE.MathUtils.clamp(Number(elevationDeg) || 0, -10, 88);
  const turbNorm = THREE.MathUtils.clamp((Number(turbidity) - 1.5) / 8.5, 0, 1);

  const sunColor = new THREE.Color();
  const skyZenithColor = new THREE.Color();
  const skyHorizonColor = new THREE.Color();
  const groundBounceColor = new THREE.Color();
  const fogColor = new THREE.Color();
  const fillColor = new THREE.Color();

  let sunIntensity = 2.4;
  let ambientIntensity = 0.7;
  let fillIntensity = 0.65;

  if (el <= -2.0) {
    // Deep Blue Hour / Civil Twilight
    const t = THREE.MathUtils.clamp((el + 6.0) / 4.0, 0, 1);
    sunColor.set('#ff6838').lerp(new THREE.Color('#ff7b3b'), t);
    skyZenithColor.set('#050c24').lerp(new THREE.Color('#0c1c47'), t);
    skyHorizonColor.set('#1a2a54').lerp(new THREE.Color('#5a4369'), t);
    groundBounceColor.set('#070b18').lerp(new THREE.Color('#13192e'), t);
    fogColor.set('#14203d').lerp(new THREE.Color('#393c5e'), t);
    fillColor.set('#3b62b8').lerp(new THREE.Color('#6688d4'), t);
    sunIntensity = THREE.MathUtils.lerp(0.14, 0.55, t);
    ambientIntensity = THREE.MathUtils.lerp(0.26, 0.44, t);
    fillIntensity = THREE.MathUtils.lerp(0.28, 0.45, t);
  } else if (el <= 6.0) {
    // Fiery Horizon Sunrise / Sunset
    const t = (el + 2.0) / 8.0;
    const sunKelvin = THREE.MathUtils.lerp(1800, 2750, t) - turbNorm * 260;
    sunColor.set(kelvinToSRGBHex(sunKelvin));
    skyZenithColor.set('#0c1c47').lerp(new THREE.Color('#20488a'), t);
    skyHorizonColor.set('#c44e39').lerp(new THREE.Color('#f4aa64'), t);
    groundBounceColor.set('#1b1620').lerp(new THREE.Color('#47392e'), t);
    fogColor.set('#8f4c46').lerp(new THREE.Color('#dba87c'), t);
    fillColor.set('#6688d4').lerp(new THREE.Color('#86b0e8'), t);
    sunIntensity = THREE.MathUtils.lerp(0.55, 2.7, Math.pow(t, 0.72));
    ambientIntensity = THREE.MathUtils.lerp(0.44, 0.78, t);
    fillIntensity = THREE.MathUtils.lerp(0.45, 0.68, t);
  } else if (el <= 18.0) {
    // Golden Hour
    const t = (el - 6.0) / 12.0;
    const sunKelvin = THREE.MathUtils.lerp(2750, 4450, t) - turbNorm * 350;
    sunColor.set(kelvinToSRGBHex(sunKelvin));
    skyZenithColor.set('#20488a').lerp(new THREE.Color('#2767ad'), t);
    skyHorizonColor.set('#f4aa64').lerp(new THREE.Color('#d7e2ec'), t);
    groundBounceColor.set('#47392e').lerp(new THREE.Color('#54565a'), t);
    fogColor.set('#dba87c').lerp(new THREE.Color('#c8d8e6'), t);
    fillColor.set('#86b0e8').lerp(new THREE.Color('#93c5fd'), t);
    sunIntensity = THREE.MathUtils.lerp(2.7, 3.05, t);
    ambientIntensity = THREE.MathUtils.lerp(0.78, 0.92, t);
    fillIntensity = THREE.MathUtils.lerp(0.68, 0.74, t);
  } else {
    // Crisp Daylight
    const t = THREE.MathUtils.clamp((el - 18.0) / 42.0, 0, 1);
    const sunKelvin = THREE.MathUtils.lerp(4450, 5800, t) - turbNorm * 220;
    sunColor.set(kelvinToSRGBHex(sunKelvin));
    skyZenithColor.set('#2767ad').lerp(new THREE.Color('#1a569e'), t);
    skyHorizonColor.set('#d7e2ec').lerp(new THREE.Color('#c2daf0'), t);
    groundBounceColor.set('#54565a').lerp(new THREE.Color('#5a5d62'), t);
    fogColor.set('#c8d8e6').lerp(new THREE.Color('#bdd3e8'), t);
    fillColor.set('#93c5fd');
    sunIntensity = THREE.MathUtils.lerp(3.05, 3.28, t);
    ambientIntensity = THREE.MathUtils.lerp(0.92, 1.04, t);
    fillIntensity = THREE.MathUtils.lerp(0.74, 0.78, t);
  }

  // Higher turbidity slightly warms/mutes zenith & thickens horizon scattering
  if (turbNorm > 0.05) {
    skyZenithColor.lerp(skyHorizonColor, turbNorm * 0.24);
    fogColor.lerp(new THREE.Color('#b5a99c'), turbNorm * 0.18);
  }

  return {
    sunColor,
    skyZenithColor,
    skyHorizonColor,
    groundBounceColor,
    fogColor,
    fillColor,
    sunIntensity,
    ambientIntensity,
    fillIntensity,
  };
}

export const ATMOSPHERE_PRESETS = [
  {
    id: 'golden_sunrise',
    name: 'Golden Sunrise + Mist',
    badge: 'SUNRISE',
    desc: 'Low amber sun breaking through cool dawn valley mist & lit clouds',
    enabled: true,
    sunElevation: 5.5,
    sunAzimuth: 42,
    turbidity: 4.2,
    rayleigh: 1.6,
    horizonGlow: 1.25,
    cloudCoverage: 0.54,
    cloudDensity: 1.05,
    cloudSpeed: 0.35,
    mistEnabled: true,
    mistDensity: 0.45,
    mistHeight: 1.6,
    mistSpeed: 0.35,
    fogDensity: 0.0038,
    volumetricRays: 0.35,
    flareEnabled: true,
    flareStyle: 'gold_anamorphic',
    flareIntensity: 0.85,
  },
  {
    id: 'crimson_sunset',
    name: 'Crimson Pacific Sunset',
    badge: 'SUNSET',
    desc: 'Fiery crimson horizon clouds, golden rim scatter & warm anamorphic flare',
    enabled: true,
    sunElevation: 3.5,
    sunAzimuth: 56,
    turbidity: 6.2,
    rayleigh: 2.1,
    horizonGlow: 1.65,
    cloudCoverage: 0.64,
    cloudDensity: 1.2,
    cloudSpeed: 0.28,
    mistEnabled: true,
    mistDensity: 0.24,
    mistHeight: 1.2,
    mistSpeed: 0.3,
    fogDensity: 0.0032,
    volumetricRays: 0.25,
    flareEnabled: true,
    flareStyle: 'gold_anamorphic',
    flareIntensity: 0.95,
  },
  {
    id: 'alpenglow_dusk',
    name: 'Twilight Alpenglow & Cirrus',
    badge: 'DUSK',
    desc: 'Post-sunset violet-pink sky band with illuminated high cirrus clouds',
    enabled: true,
    sunElevation: -1.2,
    sunAzimuth: 62,
    turbidity: 4.8,
    rayleigh: 2.4,
    horizonGlow: 1.35,
    cloudCoverage: 0.38,
    cloudDensity: 0.75,
    cloudSpeed: 0.22,
    mistEnabled: true,
    mistDensity: 0.38,
    mistHeight: 1.8,
    mistSpeed: 0.25,
    fogDensity: 0.0048,
    volumetricRays: 0.0,
    flareEnabled: true,
    flareStyle: 'blue_anamorphic',
    flareIntensity: 0.45,
  },
  {
    id: 'blue_hour_fog',
    name: 'Blue Hour Valley Fog',
    badge: 'DENSE FOG',
    desc: 'Deep cobalt twilight, thick rolling fog & subtle volumetric light shafts',
    enabled: true,
    sunElevation: -3.2,
    sunAzimuth: 95,
    turbidity: 3.2,
    rayleigh: 2.6,
    horizonGlow: 0.7,
    cloudCoverage: 0.55,
    cloudDensity: 0.9,
    cloudSpeed: 0.2,
    mistEnabled: true,
    mistDensity: 0.75,
    mistHeight: 2.5,
    mistSpeed: 0.28,
    fogDensity: 0.0095,
    volumetricRays: 0.45,
    flareEnabled: false,
    flareStyle: 'blue_anamorphic',
    flareIntensity: 0.3,
  },
  {
    id: 'alpine_sunburst',
    name: 'Crisp Daylight + Sunstar',
    badge: 'DAYLIGHT',
    desc: 'Bright blue Rayleigh sky, sculpted cumulus clouds & crisp f/11 sunstar',
    enabled: true,
    sunElevation: 32.0,
    sunAzimuth: 138,
    turbidity: 2.2,
    rayleigh: 1.15,
    horizonGlow: 0.45,
    cloudCoverage: 0.42,
    cloudDensity: 0.9,
    cloudSpeed: 0.45,
    mistEnabled: false,
    mistDensity: 0.0,
    mistHeight: 1.2,
    mistSpeed: 0.35,
    fogDensity: 0.0012,
    volumetricRays: 0.0,
    flareEnabled: true,
    flareStyle: 'sunstar_f11',
    flareIntensity: 0.75,
  },
  {
    id: 'storm_overcast',
    name: 'Storm Clouds & Heavy Mist',
    badge: 'STORM',
    desc: 'Dramatic overcast cloud deck, fast wind & rolling atmospheric mist',
    enabled: true,
    sunElevation: 14.0,
    sunAzimuth: 195,
    turbidity: 7.5,
    rayleigh: 0.9,
    horizonGlow: 0.4,
    cloudCoverage: 0.88,
    cloudDensity: 1.5,
    cloudSpeed: 0.75,
    mistEnabled: true,
    mistDensity: 0.62,
    mistHeight: 2.1,
    mistSpeed: 0.55,
    fogDensity: 0.011,
    volumetricRays: 0.2,
    flareEnabled: false,
    flareStyle: 'canon_spherical',
    flareIntensity: 0.2,
  },
  {
    id: 'studio_dry_ice',
    name: 'Studio Dry-Ice Mist + Rays',
    badge: 'STUDIO FX',
    desc: 'Keeps current stage/garage while adding swirling floor mist & god-ray beams',
    enabled: false,
    mistEnabled: true,
    mistDensity: 0.68,
    mistHeight: 0.95,
    mistSpeed: 0.4,
    fogDensity: 0.0055,
    volumetricRays: 0.85,
    flareEnabled: true,
    flareStyle: 'blue_anamorphic',
    flareIntensity: 0.6,
  },
];

export const AUDIO_REACTIVE_PRESETS = [
  {
    id: 'cinema_pulse',
    name: 'Cinema Pulse',
    badge: 'SUBTLE',
    desc: 'Clean rim kick, headlight shimmer & subtle camera punch',
    targets: {
      studioLights: true,
      colorShift: false,
      vehicleLights: true,
      suspension: false,
      equalizerRing: false,
      atmosphere: true,
      cameraPulse: true,
    },
  },
  {
    id: 'concert_stage',
    name: 'Concert Lightshow',
    badge: 'CLUB / STAGE',
    desc: 'Spectrum hue-shifting studio bars, 3D equalizer ring & beat cuts',
    targets: {
      studioLights: true,
      colorShift: true,
      vehicleLights: true,
      suspension: false,
      equalizerRing: true,
      atmosphere: true,
      cameraPulse: true,
    },
  },
  {
    id: 'bass_hydraulics',
    name: 'Bass Hydraulics',
    badge: 'LOWRIDER',
    desc: 'Sub-bass chassis bounce, underglow strobe & heavy kick impact',
    targets: {
      studioLights: true,
      colorShift: false,
      vehicleLights: true,
      suspension: true,
      equalizerRing: true,
      atmosphere: false,
      cameraPulse: true,
    },
  },
  {
    id: 'sky_aurora',
    name: 'Sky & Mist Aurora',
    badge: 'ATMOS',
    desc: 'Clouds, rolling mist, god-rays & lens flares breathe with the track',
    targets: {
      studioLights: true,
      colorShift: true,
      vehicleLights: false,
      suspension: false,
      equalizerRing: false,
      atmosphere: true,
      cameraPulse: false,
    },
  },
  {
    id: 'full_festival',
    name: 'Full Festival 360',
    badge: 'MAX ENERGY',
    desc: 'Every light, EQ ring, chassis bounce, sky, mist & flare synced to the beat',
    targets: {
      studioLights: true,
      colorShift: true,
      vehicleLights: true,
      suspension: true,
      equalizerRing: true,
      atmosphere: true,
      cameraPulse: true,
    },
  },
];

const SKY_DOME_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Linear-HDR Rayleigh-Mie Atmospheric Scattering + Curved Volumetric Two-Layer Clouds
const SKY_DOME_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform float uTurbidity;
  uniform float uRayleigh;
  uniform float uHorizonGlow;
  uniform float uCloudCoverage;
  uniform float uCloudDensity;
  uniform float uCloudSpeed;
  uniform float uTime;
  uniform float uAudioPulse;
  uniform vec3 uAudioTint;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  const mat2 OCT_ROT = mat2(0.80, -0.60, 0.60, 0.80);

  float fbm5(vec2 p) {
    float sum = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 5; i++) {
      sum += amp * vnoise(p);
      p = OCT_ROT * p * 2.04 + vec2(13.1, 7.7);
      amp *= 0.5;
    }
    return sum;
  }

  float fbm3(vec2 p) {
    float sum = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 3; i++) {
      sum += amp * vnoise(p);
      p = OCT_ROT * p * 2.1 + vec2(5.2, 11.4);
      amp *= 0.5;
    }
    return sum;
  }

  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
  }

  float sampleCumulus(vec2 uv, float coverage) {
    if (coverage <= 0.01) return 0.0;
    vec2 wind = vec2(uTime * uCloudSpeed * 0.032, uTime * uCloudSpeed * 0.014);
    float macro = fbm3(uv * 0.42 + wind * 0.45);
    float detail = fbm5(uv * 1.15 + wind);
    float shape = detail * 0.72 + macro * 0.36;
    float thresh = mix(0.92, 0.24, clamp(coverage, 0.0, 1.0));
    return smoothstep(thresh, thresh + 0.32, shape);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;
    float cosTheta = dot(dir, normalize(uSunDir));
    float sunVis = smoothstep(-0.08, 0.14, uSunDir.y);

    // 1. Rayleigh Zenith-to-Horizon Sky Gradient (THREE.Color uniforms are already Linear-sRGB in Three r170)
    float horizonFactor = pow(1.0 - clamp(abs(y), 0.0, 1.0), mix(3.4, 2.1, clamp(uRayleigh * 0.35, 0.0, 1.0)));
    vec3 zenithLin = max(uZenithColor, vec3(0.001));
    vec3 horizonLin = max(uHorizonColor, vec3(0.001));
    vec3 groundLin = max(uGroundColor, vec3(0.001));
    vec3 sunLin = max(uSunColor, vec3(0.001));

    vec3 skyCol = mix(zenithLin, horizonLin, horizonFactor);

    // Anti-solar twilight Belt of Venus & warm solar horizon bloom
    float sunAzimuthAlign = max(0.0, dot(normalize(vec3(dir.x, 0.0, dir.z) + 1e-4), normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-4)));
    float lowSunBand = smoothstep(0.32, -0.05, uSunDir.y);
    float horizonBand = exp(-abs(y) * 7.5);
    skyCol += sunLin * (0.28 + 0.55 * pow(sunAzimuthAlign, 2.2)) * horizonBand * uHorizonGlow * (0.35 + 0.85 * lowSunBand);

    // Subtle twilight pink/magenta anti-solar glow opposite the sunset/sunrise
    float antiSun = max(0.0, -cosTheta);
    skyCol += vec3(0.45, 0.16, 0.32) * lowSunBand * exp(-abs(y - 0.08) * 9.0) * pow(antiSun, 1.5) * 0.35 * uHorizonGlow;

    // 2. Mie Forward Scattering Halo & Crisp Linear-HDR Solar Disc
    float mieWide = hgPhase(cosTheta, 0.68) * (0.12 + 0.08 * uTurbidity) * uHorizonGlow;
    float mieTight = pow(max(0.0, cosTheta), 96.0) * 1.45;
    float sunDisk = smoothstep(0.99980, 0.99995, cosTheta);
    float aboveGround = smoothstep(-0.02, 0.02, y);

    skyCol += sunLin * (mieWide + mieTight) * sunVis * mix(0.35, 1.0, aboveGround);
    skyCol += sunLin * sunDisk * 18.0 * sunVis * aboveGround;

    // Audio-reactive aurora shimmer across upper sky when Music Reactivity -> Atmosphere is active
    if (uAudioPulse > 0.005) {
      float auroraWave = fbm3(dir.xz * 2.5 + vec2(uTime * 0.18, -uTime * 0.12));
      skyCol += uAudioTint * auroraWave * uAudioPulse * smoothstep(0.0, 0.55, y) * 0.42;
    }

    // 3. Curved Atmospheric Shell Volumetric Clouds (Cumulus + High Cirrus)
    if (y > 0.004 && uCloudCoverage > 0.01) {
      float R = 28.0;
      float h = 1.0;
      float tCloud = sqrt(R * R * y * y + 2.0 * R * h + h * h) - R * y;
      vec2 cloudUv = dir.xz * tCloud * 0.16;

      float density = sampleCumulus(cloudUv, uCloudCoverage);
      if (density > 0.005) {
        // 4-step directional Beer-Lambert self-shadow raymarch toward sun
        vec2 sunStep2D = normalize(uSunDir.xz + vec2(1e-4)) * 0.085;
        float occ = 0.0;
        for (int s = 1; s <= 4; s++) {
          occ += sampleCumulus(cloudUv + sunStep2D * float(s), uCloudCoverage) * (0.34 - 0.05 * float(s));
        }
        float beer = exp(-occ * uCloudDensity * 1.65);
        float powder = 1.0 - exp(-density * 2.2);
        float silverLining = hgPhase(cosTheta, 0.76) * 2.4 * sunVis;

        vec3 cloudLit = sunLin * (0.45 + 1.85 * beer + silverLining * beer) * (0.35 + 0.65 * powder);
        // Illuminated fiery cloud undersides during sunrise/sunset
        vec3 underGlow = sunLin * horizonLin * 1.65 * lowSunBand * (1.0 - beer * 0.5);
        vec3 cloudAmb = mix(zenithLin * 0.55, horizonLin * 0.85, 0.6) + underGlow;

        vec3 cloudCol = cloudAmb * 0.55 + cloudLit * (0.32 + 0.95 * sunVis);
        float alpha = clamp(density * uCloudDensity, 0.0, 0.96) * smoothstep(0.002, 0.075, y);
        skyCol = mix(skyCol, cloudCol, alpha);
      }

      // High-altitude wispy cirrus streaks catching alpenglow
      vec2 cirrusUv = vec2(cloudUv.x * 0.55 + cloudUv.y * 0.25, cloudUv.y * 1.65);
      float cirrus = fbm3(cirrusUv * 1.4 + vec2(uTime * uCloudSpeed * 0.018, 0.0));
      float cirrusMask = smoothstep(0.58 - uCloudCoverage * 0.18, 0.84, cirrus) * smoothstep(0.008, 0.10, y);
      vec3 cirrusCol = mix(horizonLin * 0.9, sunLin * 1.35, 0.45 + 0.45 * lowSunBand);
      skyCol = mix(skyCol, cirrusCol, cirrusMask * 0.36 * clamp(uCloudDensity, 0.2, 1.3));
    }

    // 4. Ground hemisphere blend below horizon for realistic car underside IBL reflections
    if (y < 0.0) {
      float gBlend = smoothstep(0.0, -0.22, y);
      skyCol = mix(skyCol, groundLin * 0.85, gBlend);
    }

    gl_FragColor = vec4(max(skyCol, vec3(0.0)), 1.0);
  }
`;

const MIST_VERTEX = /* glsl */ `
  varying vec2 vWorldXZ;
  varying float vDist;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldXZ = wp.xz;
    vDist = length(position.xy);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MIST_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uMistDensity;
  uniform float uMistSpeed;
  uniform float uLayerFactor;
  uniform vec3 uMistColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uFocusPos;
  uniform float uAudioGlow;

  varying vec2 vWorldXZ;
  varying float vDist;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm4(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * vnoise(p);
      p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.02 + vec2(7.3, 19.1);
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec2 p = (vWorldXZ - uFocusPos.xz) * 0.068;
    vec2 flow1 = vec2(uTime * uMistSpeed * 0.14, uTime * uMistSpeed * 0.06);
    vec2 flow2 = vec2(-uTime * uMistSpeed * 0.09, uTime * uMistSpeed * 0.11);

    float n1 = fbm4(p + flow1 + uLayerFactor * 1.7);
    float n2 = fbm4(p * 1.75 + flow2 - uLayerFactor * 1.3);
    float vapor = smoothstep(0.32, 0.82, n1 * 0.62 + n2 * 0.38);

    // Keep immediate car paint readable while hugging tires & swirling around the perimeter
    float centerSoft = mix(0.42, 1.0, smoothstep(1.2, 6.8, vDist));
    float outerFade = 1.0 - smoothstep(18.0, 76.0, vDist);
    float layerWeight = mix(1.0, 0.38, uLayerFactor);

    // Forward Mie scatter glow toward key/sun direction
    vec2 toFrag = normalize(vWorldXZ - uFocusPos.xz + vec2(1e-4));
    vec2 toSun = normalize(uSunDir.xz + vec2(1e-4));
    float scatter = pow(max(0.0, dot(toFrag, toSun)), 2.5) * 0.55;

    vec3 mistLin = max(uMistColor, vec3(0.02));
    vec3 sunLin = max(uSunColor, vec3(0.02));
    vec3 col = mistLin * (0.75 + 0.25 * uLayerFactor) + sunLin * scatter * (0.45 + uAudioGlow * 0.85);
    col += mistLin * uAudioGlow * 0.55;

    float alpha = vapor * centerSoft * outerFade * layerWeight * uMistDensity * 0.34;
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
  }
`;

const GOD_RAY_VERTEX = /* glsl */ `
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
`;

const GOD_RAY_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 n = normalize(vNormalView);
    vec3 v = normalize(vViewPos);
    float fresnel = pow(abs(dot(n, v)), 2.35);

    // Smooth fade at top apex and ground termination
    float longFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
    float streak = 0.72 + 0.28 * sin(vUv.x * 37.699 + uTime * 0.45) * cos(vUv.x * 18.849 - uTime * 0.28);

    vec3 colLin = max(uColor, vec3(0.02));
    float alpha = fresnel * longFade * streak * uIntensity * 0.26;
    if (alpha < 0.001) discard;

    gl_FragColor = vec4(colLin * (0.8 + uIntensity * 0.75), clamp(alpha, 0.0, 0.5));
  }
`;

export class AtmosphereSystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'AtmosphereAndFXSystem';
    this.scene.add(this.group);

    this.subjectFocus = new THREE.Vector3(0, 0, 0);
    this.bounds = { w: 2.0, h: 1.35, d: 4.75 };
    this.eqRadius = 4.6;
    this.equalizerEnabled = false;
    this.volumetricRays = 0;

    this.skyState = {
      enabled: false,
      lockAcrossScenes: false,
      presetId: 'off',
      sunElevation: 12,
      sunAzimuth: 135,
      turbidity: 3.8,
      rayleigh: 1.5,
      horizonGlow: 1.0,
      cloudCoverage: 0.45,
      cloudDensity: 0.95,
      cloudSpeed: 0.35,
      mistEnabled: false,
      mistDensity: 0.0,
      mistHeight: 1.5,
      mistSpeed: 0.35,
    };

    this.skyUniforms = {
      uSunDir: { value: new THREE.Vector3(0.55, 0.22, -0.8).normalize() },
      uSunColor: { value: new THREE.Color('#ffbe78') },
      uZenithColor: { value: new THREE.Color('#20488a') },
      uHorizonColor: { value: new THREE.Color('#f4aa64') },
      uGroundColor: { value: new THREE.Color('#38322c') },
      uTurbidity: { value: 3.8 },
      uRayleigh: { value: 1.5 },
      uHorizonGlow: { value: 1.0 },
      uCloudCoverage: { value: 0.45 },
      uCloudDensity: { value: 0.95 },
      uCloudSpeed: { value: 0.35 },
      uTime: { value: 0 },
      uAudioPulse: { value: 0 },
      uAudioTint: { value: new THREE.Color('#38bdf8') },
    };

    this._initSkyDome();
    this._initIblEnvScene();
    this._initGroundMist();
    this._initGodRays();
    this._initEqualizerRing();
  }

  _initSkyDome() {
    const geo = new THREE.SphereGeometry(1680, 64, 40);
    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: SKY_DOME_VERTEX,
      fragmentShader: SKY_DOME_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDomeMesh = new THREE.Mesh(geo, this.skyMaterial);
    this.skyDomeMesh.name = 'AtmosphericSkyCloudDome';
    this.skyDomeMesh.visible = false;
    this.skyDomeMesh.renderOrder = -10;
    this.group.add(this.skyDomeMesh);
  }

  _initIblEnvScene() {
    this.iblEnvScene = new THREE.Scene();
    const iblMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: SKY_DOME_VERTEX,
      fragmentShader: SKY_DOME_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.iblSkyMesh = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), iblMat);
    this.iblEnvScene.add(this.iblSkyMesh);
  }

  _initGroundMist() {
    this.mistGroup = new THREE.Group();
    this.mistGroup.name = 'VolumetricGroundMist';
    this.mistGroup.visible = false;
    this.group.add(this.mistGroup);

    this.mistLayers = [];
    const layerGeo = new THREE.CircleGeometry(78, 48);
    const layerCount = 5;
    for (let i = 0; i < layerCount; i++) {
      const layerFactor = i / (layerCount - 1);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMistDensity: { value: 0 },
          uMistSpeed: { value: 0.35 },
          uLayerFactor: { value: layerFactor },
          uMistColor: { value: new THREE.Color('#cbd5e1') },
          uSunColor: { value: new THREE.Color('#ffd9a8') },
          uSunDir: { value: new THREE.Vector3(0.5, 0.25, -0.8).normalize() },
          uFocusPos: { value: new THREE.Vector3(0, 0, 0) },
          uAudioGlow: { value: 0 },
        },
        vertexShader: MIST_VERTEX,
        fragmentShader: MIST_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(layerGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.08 + layerFactor * 1.4;
      mesh.renderOrder = 2;
      this.mistGroup.add(mesh);
      this.mistLayers.push({ mesh, mat, layerFactor });
    }
  }

  _initGodRays() {
    this.godRaysGroup = new THREE.Group();
    this.godRaysGroup.name = 'VolumetricGodRayShafts';
    this.godRaysGroup.visible = false;
    this.group.add(this.godRaysGroup);

    this.godRayShafts = [];
    const shaftGeo = new THREE.ConeGeometry(4.4, 24.0, 28, 1, true);
    // Shift geometry so apex sits at +12m and wide base at -12m relative to center
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(i === 0 ? '#ffe4b5' : '#38bdf8') },
          uIntensity: { value: 0.0 },
          uTime: { value: 0.0 },
        },
        vertexShader: GOD_RAY_VERTEX,
        fragmentShader: GOD_RAY_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(shaftGeo, mat);
      mesh.renderOrder = 3;
      this.godRaysGroup.add(mesh);
      this.godRayShafts.push({ mesh, mat, isRim: i === 1 });
    }
  }

  _initEqualizerRing() {
    this.equalizerGroup = new THREE.Group();
    this.equalizerGroup.name = 'AudioEqualizerRing3D';
    this.equalizerGroup.visible = false;
    this.group.add(this.equalizerGroup);

    const barGeo = new THREE.BoxGeometry(0.08, 1.0, 0.14);
    barGeo.translate(0, 0.5, 0);

    this.eqBars = [];
    const barCount = 64;
    for (let i = 0; i < barCount; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.5,
      });
      const mesh = new THREE.Mesh(barGeo, mat);
      this.equalizerGroup.add(mesh);
      this.eqBars.push({ mesh, mat, currentHeight: 0.04, idx: i });
    }
    this._layoutEqualizerBars();
  }

  _layoutEqualizerBars() {
    const count = this.eqBars.length;
    const r = this.eqRadius;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const bar = this.eqBars[i].mesh;
      bar.position.set(Math.cos(angle) * r, 0.015, Math.sin(angle) * r);
      bar.rotation.set(0, -angle + Math.PI / 2, 0);
      bar.scale.set(1, this.eqBars[i].currentHeight, 1);
    }
  }

  setSubjectBounds(bounds = { w: 2.0, h: 1.35, d: 4.75 }) {
    this.bounds = bounds || this.bounds;
    const span = Math.max(this.bounds.w || 2.0, this.bounds.d || 4.75);
    this.eqRadius = THREE.MathUtils.clamp(span * 0.92 + 1.15, 2.6, 26.0);
    this._layoutEqualizerBars();
  }

  setEqualizerEnabled(enabled) {
    this.equalizerEnabled = Boolean(enabled);
    this.equalizerGroup.visible = this.equalizerEnabled;
  }

  setVolumetricRays(intensity = 0, keyColor = null, rimColor = null) {
    this.volumetricRays = THREE.MathUtils.clamp(Number(intensity) || 0, 0, 1.5);
    this.godRaysGroup.visible = this.volumetricRays > 0.01;
    if (this.godRayShafts[0]) {
      this.godRayShafts[0].mat.uniforms.uIntensity.value = this.volumetricRays;
      if (keyColor) this.godRayShafts[0].mat.uniforms.uColor.value.copy(keyColor);
    }
    if (this.godRayShafts[1]) {
      this.godRayShafts[1].mat.uniforms.uIntensity.value = this.volumetricRays * 0.7;
      if (rimColor) this.godRayShafts[1].mat.uniforms.uColor.value.copy(rimColor);
    }
  }

  applyAtmosphereState(partial = {}, mistColorHex = null) {
    this.skyState = { ...this.skyState, ...partial };
    const s = this.skyState;

    const az = THREE.MathUtils.degToRad(s.sunAzimuth);
    const el = THREE.MathUtils.degToRad(s.sunElevation);
    const sunDir = new THREE.Vector3(
      Math.cos(el) * Math.cos(az),
      Math.sin(el),
      Math.cos(el) * Math.sin(az)
    ).normalize();

    const solarColors = computeSolarAtmosphereColors(s.sunElevation, s.turbidity);

    this.skyUniforms.uSunDir.value.copy(sunDir);
    this.skyUniforms.uSunColor.value.copy(solarColors.sunColor);
    this.skyUniforms.uZenithColor.value.copy(solarColors.skyZenithColor);
    this.skyUniforms.uHorizonColor.value.copy(solarColors.skyHorizonColor);
    this.skyUniforms.uGroundColor.value.copy(solarColors.groundBounceColor);
    this.skyUniforms.uTurbidity.value = s.turbidity;
    this.skyUniforms.uRayleigh.value = s.rayleigh;
    this.skyUniforms.uHorizonGlow.value = s.horizonGlow;
    this.skyUniforms.uCloudCoverage.value = s.cloudCoverage;
    this.skyUniforms.uCloudDensity.value = s.cloudDensity;
    this.skyUniforms.uCloudSpeed.value = s.cloudSpeed;

    this.skyDomeMesh.visible = Boolean(s.enabled);

    // Update rolling ground mist
    const showMist = Boolean(s.mistEnabled && s.mistDensity > 0.005);
    this.mistGroup.visible = showMist;
    const mistH = THREE.MathUtils.clamp(Number(s.mistHeight) || 1.5, 0.3, 4.5);
    const resolvedMistColor = mistColorHex
      ? new THREE.Color(mistColorHex)
      : s.enabled
      ? solarColors.fogColor
      : new THREE.Color('#94a3b8');

    for (const layer of this.mistLayers) {
      layer.mesh.position.y = 0.06 + layer.layerFactor * mistH;
      layer.mat.uniforms.uMistDensity.value = s.mistDensity;
      layer.mat.uniforms.uMistSpeed.value = s.mistSpeed ?? 0.35;
      layer.mat.uniforms.uMistColor.value.copy(resolvedMistColor);
      layer.mat.uniforms.uSunColor.value.copy(solarColors.sunColor);
      layer.mat.uniforms.uSunDir.value.copy(sunDir);
    }

    return solarColors;
  }

  updateFocus(worldPos, keyOffset, rimOffset, keyColor, rimColor) {
    if (!worldPos) return;
    this.subjectFocus.copy(worldPos);
    this.skyDomeMesh.position.set(worldPos.x, 0, worldPos.z);
    this.mistGroup.position.set(worldPos.x, worldPos.y, worldPos.z);
    this.equalizerGroup.position.set(worldPos.x, worldPos.y, worldPos.z);

    for (const layer of this.mistLayers) {
      layer.mat.uniforms.uFocusPos.value.copy(worldPos);
    }

    const up = new THREE.Vector3(0, 1, 0);
    const placeShaft = (shaft, offset, color) => {
      if (!shaft || !offset || offset.lengthSq() < 1e-4) return;
      const dir = offset.clone().normalize();
      const mid = worldPos.clone().addScaledVector(dir, 9.5);
      mid.y = Math.max(worldPos.y + 3.8, mid.y);
      shaft.mesh.position.copy(mid);
      shaft.mesh.quaternion.setFromUnitVectors(up, dir);
      if (color) shaft.mat.uniforms.uColor.value.copy(color);
    };

    placeShaft(this.godRayShafts[0], keyOffset, keyColor);
    placeShaft(this.godRayShafts[1], rimOffset, rimColor);
  }

  update(dt = 0.016, elapsed = 0, audioFrame = null, audioTargets = null) {
    this.skyUniforms.uTime.value = elapsed;

    const reactiveAtmos = Boolean(audioFrame && audioTargets?.atmosphere);
    const reactiveLights = Boolean(audioFrame && audioTargets?.studioLights);
    const colorShift = Boolean(audioFrame && audioTargets?.colorShift);

    const bass = audioFrame?.subBass || 0;
    const mid = audioFrame?.mid || 0;
    const treble = audioFrame?.treble || 0;
    const beatImpulse = audioFrame?.beatImpulse || 0;

    if (reactiveAtmos) {
      this.skyUniforms.uAudioPulse.value = THREE.MathUtils.clamp(bass * 0.65 + beatImpulse * 0.55, 0, 1.5);
      if (colorShift) {
        const hue = (elapsed * 0.12 + mid * 0.35) % 1.0;
        this.skyUniforms.uAudioTint.value.setHSL(hue, 0.85, 0.58);
      } else {
        this.skyUniforms.uAudioTint.value.set('#38bdf8');
      }
    } else {
      this.skyUniforms.uAudioPulse.value = 0;
    }

    if (this.mistGroup.visible) {
      for (const layer of this.mistLayers) {
        layer.mat.uniforms.uTime.value = elapsed;
        layer.mat.uniforms.uAudioGlow.value = reactiveAtmos
          ? THREE.MathUtils.clamp(bass * 0.5 + treble * 0.35 + beatImpulse * 0.4, 0, 1.4)
          : 0;
      }
    }

    if (this.godRaysGroup.visible) {
      const rayGain = reactiveLights || reactiveAtmos ? 1.0 + bass * 0.65 + beatImpulse * 0.55 : 1.0;
      if (this.godRayShafts[0]) {
        this.godRayShafts[0].mat.uniforms.uTime.value = elapsed;
        this.godRayShafts[0].mat.uniforms.uIntensity.value = this.volumetricRays * rayGain;
      }
      if (this.godRayShafts[1]) {
        this.godRayShafts[1].mat.uniforms.uTime.value = elapsed;
        this.godRayShafts[1].mat.uniforms.uIntensity.value = this.volumetricRays * 0.7 * rayGain;
      }
    }

    if (this.equalizerEnabled) {
      const bars = audioFrame?.bars;
      const decayRate = Math.exp(-Math.max(0, dt) * 10.0);
      const count = this.eqBars.length;
      for (let i = 0; i < count; i++) {
        const eq = this.eqBars[i];
        const binIdx = i < 32 ? i : 63 - i;
        const rawByte = bars && binIdx < bars.length ? bars[binIdx] : 0;
        const norm = rawByte / 255;
        const targetH = 0.04 + Math.pow(norm, 1.2) * 0.72 + beatImpulse * 0.1;
        if (targetH > eq.currentHeight) {
          eq.currentHeight = THREE.MathUtils.lerp(eq.currentHeight, targetH, Math.min(1, dt * 24));
        } else {
          eq.currentHeight = Math.max(0.04, eq.currentHeight * decayRate + targetH * (1 - decayRate) * 0.25);
        }
        eq.mesh.scale.set(1, eq.currentHeight, 1);

        if (colorShift) {
          const hue = (elapsed * 0.18 + binIdx / 32) % 1.0;
          eq.mat.color.setHSL(hue, 0.9, 0.55);
          eq.mat.emissive.setHSL(hue, 0.95, 0.55);
        } else {
          // Sub-bass purple -> Cyan -> Emerald -> Amber peaks
          const hue = THREE.MathUtils.lerp(0.76, 0.1, binIdx / 31);
          eq.mat.color.setHSL(hue, 0.88, 0.56);
          eq.mat.emissive.setHSL(hue, 0.92, 0.54);
        }
        eq.mat.emissiveIntensity = 1.1 + norm * 3.2 + beatImpulse * 1.2;
      }
    }
  }

  dispose() {
    this.skyMaterial?.dispose();
    this.skyDomeMesh?.geometry?.dispose();
    this.iblSkyMesh?.material?.dispose();
    this.iblSkyMesh?.geometry?.dispose();
    for (const l of this.mistLayers) {
      l.mat.dispose();
    }
    if (this.mistLayers[0]) this.mistLayers[0].mesh.geometry.dispose();
    for (const s of this.godRayShafts) {
      s.mat.dispose();
    }
    if (this.godRayShafts[0]) this.godRayShafts[0].mesh.geometry.dispose();
    for (const b of this.eqBars) {
      b.mat.dispose();
    }
    if (this.eqBars[0]) this.eqBars[0].mesh.geometry.dispose();
  }
}
