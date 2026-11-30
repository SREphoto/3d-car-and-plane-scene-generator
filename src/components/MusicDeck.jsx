import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Music,
  Search,
  ListMusic,
  Upload,
  Trash2,
  Activity
} from 'lucide-react';
import { MUSIC_CATALOG } from '../data/catalog';

export function MusicDeck({
  isOpen,
  onToggleOpen,
  tracks = MUSIC_CATALOG,
  currentTrack,
  onSelectTrack,
  onUploadFiles,
  onRemoveCustomTrack,
  isPlaying,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  currentTime,
  duration,
  onSeek,
  volume,
  onChangeVolume,
  beatSyncEnabled,
  onToggleBeatSync,
  audioReactiveEnabled = true,
  onOpenAudioReactive,
  audioBars,
}) {
  const [playlistDrawerOpen, setPlaylistDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const formatTime = (sec) => {
    if (!Number.isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  // Render 4-band colorized frequency spectrum on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !audioBars) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const barCount = 32;
    const barWidth = w / barCount - 1.5;
    const colorActive = Boolean(audioReactiveEnabled || beatSyncEnabled);
    for (let i = 0; i < barCount; i++) {
      const val = audioBars[i] || 0;
      const barHeight = Math.max(2, (val / 255) * h * 0.95);
      const x = i * (barWidth + 1.5);
      const y = h - barHeight;

      const grad = ctx.createLinearGradient(0, y, 0, h);
      if (!colorActive) {
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(1, '#0284c7');
      } else if (i < 6) {
        grad.addColorStop(0, '#c084fc');
        grad.addColorStop(1, '#9333ea');
      } else if (i < 13) {
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(1, '#0284c7');
      } else if (i < 23) {
        grad.addColorStop(0, '#34d399');
        grad.addColorStop(1, '#059669');
      } else {
        grad.addColorStop(0, '#fbbf24');
        grad.addColorStop(1, '#d97706');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, barWidth, barHeight);
    }
  }, [audioBars, beatSyncEnabled, audioReactiveEnabled]);

  const handleFilesSelected = (fileList) => {
    if (!fileList || fileList.length === 0) return;
    if (onUploadFiles) {
      onUploadFiles(fileList);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingAudio(false);
    if (e.dataTransfer?.files?.length) {
      handleFilesSelected(e.dataTransfer.files);
    }
  };

  const allTracks = tracks && tracks.length > 0 ? tracks : MUSIC_CATALOG;
  const filteredTracks = allTracks.filter((t) =>
    t.title.toLowerCase().includes(search.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingAudio(true);
      }}
      onDragLeave={() => setIsDraggingAudio(false)}
      onDrop={handleDrop}
      style={{
        position: 'absolute',
        left: '16px',
        right: '16px',
        bottom: '16px',
        zIndex: 35,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pointerEvents: 'none',
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.webm"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Expandable Soundtrack Library Drawer */}
      {playlistDrawerOpen && (
        <div
          style={{
            pointerEvents: 'auto',
            width: 'min(580px, calc(100vw - 32px))',
            maxHeight: '360px',
            background: 'rgba(10, 14, 23, 0.96)',
            backdropFilter: 'blur(20px)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            marginBottom: '10px',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: 'var(--shadow-panel)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ListMusic size={16} color="var(--accent-emerald)" />
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                SOUNDTRACK LIBRARY ({allTracks.length} TRACKS)
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 10px',
                  background: 'rgba(16, 185, 129, 0.2)',
                  border: '1px solid rgba(52, 211, 153, 0.5)',
                  borderRadius: '6px',
                  color: '#34d399',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
                title="Upload your own MP3, WAV, FLAC, OGG, or M4A track"
              >
                <Upload size={12} />
                <span>Upload Music</span>
              </button>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  width: '150px',
                }}
              >
                <Search size={13} color="var(--text-muted)" />
                <input
                  type="text"
                  placeholder="Search tracks..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#ffffff',
                    fontSize: '11px',
                    width: '100%',
                  }}
                />
              </div>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
            {filteredTracks.map((track, idx) => {
              const isSelected = currentTrack?.id === track.id;
              return (
                <div
                  key={track.id}
                  onClick={() => onSelectTrack(track)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: isSelected ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
                    cursor: 'pointer',
                    transition: 'background 0.12s ease',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--text-muted)',
                        width: '22px',
                        flexShrink: 0,
                      }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: isSelected ? 'var(--accent-emerald)' : '#e2e8f0',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {track.title}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {track.isCustom && (
                      <span
                        style={{
                          fontSize: '8.5px',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 800,
                          color: '#34d399',
                          background: 'rgba(16, 185, 129, 0.16)',
                          border: '1px solid rgba(52, 211, 153, 0.35)',
                          padding: '2px 5px',
                          borderRadius: '4px',
                        }}
                      >
                        UPLOADED
                      </span>
                    )}
                    <span
                      style={{
                        fontSize: '9px',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--text-muted)',
                        background: 'rgba(255, 255, 255, 0.05)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                      }}
                    >
                      {track.vibe}
                    </span>
                    {track.isCustom && onRemoveCustomTrack && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveCustomTrack(track.id);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#f87171',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex',
                        }}
                        title="Remove uploaded track"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Dock Music Player Bar */}
      <div
        style={{
          pointerEvents: 'auto',
          width: '840px',
          maxWidth: 'calc(100vw - 32px)',
          background: isDraggingAudio ? 'rgba(16, 40, 32, 0.94)' : 'rgba(12, 16, 26, 0.88)',
          backdropFilter: 'blur(20px)',
          border: `1px solid ${isDraggingAudio ? '#34d399' : 'var(--border-subtle)'}`,
          borderRadius: 'var(--radius-xl)',
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          boxShadow: 'var(--shadow-panel)',
          transition: 'border-color 0.15s ease, background 0.15s ease',
        }}
      >
        {/* Track Title & Playlist Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '165px', maxWidth: '195px' }}>
          <button
            onClick={() => setPlaylistDrawerOpen(!playlistDrawerOpen)}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #059669, #10b981)',
              border: 'none',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.35)',
            }}
            title={`Browse all ${allTracks.length} tracks`}
          >
            <Music size={17} />
          </button>

          <div style={{ overflow: 'hidden' }}>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: '#ffffff',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {isDraggingAudio ? 'Drop audio files to play & sync' : currentTrack?.title || 'No Track Selected'}
            </div>
            <div style={{ fontSize: '9.5px', color: 'var(--accent-emerald)', fontFamily: 'var(--font-mono)' }}>
              {currentTrack?.isCustom ? 'UPLOADED AUDIO' : currentTrack?.vibe || 'SOUNDTRACK'}
            </div>
          </div>
        </div>

        {/* Direct Upload Music Button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            padding: '6px 10px',
            background: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(52, 211, 153, 0.42)',
            borderRadius: '8px',
            color: '#34d399',
            fontSize: '10.5px',
            fontWeight: 800,
            cursor: 'pointer',
            flexShrink: 0,
          }}
          title="Upload your own music (MP3, WAV, FLAC, M4A, OGG) or drag & drop here"
        >
          <Upload size={13} />
          <span>UPLOAD</span>
        </button>

        {/* Transport Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <button
            onClick={onPrevTrack}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              padding: '6px',
            }}
            title="Previous Track"
          >
            <SkipBack size={16} />
          </button>

          <button
            onClick={onTogglePlay}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
              border: 'none',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 2px 10px rgba(56, 189, 248, 0.35)',
            }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: '2px' }} />}
          </button>

          <button
            onClick={onNextTrack}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              padding: '6px',
            }}
            title="Next Track"
          >
            <SkipForward size={16} />
          </button>
        </div>

        {/* Scrubbing Timeline */}
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px', minWidth: '100px' }}>
          <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', width: '32px' }}>
            {formatTime(currentTime)}
          </span>

          <input
            type="range"
            min="0"
            max={duration || 100}
            step="0.5"
            value={currentTime}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            style={{ flex: 1 }}
          />

          <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', width: '32px' }}>
            {formatTime(duration)}
          </span>
        </div>

        {/* Live 4-Band Audio FFT Spectrum Canvas */}
        <canvas
          ref={canvasRef}
          width={96}
          height={30}
          className="music-deck-fft"
          style={{ width: '96px', height: '30px', flexShrink: 0 }}
        />

        {/* Volume Slider */}
        <div className="music-deck-volume" style={{ display: 'flex', alignItems: 'center', gap: '5px', width: '78px', flexShrink: 0 }}>
          {volume === 0 ? <VolumeX size={14} color="var(--text-muted)" /> : <Volume2 size={14} color="var(--text-secondary)" />}
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
          />
        </div>

        {/* Open Music Reactivity Studio Controls */}
        {onOpenAudioReactive && (
          <button
            onClick={onOpenAudioReactive}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 9px',
              background: audioReactiveEnabled ? 'rgba(168, 85, 247, 0.22)' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${audioReactiveEnabled ? 'rgba(192, 132, 252, 0.55)' : 'var(--border-subtle)'}`,
              borderRadius: '8px',
              color: audioReactiveEnabled ? '#e9d5ff' : 'var(--text-muted)',
              fontSize: '10px',
              fontWeight: 800,
              cursor: 'pointer',
              flexShrink: 0,
            }}
            title="Configure Music-Reactive Lights, 3D Equalizer Ring, Suspension & Sky"
          >
            <Activity size={13} />
            <span>REACT FX</span>
          </button>
        )}
      </div>
    </div>
  );
}
