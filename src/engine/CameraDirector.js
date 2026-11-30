import * as THREE from 'three';

const ENCLOSED_SCENES = new Set([
  'car_garage',
  'red_bull_f1_garage',
  'detailed_parking_garage',
  'velvet_curtain_showroom',
  'f1_pit_garage',
  'interior_7',
  'abandoned_vr_gallery',
  'building_interior_scan',
  'cyberpunk_garage',
  'desert_workshop_garage',
  'architectural_exhibition_hall',
  'catwalk',
]);

// Safe interior wall pullback limits for 4-wall GLB rooms so telephoto auto-dolly never clips outside walls
const TIGHT_WALL_MAX_DIST = {
  velvet_curtain_showroom: 5.85,
  car_garage: 8.2,
  red_bull_f1_garage: 8.2,
  f1_pit_garage: 8.2,
  detailed_parking_garage: 9.2,
  interior_7: 8.8,
  abandoned_vr_gallery: 10.2,
  building_interior_scan: 10.2,
  cyberpunk_garage: 13.5,
  desert_workshop_garage: 13.5,
  catwalk: 13.5,
};

export function focalLengthToVerticalFovDeg(focalLengthMm) {
  const f = Math.max(12, Math.min(600, Number(focalLengthMm) || 32));
  // Full-frame 35mm sensor: 36mm x 24mm -> vertical half-height = 12mm
  return THREE.MathUtils.radToDeg(2.0 * Math.atan(12.0 / f));
}

export class CameraDirector {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;

    this.activeShotId = 'free_orbit';
    this.shotSpeed = 1.0;
    this.shotDistanceScale = 1.0;
    this.shotAzimuthDeg = 0;
    this.shotElevationDeg = 0;
    this.referenceFov = 42;
    this.baseFov = 42;
    this.focalLengthMm = 31; // ~42 deg vertical FOV on full-frame
    this.audioFovOffset = 0;
    this._hadAudioFovOffset = false;
    this.baseMaxDistance = 420;
    this.bounds = { w: 2.2, h: 1.4, d: 4.8 };
    this.subjectYOffset = 0;
    this.subjectHolder = null;
    this.sceneId = 'pro_lighting_studio';

    // Multi-shot sequence state
    this.isPlayingSequence = false;
    this.sequence = [
      { id: 'seq-1', shotId: 'low_hero_pan', duration: 3.5 },
      { id: 'seq-2', shotId: 'vertigo_dolly_zoom', duration: 3.5 },
      { id: 'seq-3', shotId: 'crane_reveal', duration: 4.0 },
      { id: 'seq-4', shotId: 'orbit_360', duration: 4.5 },
    ];
    this.currentClipIndex = 0;
    this.clipElapsed = 0;
    this.shotElapsed = 0;
    this.beatCutCooldown = 0;

    this.onShotChangeCallback = null;

