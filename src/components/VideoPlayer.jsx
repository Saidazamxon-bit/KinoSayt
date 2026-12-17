import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import Mascot from './Mascot';

const fmt = (s) => {
  if (!isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(sec).padStart(2, '0')}`;
};
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const isHls = (s) => /m3u8/i.test(s?.type || '') || /\.m3u8(\?|$)/i.test(s?.src || '');

/**
 * Custom HTML5 player: MP4 or HLS (hls.js loaded on demand), quality, subtitles,
 * speed, keyboard shortcuts, double-tap seek, resume, next-episode countdown.
 */
export default function VideoPlayer({
  sources = [], subtitles = [], poster, title, subtitle, startAt = 0,
  onProgress, onNext, nextLabel, onBack, sidePanel, sidePanelLabel = 'Qismlar', emptyState,
}) {
  const wrap = useRef(null);
  const video = useRef(null);
  const hlsRef = useRef(null);
  const hideTimer = useRef(null);
  const lastReport = useRef(0);
  const resumeAt = useRef(startAt);

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(() => Number(localStorage.getItem('kinora:volume') ?? 1));
  const [muted, setMuted] = useState(false);
  const [fs, setFs] = useState(false);
  const [controls, setControls] = useState(true);
  const [menu, setMenu] = useState(null);
  const [panel, setPanel] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [error, setError] = useState(null);
  const [speed, setSpeed] = useState(1);
  const [qualities, setQualities] = useState([]); // [{label, value}]
  const [quality, setQuality] = useState('auto');
  const [sub, setSub] = useState(() => (subtitles.length ? 0 : -1));
  const [hover, setHover] = useState(null); // {x, t}
  const [flash, setFlash] = useState(null); // {icon, side}
  const [countdown, setCountdown] = useState(null);

  const hasSource = sources.length > 0;

  /* ---------- source loading ---------- */
  const load = useCallback(async (src, keepTime) => {
    const v = video.current;
    if (!v || !src) return;
    setError(null);
    setWaiting(true);
    const t = keepTime ?? resumeAt.current;
    hlsRef.current?.destroy();
    hlsRef.current = null;
    if (isHls(src) && !v.canPlayType('application/vnd.apple.mpegurl')) {
      try {
        const { default: Hls } = await import('hls.js');
        if (!Hls.isSupported()) throw new Error('unsupported');
        const hls = new Hls({ startPosition: t || -1 });
        hlsRef.current = hls;
        hls.on(Hls.Events.MANIFEST_PARSED, (_, d) => {
          setQualities([{ label: 'Avto', value: 'auto' }, ...d.levels.map((l, i) => ({ label: l.height ? `${l.height}p` : `${Math.round(l.bitrate / 1000)} kbps`, value: i })).reverse()]);
        });
        hls.on(Hls.Events.ERROR, (_, d) => d.fatal && setError('Videoni yuklab bo‘lmadi'));
        hls.loadSource(src.src);
        hls.attachMedia(v);
      } catch {
        setError('Brauzeringiz bu formatni qo‘llab-quvvatlamaydi');
      }
    } else {
      v.src = src.src;
      v.load();
      if (t) v.addEventListener('loadedmetadata', () => (v.currentTime = Math.min(t, v.duration - 5 || t)), { once: true });
    }
  }, []);

  useEffect(() => {
    if (!hasSource) return;
    resumeAt.current = startAt;
    setQuality(isHls(sources[0]) ? 'auto' : 0);
    if (!isHls(sources[0])) {
      setQualities(sources.length > 1 ? sources.map((s, i) => ({ label: s.quality === 'auto' ? 'Avto' : s.quality, value: i })) : []);
    } else setQualities([]);
    load(sources[0]);
    setSub(subtitles.length ? 0 : -1);
    return () => hlsRef.current?.destroy();
  }, [sources, subtitles.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeQuality = (value) => {
    setQuality(value);
    setMenu(null);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = value === 'auto' ? -1 : value;
    } else {
      const v = video.current;
      const t = v.currentTime;
      const wasPlaying = !v.paused;
      load(sources[value === 'auto' ? 0 : value], t).then(() => wasPlaying && v.play().catch(() => {}));
    }
  };

  /* ---------- subtitles ---------- */
  useEffect(() => {
    const tracks = video.current?.textTracks;
    if (!tracks) return;
    for (let i = 0; i < tracks.length; i++) tracks[i].mode = i === sub ? 'showing' : 'disabled';
  }, [sub, subtitles]);

  /* ---------- controls visibility ---------- */
  const poke = useCallback(() => {
    setControls(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (!video.current?.paused) {
        setControls(false);
        setMenu(null);
      }
    }, 2800);
  }, []);
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  /* ---------- actions ---------- */
  const togglePlay = useCallback(() => {
    const v = video.current;
    if (!v || !hasSource) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }, [hasSource]);

  const seekBy = useCallback((d) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + d));
    setFlash({ icon: d > 0 ? 'fwd10' : 'back10', side: d > 0 ? 'right' : 'left', id: Date.now() });
    poke();
  }, [poke]);

  const setVol = useCallback((val) => {
    const v = video.current;
    const n = Math.max(0, Math.min(1, val));
    setVolume(n);
    setMuted(n === 0);
    if (v) { v.volume = n; v.muted = n === 0; }
    localStorage.setItem('kinora:volume', String(n));
  }, []);

  const toggleMute = useCallback(() => {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted && v.volume === 0) setVol(0.6);
  }, [setVol]);

  const toggleFs = useCallback(async () => {
    const el = wrap.current;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else if (el.requestFullscreen || el.webkitRequestFullscreen) {
        await (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
        screen.orientation?.lock?.('landscape').catch(() => {});
      } else if (video.current?.webkitEnterFullscreen) {
        video.current.webkitEnterFullscreen(); // iOS Safari
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const onFs = () => setFs(!!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
    };
  }, []);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e) => {
      if (/input|textarea|select/i.test(e.target.tagName) || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      const map = {
        ' ': togglePlay, k: togglePlay,
        arrowleft: () => seekBy(-10), j: () => seekBy(-10),
        arrowright: () => seekBy(10), l: () => seekBy(10),
        arrowup: () => setVol(volume + 0.1), arrowdown: () => setVol(volume - 0.1),
        m: toggleMute, f: toggleFs,
        c: () => subtitles.length && setSub((s) => (s === -1 ? 0 : -1)),
        n: () => onNext && onNext(),
        escape: () => { setMenu(null); setPanel(false); },
      };
      if (map[k]) {
        e.preventDefault();
        map[k]();
        poke();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, seekBy, setVol, volume, toggleMute, toggleFs, subtitles.length, onNext, poke]);

  /* ---------- video events ---------- */
  const onTime = () => {
    const v = video.current;
    setTime(v.currentTime);
    if (v.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1));
    if (onProgress && v.duration && Math.abs(v.currentTime - lastReport.current) >= 5) {
      lastReport.current = v.currentTime;
      onProgress(v.currentTime, v.duration);
    }
    if (onNext && v.duration && v.duration - v.currentTime < 20 && countdown === null) setCountdown(10);
    if (countdown !== null && v.duration - v.currentTime > 25) setCountdown(null);
  };

  useEffect(() => {
    if (countdown === null || !onNext) return;
    if (countdown <= 0) { onNext(); return; }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown, onNext]);

  /* ---------- progress bar ---------- */
  const bar = useRef(null);
  const posFromEvent = (e) => {
    const r = bar.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, (e.clientX ?? e.touches?.[0]?.clientX) - r.left));
    return { x, t: (x / r.width) * (duration || 0) };
  };
  const onBarDown = (e) => {
    if (!duration) return;
    e.preventDefault();
    const move = (ev) => {
      const { t } = posFromEvent(ev);
      video.current.currentTime = t;
      setTime(t);
    };
    move(e);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  /* ---------- touch: tap to show, double tap to seek ---------- */
  const lastTap = useRef(0);
  const onSurfaceClick = (e) => {
    const isTouch = e.nativeEvent.pointerType === 'touch';
    if (!isTouch) { togglePlay(); poke(); return; }
    const now = Date.now();
    const r = wrap.current.getBoundingClientRect();
    const third = (e.clientX - r.left) / r.width;
    if (now - lastTap.current < 280 && (third < 0.35 || third > 0.65)) {
      seekBy(third < 0.35 ? -10 : 10);
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
    if (controls && !video.current?.paused) setControls(false);
    else poke();
  };

  // lift subtitles above the control bar while it is visible
  useEffect(() => {
    const track = video.current?.textTracks?.[sub];
    if (!track?.cues) return;
    for (const cue of track.cues) cue.line = showUi && playing ? -4 : 'auto';
  });

  const pct = duration ? (time / duration) * 100 : 0;
  const bufPct = duration ? (buffered / duration) * 100 : 0;
  const volIcon = muted || volume === 0 ? 'mute' : volume < 0.5 ? 'volumeLow' : 'volume';
  const showUi = !!(controls || !playing || menu || panel);

  return (
    <div
      ref={wrap}
      className={`player ${hasSource ? '' : 'player--empty'} ${showUi ? 'is-ui' : 'is-idle'} ${fs ? 'is-fs' : ''} ${panel ? 'has-panel' : ''}`}
      onPointerMove={(e) => e.pointerType === 'mouse' && poke()}
      onMouseLeave={() => playing && setControls(false)}
    >
      {hasSource ? (
        <video
          ref={video}
          className="player__video"
          poster={poster}
          playsInline
          preload="metadata"
          crossOrigin={subtitles.length ? 'anonymous' : undefined}
          onPlay={() => { setPlaying(true); poke(); }}
          onPause={() => { setPlaying(false); setControls(true); onProgress?.(video.current.currentTime, video.current.duration); }}
          onTimeUpdate={onTime}
          onDurationChange={() => setDuration(video.current.duration || 0)}
          onLoadedMetadata={() => { video.current.volume = volume; video.current.playbackRate = speed; setDuration(video.current.duration || 0); }}
          onWaiting={() => setWaiting(true)}
          onCanPlay={() => setWaiting(false)}
          onPlaying={() => setWaiting(false)}
          onEnded={() => { setPlaying(false); onProgress?.(duration, duration); onNext && setCountdown(0); }}
          onError={() => setError('Videoni yuklab bo‘lmadi. Manba manzilini tekshiring.')}
        >
          {subtitles.map((s, i) => (
            <track key={s.src} kind="subtitles" src={s.src} srcLang={s.lang} label={s.label} default={i === 0} />
          ))}
        </video>
      ) : (
        <div className="player__empty" style={poster ? { backgroundImage: `url(${poster})` } : undefined}>
          <div className="player__empty-inner">
            <Mascot mood="sleepy" size={120} />
            {emptyState}
          </div>
        </div>
      )}

      {hasSource && <div className="player__surface" onClick={onSurfaceClick} onDoubleClick={(e) => e.nativeEvent.pointerType !== 'touch' && toggleFs()} />}

      {hasSource && waiting && !error && <div className="player__spinner" aria-label="Yuklanmoqda"><span /></div>}
      {error && (
        <div className="player__error">
          <Mascot mood="sad" size={90} />
          <p>{error}</p>
          <button className="btn btn--glass btn--sm" onClick={() => load(sources[0], time)}>Qayta urinish</button>
        </div>
      )}
      {flash && <div key={flash.id} className={`player__flash player__flash--${flash.side}`}><Icon name={flash.icon} size={34} /></div>}
      {hasSource && !playing && !waiting && !error && (
        <button className="player__bigplay" onClick={togglePlay} aria-label="Ijro etish">
          <Icon name="play" size={34} />
        </button>
      )}

      {/* top bar */}
      <div className="player__top">
        {onBack && (
          <button className="icon-btn icon-btn--glass" onClick={onBack} aria-label="Orqaga">
            <Icon name="arrowLeft" />
          </button>
        )}
        <div className="player__titles">
          <strong>{title}</strong>
          {subtitle && <span>{subtitle}</span>}
        </div>
        {sidePanel && (
          <button className="btn btn--glass btn--sm" onClick={() => setPanel((p) => !p)}>
            <Icon name="list" size={16} /> {sidePanelLabel}
          </button>
        )}
      </div>

      {/* next-episode card */}
      {countdown !== null && onNext && (
        <div className="player__next">
          <span>Keyingi qism</span>
          <strong>{nextLabel}</strong>
          <div className="player__next-actions">
            <button className="btn btn--primary btn--sm" onClick={onNext}>
              <Icon name="next" size={14} /> Hozir {countdown > 0 && `(${countdown})`}
            </button>
            <button className="btn btn--ghost btn--sm" onClick={() => setCountdown(null)}>Bekor qilish</button>
          </div>
        </div>
      )}

      {/* bottom controls */}
      {hasSource && (
        <div className="player__bottom" onClick={(e) => e.stopPropagation()}>
          <div
            className="pbar"
            ref={bar}
            onPointerDown={onBarDown}
            onPointerMove={(e) => duration && setHover(posFromEvent(e))}
            onPointerLeave={() => setHover(null)}
            role="slider"
            aria-label="Ko‘rish jarayoni"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(time)}
            aria-valuetext={`${fmt(time)} / ${fmt(duration)}`}
            tabIndex={0}
          >
            <div className="pbar__track">
              <span className="pbar__buf" style={{ width: `${bufPct}%` }} />
              <span className="pbar__fill" style={{ width: `${pct}%` }} />
              {hover && <span className="pbar__hover" style={{ width: `${(hover.t / duration) * 100}%` }} />}
            </div>
            <span className="pbar__thumb" style={{ left: `${pct}%` }} />
            {hover && <span className="pbar__tip" style={{ left: hover.x }}>{fmt(hover.t)}</span>}
          </div>

          <div className="player__row">
            <div className="player__group">
              <button className="pbtn" onClick={togglePlay} aria-label={playing ? 'Pauza' : 'Ijro etish'}>
                <Icon name={playing ? 'pause' : 'play'} size={22} />
              </button>
              <button className="pbtn hide-xs" onClick={() => seekBy(-10)} aria-label="10 soniya orqaga"><Icon name="back10" size={22} /></button>
              <button className="pbtn hide-xs" onClick={() => seekBy(10)} aria-label="10 soniya oldinga"><Icon name="fwd10" size={22} /></button>
              {onNext && (
                <button className="pbtn" onClick={onNext} aria-label="Keyingi qism" title={nextLabel}><Icon name="next" size={20} /></button>
              )}
              <div className="pvol">
                <button className="pbtn" onClick={toggleMute} aria-label={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}><Icon name={volIcon} size={22} /></button>
                <input
                  type="range" min="0" max="1" step="0.02" value={muted ? 0 : volume}
                  onChange={(e) => setVol(Number(e.target.value))}
                  aria-label="Ovoz balandligi"
                  style={{ '--v': `${(muted ? 0 : volume) * 100}%` }}
                />
              </div>
              <span className="player__time">{fmt(time)} <i>/</i> {fmt(duration)}</span>
            </div>

            <div className="player__group">
              {subtitles.length > 0 && (
                <button className={`pbtn ${sub >= 0 ? 'is-on' : ''}`} onClick={() => setMenu(menu === 'subs' ? null : 'subs')} aria-label="Subtitrlar" aria-expanded={menu === 'subs'}>
                  <Icon name="subtitles" size={22} />
                </button>
              )}
              <button className="pbtn" onClick={() => setMenu(menu === 'settings' ? null : 'settings')} aria-label="Sozlamalar" aria-expanded={menu === 'settings'}>
                <Icon name="settings" size={21} className={menu === 'settings' ? 'spin-once' : ''} />
              </button>
              <button className="pbtn" onClick={toggleFs} aria-label={fs ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran'}>
                <Icon name={fs ? 'shrink' : 'expand'} size={21} />
              </button>
            </div>
          </div>

          {menu === 'subs' && (
            <div className="pmenu" role="menu">
              <h4>Subtitrlar</h4>
              <button className={sub === -1 ? 'is-sel' : ''} onClick={() => { setSub(-1); setMenu(null); }}>O‘chirilgan {sub === -1 && <Icon name="check" size={16} />}</button>
              {subtitles.map((s, i) => (
                <button key={s.src} className={sub === i ? 'is-sel' : ''} onClick={() => { setSub(i); setMenu(null); }}>
                  {s.label} {sub === i && <Icon name="check" size={16} />}
                </button>
              ))}
            </div>
          )}
          {menu === 'settings' && (
            <div className="pmenu" role="menu">
              <h4><Icon name="quality" size={16} /> Sifat</h4>
              {qualities.length ? (
                qualities.map((q) => (
                  <button key={q.value} className={quality === q.value ? 'is-sel' : ''} onClick={() => changeQuality(q.value)}>
                    {q.label} {quality === q.value && <Icon name="check" size={16} />}
                  </button>
                ))
              ) : (
                <p className="pmenu__note">Bu manba uchun bitta sifat mavjud</p>
              )}
              <h4><Icon name="speed" size={16} /> Tezlik</h4>
              <div className="pmenu__speeds">
                {SPEEDS.map((s) => (
                  <button key={s} className={speed === s ? 'is-sel' : ''} onClick={() => { setSpeed(s); video.current.playbackRate = s; }}>
                    {s === 1 ? 'Oddiy' : `${s}×`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {sidePanel && panel && (
        <aside className="player__panel" onClick={(e) => e.stopPropagation()}>
          <div className="player__panel-head">
            <strong>{sidePanelLabel}</strong>
            <button className="icon-btn icon-btn--sm" onClick={() => setPanel(false)} aria-label="Yopish"><Icon name="close" size={16} /></button>
          </div>
          {sidePanel}
        </aside>
      )}
    </div>
  );
}
