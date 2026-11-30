import React, { useState, useRef } from 'react';
import {
  Sliders,
  Video,
  Play,
  Pause,
  Square,
  Plus,
  Trash2,
  Sparkles,
  RotateCw,
  Eye,
  Camera,
  Aperture,
  Crosshair,
  X,
  RefreshCw,
  Palette,
  Moon,
  Droplets,
  Move,
  Gamepad2,
  MousePointer2,
  Sunrise,
  CloudFog,
  Activity,
  Upload,
  Thermometer,
  Sun,
} from 'lucide-react';
import {
  LIGHTING_PRESETS,
  SCENE_FILM_PRESETS,
  CAMERA_SHOTS,
  CAMERA_LENSES,
  CAR_PAINT_COLORS,
  CAR_PAINT_FINISHES,
} from '../data/catalog';
import { STUDIO_LOOK_PRESETS, STUDIO_FLOOR_FINISHES } from '../engine/ProceduralStages';
import {
  ATMOSPHERE_PRESETS,
  AUDIO_REACTIVE_PRESETS,
  kelvinToSRGBHex,
} from '../engine/AtmosphereSystem';

export function StudioControlsDrawer({
  isOpen,
  onClose,
  activeTab: controlledTab,
  onChangeActiveTab,
  mode,
  // Pro Cyclorama Studio & Lenses/DoF
  proStudioState = {},
  onChangeProStudioState,
  onApplyProStudioPreset,
  lensState = {},
  onSelectLens,
  onChangeLensState,
  onJumpToScene,
  // Lighting & Dynamics
  lightingState,
  onChangeLightingState,
  onApplyLightingPreset,
  activeSceneId,
  onApplySceneFilmPreset,
  dynamicsState,
  onChangeDynamicsState,
  // Paint & Shading
  paintColor = '#b91c1c',
  onChangePaintColor,
  paintFinish = 'metallic',
  onChangePaintFinish,
  onResetFactoryPaint,
  underglowOn = false,
  onToggleUnderglow,
  underglowColor = '#00f5d4',
  onChangeUnderglowColor,
  // Vehicle Placement & Motion
  transformMode = 'orbit',
  onChangeTransformMode,
  vehiclePose = { x: 0, y: 0, z: 0, yawDeg: 0 },
  onChangeVehiclePose,
  snapToGround = true,
  onToggleSnapToGround,
  alignToSlope = false,
  onToggleAlignToSlope,
  onResetVehiclePose,
  autopilotEnabled = false,
  autopilotPattern = 'circuit',
  onToggleAutopilot,
  onChangeAutopilotPattern,
  // Post-FX
  postFx = { bloom: 0.16, vignette: 0.3, contrast: 1.08, blackLevel: 0.01 },
  onChangePostFx,
  // Camera & Sequencer
  activeShotId,
  onSelectShot,
  shotSpeed,
  onChangeShotSpeed,
  shotFraming = { distanceScale: 1.0, azimuthDeg: 0, elevationDeg: 0 },
  onChangeShotFraming,
  onResetShotFraming,
  subjectDistanceMeters = 0,
  cameraFov,
  onChangeCameraFov,
  isPlayingSequence,
  onStartSequence,
  onStopSequence,
  sequenceClips,
  onChangeSequenceClips,
  beatSyncEnabled,
  // Atmosphere, Clouds, Mist & Lens Flares
  atmosphereState = {},
  onChangeAtmosphereState,
  onApplyAtmospherePreset,
  onResetAtmosphere,
  flareState = {},
  onChangeFlareState,
  // Music Reactivity & Custom Upload
  audioReactiveState = {},
  onChangeAudioReactiveState,
  onApplyAudioReactivePreset,
  audioTelemetry = {},
  currentTrack,
  isPlayingAudio = false,
  onTogglePlayAudio,
  onUploadMusicFiles,
}) {
  const [localTab, setLocalTab] = useState('lighting');
  const audioUploadRef = useRef(null);
  const activeTab = controlledTab || localTab;
  const setActiveTab = (t) => {
    setLocalTab(t);
    if (onChangeActiveTab) onChangeActiveTab(t);
  };

  if (!isOpen) return null;

  const activeScenePresets =
    activeSceneId && SCENE_FILM_PRESETS[activeSceneId]
      ? SCENE_FILM_PRESETS[activeSceneId]
      : null;

  const isGarageScene =
    activeSceneId === 'car_garage' ||
    activeSceneId === 'red_bull_f1_garage' ||
    activeSceneId === 'f1_pit_garage' ||
    activeSceneId === 'desert_workshop_garage' ||
    activeSceneId === 'cyberpunk_garage';

  const availableShots = [...CAMERA_SHOTS]
    .filter((s) => s.modes.includes(mode))
    .sort((a, b) => {
      // Prioritize shots tailored to the active scene
      const aMatch =
        (activeSceneId === 'interior_7' && a.id.startsWith('loft_')) ||
        (isGarageScene && a.id.startsWith('garage_')) ||
        (activeSceneId === 'abandoned_vr_gallery' && a.id.startsWith('gallery_')) ||
        (activeSceneId === 'wind_tunnel' && a.id.startsWith('wind_'));
      const bMatch =
        (activeSceneId === 'interior_7' && b.id.startsWith('loft_')) ||
        (isGarageScene && b.id.startsWith('garage_')) ||
        (activeSceneId === 'abandoned_vr_gallery' && b.id.startsWith('gallery_')) ||
        (activeSceneId === 'wind_tunnel' && b.id.startsWith('wind_'));
      if (aMatch && !bMatch) return -1;
      if (!aMatch && bMatch) return 1;
      return 0;
    });

  const handleAddClip = () => {
    const nextShot =
      availableShots[Math.min(sequenceClips.length, availableShots.length - 1)] ||
      availableShots[0];
    const newClip = {
      id: `clip-${Date.now()}`,
      shotId: nextShot.id,
      duration: 3.5,
    };
    onChangeSequenceClips([...sequenceClips, newClip]);
  };

  const handleRemoveClip = (idx) => {
    const updated = sequenceClips.filter((_, i) => i !== idx);
    onChangeSequenceClips(updated);
  };

  const handleClipChange = (idx, field, value) => {
    const updated = [...sequenceClips];
    updated[idx] = { ...updated[idx], [field]: value };
    onChangeSequenceClips(updated);
  };

  const handleAutoGenerateReel = () => {
    if (mode === 'cars') {
      onChangeSequenceClips([
        { id: `clip-${Date.now()}-1`, shotId: 'low_hero_pan', duration: 3.5 },
        { id: `clip-${Date.now()}-2`, shotId: 'vertigo_dolly_zoom', duration: 3.5 },
        { id: `clip-${Date.now()}-3`, shotId: 'crane_reveal', duration: 4.0 },
        { id: `clip-${Date.now()}-4`, shotId: 'orbit_360', duration: 4.5 },
      ]);
    } else {
      onChangeSequenceClips([
        { id: `clip-${Date.now()}-1`, shotId: 'plane_wingtip_to_nose', duration: 4.5 },
        { id: `clip-${Date.now()}-2`, shotId: 'plane_flyby_underpass', duration: 4.0 },
        { id: `clip-${Date.now()}-3`, shotId: 'vertigo_dolly_zoom', duration: 3.5 },
        { id: `clip-${Date.now()}-4`, shotId: 'plane_runway_takeoff', duration: 4.5 },
      ]);
    }
  };

  const totalDuration = sequenceClips.reduce((acc, c) => acc + (Number(c.duration) || 3.5), 0);

  return (
    <aside
      style={{
        position: 'absolute',
        top: '62px',
        right: 0,
        bottom: 0,
        width: 'min(430px, 100vw)',
        maxWidth: '100vw',
        background: 'rgba(7, 10, 18, 0.94)',
        backdropFilter: 'blur(24px)',
        borderLeft: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 35,
        boxShadow: 'var(--shadow-panel)',
      }}
    >
      {/* Header Tabs */}
      <div
        style={{
          padding: '12px 14px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '4px',
        }}
      >
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setActiveTab('lighting')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 9px',
              background: activeTab === 'lighting' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
              border: `1px solid ${activeTab === 'lighting' ? 'var(--accent-cyan)' : 'transparent'}`,
              borderRadius: 'var(--radius-sm)',
              color: activeTab === 'lighting' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Sliders size={13} />
            <span>LIGHTS & FX</span>
          </button>

          <button
            onClick={() => setActiveTab('lenses')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 9px',
              background: activeTab === 'lenses' ? 'rgba(245, 158, 11, 0.22)' : 'transparent',
              border: `1px solid ${activeTab === 'lenses' ? 'var(--accent-amber)' : 'transparent'}`,
              borderRadius: 'var(--radius-sm)',
              color: activeTab === 'lenses' ? '#fbbf24' : 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Aperture size={13} />
            <span>LENSES / DOF</span>
          </button>

          <button
            onClick={() => setActiveTab('paint')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 9px',
              background: activeTab === 'paint' ? 'rgba(168, 85, 247, 0.2)' : 'transparent',
              border: `1px solid ${activeTab === 'paint' ? '#c084fc' : 'transparent'}`,
              borderRadius: 'var(--radius-sm)',
              color: activeTab === 'paint' ? '#c084fc' : 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Palette size={13} />
            <span>PAINT</span>
          </button>

          <button
            onClick={() => setActiveTab('move')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 9px',
              background: activeTab === 'move' ? 'rgba(16, 185, 129, 0.2)' : 'transparent',
              border: `1px solid ${activeTab === 'move' ? '#34d399' : 'transparent'}`,
              borderRadius: 'var(--radius-sm)',
              color: activeTab === 'move' ? '#34d399' : 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Move size={13} />
            <span>MOVE / DRIVE</span>
          </button>

          <button
            onClick={() => setActiveTab('camera')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 9px',
              background: activeTab === 'camera' ? 'rgba(244, 63, 94, 0.2)' : 'transparent',
              border: `1px solid ${activeTab === 'camera' ? 'var(--accent-rose)' : 'transparent'}`,
              borderRadius: 'var(--radius-sm)',
              color: activeTab === 'camera' ? 'var(--accent-rose)' : 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Video size={13} />
            <span>DIRECTOR</span>
          </button>

          <button
            onClick={() => setActiveTab('atmosphere')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 9px',
              background: activeTab === 'atmosphere' ? 'rgba(245, 158, 11, 0.22)' : 'transparent',
              border: `1px solid ${activeTab === 'atmosphere' ? '#fbbf24' : 'transparent'}`,
              borderRadius: 'var(--radius-sm)',
              color: activeTab === 'atmosphere' ? '#fbbf24' : 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Sunrise size={13} />
            <span>SKY &amp; MIST</span>
          </button>

          <button
            onClick={() => setActiveTab('audio')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 9px',
              background: activeTab === 'audio' ? 'rgba(168, 85, 247, 0.22)' : 'transparent',
              border: `1px solid ${activeTab === 'audio' ? '#c084fc' : 'transparent'}`,
              borderRadius: 'var(--radius-sm)',
              color: activeTab === 'audio' ? '#e9d5ff' : 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Activity size={13} />
            <span>AUDIO FX</span>
          </button>
        </div>

        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
          }}
        >
          <X size={18} />
        </button>
      </div>

      {/* Tab Content */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        {/* ================= TAB: LENSES & LINEAR-HDR OPTICAL BOKEH ================= */}
        {activeTab === 'lenses' && (
          <>
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(245, 158, 11, 0.12), rgba(15, 23, 42, 0.55))',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Aperture size={15} color="#fbbf24" />
                  <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff', letterSpacing: '0.5px' }}>
                    CANON L-SERIES PRIME & TELEPHOTO KIT
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '9px',
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: '4px',
                    background: 'rgba(245, 158, 11, 0.22)',
                    color: '#fde68a',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  AUTO-DOLLY
                </span>
              </div>

              <div style={{ fontSize: '11px', color: '#cbd5e1', lineHeight: '1.4' }}>
                Switching focal length automatically dollies the camera back on a 36×24mm full-frame sensor so your car stays framed while compressing the background.
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '7px' }}>
                {CAMERA_LENSES.map((lens) => {
                  const selected = lensState.lensId === lens.id;
                  return (
                    <button
                      key={lens.id}
                      onClick={() => onSelectLens && onSelectLens(lens)}
                      style={{
                        padding: '9px 10px',
                        background: selected ? 'rgba(245, 158, 11, 0.24)' : 'rgba(15, 23, 42, 0.82)',
                        border: `1px solid ${selected ? '#fbbf24' : 'rgba(255, 255, 255, 0.1)'}`,
                        borderRadius: 'var(--radius-sm)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: selected ? '#ffffff' : '#e2e8f0' }}>
                          {lens.shortLabel}
                        </span>
                        <span
                          style={{
                            fontSize: '8px',
                            fontWeight: 800,
                            padding: '1px 5px',
                            borderRadius: '3px',
                            background: selected ? '#f59e0b' : 'rgba(255,255,255,0.08)',
                            color: selected ? '#090d16' : '#94a3b8',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {lens.badge}
                        </span>
                      </div>
                      <span style={{ fontSize: '9.5px', color: '#94a3b8' }}>{lens.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optical Depth of Field & Focus Controls */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '13px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff' }}>
                    OPTICAL DEPTH OF FIELD (HDR BOKEH)
                  </div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                    {lensState.focalLengthMm ? `${lensState.focalLengthMm}mm` : '31mm'} • f/{lensState.fStop ?? 2.8} • Focus {(lensState.currentFocusDistance ?? 5.5).toFixed(2)}m
                  </div>
                </div>
                <button
                  onClick={() =>
                    onChangeLensState &&
                    onChangeLensState({ dofEnabled: !lensState.dofEnabled })
                  }
                  style={{
                    padding: '6px 12px',
                    background: lensState.dofEnabled
                      ? 'linear-gradient(135deg, #f59e0b, #d97706)'
                      : 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {lensState.dofEnabled ? 'DOF ACTIVE' : 'ENABLE DOF'}
                </button>
              </div>

              {/* Focus Mode Segmented Control */}
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '6px', fontWeight: 600 }}>
                  Focus Tracking Mode
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  {[
                    {
                      id: 'auto',
                      label: 'Auto Car AF',
                      active: lensState.focusMode === 'auto' && !lensState.clickFocusArmed,
                      onClick: () =>
                        onChangeLensState &&
                        onChangeLensState({ dofEnabled: true, focusMode: 'auto', clickFocusArmed: false }),
                    },
                    {
                      id: 'click',
                      label: 'Click-to-Focus',
                      active: Boolean(lensState.clickFocusArmed),
                      onClick: () =>
                        onChangeLensState &&
                        onChangeLensState({
                          dofEnabled: true,
                          clickFocusArmed: !lensState.clickFocusArmed,
                        }),
                    },
                    {
                      id: 'manual',
                      label: 'Manual Pull',
                      active: lensState.focusMode === 'manual' && !lensState.clickFocusArmed,
                      onClick: () =>
                        onChangeLensState &&
                        onChangeLensState({
                          dofEnabled: true,
                          focusMode: 'manual',
                          clickFocusArmed: false,
                          manualFocusDistance: lensState.currentFocusDistance || 5.5,
                        }),
                    },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={m.onClick}
                      style={{
                        padding: '7px 8px',
                        background: m.active ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                        border: `1px solid ${m.active ? '#fbbf24' : 'var(--border-subtle)'}`,
                        borderRadius: '5px',
                        color: m.active ? '#fde68a' : 'var(--text-secondary)',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '5px' }}>
                  Tip: Hold <strong style={{ color: '#e2e8f0' }}>Alt + Click</strong> anywhere on the 3D viewport at any time to rack focus onto a headlight, badge, or distant streetlamp.
                </div>
              </div>

              {/* Aperture Slider + Quick Stops */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Aperture Iris (Shallow ↔ Deep)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#fbbf24', fontWeight: 700 }}>
                    f/{Number(lensState.fStop ?? 2.8).toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min="1.2"
                  max="16"
                  step="0.1"
                  value={lensState.fStop ?? 2.8}
                  onChange={(e) =>
                    onChangeLensState &&
                    onChangeLensState({ dofEnabled: true, fStop: parseFloat(e.target.value) })
                  }
                />
                <div style={{ display: 'flex', gap: '4px', marginTop: '6px', flexWrap: 'wrap' }}>
                  {[1.2, 1.4, 2.0, 2.8, 4.0, 5.6, 8.0, 16.0].map((stop) => (
                    <button
                      key={stop}
                      onClick={() =>
                        onChangeLensState && onChangeLensState({ dofEnabled: true, fStop: stop })
                      }
                      style={{
                        padding: '3px 7px',
                        background:
                          Math.abs((lensState.fStop ?? 2.8) - stop) < 0.08
                            ? 'rgba(245, 158, 11, 0.25)'
                            : 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '4px',
                        color: '#e2e8f0',
                        fontSize: '10px',
                        fontFamily: 'var(--font-mono)',
                        cursor: 'pointer',
                      }}
                    >
                      f/{stop}
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Focus Distance Slider */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Focus Distance {lensState.focusMode === 'auto' ? '(Auto-Tracking Car)' : '(Manual Locked)'}</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {(lensState.focusMode === 'manual'
                      ? lensState.manualFocusDistance ?? 5.5
                      : lensState.currentFocusDistance ?? 5.5
                    ).toFixed(2)}m
                  </span>
                </div>
                <input
                  type="range"
                  min="1.0"
                  max="65.0"
                  step="0.1"
                  value={
                    lensState.focusMode === 'manual'
                      ? lensState.manualFocusDistance ?? 5.5
                      : lensState.currentFocusDistance ?? 5.5
                  }
                  onChange={(e) => {
                    const d = parseFloat(e.target.value);
                    if (onChangeLensState) {
                      onChangeLensState({
                        dofEnabled: true,
                        focusMode: 'manual',
                        manualFocusDistance: d,
                        currentFocusDistance: d,
                      });
                    }
                  }}
                />
              </div>

              {/* Night HDR Bokeh Specular Highlight Boost */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Night HDR Bokeh Disc Intensity</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {Number(lensState.bokehBoost ?? 1.55).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="3.5"
                  step="0.05"
                  value={lensState.bokehBoost ?? 1.55}
                  onChange={(e) =>
                    onChangeLensState &&
                    onChangeLensState({ bokehBoost: parseFloat(e.target.value) })
                  }
                />
              </div>

              {activeSceneId !== 'wet_night_bokeh_street' && (
                <button
                  onClick={() => {
                    if (onJumpToScene) onJumpToScene('wet_night_bokeh_street');
                    const tele85 = CAMERA_LENSES.find((l) => l.id === '85mm_f12');
                    if (tele85 && onSelectLens) onSelectLens(tele85);
                  }}
                  style={{
                    padding: '9px 12px',
                    background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.22), rgba(236, 72, 153, 0.22))',
                    border: '1px solid rgba(56, 189, 248, 0.45)',
                    borderRadius: '6px',
                    color: '#f8fafc',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '7px',
                  }}
                >
                  <Crosshair size={13} color="#38bdf8" />
                  <span>Test Wet-Night Neon Bokeh + Canon 85mm f/1.2L</span>
                </button>
              )}
            </div>

            {/* Quick Optical Cinema Lens Flare Toggle */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '13px 14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#ffffff' }}>
                    OPTICAL CINEMA LENS FLARES
                  </div>
                  <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                    18-blade sunstar &amp; multi-coated iris ghosts coupled to f/{Number(lensState.fStop ?? 2.8).toFixed(1)}
                  </div>
                </div>
                <button
                  onClick={() =>
                    onChangeFlareState && onChangeFlareState({ enabled: !flareState.enabled })
                  }
                  style={{
                    padding: '5px 10px',
                    background: flareState.enabled
                      ? 'linear-gradient(135deg, #f59e0b, #ea580c)'
                      : 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {flareState.enabled ? 'FLARES ON' : 'ENABLE'}
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <select
                  value={flareState.style || 'canon_spherical'}
                  onChange={(e) =>
                    onChangeFlareState && onChangeFlareState({ enabled: true, style: e.target.value })
                  }
                  style={{
                    flex: 1,
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '5px',
                    color: '#ffffff',
                    padding: '5px 8px',
                    fontSize: '11px',
                  }}
                >
                  <option value="canon_spherical">Canon L-Series Spherical</option>
                  <option value="blue_anamorphic">ARRI Blue Anamorphic Streak</option>
                  <option value="gold_anamorphic">Panavision Gold Anamorphic</option>
                  <option value="sunstar_f11">Crisp f/11 Diffraction Sunstar</option>
                </select>
                <button
                  onClick={() => setActiveTab('atmosphere')}
                  style={{
                    padding: '5px 9px',
                    background: 'rgba(245, 158, 11, 0.16)',
                    border: '1px solid rgba(245, 158, 11, 0.4)',
                    borderRadius: '5px',
                    color: '#fde68a',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Tune Flare &amp; Sky →
                </button>
              </div>
            </div>
          </>
        )}

        {/* ================= TAB: LIGHTING & CINEMATIC FX ================= */}
        {activeTab === 'lighting' && (
          <>
            {/* Interactive Pro Cyclorama Lighting Studio Rig */}
            {activeSceneId === 'pro_lighting_studio' ? (
              <div
                style={{
                  background: 'linear-gradient(180deg, rgba(56, 189, 248, 0.12), rgba(15, 23, 42, 0.6))',
                  padding: '14px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '13px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={14} color="#38bdf8" />
                    <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff', letterSpacing: '0.5px' }}>
                      PRO CYCLORAMA LIGHTING STUDIO
                    </span>
                  </div>
                  <span style={{ fontSize: '9px', fontWeight: 800, color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>
                    LIVE CLEARCOAT IBL
                  </span>
                </div>

                {/* 1-Click Studio Looks */}
                <div>
                  <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    1-Click Commercial Studio Looks
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                    {Object.values(STUDIO_LOOK_PRESETS).map((look) => {
                      const active = proStudioState.presetId === look.id;
                      return (
                        <button
                          key={look.id}
                          onClick={() => onApplyProStudioPreset && onApplyProStudioPreset(look.id)}
                          style={{
                            padding: '8px 10px',
                            background: active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(15, 23, 42, 0.85)',
                            border: `1px solid ${active ? '#38bdf8' : 'rgba(255, 255, 255, 0.1)'}`,
                            borderRadius: '5px',
                            color: active ? '#ffffff' : '#cbd5e1',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          {look.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cyclorama Floor Finish Switcher */}
                <div>
                  <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    Cyclorama Cove Floor Finish
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                    {STUDIO_FLOOR_FINISHES.map((fl) => {
                      const active = proStudioState.floorFinish === fl.id;
                      return (
                        <button
                          key={fl.id}
                          onClick={() =>
                            onChangeProStudioState && onChangeProStudioState({ floorFinish: fl.id })
                          }
                          style={{
                            padding: '7px 9px',
                            background: active ? 'rgba(168, 85, 247, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                            border: `1px solid ${active ? '#c084fc' : 'rgba(255, 255, 255, 0.09)'}`,
                            borderRadius: '5px',
                            color: active ? '#f3e8ff' : '#94a3b8',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          {fl.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Individual Studio Fixtures + Positioning & Accessories (Barn Doors / Honeycomb) */}
                {[
                  { label: 'Overhead Softbox Scrim', intKey: 'overheadIntensity', colKey: 'overheadColor', posKey: 'overheadPos', accKey: 'overheadAccessory', defPos: { x: 0, y: 3.85, z: -0.2 }, max: 4.0, yMin: 2.2, yMax: 7.5 },
                  { label: 'Left Strip Rim Bank', intKey: 'leftRimIntensity', colKey: 'leftRimColor', posKey: 'leftRimPos', accKey: 'leftRimAccessory', defPos: { x: -4.55, y: 1.75, z: -0.5 }, max: 4.0, yMin: 0.6, yMax: 6.0 },
                  { label: 'Right Strip Rim Bank', intKey: 'rightRimIntensity', colKey: 'rightRimColor', posKey: 'rightRimPos', accKey: 'rightRimAccessory', defPos: { x: 4.55, y: 1.75, z: -0.5 }, max: 4.0, yMin: 0.6, yMax: 6.0 },
                  { label: 'Macro Ring Light', intKey: 'ringLightIntensity', colKey: 'ringLightColor', posKey: 'ringPos', accKey: 'ringAccessory', defPos: { x: -2.55, y: 1.58, z: -4.85 }, max: 4.0, yMin: 0.5, yMax: 6.0 },
                  { label: 'Venetian Blind Gobo', intKey: 'goboIntensity', colKey: 'goboColor', posKey: null, accKey: null, defPos: null, max: 5.0 },
                ].map((fx) => {
                  const posVal = fx.posKey ? (proStudioState[fx.posKey] || fx.defPos) : null;
                  const accVal = fx.accKey ? (proStudioState[fx.accKey] || 'none') : null;
                  return (
                    <div key={fx.intKey} style={{ display: 'flex', flexDirection: 'column', gap: '5px', padding: '7px 8px', background: 'rgba(15, 23, 42, 0.45)', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#e2e8f0' }}>
                        <span style={{ fontWeight: 700 }}>{fx.label}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="color"
                            value={proStudioState[fx.colKey] || '#ffffff'}
                            onChange={(e) =>
                              onChangeProStudioState &&
                              onChangeProStudioState({ [fx.colKey]: e.target.value })
                            }
                            style={{ width: '22px', height: '18px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                          />
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', width: '34px', textAlign: 'right' }}>
                            {Number(proStudioState[fx.intKey] ?? 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max={fx.max}
                        step="0.05"
                        value={proStudioState[fx.intKey] ?? 0}
                        onChange={(e) =>
                          onChangeProStudioState &&
                          onChangeProStudioState({ [fx.intKey]: parseFloat(e.target.value) })
                        }
                      />
                      {fx.posKey && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginTop: '2px' }}>
                          {[
                            { axis: 'x', label: 'X', min: -9, max: 9 },
                            { axis: 'y', label: 'Y', min: fx.yMin, max: fx.yMax },
                            { axis: 'z', label: 'Z', min: -9, max: 9 },
                          ].map((ax) => (
                            <div key={ax.axis} style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', color: '#94a3b8' }}>
                                <span>{ax.label}</span>
                                <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(posVal[ax.axis] ?? 0).toFixed(1)}</span>
                              </div>
                              <input
                                type="range"
                                min={ax.min}
                                max={ax.max}
                                step="0.1"
                                value={posVal[ax.axis] ?? 0}
                                onChange={(e) =>
                                  onChangeProStudioState &&
                                  onChangeProStudioState({
                                    [fx.posKey]: { ...posVal, [ax.axis]: parseFloat(e.target.value) },
                                  })
                                }
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      {fx.accKey && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', marginTop: '2px' }}>
                          <span style={{ fontSize: '9.5px', color: '#94a3b8' }}>Modifier:</span>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            {[
                              { id: 'none', label: 'Open' },
                              { id: 'barn_doors', label: 'Barn Doors' },
                              { id: 'honeycomb', label: 'Honeycomb' },
                              { id: 'both', label: 'Both' },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                onClick={() =>
                                  onChangeProStudioState &&
                                  onChangeProStudioState({ [fx.accKey]: opt.id })
                                }
                                style={{
                                  padding: '2px 6px',
                                  fontSize: '9.5px',
                                  fontWeight: 700,
                                  borderRadius: '4px',
                                  cursor: 'pointer',
                                  background: accVal === opt.id ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255,255,255,0.05)',
                                  border: `1px solid ${accVal === opt.id ? '#38bdf8' : 'rgba(255,255,255,0.1)'}`,
                                  color: accVal === opt.id ? '#ffffff' : '#94a3b8',
                                }}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Sightline Clearance for Long Lenses / Turntable + Fixture Spread */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '9px 10px', background: 'rgba(15, 23, 42, 0.65)', borderRadius: '6px', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#e2e8f0' }}>
                      Move Lights Out of Frame (Telephoto)
                    </span>
                    <button
                      onClick={() =>
                        onChangeProStudioState &&
                        onChangeProStudioState({ fixturesOutOfWay: !proStudioState.fixturesOutOfWay })
                      }
                      style={{
                        padding: '4px 10px',
                        borderRadius: '5px',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        background: proStudioState.fixturesOutOfWay ? 'rgba(56, 189, 248, 0.28)' : 'rgba(255,255,255,0.06)',
                        border: `1px solid ${proStudioState.fixturesOutOfWay ? '#38bdf8' : 'rgba(255,255,255,0.14)'}`,
                        color: proStudioState.fixturesOutOfWay ? '#38bdf8' : '#94a3b8',
                      }}
                    >
                      {proStudioState.fixturesOutOfWay ? 'HIDDEN (LIGHTS ON)' : 'VISIBLE'}
                    </button>
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                      <span>Side / Ring Light Pullback Distance</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(proStudioState.fixtureDistanceScale ?? 1.0).toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min="0.7"
                      max="2.5"
                      step="0.05"
                      value={proStudioState.fixtureDistanceScale ?? 1.0}
                      onChange={(e) =>
                        onChangeProStudioState &&
                        onChangeProStudioState({ fixtureDistanceScale: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                </div>

                {/* Add Custom Studio Lights */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '9px 10px', background: 'rgba(15, 23, 42, 0.55)', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#ffffff' }}>
                      EXTRA STUDIO LIGHTS ({(proStudioState.extraLights || []).length})
                    </span>
                    <button
                      onClick={() => {
                        const list = proStudioState.extraLights || [];
                        const idx = list.length + 1;
                        const angle = (idx * 1.1) % (Math.PI * 2);
                        const newLight = {
                          id: `extra-${Date.now()}`,
                          name: `Accent Light #${idx}`,
                          color: '#ffffff',
                          intensity: 1.6,
                          x: Number((Math.sin(angle) * 5.0).toFixed(1)),
                          y: 2.6,
                          z: Number((Math.cos(angle) * 5.0).toFixed(1)),
                          accessory: 'barn_doors',
                        };
                        onChangeProStudioState && onChangeProStudioState({ extraLights: [...list, newLight] });
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 9px',
                        background: 'rgba(16, 185, 129, 0.2)',
                        border: '1px solid #34d399',
                        borderRadius: '5px',
                        color: '#34d399',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Plus size={12} />
                      <span>Add Light</span>
                    </button>
                  </div>
                  {(proStudioState.extraLights || []).map((lt, idx) => (
                    <div key={lt.id} style={{ padding: '7px', background: 'rgba(255,255,255,0.03)', borderRadius: '5px', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#e2e8f0' }}>{lt.name || `Light #${idx + 1}`}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <input
                            type="color"
                            value={lt.color || '#ffffff'}
                            onChange={(e) => {
                              const next = (proStudioState.extraLights || []).map((item) =>
                                item.id === lt.id ? { ...item, color: e.target.value } : item
                              );
                              onChangeProStudioState && onChangeProStudioState({ extraLights: next });
                            }}
                            style={{ width: '20px', height: '16px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                          />
                          <button
                            onClick={() => {
                              const next = (proStudioState.extraLights || []).filter((item) => item.id !== lt.id);
                              onChangeProStudioState && onChangeProStudioState({ extraLights: next });
                            }}
                            style={{ background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer', padding: '2px' }}
                            title="Remove light"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="5"
                        step="0.1"
                        value={lt.intensity ?? 1.5}
                        onChange={(e) => {
                          const next = (proStudioState.extraLights || []).map((item) =>
                            item.id === lt.id ? { ...item, intensity: parseFloat(e.target.value) } : item
                          );
                          onChangeProStudioState && onChangeProStudioState({ extraLights: next });
                        }}
                      />
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                        {[
                          { axis: 'x', label: 'X', min: -10, max: 10 },
                          { axis: 'y', label: 'Y', min: 0.4, max: 7.5 },
                          { axis: 'z', label: 'Z', min: -10, max: 10 },
                        ].map((ax) => (
                          <div key={ax.axis}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: '#94a3b8' }}>
                              <span>{ax.label}</span>
                              <span>{Number(lt[ax.axis] ?? 0).toFixed(1)}</span>
                            </div>
                            <input
                              type="range"
                              min={ax.min}
                              max={ax.max}
                              step="0.2"
                              value={lt[ax.axis] ?? 0}
                              onChange={(e) => {
                                const next = (proStudioState.extraLights || []).map((item) =>
                                  item.id === lt.id ? { ...item, [ax.axis]: parseFloat(e.target.value) } : item
                                );
                                onChangeProStudioState && onChangeProStudioState({ extraLights: next });
                              }}
                            />
                          </div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'flex-end' }}>
                        {[
                          { id: 'none', label: 'Open' },
                          { id: 'barn_doors', label: 'Barn Doors' },
                          { id: 'honeycomb', label: 'Honeycomb' },
                          { id: 'both', label: 'Both' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => {
                              const next = (proStudioState.extraLights || []).map((item) =>
                                item.id === lt.id ? { ...item, accessory: opt.id } : item
                              );
                              onChangeProStudioState && onChangeProStudioState({ extraLights: next });
                            }}
                            style={{
                              padding: '2px 6px',
                              fontSize: '9px',
                              fontWeight: 700,
                              borderRadius: '4px',
                              cursor: 'pointer',
                              background: (lt.accessory || 'none') === opt.id ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255,255,255,0.05)',
                              border: `1px solid ${(lt.accessory || 'none') === opt.id ? '#38bdf8' : 'rgba(255,255,255,0.1)'}`,
                              color: (lt.accessory || 'none') === opt.id ? '#ffffff' : '#94a3b8',
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Backdrop Wall Tint & Motorized Turntable */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11px', color: '#cbd5e1' }}>Cyc Backdrop</span>
                    <input
                      type="color"
                      value={proStudioState.cycWallColor || '#dcdfe6'}
                      onChange={(e) =>
                        onChangeProStudioState &&
                        onChangeProStudioState({ cycWallColor: e.target.value })
                      }
                      style={{ width: '24px', height: '20px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                    />
                  </div>
                  <button
                    onClick={() =>
                      onChangeProStudioState &&
                      onChangeProStudioState({ turntableEnabled: !proStudioState.turntableEnabled })
                    }
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 10px',
                      background: proStudioState.turntableEnabled
                        ? 'rgba(16, 185, 129, 0.22)'
                        : 'rgba(255, 255, 255, 0.06)',
                      border: `1px solid ${proStudioState.turntableEnabled ? '#34d399' : 'rgba(255,255,255,0.12)'}`,
                      borderRadius: '5px',
                      color: proStudioState.turntableEnabled ? '#34d399' : '#94a3b8',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCw size={12} />
                    <span>{proStudioState.turntableEnabled ? 'Turntable ON' : 'Turntable OFF'}</span>
                  </button>
                </div>

                {proStudioState.turntableEnabled && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#94a3b8', marginBottom: '3px' }}>
                      <span>Turntable Rotation Speed</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>
                        {Number(proStudioState.turntableSpeed ?? 0.25).toFixed(2)} rad/s
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1.2"
                      step="0.02"
                      value={proStudioState.turntableSpeed ?? 0.25}
                      onChange={(e) =>
                        onChangeProStudioState &&
                        onChangeProStudioState({ turntableSpeed: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => onJumpToScene && onJumpToScene('pro_lighting_studio')}
                style={{
                  padding: '11px 14px',
                  background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.16), rgba(168, 85, 247, 0.16))',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  borderRadius: 'var(--radius-md)',
                  color: '#f8fafc',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>Switch to Pro Cyclorama Lighting Studio</span>
                <span style={{ fontSize: '10px', color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>5 RIGS →</span>
              </button>
            )}

            {/* Location-Specific Matched Film Moods */}
            {activeScenePresets && activeScenePresets.length > 0 && (
              <div
                style={{
                  background: 'linear-gradient(180deg, rgba(14, 165, 233, 0.08), rgba(15, 23, 42, 0.4))',
                  padding: '14px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                }}
              >
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    color: '#38bdf8',
                    marginBottom: '10px',
                    letterSpacing: '0.6px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Sparkles size={14} color="#38bdf8" />
                  <span>LOCATION FILM MOODS (MATCHED LIGHTING)</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {activeScenePresets.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onApplySceneFilmPreset && onApplySceneFilmPreset(p.id)}
                      style={{
                        padding: '10px 12px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(56, 189, 248, 0.2)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '11px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        transition: 'all 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#38bdf8';
                        e.currentTarget.style.background = 'rgba(14, 165, 233, 0.15)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'rgba(56, 189, 248, 0.2)';
                        e.currentTarget.style.background = 'rgba(15, 23, 42, 0.8)';
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, color: '#ffffff' }}>{p.name}</span>
                        <span
                          style={{
                            fontSize: '9px',
                            fontWeight: 800,
                            padding: '2px 6px',
                            background: 'rgba(56, 189, 248, 0.2)',
                            color: '#38bdf8',
                            borderRadius: '4px',
                            letterSpacing: '0.4px',
                          }}
                        >
                          {p.badge}
                        </span>
                      </div>
                      <span style={{ fontSize: '10px', color: '#94a3b8' }}>{p.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dark & Moody Presets */}
            <div>
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '10px',
                  letterSpacing: '0.5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Moon size={14} color="#38bdf8" />
                <span>CINEMATIC LIGHTING PRESETS</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                {LIGHTING_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onApplyLightingPreset(p)}
                    style={{
                      padding: '10px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.12s ease',
                    }}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Cinematic Post-Processing Controls */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                  CINEMATIC POST-FX
                </span>
                <span style={{ fontSize: '10px', color: 'var(--accent-cyan)', fontWeight: 700 }}>
                  UNREAL BLOOM + GRADING
                </span>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Anamorphic Bloom Glow</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {Math.round(((postFx.bloom ?? 0.16) / 0.8) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.8"
                  step="0.02"
                  value={postFx.bloom ?? 0.16}
                  onChange={(e) =>
                    onChangePostFx({ ...postFx, bloom: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Black Level Depth (Crush Blacks)</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {Math.round((postFx.blackLevel || 0.04) * 500)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="0.12"
                  step="0.005"
                  value={postFx.blackLevel || 0.04}
                  onChange={(e) =>
                    onChangePostFx({ ...postFx, blackLevel: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Cinema Lens Vignette</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {Math.round((postFx.vignette || 0.45) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1.0"
                  step="0.05"
                  value={postFx.vignette || 0.45}
                  onChange={(e) =>
                    onChangePostFx({ ...postFx, vignette: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Film Contrast Curve</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {(postFx.contrast || 1.22).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.9"
                  max="1.7"
                  step="0.02"
                  value={postFx.contrast || 1.22}
                  onChange={(e) =>
                    onChangePostFx({ ...postFx, contrast: parseFloat(e.target.value) })
                  }
                />
              </div>
            </div>

            {/* Studio Floor & Environment Refinement */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                  STUDIO STAGE & REFLECTIONS
                </span>
                <Droplets size={14} color="#38bdf8" />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Wet Obsidian Mirror Wetness</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {Math.round(lightingState.floorWetness * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="1.0"
                  step="0.02"
                  value={lightingState.floorWetness}
                  onChange={(e) =>
                    onChangeLightingState({ floorWetness: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Master Scene Exposure (Brightness)</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {(lightingState.exposure ?? 1.0).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="2.5"
                  step="0.05"
                  value={lightingState.exposure ?? 1.0}
                  onChange={(e) =>
                    onChangeLightingState({ exposure: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Surrounding Scene Lighting (Ambient & IBL)</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {(lightingState.ambientIntensity ?? 0.6).toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="2.0"
                  step="0.05"
                  value={lightingState.ambientIntensity ?? 0.6}
                  onChange={(e) =>
                    onChangeLightingState({ ambientIntensity: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Overhead Softbox Intensity</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {lightingState.softboxIntensity || 2.5}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="6.0"
                  step="0.2"
                  value={lightingState.softboxIntensity || 2.5}
                  onChange={(e) =>
                    onChangeLightingState({ softboxIntensity: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '4px',
                }}
              >
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Cinematic Light Sweep
                </span>
                <button
                  onClick={() =>
                    onChangeLightingState({ lightSweep: !lightingState.lightSweep })
                  }
                  style={{
                    padding: '4px 10px',
                    background: lightingState.lightSweep
                      ? 'rgba(56, 189, 248, 0.2)'
                      : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${lightingState.lightSweep ? 'var(--accent-cyan)' : 'var(--border-subtle)'}`,
                    borderRadius: '6px',
                    color: lightingState.lightSweep ? 'var(--accent-cyan)' : 'var(--text-muted)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {lightingState.lightSweep ? 'SWEEPING' : 'STATIC'}
                </button>
              </div>
            </div>

            {/* Key / Rim Directional Light Controls */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                  KEY SPOTLIGHT & SHADOW
                </span>
                <input
                  type="color"
                  value={lightingState.keyColor}
                  onChange={(e) => onChangeLightingState({ keyColor: e.target.value })}
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Azimuth (360° Orbit)</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{lightingState.keyAzimuth}°</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="360"
                  value={lightingState.keyAzimuth}
                  onChange={(e) =>
                    onChangeLightingState({ keyAzimuth: parseInt(e.target.value) })
                  }
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Elevation (Height)</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{lightingState.keyElevation}°</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="85"
                  value={lightingState.keyElevation}
                  onChange={(e) =>
                    onChangeLightingState({ keyElevation: parseInt(e.target.value) })
                  }
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Intensity</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {lightingState.keyIntensity.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="4.5"
                  step="0.1"
                  value={lightingState.keyIntensity}
                  onChange={(e) =>
                    onChangeLightingState({ keyIntensity: parseFloat(e.target.value) })
                  }
                />
              </div>

              {/* Kelvin Color Temperature Gaffer Tool */}
              <div style={{ paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Thermometer size={12} color="#fbbf24" />
                    <span>Color Temperature (Kelvin)</span>
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#fbbf24', fontWeight: 700 }}>
                    {lightingState.keyKelvin ?? 5600}K
                  </span>
                </div>
                <input
                  type="range"
                  min="1800"
                  max="10000"
                  step="100"
                  value={lightingState.keyKelvin ?? 5600}
                  onChange={(e) => {
                    const k = parseInt(e.target.value, 10);
                    onChangeLightingState({ keyKelvin: k, keyColor: kelvinToSRGBHex(k) });
                  }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', marginTop: '6px' }}>
                  {[
                    { label: '1900K Ember', k: 1900 },
                    { label: '2700K Sodium', k: 2700 },
                    { label: '3200K Tungsten', k: 3200 },
                    { label: '4300K Golden', k: 4300 },
                    { label: '5600K HMI Day', k: 5600 },
                    { label: '8500K Arctic', k: 8500 },
                  ].map((chip) => {
                    const active = Math.abs((lightingState.keyKelvin ?? 5600) - chip.k) < 150;
                    return (
                      <button
                        key={chip.k}
                        onClick={() =>
                          onChangeLightingState({ keyKelvin: chip.k, keyColor: kelvinToSRGBHex(chip.k) })
                        }
                        style={{
                          padding: '3px 5px',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          borderRadius: '4px',
                          cursor: 'pointer',
                          background: active ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255,255,255,0.04)',
                          border: `1px solid ${active ? '#fbbf24' : 'rgba(255,255,255,0.08)'}`,
                          color: active ? '#fde68a' : '#94a3b8',
                        }}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shadow Softness */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  <span>Shadow Edge Softness</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {(lightingState.shadowSoftness ?? 1.5).toFixed(1)}px
                  </span>
                </div>
                <input
                  type="range"
                  min="0.4"
                  max="6.0"
                  step="0.2"
                  value={lightingState.shadowSoftness ?? 1.5}
                  onChange={(e) =>
                    onChangeLightingState({ shadowSoftness: parseFloat(e.target.value) })
                  }
                />
              </div>
            </div>

            {/* 3-Point Fill, Rim Kicker & Volumetric God-Ray Shafts */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                  FILL, RIM KICKER &amp; VOLUMETRIC SHAFTS
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="color"
                    title="Fill Light Color"
                    value={lightingState.fillColor || '#60a5fa'}
                    onChange={(e) => onChangeLightingState({ fillColor: e.target.value })}
                  />
                  <input
                    type="color"
                    title="Rim Backlight Color"
                    value={lightingState.rimColor || '#f8fafc'}
                    onChange={(e) => onChangeLightingState({ rimColor: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Sky / Bounce Fill Intensity</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(lightingState.fillIntensity ?? 0.6).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="3.0"
                  step="0.05"
                  value={lightingState.fillIntensity ?? 0.6}
                  onChange={(e) => onChangeLightingState({ fillIntensity: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Silhouette Rim Kicker Intensity</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(lightingState.rimIntensity ?? 1.4).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="4.0"
                  step="0.05"
                  value={lightingState.rimIntensity ?? 1.4}
                  onChange={(e) => onChangeLightingState({ rimIntensity: parseFloat(e.target.value) })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                    <span>Rim Azimuth</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{lightingState.rimAzimuth ?? 180}°</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    step="5"
                    value={lightingState.rimAzimuth ?? 180}
                    onChange={(e) => onChangeLightingState({ rimAzimuth: parseInt(e.target.value, 10) })}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                    <span>Rim Elevation</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{lightingState.rimElevation ?? 32}°</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="80"
                    step="1"
                    value={lightingState.rimElevation ?? 32}
                    onChange={(e) => onChangeLightingState({ rimElevation: parseInt(e.target.value, 10) })}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Volumetric God-Ray Light Shafts</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#38bdf8' }}>
                    {Math.round((lightingState.volumetricRays ?? 0) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.2"
                  step="0.05"
                  value={lightingState.volumetricRays ?? 0}
                  onChange={(e) => onChangeLightingState({ volumetricRays: parseFloat(e.target.value) })}
                />
              </div>
            </div>
          </>
        )}

        {/* ================= TAB: VEHICLE PLACEMENT & LIVE DRIVE ================= */}
        {activeTab === 'move' && (
          <>
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(16, 185, 129, 0.1), rgba(15, 23, 42, 0.45))',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(52, 211, 153, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#34d399', letterSpacing: '0.5px' }}>
                INTERACTIVE VEHICLE MOVEMENT & DRIVING
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                {[
                  { id: 'orbit', name: 'Orbit Camera (Esc)', icon: MousePointer2 },
                  { id: 'translate', name: '3D Move Gizmo (W)', icon: Move },
                  { id: 'rotate', name: 'Rotate Heading (E)', icon: RotateCw },
                  { id: 'drive', name: 'Live WASD Drive (G)', icon: Gamepad2 },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = transformMode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onChangeTransformMode && onChangeTransformMode(m.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '7px',
                        padding: '10px',
                        background: active ? 'rgba(16, 185, 129, 0.22)' : 'rgba(15, 23, 42, 0.8)',
                        border: `1px solid ${active ? '#34d399' : 'var(--border-subtle)'}`,
                        borderRadius: '6px',
                        color: active ? '#ffffff' : 'var(--text-secondary)',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Icon size={14} color={active ? '#34d399' : '#94a3b8'} />
                      <span>{m.name}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ fontSize: '10.5px', color: '#cbd5e1', lineHeight: '1.45', paddingTop: '2px' }}>
                • <strong>Shift + Click</strong> any street or floor surface to place the vehicle there immediately.<br />
                • In <strong>Live Drive (G)</strong> mode, use <strong>WASD</strong> or <strong>Arrow Keys</strong> to steer &amp; drive (<strong>Shift</strong> boost, <strong>Space / C</strong> plane altitude).<br />
                • Gizmo handles hide automatically during <strong>Record Reel</strong>.
              </div>
            </div>

            {/* Autopilot & Aircraft/Vehicle Dynamics */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff' }}>
                    {mode === 'planes' ? 'AIRCRAFT AUTOPILOT & FLIGHT SYSTEMS' : 'VEHICLE AUTOPILOT CRUISE'}
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    {mode === 'planes'
                      ? 'Autonomous flight path & gentle airborne motion'
                      : 'Autonomous driving loop with wheel spin & road tracking'}
                  </div>
                </div>
                <button
                  onClick={() => onToggleAutopilot && onToggleAutopilot()}
                  style={{
                    padding: '6px 12px',
                    background: autopilotEnabled
                      ? 'linear-gradient(135deg, #10b981, #059669)'
                      : 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {autopilotEnabled ? 'AUTOPILOT ON' : 'AUTOPILOT OFF'}
                </button>
              </div>

              {autopilotEnabled && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  {[
                    { id: 'circuit', label: 'Circuit Loop' },
                    { id: 'figure8', label: 'Figure-8' },
                    { id: 'orbit', label: 'Orbit Cruise' },
                  ].map((pat) => (
                    <button
                      key={pat.id}
                      onClick={() => onChangeAutopilotPattern && onChangeAutopilotPattern(pat.id)}
                      style={{
                        padding: '6px 8px',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        borderRadius: '5px',
                        cursor: 'pointer',
                        background: autopilotPattern === pat.id ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.05)',
                        border: `1px solid ${autopilotPattern === pat.id ? '#34d399' : 'var(--border-subtle)'}`,
                        color: autopilotPattern === pat.id ? '#34d399' : 'var(--text-muted)',
                      }}
                    >
                      {pat.label}
                    </button>
                  ))}
                </div>
              )}

              {mode === 'planes' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  {[
                    { key: 'planeBanking', label: 'Airborne Banking & Gentle Flight Motion', onLabel: 'ON', offLabel: 'OFF' },
                  ].map((item) => {
                    const active = Boolean(dynamicsState?.[item.key]);
                    return (
                      <div key={item.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{item.label}</span>
                        <button
                          onClick={() =>
                            onChangeDynamicsState &&
                            onChangeDynamicsState({ [item.key]: !active })
                          }
                          style={{
                            padding: '4px 10px',
                            background: active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.05)',
                            border: `1px solid ${active ? 'var(--accent-cyan)' : 'var(--border-subtle)'}`,
                            borderRadius: '6px',
                            color: active ? 'var(--accent-cyan)' : 'var(--text-muted)',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {active ? item.onLabel : item.offLabel}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                  FINE POSITION & HEADING
                </span>
                <button
                  onClick={() => onResetVehiclePose && onResetVehiclePose()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 9px',
                    background: 'rgba(56, 189, 248, 0.14)',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    borderRadius: '5px',
                    color: 'var(--accent-cyan)',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <RefreshCw size={11} />
                  <span>Reset to Spawn</span>
                </button>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Lateral X Position</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{(vehiclePose.x || 0).toFixed(2)}m</span>
                </div>
                <input
                  type="range"
                  min="-40"
                  max="40"
                  step="0.1"
                  value={vehiclePose.x || 0}
                  onChange={(e) => onChangeVehiclePose && onChangeVehiclePose({ x: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Forward / Back Z Position</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{(vehiclePose.z || 0).toFixed(2)}m</span>
                </div>
                <input
                  type="range"
                  min="-40"
                  max="40"
                  step="0.1"
                  value={vehiclePose.z || 0}
                  onChange={(e) => onChangeVehiclePose && onChangeVehiclePose({ z: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Elevation Y / Altitude</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{(vehiclePose.y || 0).toFixed(2)}m</span>
                </div>
                <input
                  type="range"
                  min="-5"
                  max="25"
                  step="0.05"
                  value={vehiclePose.y || 0}
                  onChange={(e) => onChangeVehiclePose && onChangeVehiclePose({ y: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Heading Yaw Angle</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round(vehiclePose.yawDeg || 0)}°</span>
                </div>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  step="1"
                  value={Math.round(vehiclePose.yawDeg || 0)}
                  onChange={(e) =>
                    onChangeVehiclePose &&
                    onChangeVehiclePose({ yaw: (parseFloat(e.target.value) * Math.PI) / 180 })
                  }
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Auto-Snap Tires to Road / Floor
                </span>
                <button
                  onClick={onToggleSnapToGround}
                  style={{
                    padding: '4px 10px',
                    background: snapToGround ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${snapToGround ? '#34d399' : 'var(--border-subtle)'}`,
                    borderRadius: '6px',
                    color: snapToGround ? '#34d399' : 'var(--text-muted)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {snapToGround ? 'ON' : 'OFF'}
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Align Pitch/Roll to Road Slope
                </span>
                <button
                  onClick={onToggleAlignToSlope}
                  style={{
                    padding: '4px 10px',
                    background: alignToSlope ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${alignToSlope ? 'var(--accent-cyan)' : 'var(--border-subtle)'}`,
                    borderRadius: '6px',
                    color: alignToSlope ? 'var(--accent-cyan)' : 'var(--text-muted)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {alignToSlope ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </>
        )}

        {/* ================= TAB: PAINT & SHADING CUSTOMIZER ================= */}
        {activeTab === 'paint' && (
          <>
            {/* Restore Factory Livery / Original Paint */}
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(192, 132, 252, 0.1), rgba(15, 23, 42, 0.45))',
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(192, 132, 252, 0.28)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#e9d5ff' }}>
                  FACTORY RACING LIVERY &amp; OEM PAINT
                </div>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
                  Sponsor decals &amp; multi-color liveries stay active until resprayed.
                </div>
              </div>
              <button
                onClick={() => onResetFactoryPaint && onResetFactoryPaint()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '7px 11px',
                  background: 'rgba(192, 132, 252, 0.22)',
                  border: '1px solid #c084fc',
                  borderRadius: '6px',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <RefreshCw size={12} />
                <span>Restore Livery</span>
              </button>
            </div>
            {/* Body Finish Selector */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                AUTOMOTIVE FINISH TYPE
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                {CAR_PAINT_FINISHES.map((f) => {
                  const isSel = paintFinish === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => onChangePaintFinish(f.id)}
                      style={{
                        padding: '10px 8px',
                        background: isSel ? 'rgba(192, 132, 252, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                        border: `1px solid ${isSel ? '#c084fc' : 'var(--border-subtle)'}`,
                        borderRadius: '6px',
                        color: isSel ? '#ffffff' : 'var(--text-secondary)',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textAlign: 'center',
                      }}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paint Color Swatches */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                  BODY PAINT COLOR
                </span>
                <input
                  type="color"
                  value={paintColor}
                  onChange={(e) => onChangePaintColor(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
                {CAR_PAINT_COLORS.map((c) => {
                  const isSel = paintColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      onClick={() => onChangePaintColor(c.hex)}
                      title={c.name}
                      style={{
                        height: '36px',
                        background: c.hex,
                        borderRadius: '6px',
                        border: isSel ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.15)',
                        cursor: 'pointer',
                        transform: isSel ? 'scale(1.08)' : 'scale(1)',
                        boxShadow: isSel ? '0 0 12px rgba(255,255,255,0.45)' : 'none',
                        transition: 'all 0.15s ease',
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Headlights & Underglow */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                LIGHTING PROJECTORS & UNDERGLOW
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Forward Headlight Beams
                </span>
                <button
                  onClick={() =>
                    onChangeDynamicsState({ headlightsOn: !dynamicsState.headlightsOn })
                  }
                  style={{
                    padding: '4px 10px',
                    background: dynamicsState.headlightsOn
                      ? 'rgba(56, 189, 248, 0.2)'
                      : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${dynamicsState.headlightsOn ? 'var(--accent-cyan)' : 'var(--border-subtle)'}`,
                    borderRadius: '6px',
                    color: dynamicsState.headlightsOn ? 'var(--accent-cyan)' : 'var(--text-muted)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {dynamicsState.headlightsOn ? 'ON' : 'OFF'}
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Chassis Neon Underglow
                </span>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="color"
                    value={underglowColor}
                    onChange={(e) => onChangeUnderglowColor(e.target.value)}
                  />
                  <button
                    onClick={onToggleUnderglow}
                    style={{
                      padding: '4px 10px',
                      background: underglowOn
                        ? 'rgba(168, 85, 247, 0.2)'
                        : 'rgba(255, 255, 255, 0.05)',
                      border: `1px solid ${underglowOn ? '#c084fc' : 'var(--border-subtle)'}`,
                      borderRadius: '6px',
                      color: underglowOn ? '#c084fc' : 'var(--text-muted)',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {underglowOn ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= TAB: CAMERA DIRECTOR & REEL SEQUENCER ================= */}
        {activeTab === 'camera' && (
          <>
            {/* Cinematic Optics & Shot-Aware Smart Focus Puller */}
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(244, 63, 94, 0.14), rgba(15, 23, 42, 0.6))',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(244, 63, 94, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Aperture size={14} color="#fb7185" />
                  <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff', letterSpacing: '0.4px' }}>
                    CINEMATIC LENS & FOCUS PULLER
                  </span>
                </div>
                <button
                  onClick={() =>
                    onChangeLensState &&
                    onChangeLensState({ dofEnabled: !lensState.dofEnabled })
                  }
                  style={{
                    padding: '4px 10px',
                    borderRadius: '5px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '10px',
                    fontWeight: 800,
                    background: lensState.dofEnabled ? 'linear-gradient(135deg, #f43f5e, #e11d48)' : 'rgba(255,255,255,0.08)',
                    color: '#ffffff',
                  }}
                >
                  {lensState.dofEnabled ? 'DOF ACTIVE' : 'ENABLE DOF'}
                </button>
              </div>

              {/* Shot Type + Lens Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '3px', fontWeight: 600 }}>Shot Type</div>
                  <select
                    value={activeShotId}
                    onChange={(e) => onSelectShot && onSelectShot(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'rgba(15, 23, 42, 0.9)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '5px',
                      color: '#ffffff',
                      padding: '6px 8px',
                      fontSize: '11px',
                    }}
                  >
                    {availableShots.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '3px', fontWeight: 600 }}>Lens (Focal Length)</div>
                  <select
                    value={lensState.lensId || 'studio_wide'}
                    onChange={(e) => {
                      const lens = CAMERA_LENSES.find((l) => l.id === e.target.value);
                      if (lens && onSelectLens) onSelectLens(lens);
                    }}
                    style={{
                      width: '100%',
                      background: 'rgba(15, 23, 42, 0.9)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '5px',
                      color: '#ffffff',
                      padding: '6px 8px',
                      fontSize: '11px',
                    }}
                  >
                    {CAMERA_LENSES.map((l) => (
                      <option key={l.id} value={l.id}>{l.shortLabel}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Aperture f-stop pills */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '4px', fontWeight: 600 }}>
                  <span>Aperture (Depth of Field)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#fbbf24' }}>f/{lensState.fStop ?? 2.8}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                  {[1.2, 1.4, 2.0, 2.8, 4.0, 5.6, 8.0, 11.0].map((f) => {
                    const active = Math.abs((lensState.fStop ?? 2.8) - f) < 0.05;
                    return (
                      <button
                        key={f}
                        onClick={() =>
                          onChangeLensState &&
                          onChangeLensState({ dofEnabled: true, fStop: f })
                        }
                        style={{
                          padding: '4px 0',
                          fontSize: '10px',
                          fontWeight: 700,
                          fontFamily: 'var(--font-mono)',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          background: active ? 'rgba(245, 158, 11, 0.25)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${active ? '#fbbf24' : 'rgba(255,255,255,0.08)'}`,
                          color: active ? '#fde68a' : '#94a3b8',
                        }}
                      >
                        f/{f}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Keep Focused On Target */}
              <div>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '4px', fontWeight: 600 }}>
                  Keep Focused On
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                  {[
                    { id: 'center', label: 'Center Body' },
                    { id: 'front', label: mode === 'planes' ? 'Nose / Intake' : 'Front / Grille' },
                    { id: 'cockpit', label: 'Cockpit / Cabin' },
                    { id: 'rear', label: mode === 'planes' ? 'Tail / Exhaust' : 'Rear / Wing' },
                    { id: 'wheels', label: mode === 'planes' ? 'Landing Gear' : 'Wheels / Rims' },
                    { id: 'click', label: 'Click Point' },
                  ].map((tgt) => {
                    const active = tgt.id === 'click'
                      ? Boolean(lensState.clickFocusArmed)
                      : !lensState.clickFocusArmed && (lensState.focusTarget || 'center') === tgt.id;
                    return (
                      <button
                        key={tgt.id}
                        onClick={() => {
                          if (!onChangeLensState) return;
                          if (tgt.id === 'click') {
                            onChangeLensState({ dofEnabled: true, clickFocusArmed: true });
                          } else {
                            onChangeLensState({
                              dofEnabled: true,
                              focusMode: 'auto',
                              clickFocusArmed: false,
                              focusTarget: tgt.id,
                            });
                          }
                        }}
                        style={{
                          padding: '5px 6px',
                          fontSize: '10px',
                          fontWeight: 700,
                          borderRadius: '5px',
                          cursor: 'pointer',
                          background: active ? 'rgba(244, 63, 94, 0.24)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${active ? '#fb7185' : 'rgba(255,255,255,0.08)'}`,
                          color: active ? '#ffffff' : '#94a3b8',
                        }}
                      >
                        {tgt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Smart Focus Puller Style & Live Telemetry */}
              <div style={{ background: 'rgba(2, 6, 23, 0.55)', padding: '8px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#e2e8f0' }}>
                    Focus Puller Response
                  </span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[
                      { id: 'cine_smooth', label: 'Cine Smooth' },
                      { id: 'snappy', label: 'Snappy AF' },
                      { id: 'rack_anticipate', label: 'Rack Pull' },
                    ].map((st) => (
                      <button
                        key={st.id}
                        onClick={() =>
                          onChangeLensState &&
                          onChangeLensState({ focusPullerEnabled: true, focusPullerStyle: st.id })
                        }
                        style={{
                          padding: '3px 6px',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          borderRadius: '4px',
                          cursor: 'pointer',
                          background: (lensState.focusPullerStyle || 'cine_smooth') === st.id ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${(lensState.focusPullerStyle || 'cine_smooth') === st.id ? '#38bdf8' : 'rgba(255,255,255,0.08)'}`,
                          color: (lensState.focusPullerStyle || 'cine_smooth') === st.id ? '#38bdf8' : '#94a3b8',
                        }}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontFamily: 'var(--font-mono)', color: '#cbd5e1' }}>
                  <span>Focus: {(lensState.currentFocusDistance ?? 5.5).toFixed(2)}m</span>
                  <span>DoF: {(lensState.dofNear ?? 4.2).toFixed(1)}m – {(lensState.dofFar ?? 7.8).toFixed(1)}m</span>
                </div>
                {lensState.focusPullerNote && (
                  <div style={{ fontSize: '10px', color: '#94a3b8', fontStyle: 'italic' }}>
                    {lensState.focusPullerNote}
                  </div>
                )}
              </div>
            </div>

            {/* Shot Framing: Distance & Angle Controls */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff', letterSpacing: '0.4px' }}>
                    SHOT DISTANCE &amp; ANGLE
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    Adjust camera distance &amp; angle around the {mode === 'planes' ? 'aircraft' : 'vehicle'}
                  </div>
                </div>
                <button
                  onClick={() => onResetShotFraming && onResetShotFraming()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 8px',
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '5px',
                    color: '#cbd5e1',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <RefreshCw size={10} />
                  <span>Reset</span>
                </button>
              </div>

              {/* Distance Slider */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                  <span>Distance from {mode === 'planes' ? 'Plane' : 'Car'}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#38bdf8' }}>
                    {(shotFraming.distanceScale ?? 1.0).toFixed(2)}×
                    {subjectDistanceMeters > 0 ? ` (${subjectDistanceMeters.toFixed(1)}m)` : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.35"
                  max="2.80"
                  step="0.05"
                  value={shotFraming.distanceScale ?? 1.0}
                  onChange={(e) =>
                    onChangeShotFraming &&
                    onChangeShotFraming({ distanceScale: parseFloat(e.target.value) })
                  }
                  style={{ width: '100%' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', marginTop: '5px' }}>
                  {[
                    { label: 'Close 0.55×', val: 0.55 },
                    { label: 'Std 1.0×', val: 1.0 },
                    { label: 'Wide 1.6×', val: 1.6 },
                    { label: 'Far 2.3×', val: 2.3 },
                  ].map((p) => {
                    const active = Math.abs((shotFraming.distanceScale ?? 1.0) - p.val) < 0.04;
                    return (
                      <button
                        key={p.label}
                        onClick={() => onChangeShotFraming && onChangeShotFraming({ distanceScale: p.val })}
                        style={{
                          padding: '4px 2px',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          borderRadius: '4px',
                          cursor: 'pointer',
                          background: active ? 'rgba(56, 189, 248, 0.24)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${active ? '#38bdf8' : 'rgba(255,255,255,0.08)'}`,
                          color: active ? '#ffffff' : '#94a3b8',
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Orbit Angle (Azimuth) Slider */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                  <span>Camera Angle (Orbit Offset)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#fb7185' }}>
                    {shotFraming.azimuthDeg > 0 ? `+${shotFraming.azimuthDeg}°` : `${shotFraming.azimuthDeg ?? 0}°`}
                  </span>
                </div>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  step="5"
                  value={shotFraming.azimuthDeg ?? 0}
                  onChange={(e) =>
                    onChangeShotFraming &&
                    onChangeShotFraming({ azimuthDeg: parseFloat(e.target.value) })
                  }
                  style={{ width: '100%' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px', marginTop: '5px' }}>
                  {[
                    { label: '-90°', val: -90 },
                    { label: '-45°', val: -45 },
                    { label: '0°', val: 0 },
                    { label: '+45°', val: 45 },
                    { label: '180°', val: 180 },
                  ].map((p) => {
                    const active = Math.abs((shotFraming.azimuthDeg ?? 0) - p.val) < 2;
                    return (
                      <button
                        key={p.label}
                        onClick={() => onChangeShotFraming && onChangeShotFraming({ azimuthDeg: p.val })}
                        style={{
                          padding: '4px 2px',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          borderRadius: '4px',
                          cursor: 'pointer',
                          background: active ? 'rgba(244, 63, 94, 0.24)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${active ? '#fb7185' : 'rgba(255,255,255,0.08)'}`,
                          color: active ? '#ffffff' : '#94a3b8',
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Camera Height / Pitch Elevation Slider */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                  <span>Vertical Angle (Height / Tilt)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#fbbf24' }}>
                    {shotFraming.elevationDeg > 0 ? `+${shotFraming.elevationDeg}°` : `${shotFraming.elevationDeg ?? 0}°`}
                  </span>
                </div>
                <input
                  type="range"
                  min="-25"
                  max="55"
                  step="1"
                  value={shotFraming.elevationDeg ?? 0}
                  onChange={(e) =>
                    onChangeShotFraming &&
                    onChangeShotFraming({ elevationDeg: parseFloat(e.target.value) })
                  }
                  style={{ width: '100%' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', marginTop: '5px' }}>
                  {[
                    { label: 'Low -12°', val: -12 },
                    { label: 'Std 0°', val: 0 },
                    { label: 'High +20°', val: 20 },
                    { label: 'Top +45°', val: 45 },
                  ].map((p) => {
                    const active = Math.abs((shotFraming.elevationDeg ?? 0) - p.val) < 2;
                    return (
                      <button
                        key={p.label}
                        onClick={() => onChangeShotFraming && onChangeShotFraming({ elevationDeg: p.val })}
                        style={{
                          padding: '4px 2px',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          borderRadius: '4px',
                          cursor: 'pointer',
                          background: active ? 'rgba(245, 158, 11, 0.24)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${active ? '#fbbf24' : 'rgba(255,255,255,0.08)'}`,
                          color: active ? '#fde68a' : '#94a3b8',
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shot Speed Slider */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                  <span>Shot Motion Speed</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#a78bfa' }}>
                    {(shotSpeed ?? 1.0).toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min="0.25"
                  max="2.50"
                  step="0.05"
                  value={shotSpeed ?? 1.0}
                  onChange={(e) => onChangeShotSpeed && onChangeShotSpeed(parseFloat(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '10px',
                  letterSpacing: '0.5px',
                }}
              >
                SINGLE CAMERA SHOT PRESETS
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {availableShots.map((shot) => {
                  const isSelected = activeShotId === shot.id;
                  return (
                    <button
                      key={shot.id}
                      onClick={() => onSelectShot(shot.id)}
                      style={{
                        padding: '10px 12px',
                        background: isSelected ? 'rgba(244, 63, 94, 0.2)' : 'var(--bg-card)',
                        border: `1px solid ${isSelected ? 'var(--accent-rose)' : 'var(--border-subtle)'}`,
                        borderRadius: 'var(--radius-md)',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 700,
                            color: isSelected ? '#ffffff' : 'var(--text-primary)',
                          }}
                        >
                          {shot.name}
                        </span>
                        <span
                          style={{
                            fontSize: '9px',
                            fontWeight: 800,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: isSelected
                              ? 'var(--accent-rose)'
                              : 'rgba(255, 255, 255, 0.08)',
                            color: isSelected ? '#ffffff' : 'var(--text-muted)',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {shot.badge}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: '1.3' }}>
                        {shot.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sequence Clips Manager */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                    MULTI-SHOT REEL SEQUENCER
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {sequenceClips.length} shots • {totalDuration.toFixed(1)}s runtime
                  </div>
                </div>

                <button
                  onClick={handleAutoGenerateReel}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    background: 'rgba(244, 63, 94, 0.15)',
                    border: '1px solid rgba(244, 63, 94, 0.35)',
                    borderRadius: '6px',
                    color: 'var(--accent-rose)',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={12} />
                  <span>Auto-Reel</span>
                </button>
              </div>

              {/* Clip List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {sequenceClips.map((clip, idx) => (
                  <div
                    key={clip.id}
                    style={{
                      background: 'rgba(255, 255, 255, 0.03)',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: 'var(--text-muted)',
                          width: '18px',
                        }}
                      >
                        #{idx + 1}
                      </span>

                      <select
                        value={clip.shotId}
                        onChange={(e) => handleClipChange(idx, 'shotId', e.target.value)}
                        style={{
                          flex: 1,
                          background: 'rgba(0, 0, 0, 0.4)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '4px',
                          color: '#ffffff',
                          fontSize: '11px',
                          padding: '4px 6px',
                        }}
                      >
                        {availableShots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min="1"
                        max="12"
                        step="0.5"
                        value={clip.duration}
                        onChange={(e) =>
                          handleClipChange(idx, 'duration', parseFloat(e.target.value))
                        }
                        style={{
                          width: '52px',
                          background: 'rgba(0, 0, 0, 0.4)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '4px',
                          color: '#ffffff',
                          fontSize: '11px',
                          padding: '4px 6px',
                          textAlign: 'center',
                        }}
                      />
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>s</span>

                      <button
                        onClick={() => handleRemoveClip(idx)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '2px',
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', paddingLeft: '26px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '9.5px', color: 'var(--text-muted)' }}>
                        <span>Dist×</span>
                        <input
                          type="number"
                          min="0.35"
                          max="2.8"
                          step="0.1"
                          placeholder="global"
                          value={clip.distanceScale ?? ''}
                          onChange={(e) =>
                            handleClipChange(
                              idx,
                              'distanceScale',
                              e.target.value === '' ? undefined : parseFloat(e.target.value)
                            )
                          }
                          style={{
                            width: '100%',
                            background: 'rgba(0, 0, 0, 0.35)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '4px',
                            color: '#e2e8f0',
                            fontSize: '10px',
                            padding: '2px 4px',
                            textAlign: 'center',
                          }}
                        />
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '9.5px', color: 'var(--text-muted)' }}>
                        <span>Angle°</span>
                        <input
                          type="number"
                          min="-180"
                          max="180"
                          step="15"
                          placeholder="global"
                          value={clip.azimuthDeg ?? ''}
                          onChange={(e) =>
                            handleClipChange(
                              idx,
                              'azimuthDeg',
                              e.target.value === '' ? undefined : parseFloat(e.target.value)
                            )
                          }
                          style={{
                            width: '100%',
                            background: 'rgba(0, 0, 0, 0.35)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '4px',
                            color: '#e2e8f0',
                            fontSize: '10px',
                            padding: '2px 4px',
                            textAlign: 'center',
                          }}
                        />
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '9.5px', color: 'var(--text-muted)' }}>
                        <span>Tilt°</span>
                        <input
                          type="number"
                          min="-25"
                          max="55"
                          step="5"
                          placeholder="global"
                          value={clip.elevationDeg ?? ''}
                          onChange={(e) =>
                            handleClipChange(
                              idx,
                              'elevationDeg',
                              e.target.value === '' ? undefined : parseFloat(e.target.value)
                            )
                          }
                          style={{
                            width: '100%',
                            background: 'rgba(0, 0, 0, 0.35)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '4px',
                            color: '#e2e8f0',
                            fontSize: '10px',
                            padding: '2px 4px',
                            textAlign: 'center',
                          }}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={handleAddClip}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '7px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '6px',
                    color: 'var(--text-secondary)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={13} />
                  <span>Add Shot Clip</span>
                </button>

                <button
                  onClick={isPlayingSequence ? onStopSequence : onStartSequence}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '7px',
                    background: isPlayingSequence
                      ? 'linear-gradient(135deg, #ef4444, #dc2626)'
                      : 'linear-gradient(135deg, #f43f5e, #be123c)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {isPlayingSequence ? <Square size={13} /> : <Play size={13} />}
                  <span>{isPlayingSequence ? 'Stop Preview' : 'Play Sequence'}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* ================= TAB: ATMOSPHERE (SUNRISES, SUNSETS, CLOUDS, MIST, FOG & LENS FLARES) ================= */}
        {activeTab === 'atmosphere' && (
          <>
            {/* 1-Click Sunrise, Sunset & Mist Presets */}
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(245, 158, 11, 0.14), rgba(15, 23, 42, 0.55))',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sunrise size={15} color="#fbbf24" />
                  <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff', letterSpacing: '0.4px' }}>
                    SUNRISE, SUNSET &amp; MIST PRESETS
                  </span>
                </div>
                <button
                  onClick={() => onResetAtmosphere && onResetAtmosphere()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 8px',
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '5px',
                    color: '#cbd5e1',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <RefreshCw size={10} />
                  <span>Scene Default</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {ATMOSPHERE_PRESETS.map((p) => {
                  const active = atmosphereState.presetId === p.id && (atmosphereState.enabled || atmosphereState.mistEnabled);
                  return (
                    <button
                      key={p.id}
                      onClick={() => onApplyAtmospherePreset && onApplyAtmospherePreset(p)}
                      style={{
                        padding: '9px 11px',
                        background: active ? 'rgba(245, 158, 11, 0.22)' : 'rgba(15, 23, 42, 0.82)',
                        border: `1px solid ${active ? '#fbbf24' : 'rgba(255, 255, 255, 0.09)'}`,
                        borderRadius: 'var(--radius-sm)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#ffffff' }}>{p.name}</span>
                        <span
                          style={{
                            fontSize: '8.5px',
                            fontWeight: 800,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: active ? '#f59e0b' : 'rgba(245, 158, 11, 0.16)',
                            color: active ? '#090d16' : '#fde68a',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {p.badge}
                        </span>
                      </div>
                      <span style={{ fontSize: '10px', color: '#94a3b8' }}>{p.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Atmospheric Sky, Sun Position & Volumetric Clouds */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sun size={14} color="#fbbf24" />
                  <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff' }}>
                    ATMOSPHERIC SKY &amp; CLOUDS
                  </span>
                </div>
                <button
                  onClick={() =>
                    onChangeAtmosphereState &&
                    onChangeAtmosphereState({ enabled: !atmosphereState.enabled })
                  }
                  style={{
                    padding: '5px 10px',
                    background: atmosphereState.enabled
                      ? 'linear-gradient(135deg, #f59e0b, #ea580c)'
                      : 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {atmosphereState.enabled ? 'SKY ON' : 'ENABLE SKY'}
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Keep Sky &amp; Mist Across Scene Switches
                </span>
                <button
                  onClick={() =>
                    onChangeAtmosphereState &&
                    onChangeAtmosphereState({ lockAcrossScenes: !atmosphereState.lockAcrossScenes })
                  }
                  style={{
                    padding: '4px 9px',
                    background: atmosphereState.lockAcrossScenes
                      ? 'rgba(56, 189, 248, 0.22)'
                      : 'rgba(255,255,255,0.05)',
                    border: `1px solid ${atmosphereState.lockAcrossScenes ? '#38bdf8' : 'var(--border-subtle)'}`,
                    borderRadius: '5px',
                    color: atmosphereState.lockAcrossScenes ? '#38bdf8' : 'var(--text-muted)',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {atmosphereState.lockAcrossScenes ? 'LOCKED' : 'PER SCENE'}
                </button>
              </div>

              {/* Solar Elevation (Time of Day) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Sun Elevation (Time of Day)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#fbbf24' }}>
                    {Number(atmosphereState.sunElevation ?? 12).toFixed(1)}°
                  </span>
                </div>
                <input
                  type="range"
                  min="-6"
                  max="75"
                  step="0.5"
                  value={atmosphereState.sunElevation ?? 12}
                  onChange={(e) =>
                    onChangeAtmosphereState &&
                    onChangeAtmosphereState({ enabled: true, sunElevation: parseFloat(e.target.value) })
                  }
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px', marginTop: '6px' }}>
                  {[
                    { label: 'Blue Hr', el: -3.2, az: 95 },
                    { label: 'Sunrise', el: 4.0, az: 112 },
                    { label: 'Golden', el: 12.0, az: 135 },
                    { label: 'Day', el: 45.0, az: 150 },
                    { label: 'Sunset', el: 2.0, az: 248 },
                  ].map((t) => (
                    <button
                      key={t.label}
                      onClick={() =>
                        onChangeAtmosphereState &&
                        onChangeAtmosphereState({ enabled: true, sunElevation: t.el, sunAzimuth: t.az })
                      }
                      style={{
                        padding: '3px 2px',
                        fontSize: '9.5px',
                        fontWeight: 700,
                        borderRadius: '4px',
                        cursor: 'pointer',
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid rgba(255,255,255,0.09)',
                        color: '#e2e8f0',
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Sun Azimuth (Compass Orbit)</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round(atmosphereState.sunAzimuth ?? 135)}°</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="360"
                  step="1"
                  value={atmosphereState.sunAzimuth ?? 135}
                  onChange={(e) =>
                    onChangeAtmosphereState &&
                    onChangeAtmosphereState({ enabled: true, sunAzimuth: parseInt(e.target.value, 10) })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                    <span>Horizon Glow</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(atmosphereState.horizonGlow ?? 1.0).toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="2.2"
                    step="0.05"
                    value={atmosphereState.horizonGlow ?? 1.0}
                    onChange={(e) =>
                      onChangeAtmosphereState &&
                      onChangeAtmosphereState({ enabled: true, horizonGlow: parseFloat(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                    <span>Turbidity (Haze)</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(atmosphereState.turbidity ?? 3.8).toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="1.5"
                    max="9.0"
                    step="0.1"
                    value={atmosphereState.turbidity ?? 3.8}
                    onChange={(e) =>
                      onChangeAtmosphereState &&
                      onChangeAtmosphereState({ enabled: true, turbidity: parseFloat(e.target.value) })
                    }
                  />
                </div>
              </div>

              {/* Volumetric Clouds */}
              <div style={{ paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#e2e8f0' }}>
                  VOLUMETRIC CLOUDS (SELF-SHADOWED)
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '3px' }}>
                    <span>Cloud Coverage</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round((atmosphereState.cloudCoverage ?? 0.45) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="1.0"
                    step="0.02"
                    value={atmosphereState.cloudCoverage ?? 0.45}
                    onChange={(e) =>
                      onChangeAtmosphereState &&
                      onChangeAtmosphereState({ enabled: true, cloudCoverage: parseFloat(e.target.value) })
                    }
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                      <span>Cloud Thickness</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(atmosphereState.cloudDensity ?? 0.95).toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.2"
                      max="1.6"
                      step="0.05"
                      value={atmosphereState.cloudDensity ?? 0.95}
                      onChange={(e) =>
                        onChangeAtmosphereState &&
                        onChangeAtmosphereState({ enabled: true, cloudDensity: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                      <span>Cloud Wind Speed</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(atmosphereState.cloudSpeed ?? 0.35).toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.0"
                      max="1.5"
                      step="0.05"
                      value={atmosphereState.cloudSpeed ?? 0.35}
                      onChange={(e) =>
                        onChangeAtmosphereState &&
                        onChangeAtmosphereState({ enabled: true, cloudSpeed: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Rolling Ground Mist, Distance Fog & God Rays */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CloudFog size={14} color="#38bdf8" />
                  <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff' }}>
                    ROLLING MIST, FOG &amp; GOD RAYS
                  </span>
                </div>
                <button
                  onClick={() =>
                    onChangeAtmosphereState &&
                    onChangeAtmosphereState({
                      mistEnabled: !atmosphereState.mistEnabled,
                      mistDensity: !atmosphereState.mistEnabled
                        ? Math.max(0.35, atmosphereState.mistDensity || 0.45)
                        : 0.0,
                    })
                  }
                  style={{
                    padding: '5px 10px',
                    background: atmosphereState.mistEnabled
                      ? 'linear-gradient(135deg, #0284c7, #38bdf8)'
                      : 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {atmosphereState.mistEnabled ? 'MIST ON' : 'ENABLE MIST'}
                </button>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Ground Mist Vapor Density</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round((atmosphereState.mistDensity ?? 0) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.02"
                  value={atmosphereState.mistDensity ?? 0}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    onChangeAtmosphereState &&
                      onChangeAtmosphereState({ mistEnabled: v > 0.01, mistDensity: v });
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                    <span>Mist Layer Height</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(atmosphereState.mistHeight ?? 1.5).toFixed(1)}m</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="4.0"
                    step="0.1"
                    value={atmosphereState.mistHeight ?? 1.5}
                    onChange={(e) =>
                      onChangeAtmosphereState &&
                      onChangeAtmosphereState({ mistEnabled: true, mistHeight: parseFloat(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                    <span>Mist Drift Speed</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(atmosphereState.mistSpeed ?? 0.35).toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="1.5"
                    step="0.05"
                    value={atmosphereState.mistSpeed ?? 0.35}
                    onChange={(e) =>
                      onChangeAtmosphereState &&
                      onChangeAtmosphereState({ mistSpeed: parseFloat(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Distance Atmospheric Fog</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{((lightingState.fogDensity ?? 0.003) * 1000).toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="0.03"
                  step="0.0005"
                  value={lightingState.fogDensity ?? 0.003}
                  onChange={(e) =>
                    onChangeLightingState &&
                    onChangeLightingState({ fogDensity: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Fog &amp; Mist Tint
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    onClick={() =>
                      onChangeLightingState &&
                      onChangeLightingState({ autoFogColor: lightingState.autoFogColor === false })
                    }
                    style={{
                      padding: '3px 8px',
                      background: lightingState.autoFogColor !== false ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.06)',
                      border: `1px solid ${lightingState.autoFogColor !== false ? '#38bdf8' : 'var(--border-subtle)'}`,
                      borderRadius: '4px',
                      color: lightingState.autoFogColor !== false ? '#38bdf8' : '#94a3b8',
                      fontSize: '10px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {lightingState.autoFogColor !== false ? 'AUTO HORIZON' : 'CUSTOM COLOR'}
                  </button>
                  <input
                    type="color"
                    value={lightingState.fogColor || '#03060c'}
                    onChange={(e) =>
                      onChangeLightingState &&
                      onChangeLightingState({ autoFogColor: false, fogColor: e.target.value })
                    }
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Volumetric God-Ray Light Shafts</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#38bdf8' }}>
                    {Math.round((lightingState.volumetricRays ?? 0) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.2"
                  step="0.05"
                  value={lightingState.volumetricRays ?? 0}
                  onChange={(e) =>
                    onChangeLightingState &&
                    onChangeLightingState({ volumetricRays: parseFloat(e.target.value) })
                  }
                />
              </div>
            </div>

            {/* Realistic Optical Cinema Lens Flares */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(245, 158, 11, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff' }}>
                    OPTICAL CINEMA LENS FLARES
                  </div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                    f/{Number(lensState.fStop ?? 2.8).toFixed(1)} Diffraction • Occlusion Aware
                  </div>
                </div>
                <button
                  onClick={() =>
                    onChangeFlareState && onChangeFlareState({ enabled: !flareState.enabled })
                  }
                  style={{
                    padding: '5px 10px',
                    background: flareState.enabled
                      ? 'linear-gradient(135deg, #f59e0b, #ea580c)'
                      : 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {flareState.enabled ? 'FLARE ON' : 'ENABLE FLARE'}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                {[
                  { id: 'canon_spherical', label: 'Canon Spherical' },
                  { id: 'blue_anamorphic', label: 'ARRI Blue Streak' },
                  { id: 'gold_anamorphic', label: 'Panavision Gold' },
                  { id: 'sunstar_f11', label: 'f/11 Sunstar' },
                ].map((st) => {
                  const active = (flareState.style || 'canon_spherical') === st.id;
                  return (
                    <button
                      key={st.id}
                      onClick={() =>
                        onChangeFlareState && onChangeFlareState({ enabled: true, style: st.id })
                      }
                      style={{
                        padding: '7px 8px',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        borderRadius: '5px',
                        cursor: 'pointer',
                        background: active ? 'rgba(245, 158, 11, 0.24)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${active ? '#fbbf24' : 'var(--border-subtle)'}`,
                        color: active ? '#fde68a' : 'var(--text-secondary)',
                      }}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  <span>Flare Intensity</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round((flareState.intensity ?? 0.75) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.8"
                  step="0.05"
                  value={flareState.intensity ?? 0.75}
                  onChange={(e) =>
                    onChangeFlareState &&
                    onChangeFlareState({ enabled: true, intensity: parseFloat(e.target.value) })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                    <span>Streak Length</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(flareState.streakLength ?? 1.0).toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="2.2"
                    step="0.05"
                    value={flareState.streakLength ?? 1.0}
                    onChange={(e) =>
                      onChangeFlareState &&
                      onChangeFlareState({ enabled: true, streakLength: parseFloat(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }}>
                    <span>Ghost Dispersal</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{Number(flareState.ghostDispersal ?? 1.0).toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="2.0"
                    step="0.05"
                    value={flareState.ghostDispersal ?? 1.0}
                    onChange={(e) =>
                      onChangeFlareState &&
                      onChangeFlareState({ enabled: true, ghostDispersal: parseFloat(e.target.value) })
                    }
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= TAB: AUDIO FX (UPLOAD MUSIC & MULTI-BAND REACTIVITY) ================= */}
        {activeTab === 'audio' && (
          <>
            {/* Upload Custom Music & Transport Card */}
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(16, 185, 129, 0.14), rgba(15, 23, 42, 0.55))',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(52, 211, 153, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <input
                ref={audioUploadRef}
                type="file"
                accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.webm"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files?.length && onUploadMusicFiles) {
                    onUploadMusicFiles(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#34d399', letterSpacing: '0.5px' }}>
                    NOW PLAYING / CUSTOM AUDIO
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {currentTrack?.title || 'No Track Selected'}
                  </div>
                </div>
                <button
                  onClick={() => onTogglePlayAudio && onTogglePlayAudio()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 12px',
                    background: isPlayingAudio ? 'rgba(56, 189, 248, 0.25)' : 'linear-gradient(135deg, #0284c7, #38bdf8)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {isPlayingAudio ? <Pause size={12} /> : <Play size={12} />}
                  <span>{isPlayingAudio ? 'PAUSE' : 'PLAY'}</span>
                </button>
              </div>

              <button
                onClick={() => audioUploadRef.current?.click()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '9px 12px',
                  background: 'rgba(16, 185, 129, 0.2)',
                  border: '1px dashed rgba(52, 211, 153, 0.65)',
                  borderRadius: '7px',
                  color: '#6ee7b7',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                <Upload size={14} />
                <span>Upload Your Own Music (MP3, WAV, FLAC, M4A)</span>
              </button>
            </div>

            {/* Master Music Reactivity & 1-Click Presets */}
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(168, 85, 247, 0.14), rgba(15, 23, 42, 0.55))',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(192, 132, 252, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Activity size={15} color="#c084fc" />
                  <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff' }}>
                    MUSIC-REACTIVE SCENE ENGINE
                  </span>
                </div>
                <button
                  onClick={() =>
                    onChangeAudioReactiveState &&
                    onChangeAudioReactiveState({ enabled: !audioReactiveState.enabled })
                  }
                  style={{
                    padding: '5px 10px',
                    background: audioReactiveState.enabled
                      ? 'linear-gradient(135deg, #9333ea, #c084fc)'
                      : 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {audioReactiveState.enabled ? 'REACT ON' : 'OFF'}
                </button>
              </div>

              {/* Live 4-Band Spectrum Meters */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                {[
                  { label: 'SUB-BASS', val: audioTelemetry.subBass || 0, color: '#a855f7' },
                  { label: 'LOW-MID', val: audioTelemetry.lowMid || 0, color: '#38bdf8' },
                  { label: 'MIDS', val: audioTelemetry.mid || 0, color: '#10b981' },
                  { label: 'TREBLE', val: audioTelemetry.treble || 0, color: '#f59e0b' },
                ].map((band) => {
                  const pct = Math.min(100, Math.round(band.val * 100));
                  return (
                    <div key={band.label} style={{ background: 'rgba(2, 6, 23, 0.6)', padding: '6px', borderRadius: '5px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '8.5px', fontFamily: 'var(--font-mono)', color: '#94a3b8', marginBottom: '4px' }}>
                        <span>{band.label}</span>
                        <span style={{ color: '#e2e8f0' }}>{pct}%</span>
                      </div>
                      <div style={{ height: '5px', background: 'rgba(255,255,255,0.08)', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: band.color, transition: 'width 0.05s linear' }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 1-Click Reactive Presets */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {AUDIO_REACTIVE_PRESETS.map((p) => {
                  const active = audioReactiveState.preset === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => onApplyAudioReactivePreset && onApplyAudioReactivePreset(p)}
                      style={{
                        padding: '8px 10px',
                        background: active ? 'rgba(168, 85, 247, 0.22)' : 'rgba(15, 23, 42, 0.78)',
                        border: `1px solid ${active ? '#c084fc' : 'rgba(255,255,255,0.08)'}`,
                        borderRadius: '6px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#ffffff' }}>{p.name}</span>
                        <span style={{ fontSize: '8.5px', fontWeight: 800, padding: '1px 6px', borderRadius: '4px', background: 'rgba(168, 85, 247, 0.22)', color: '#e9d5ff', fontFamily: 'var(--font-mono)' }}>
                          {p.badge}
                        </span>
                      </div>
                      <span style={{ fontSize: '9.5px', color: '#94a3b8' }}>{p.desc}</span>
                    </button>
                  );
                })}
              </div>

              {/* Sensitivity & Smoothing */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#cbd5e1', marginBottom: '3px' }}>
                    <span>Reactivity Gain</span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: '#c084fc' }}>{Number(audioReactiveState.sensitivity ?? 1.0).toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="2.5"
                    step="0.05"
                    value={audioReactiveState.sensitivity ?? 1.0}
                    onChange={(e) =>
                      onChangeAudioReactiveState &&
                      onChangeAudioReactiveState({ sensitivity: parseFloat(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#cbd5e1', marginBottom: '3px' }}>
                    <span>Response Smoothing</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round((audioReactiveState.smoothing ?? 0.72) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="0.92"
                    step="0.02"
                    value={audioReactiveState.smoothing ?? 0.72}
                    onChange={(e) =>
                      onChangeAudioReactiveState &&
                      onChangeAudioReactiveState({ smoothing: parseFloat(e.target.value) })
                    }
                  />
                </div>
              </div>
            </div>

            {/* Individual Reactive Element Toggles */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff' }}>
                REACTIVE SCENE ELEMENTS
              </div>
              {[
                { key: 'studioLights', label: 'Studio, Rim & Tunnel Lights', desc: 'Sub-bass & mid pulse on key, rim, studio banks & arches' },
                { key: 'colorShift', label: 'Spectrum Hue Color Cycle', desc: 'Smoothly sweeps rim bars, EQ ring & sky aurora hues' },
                { key: 'vehicleLights', label: 'Headlights, Taillights & Underglow', desc: 'Strobes vehicle headlamps, brake bars & chassis neon' },
                { key: 'equalizerRing', label: '3D 64-Bar Ground Equalizer Ring', desc: 'Holographic 3D FFT bar ring encircling the vehicle' },
                { key: 'suspension', label: 'Sub-Bass Suspension / Plane Bounce', desc: 'Hydraulic chassis bounce on kicks & airborne wing rock' },
                { key: 'atmosphere', label: 'Sky Aurora, Mist, God Rays & Flares', desc: 'Clouds, rolling vapor, bloom & flares breathe with treble' },
                { key: 'cameraPulse', label: 'Camera Kick Punch & Beat Cuts', desc: 'Subtle FOV punch on kick hits & auto-reel beat cuts' },
              ].map((item) => {
                const active = Boolean(audioReactiveState.targets?.[item.key]);
                return (
                  <div
                    key={item.key}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '7px 9px',
                      background: 'rgba(255,255,255,0.03)',
                      borderRadius: '6px',
                      border: '1px solid rgba(255,255,255,0.06)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#e2e8f0' }}>{item.label}</div>
                      <div style={{ fontSize: '9.5px', color: '#94a3b8' }}>{item.desc}</div>
                    </div>
                    <button
                      onClick={() =>
                        onChangeAudioReactiveState &&
                        onChangeAudioReactiveState({
                          enabled: true,
                          targets: { [item.key]: !active },
                        })
                      }
                      style={{
                        padding: '4px 10px',
                        background: active ? 'rgba(168, 85, 247, 0.25)' : 'rgba(255, 255, 255, 0.06)',
                        border: `1px solid ${active ? '#c084fc' : 'var(--border-subtle)'}`,
                        borderRadius: '6px',
                        color: active ? '#e9d5ff' : 'var(--text-muted)',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      {active ? 'ON' : 'OFF'}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