    this._localCam = new THREE.Vector3();
    this._localTarget = new THREE.Vector3();
    this._yAxis = new THREE.Vector3(0, 1, 0);
    this._dollyVec = new THREE.Vector3();
    this._rightAxis = new THREE.Vector3();
  }

  setShotFraming({ distanceScale, azimuthDeg, elevationDeg } = {}) {
    const prevDist = this.shotDistanceScale;
    const prevAz = this.shotAzimuthDeg;
    const prevEl = this.shotElevationDeg;

    if (distanceScale !== undefined && Number.isFinite(Number(distanceScale))) {
      this.shotDistanceScale = THREE.MathUtils.clamp(Number(distanceScale), 0.3, 3.0);
    }
    if (azimuthDeg !== undefined && Number.isFinite(Number(azimuthDeg))) {
      this.shotAzimuthDeg = THREE.MathUtils.clamp(Number(azimuthDeg), -180, 180);
    }
    if (elevationDeg !== undefined && Number.isFinite(Number(elevationDeg))) {
      this.shotElevationDeg = THREE.MathUtils.clamp(Number(elevationDeg), -35, 65);
    }

    // Also apply framing changes immediately in free_orbit so distance & angle sliders work in every mode
    if (this.activeShotId === 'free_orbit' && this.camera && this.controls) {
      this._dollyVec.subVectors(this.camera.position, this.controls.target);
      const curDist = this._dollyVec.length();
      if (curDist > 0.05) {
        const dAzRad = THREE.MathUtils.degToRad(this.shotAzimuthDeg - prevAz);
        if (Math.abs(dAzRad) > 1e-5) {
          this._dollyVec.applyAxisAngle(this._yAxis, dAzRad);
        }
        const dElRad = THREE.MathUtils.degToRad(this.shotElevationDeg - prevEl);
        if (Math.abs(dElRad) > 1e-5) {
          this._rightAxis.crossVectors(this._dollyVec, this._yAxis);
          if (this._rightAxis.lengthSq() > 1e-6) {
            this._rightAxis.normalize();
            const rotated = this._dollyVec.clone().applyAxisAngle(this._rightAxis, dElRad);
            // Prevent flipping past vertical zenith or below floor
            const horizLen = Math.hypot(rotated.x, rotated.z);
            if (horizLen > 0.15 * rotated.length()) {
              this._dollyVec.copy(rotated);
            }
          }
        }
        const ratio = prevDist > 0.01 ? this.shotDistanceScale / prevDist : 1.0;
        const safeMax = Math.max(this._getSafeMaxDollyDistance(), this.bounds ? Math.max(this.bounds.w, this.bounds.d) * 4.5 : 40);
        const nextDist = THREE.MathUtils.clamp(
          curDist * ratio,
          this.controls.minDistance || 0.8,
          Math.min(this.controls.maxDistance || 420, safeMax)
        );
        this._dollyVec.normalize().multiplyScalar(nextDist);
        this.camera.position.copy(this.controls.target).add(this._dollyVec);
        if (this.camera.position.y < 0.18 + this.subjectYOffset && this.sceneId !== 'cloud_deck') {
          this.camera.position.y = 0.18 + this.subjectYOffset;
        }
        this.controls.update();
      }
    } else if (this.activeShotId !== 'free_orbit') {
      this.update(0, this.subjectYOffset);
    }
  }

  resetShotFraming() {
    this.setShotFraming({ distanceScale: 1.0, azimuthDeg: 0, elevationDeg: 0 });
    if (this.activeShotId === 'free_orbit') {
      this.resetToHeroIso();
    }
  }

  getCurrentSubjectDistance() {
    if (!this.camera || !this.controls) return 0;
    return this.camera.position.distanceTo(this.controls.target);
  }

  _applyFramingOffset(localCam, localTarget, subjectBobY, distScale, azDeg, elDeg) {
    this._dollyVec.subVectors(localCam, localTarget);
    const baseLen = this._dollyVec.length();
    if (baseLen < 1e-4) return;

    if (Math.abs(azDeg) > 0.01) {
      this._dollyVec.applyAxisAngle(this._yAxis, THREE.MathUtils.degToRad(azDeg));
    }

    if (Math.abs(elDeg) > 0.01) {
      this._rightAxis.crossVectors(this._dollyVec, this._yAxis);
      if (this._rightAxis.lengthSq() > 1e-6) {
        this._rightAxis.normalize();
        const curHoriz = Math.hypot(this._dollyVec.x, this._dollyVec.z);
        const curPitch = Math.atan2(this._dollyVec.y, Math.max(1e-4, curHoriz));
        const targetPitch = THREE.MathUtils.clamp(
          curPitch + THREE.MathUtils.degToRad(elDeg),
          THREE.MathUtils.degToRad(-75),
          THREE.MathUtils.degToRad(82)
        );
        const appliedDelta = targetPitch - curPitch;
        this._dollyVec.applyAxisAngle(this._rightAxis, appliedDelta);
      }
    }

    const clampedScale = THREE.MathUtils.clamp(distScale, 0.3, 3.0);
    const scaledLen = Math.max(0.65, baseLen * clampedScale);
    this._dollyVec.normalize().multiplyScalar(scaledLen);

    localCam.copy(localTarget).add(this._dollyVec);

    // Keep camera above ground unless flying in cloud_deck / elevated underpass
    const isElevatedFlyby =
      this.sceneId === 'cloud_deck' ||
      (this.activeShotId === 'plane_flyby_underpass' && subjectBobY > 0.2);
    const minGroundY = isElevatedFlyby ? -20 : 0.16;
    if (localCam.y < minGroundY) {
      localCam.y = minGroundY;
    }
  }

  bindSubjectHolder(holder) {
    this.subjectHolder = holder;
  }

  _getSafeMaxDollyDistance() {
    const tightWall = TIGHT_WALL_MAX_DIST[this.sceneId];
    if (tightWall) return tightWall;
    if (this.sceneId === 'pro_lighting_studio') return 46.0;
    if (this.sceneId === 'warehouse_courtyard_day') return 52.0;
    if (this.sceneId === 'city_bokeh_street_day' || this.sceneId === 'wet_night_bokeh_street') return 68.0;
    return 420.0;
  }

  /**
   * Switches physical full-frame focal length (mm) and performs automatic camera dolly pullback/push-in
   * along the current viewing ray so the vehicle stays consistently framed.
   */
  setPhysicalLens(focalLengthMm, { autoDolly = true } = {}) {
    if (focalLengthMm == null) {
      const prevFov = this.camera.fov || this.baseFov || this.referenceFov;
      const nextFov = this.referenceFov;
      this.focalLengthMm = null;
      this.baseFov = nextFov;
      this.controls.maxDistance = this.baseMaxDistance;

      if (this.activeShotId === 'free_orbit') {
        if (autoDolly) {
          this._dollyVec.subVectors(this.camera.position, this.controls.target);
          const curDist = this._dollyVec.length();
          if (curDist > 0.05) {
            const prevHalfTan = Math.tan(THREE.MathUtils.degToRad(prevFov) * 0.5);
            const nextHalfTan = Math.tan(THREE.MathUtils.degToRad(nextFov) * 0.5);
            const ratio = prevHalfTan / Math.max(0.01, nextHalfTan);
            const safeMax = this._getSafeMaxDollyDistance();
            const nextDist = THREE.MathUtils.clamp(curDist * ratio, this.controls.minDistance || 1.0, safeMax);
            this._dollyVec.normalize().multiplyScalar(nextDist);
            this.camera.position.copy(this.controls.target).add(this._dollyVec);
          }
        }
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
        this.controls.update();
      }

      return {
        focalLengthMm: null,
        fovDeg: nextFov,
        distance: this.camera.position.distanceTo(this.controls.target),
      };
    }

    const clampedMm = Math.max(14, Math.min(400, Number(focalLengthMm) || 35));
    const prevFov = this.camera.fov || this.baseFov || 42;
    const nextFov = focalLengthToVerticalFovDeg(clampedMm);

    this.focalLengthMm = clampedMm;
    this.baseFov = nextFov;

    const safeMax = this._getSafeMaxDollyDistance();
    this.controls.maxDistance = Math.max(this.baseMaxDistance, safeMax);

    if (this.activeShotId === 'free_orbit') {
      if (autoDolly) {
        this._dollyVec.subVectors(this.camera.position, this.controls.target);
        const curDist = this._dollyVec.length();
        if (curDist > 0.05) {
          const prevHalfTan = Math.tan(THREE.MathUtils.degToRad(prevFov) * 0.5);
          const nextHalfTan = Math.tan(THREE.MathUtils.degToRad(nextFov) * 0.5);
          const ratio = prevHalfTan / Math.max(0.01, nextHalfTan);
          const nextDist = THREE.MathUtils.clamp(curDist * ratio, this.controls.minDistance || 1.0, safeMax);
          this._dollyVec.normalize().multiplyScalar(nextDist);
          this.camera.position.copy(this.controls.target).add(this._dollyVec);
        }
      }
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
    }

    return {
      focalLengthMm: clampedMm,
      fovDeg: nextFov,
      distance: this.camera.position.distanceTo(this.controls.target),
    };
  }

  _applySubjectFrame(localCam, localTarget) {
    if (!this.subjectHolder) {
      this.camera.position.copy(localCam);
      this.controls.target.copy(localTarget);
      return;
    }
    const pos = this.subjectHolder.position;
    const yaw = this.subjectHolder.rotation.y;
    this._localCam.copy(localCam).applyAxisAngle(this._yAxis, yaw).add(pos);
    this._localTarget.copy(localTarget).applyAxisAngle(this._yAxis, yaw).add(pos);
    this.camera.position.copy(this._localCam);
    this.controls.target.copy(this._localTarget);
  }

  setSceneId(sceneId) {
    this.sceneId = sceneId;
    if (
      sceneId === 'car_garage' ||
      sceneId === 'red_bull_f1_garage' ||
      sceneId === 'f1_pit_garage'
    ) {
      this.baseMaxDistance = 8.5;
      this.controls.minDistance = 1.0;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'velvet_curtain_showroom') {
      this.baseMaxDistance = 6.2;
      this.controls.minDistance = 1.0;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'detailed_parking_garage') {
      this.baseMaxDistance = 9.2;
      this.controls.minDistance = 1.0;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'interior_7') {
      this.baseMaxDistance = 9.0;
      this.controls.minDistance = 1.0;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'abandoned_vr_gallery' || sceneId === 'building_interior_scan') {
      this.baseMaxDistance = 10.5;
      this.controls.minDistance = 1.0;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'cyberpunk_garage' || sceneId === 'desert_workshop_garage' || sceneId === 'catwalk') {
      this.baseMaxDistance = 14.0;
      this.controls.minDistance = 1.0;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'wind_tunnel' || sceneId === 'architectural_exhibition_hall') {
      this.baseMaxDistance = 24.0;
      this.controls.minDistance = 1.2;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'pro_lighting_studio') {
      this.baseMaxDistance = 46.0;
      this.controls.minDistance = 1.1;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'warehouse_courtyard_day') {
      this.baseMaxDistance = 52.0;
      this.controls.minDistance = 1.1;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else if (sceneId === 'city_bokeh_street_day' || sceneId === 'wet_night_bokeh_street') {
      this.baseMaxDistance = 68.0;
      this.controls.minDistance = 1.1;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    } else {
      this.baseMaxDistance = 420;
      this.controls.minDistance = 1.2;
      this.controls.maxPolarAngle = Math.PI * 0.495;
    }
    this.controls.maxDistance = Math.max(this.baseMaxDistance, this._getSafeMaxDollyDistance());
    if (this.activeShotId === 'free_orbit') {
      this.resetToHeroIso();
    }
  }

  setBounds(bounds, mode = 'cars') {
    this.bounds = bounds || { w: 2.2, h: 1.4, d: 4.8 };
    this.mode = mode;
    if (this.activeShotId === 'free_orbit') {
      this.resetToHeroIso();
    }
  }

  resetToHeroIso() {
    const { w, h, d } = this.bounds;
    const span = Math.max(w, d);
    const hMid = h * 0.48 + this.subjectYOffset;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    const localCam = new THREE.Vector3();
    const localTarget = new THREE.Vector3(0, hMid, 0);

    if (this.sceneId === 'interior_7') {
      localCam.set(3.4, Math.max(1.25, h * 0.95) + this.subjectYOffset, 1.2);
      localTarget.set(0, hMid, -0.4);
    } else if (
      this.sceneId === 'car_garage' ||
      this.sceneId === 'red_bull_f1_garage' ||
      this.sceneId === 'f1_pit_garage' ||
      this.sceneId === 'detailed_parking_garage'
    ) {
      localCam.set(-3.6, Math.max(1.08, h * 0.9) + this.subjectYOffset, -3.5);
    } else if (this.sceneId === 'velvet_curtain_showroom') {
      localCam.set(-2.9, Math.max(1.06, h * 0.88) + this.subjectYOffset, -3.3);
    } else if (this.sceneId === 'pro_lighting_studio') {
      localCam.set(-span * 0.94, Math.max(1.12, h * 0.86) + this.subjectYOffset, -span * 1.15);
      localTarget.set(0, h * 0.44 + this.subjectYOffset, -d * 0.04);
    } else if (
      this.sceneId === 'warehouse_courtyard_day' ||
      this.sceneId === 'city_bokeh_street_day' ||
      this.sceneId === 'wet_night_bokeh_street' ||
      this.sceneId === 'monaco_circuit' ||
      this.sceneId === 'marina_bay_circuit'
    ) {
      // Low 3/4 automotive hero framing looking down the street/dock/track bokeh corridor
      localCam.set(-span * 0.90, Math.max(1.04, h * 0.82) + this.subjectYOffset, -span * 1.18);
      localTarget.set(0, h * 0.44 + this.subjectYOffset, d * 0.04);
    } else if (this.sceneId === 'abandoned_vr_gallery' || this.sceneId === 'building_interior_scan') {
      localCam.set(-3.8, Math.max(1.18, h * 0.92) + this.subjectYOffset, -4.0);
    } else if (this.sceneId === 'wind_tunnel') {
      localCam.set(-4.2, Math.max(1.2, h * 0.95) + this.subjectYOffset, -4.6);
    } else if (this.sceneId === 'vatican_city' || this.sceneId === 'eglise_saint_polycarpe') {
      localCam.set(-span * 1.02, Math.max(1.02, h * 0.78) + this.subjectYOffset, -span * 1.24);
      localTarget.set(0, Math.max(1.38, h * 1.08) + this.subjectYOffset, d * 0.12);
    } else if (
      this.sceneId === 'la_night_city' ||
      this.sceneId === 'canadian_downtown' ||
      this.sceneId === 'kent_lumber_yard' ||
      this.sceneId === 'construction_site'
    ) {
      localCam.set(-span * 0.95, Math.max(1.15, h * 0.88) + this.subjectYOffset, -span * 1.18);
      localTarget.set(0, hMid, -d * 0.08);
    } else {
      localCam.set(-span * 1.05, Math.max(1.15, h * 1.05) + this.subjectYOffset, -span * 1.25);
    }

    // Scale initial hero distance to match active physical lens FOV so telephoto lenses frame the car cleanly
    const refTan = Math.tan(THREE.MathUtils.degToRad(this.referenceFov) * 0.5);
    const curTan = Math.tan(THREE.MathUtils.degToRad(this.baseFov) * 0.5);
    const lensRatio = refTan / Math.max(0.01, curTan);
    if (Math.abs(lensRatio - 1.0) > 0.02) {
      this._dollyVec.subVectors(localCam, localTarget);
      const baseDist = this._dollyVec.length();
      const safeMax = this._getSafeMaxDollyDistance();
      const scaledDist = THREE.MathUtils.clamp(baseDist * lensRatio, this.controls.minDistance || 1.0, safeMax);
      this._dollyVec.normalize().multiplyScalar(scaledDist);
      // Keep eye level natural on long telephoto lenses instead of soaring 12m into the air
      if (lensRatio > 1.35) {
        this._dollyVec.y = Math.min(this._dollyVec.y, Math.max(1.35, h * 1.15) + scaledDist * 0.06);
      }
      localCam.copy(localTarget).add(this._dollyVec);
    }

    if (
      Math.abs(this.shotDistanceScale - 1.0) > 0.005 ||
      Math.abs(this.shotAzimuthDeg) > 0.05 ||
      Math.abs(this.shotElevationDeg) > 0.05
    ) {
      this._applyFramingOffset(
        localCam,
        localTarget,
        this.subjectYOffset,
        this.shotDistanceScale,
        this.shotAzimuthDeg,
        this.shotElevationDeg
      );
    }

    this._applySubjectFrame(localCam, localTarget);
    this.controls.update();
  }

  setShot(shotId) {
    this.activeShotId = shotId;
    this.shotElapsed = 0;
    this.controls.enabled = shotId === 'free_orbit';
    if (shotId === 'free_orbit') {
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }
    if (this.onShotChangeCallback) {
      this.onShotChangeCallback(shotId, this.isPlayingSequence, this.currentClipIndex);
    }
  }

  startSequence(customSequence = null) {
    if (customSequence && customSequence.length > 0) {
      this.sequence = customSequence;
    }
    this.isPlayingSequence = true;
    this.currentClipIndex = 0;
    this.clipElapsed = 0;
    this.setShot(this.sequence[0].shotId);
  }

  stopSequence() {
    this.isPlayingSequence = false;
    this.setShot('free_orbit');
  }

  triggerBeatCut() {
    if (!this.isPlayingSequence || this.sequence.length < 2) return;
    if (this.beatCutCooldown > 0) return;
    this.currentClipIndex = (this.currentClipIndex + 1) % this.sequence.length;
    this.clipElapsed = 0;
    this.beatCutCooldown = 1.35;
    this.setShot(this.sequence[this.currentClipIndex].shotId);
  }

  getTotalSequenceDuration() {
    return this.sequence.reduce((acc, c) => acc + (Number(c.duration) || 3.5), 0);
  }

  update(dt, subjectBobY = 0) {
    this.subjectYOffset = subjectBobY;
    if (this.beatCutCooldown > 0) {
      this.beatCutCooldown = Math.max(0, this.beatCutCooldown - dt);
    }

    if (this.isPlayingSequence && this.sequence.length > 0) {
      const currentClip = this.sequence[this.currentClipIndex];
      const clipDur = Math.max(1.0, Number(currentClip?.duration) || 3.5);
      this.clipElapsed += dt;
      if (this.clipElapsed >= clipDur) {
        this.clipElapsed = 0;
        this.currentClipIndex = (this.currentClipIndex + 1) % this.sequence.length;
        this.setShot(this.sequence[this.currentClipIndex].shotId);
      }
    }

    if (this.activeShotId === 'free_orbit') {
      if (Math.abs(this.audioFovOffset) > 0.005 || this._hadAudioFovOffset) {
        this._hadAudioFovOffset = Math.abs(this.audioFovOffset) > 0.005;
        this.camera.fov = Math.max(5, this.baseFov + this.audioFovOffset);
        this.camera.updateProjectionMatrix();
      }
      this.controls.update();
      return;
    }

    this.shotElapsed += dt * this.shotSpeed;
    const t = this.shotElapsed;
    const { w, h, d } = this.bounds;
    const span = Math.max(w, d);
    const hMid = h * 0.45 + subjectBobY;

    const activeDur =
      this.isPlayingSequence && this.sequence[this.currentClipIndex]
        ? Math.max(1.5, Number(this.sequence[this.currentClipIndex].duration) || 4.0)
        : 5.0;
    const u = (this.shotElapsed % activeDur) / activeDur;
    const smoothU = u * u * (3.0 - 2.0 * u);

    const isEnclosed = ENCLOSED_SCENES.has(this.sceneId);
    const isTightGarage =
      this.sceneId === 'car_garage' ||
      this.sceneId === 'red_bull_f1_garage' ||
      this.sceneId === 'f1_pit_garage' ||
      this.sceneId === 'velvet_curtain_showroom';

    const localCam = new THREE.Vector3();
    const localTarget = new THREE.Vector3(0, hMid, 0);

    switch (this.activeShotId) {
      case 'orbit_360': {
        const maxR = isTightGarage
          ? 3.9
          : this.sceneId === 'interior_7'
          ? 4.6
          : isEnclosed
          ? 4.8
          : span * 1.45;
        const radius = Math.min(span * 1.35, maxR);
        const maxAlt = isTightGarage ? 2.3 : this.sceneId === 'interior_7' ? 4.6 : 4.2;
        const angle = -Math.PI * 0.75 + t * 0.65;
        this.camera.fov = this.baseFov;
        localCam.set(
          Math.cos(angle) * radius,
          Math.min(maxAlt, h * 0.85 + Math.sin(t * 0.8) * h * 0.22 + subjectBobY),
          Math.sin(angle) * radius
        );
        localTarget.set(0, hMid, 0);
        break;
      }

      case 'low_hero_pan': {
        const angle = THREE.MathUtils.lerp(-Math.PI * 0.78, -Math.PI * 0.22, smoothU);
        const maxR = isTightGarage ? 3.6 : span * 1.05;
        const radius = Math.min(span * 1.05, maxR);
        this.camera.fov = 52;
        localCam.set(
          Math.cos(angle) * radius,
          Math.max(0.28, h * 0.24) + subjectBobY,
          Math.sin(angle) * radius
        );
        localTarget.set(0, h * 0.38 + subjectBobY, -d * 0.18);
        break;
      }

      case 'vertigo_dolly_zoom': {
        const pingPong = 0.5 - 0.5 * Math.cos(u * Math.PI * 2.0);
        const minFov = isEnclosed ? 34 : 18;
        const maxFov = isEnclosed ? 58 : 66;
        const fovDeg = THREE.MathUtils.lerp(maxFov, minFov, pingPong);
        const fovRad = THREE.MathUtils.degToRad(fovDeg);
        const frameWidth = span * 0.92;
        let dist = frameWidth / (2.0 * Math.tan(fovRad * 0.5));
        const maxDist = isTightGarage ? 5.0 : isEnclosed ? 6.4 : span * 3.2;
        dist = Math.min(dist, maxDist);

        const dir = new THREE.Vector3(-0.62, 0.22, -0.75).normalize();
        this.camera.fov = fovDeg;
        localCam.set(
          dir.x * dist,
          Math.max(0.4, hMid + dir.y * dist * 0.45),
          dir.z * dist
        );
        localTarget.set(0, hMid, -d * 0.08);
        break;
      }

      case 'tracking_slider': {
        const zPos = THREE.MathUtils.lerp(-d * 0.85, d * 0.85, smoothU);
        const latDist = isTightGarage ? Math.min(span * 1.18, 3.4) : span * 1.18;
        this.camera.fov = 38;
        localCam.set(-latDist, h * 0.55 + subjectBobY, zPos);
        localTarget.set(0, h * 0.44 + subjectBobY, zPos * 0.55);
        break;
      }

      case 'crane_reveal': {
        const maxZ = isTightGarage ? 4.2 : span * 1.15;
        const zPos = THREE.MathUtils.lerp(-span * 0.85, maxZ, smoothU);
        const maxY = isTightGarage ? 2.4 : isEnclosed ? 4.6 : h * 3.0;
        const rawY = THREE.MathUtils.lerp(h * 0.28, h * 2.35, Math.sin(smoothU * Math.PI * 0.85));
        const yPos = Math.min(maxY, rawY);
        const xPos = THREE.MathUtils.lerp(-span * 0.35, span * 0.65, smoothU);
        this.camera.fov = 42;
        localCam.set(xPos, yPos + subjectBobY, zPos);
        localTarget.set(0, hMid, THREE.MathUtils.lerp(-d * 0.3, d * 0.1, smoothU));
        break;
      }

      case 'macro_aero_sweep': {
        const zPos = THREE.MathUtils.lerp(-d * 0.42, d * 0.42, smoothU);
        this.camera.fov = 24;
        localCam.set(-w * 0.92, h * 0.78 + subjectBobY, zPos - span * 0.35);
        localTarget.set(0, h * 0.56 + subjectBobY, zPos);
        break;
      }

      case 'whip_pan_speed': {
        const shakeX = Math.sin(t * 28.0) * 0.035;
        const shakeY = Math.cos(t * 34.0) * 0.025;
        const swing = Math.sin(u * Math.PI * 2.0) * span * 0.48;
        this.camera.fov = 56;
        localCam.set(
          swing + shakeX,
          h * 0.58 + shakeY + subjectBobY,
          -Math.min(span * 1.15, 4.4)
        );
        localTarget.set(0, h * 0.42 + subjectBobY, 0);
        break;
      }

      case 'loft_skyline_hero': {
        const xPos = THREE.MathUtils.lerp(3.6, 2.0, smoothU);
        const zPos = THREE.MathUtils.lerp(-1.8, 1.8, smoothU);
        const yPos = 1.35 + Math.sin(smoothU * Math.PI) * 0.35 + subjectBobY;
        this.camera.fov = 40;
        localCam.set(xPos, yPos, zPos);
        localTarget.set(0, hMid, -0.3);
        break;
      }

      case 'loft_glass_pan': {
        const xPos = THREE.MathUtils.lerp(2.2, -1.2, smoothU);
        const zPos = THREE.MathUtils.lerp(-2.8, -3.2, smoothU);
        this.camera.fov = 54;
        localCam.set(xPos, 0.42 + subjectBobY, zPos);
        localTarget.set(0, h * 0.4 + subjectBobY, -d * 0.15);
        break;
      }

      case 'loft_profile_slider': {
        const zPos = THREE.MathUtils.lerp(-d * 0.7, d * 0.7, smoothU);
        this.camera.fov = 36;
        localCam.set(2.8, 1.25 + subjectBobY, zPos);
        localTarget.set(0, hMid, zPos * 0.6);
        break;
      }

      case 'garage_bay_orbit': {
        const radius = 3.6;
        const angle = -Math.PI * 0.75 + t * 0.55;
        this.camera.fov = 48;
        localCam.set(
          Math.cos(angle) * radius,
          1.25 + Math.sin(t * 0.7) * 0.2 + subjectBobY,
          Math.sin(angle) * radius
        );
        localTarget.set(0, hMid, 0);
        break;
      }

      case 'garage_alignment_track': {
        const zPos = THREE.MathUtils.lerp(-d * 0.6, d * 0.6, smoothU);
        this.camera.fov = 44;
        localCam.set(-2.2, 0.38 + subjectBobY, zPos);
        localTarget.set(-0.4, 0.35 + subjectBobY, zPos);
        break;
      }

      case 'garage_front_hero': {
        const angle = THREE.MathUtils.lerp(-Math.PI * 0.65, -Math.PI * 0.35, smoothU);
        this.camera.fov = 52;
        localCam.set(
          Math.cos(angle) * 3.4,
          0.55 + subjectBobY,
          Math.sin(angle) * 3.4
        );
        localTarget.set(0, h * 0.42 + subjectBobY, -d * 0.2);
        break;
      }

      case 'gallery_skylight_beam': {
        const angle = THREE.MathUtils.lerp(-Math.PI * 0.8, -Math.PI * 0.25, smoothU);
        const radius = 3.8;
        this.camera.fov = 50;
        localCam.set(
          Math.cos(angle) * radius,
          0.65 + smoothU * 0.7 + subjectBobY,
          Math.sin(angle) * radius
        );
        localTarget.set(0, h * 0.5 + subjectBobY, 0);
        break;
      }

      case 'gallery_brutalist_arc': {
        const xPos = THREE.MathUtils.lerp(-3.8, 3.8, smoothU);
        this.camera.fov = 42;
        localCam.set(xPos, 1.45 + subjectBobY, -3.6);
        localTarget.set(0, hMid, 0);
        break;
      }

      case 'wind_intake_zoom': {
        const zDist = THREE.MathUtils.lerp(-16.0, -5.2, smoothU);
        this.camera.fov = 34;
        localCam.set(0.1, 1.25 + subjectBobY, zDist);
        localTarget.set(0, h * 0.45 + subjectBobY, -d * 0.25);
        break;
      }

      case 'wind_aero_track': {
        const zPos = THREE.MathUtils.lerp(-d * 0.75, d * 0.75, smoothU);
        this.camera.fov = 38;
        localCam.set(-4.2, 1.35 + subjectBobY, zPos);
        localTarget.set(0, hMid, zPos * 0.55);
        break;
      }

      case 'plane_flyby_underpass': {
        const zPos = THREE.MathUtils.lerp(-span * 1.1, span * 1.1, u);
        this.camera.fov = 54;
        localCam.set(span * 0.18, Math.max(0.25, subjectBobY - h * 0.45), zPos);
        localTarget.set(0, h * 0.55 + subjectBobY, 0);
        break;
      }

      case 'plane_wingtip_to_nose': {
        const xPos = THREE.MathUtils.lerp(-w * 0.72, -w * 0.15, smoothU);
        const zPos = THREE.MathUtils.lerp(d * 0.15, -d * 0.72, smoothU);
        const yPos = THREE.MathUtils.lerp(h * 0.52, h * 0.65, smoothU) + subjectBobY;
        this.camera.fov = 36;
        localCam.set(xPos, yPos, zPos);
        localTarget.set(
          THREE.MathUtils.lerp(-w * 0.25, 0, smoothU),
          h * 0.46 + subjectBobY,
          THREE.MathUtils.lerp(0, -d * 0.35, smoothU)
        );
        break;
      }

      case 'plane_runway_takeoff': {
        const angle = THREE.MathUtils.lerp(-Math.PI * 0.68, -Math.PI * 0.35, smoothU);
        const radius = span * 1.1;
        this.camera.fov = 44;
        localCam.set(
          Math.cos(angle) * radius,
          h * 0.38 + smoothU * h * 0.6 + subjectBobY,
          Math.sin(angle) * radius
        );
        localTarget.set(0, h * 0.5 + subjectBobY, -d * 0.12);
        break;
      }

      default:
        break;
    }

    const activeClip =
      this.isPlayingSequence && this.sequence[this.currentClipIndex]
        ? this.sequence[this.currentClipIndex]
        : null;
    const distScale =
      activeClip && Number.isFinite(Number(activeClip.distanceScale))
        ? Number(activeClip.distanceScale)
        : this.shotDistanceScale;
    const azDeg =
      activeClip && Number.isFinite(Number(activeClip.azimuthDeg))
        ? Number(activeClip.azimuthDeg)
        : this.shotAzimuthDeg;
    const elDeg =
      activeClip && Number.isFinite(Number(activeClip.elevationDeg))
        ? Number(activeClip.elevationDeg)
        : this.shotElevationDeg;

    this._applyFramingOffset(localCam, localTarget, subjectBobY, distScale, azDeg, elDeg);
    this._applySubjectFrame(localCam, localTarget);
    if (Math.abs(this.audioFovOffset) > 0.005) {
      this.camera.fov = Math.max(5, this.camera.fov + this.audioFovOffset);
    }
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.controls.target);
  }
}
