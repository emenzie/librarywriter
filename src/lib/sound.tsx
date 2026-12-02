import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ARTIST_CREDIT, TRACKS, type KeyKind, type Track } from './soundData';
import { makeCrackle, makeFireBuffer, playBurn, playTypewriter } from './synth';
import type { Instrument } from './fonts';

export { ARTIST_CREDIT, TRACKS };
export type { KeyKind, Track };

const MUSIC_VOLUME = 0.42;
const CRACKLE_VOLUME = 0.035;
const MUSIC_KEY = 'lw.music';
const TYPING_KEY = 'lw.typing';
const FIRE_KEY = 'lw.fire';
const FIRE_VOLUME = 0.2;

interface SoundState {
  musicOn: boolean;
  track: Track;
  toggleMusic: () => void;
  nextTrack: () => void;
  typingOn: boolean;
  toggleTyping: () => void;
  playKey: (kind: KeyKind, instrument?: Instrument) => void;
  playBurnSound: () => void;
  /** Play a one-off synthesised effect (the caller builds it on the given context). */
  playSfx: (play: (ctx: AudioContext) => void) => void;
  /** The study's fire crackle: on by default, toggled by tapping the fire. */
  fireOn: boolean;
  toggleFire: () => void;
  /** The study tells the provider when the fire is in view (mounted). */
  setFireInView: (inView: boolean) => void;
}

const SoundContext = createContext<SoundState | null>(null);

function readPref(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === 'on';
  } catch {
    return fallback;
  }
}

function writePref(key: string, on: boolean) {
  try {
    localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    /* storage unavailable: the preference just isn't remembered */
  }
}

interface MusicGraph {
  master: GainNode;
  crackle: GainNode;
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const ctxRef = useRef<AudioContext | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const graphRef = useRef<MusicGraph | null>(null);
  const wantMusic = useRef(readPref(MUSIC_KEY, false));
  const playingRef = useRef(false);
  const [musicOn, setMusicOn] = useState(false);
  const [trackIdx, setTrackIdx] = useState(() => Math.floor(Math.random() * TRACKS.length));
  const trackIdxRef = useRef(trackIdx);
  trackIdxRef.current = trackIdx;
  const [typingOn, setTypingOn] = useState(() => readPref(TYPING_KEY, true));
  const typingRef = useRef(typingOn);
  typingRef.current = typingOn;

  const getCtx = useCallback((): AudioContext | null => {
    if (ctxRef.current) return ctxRef.current;
    try {
      ctxRef.current = new AudioContext();
    } catch {
      return null;
    }
    return ctxRef.current;
  }, []);

  const loadTrack = useCallback((idx: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    setTrackIdx(idx);
    trackIdxRef.current = idx;
    audio.src = TRACKS[idx].src;
  }, []);

  const ensureAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;
    audio.addEventListener('ended', () => {
      loadTrack((trackIdxRef.current + 1) % TRACKS.length);
      void audio.play().catch(() => undefined);
    });

    // Phonograph colouring: trim lows and highs, add surface crackle.
    const ctx = getCtx();
    if (ctx) {
      try {
        const source = ctx.createMediaElementSource(audio);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 110;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 6200;
        const master = ctx.createGain();
        master.gain.value = 0;
        source.connect(hp).connect(lp).connect(master).connect(ctx.destination);

        const crackleSrc = ctx.createBufferSource();
        crackleSrc.buffer = makeCrackle(ctx);
        crackleSrc.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2400;
        const crackle = ctx.createGain();
        crackle.gain.value = 0;
        crackleSrc.connect(bp).connect(crackle).connect(ctx.destination);
        crackleSrc.start();
        graphRef.current = { master, crackle };
      } catch {
        audio.volume = MUSIC_VOLUME;
      }
    } else {
      audio.volume = MUSIC_VOLUME;
    }
    return audio;
  }, [getCtx, loadTrack]);

  const ramp = (node: GainNode, to: number, secs: number) => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const t = ctx.currentTime;
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(node.gain.value, t);
    node.gain.linearRampToValueAtTime(to, t + secs);
  };

  const start = useCallback(() => {
    const audio = ensureAudio();
    if (!audio.src) loadTrack(trackIdxRef.current);
    void ctxRef.current?.resume();
    const g = graphRef.current;
    if (g) {
      ramp(g.master, MUSIC_VOLUME, 1.8);
      ramp(g.crackle, CRACKLE_VOLUME, 0.4);
    }
    playingRef.current = true;
    setMusicOn(true);
    void audio.play().catch(() => {
      playingRef.current = false;
      setMusicOn(false);
    });
  }, [ensureAudio, loadTrack]);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    playingRef.current = false;
    setMusicOn(false);
    if (!audio) return;
    const g = graphRef.current;
    if (!g) return audio.pause();
    ramp(g.master, 0, 0.7);
    ramp(g.crackle, 0, 0.7);
    setTimeout(() => {
      if (!playingRef.current) audio.pause();
    }, 750);
  }, []);

  const toggleMusic = useCallback(() => {
    const next = !playingRef.current;
    wantMusic.current = next;
    writePref(MUSIC_KEY, next);
    if (next) start();
    else stop();
  }, [start, stop]);

  const nextTrack = useCallback(() => {
    const audio = ensureAudio();
    loadTrack((trackIdxRef.current + 1) % TRACKS.length);
    if (playingRef.current) void audio.play().catch(() => undefined);
  }, [ensureAudio, loadTrack]);

  const toggleTyping = useCallback(() => {
    setTypingOn((on) => {
      writePref(TYPING_KEY, !on);
      return !on;
    });
  }, []);

  const playKey = useCallback(
    (kind: KeyKind, instrument: Instrument = 'typewriter') => {
      // A fountain pen is silent; only the typewriter makes sound.
      if (!typingRef.current || instrument === 'pen') return;
      const ctx = getCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      playTypewriter(ctx, kind);
    },
    [getCtx],
  );

  const playBurnSound = useCallback(() => {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    playBurn(ctx);
  }, [getCtx]);

  const playSfx = useCallback(
    (play: (ctx: AudioContext) => void) => {
      const ctx = getCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      try {
        play(ctx);
      } catch {
        /* an effect failing must never break the room */
      }
    },
    [getCtx],
  );

  /* ---------- the fire ---------- */
  const [fireOn, setFireOn] = useState(() => readPref(FIRE_KEY, true));
  const fireOnRef = useRef(fireOn);
  fireOnRef.current = fireOn;
  const fireInView = useRef(false);
  const fireNodes = useRef<{ src: AudioBufferSourceNode; gain: GainNode } | null>(null);
  const fireBuffer = useRef<AudioBuffer | null>(null);

  const startFire = useCallback(() => {
    if (fireNodes.current || !fireInView.current || !fireOnRef.current) return;
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    if (ctx.state !== 'running' && ctx.state !== 'suspended') return;
    fireBuffer.current ??= makeFireBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = fireBuffer.current;
    src.loop = true;
    // keep the crackle warm rather than hissy
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 700;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(hp).connect(lp).connect(gain).connect(ctx.destination);
    src.start(0, Math.random() * 10);
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(FIRE_VOLUME, t + 2.5);
    fireNodes.current = { src, gain };
  }, [getCtx]);

  const stopFire = useCallback(() => {
    const nodes = fireNodes.current;
    const ctx = ctxRef.current;
    if (!nodes || !ctx) return;
    fireNodes.current = null;
    const t = ctx.currentTime;
    nodes.gain.gain.cancelScheduledValues(t);
    nodes.gain.gain.setValueAtTime(nodes.gain.gain.value, t);
    nodes.gain.gain.linearRampToValueAtTime(0, t + 0.8);
    nodes.src.stop(t + 0.85);
  }, []);

  const setFireInView = useCallback(
    (inView: boolean) => {
      fireInView.current = inView;
      // Only start straight away if sound is already allowed; otherwise the first tap starts it.
      if (inView && ctxRef.current?.state === 'running') startFire();
      if (!inView) stopFire();
    },
    [startFire, stopFire],
  );

  const toggleFire = useCallback(() => {
    const next = !fireOnRef.current;
    fireOnRef.current = next;
    setFireOn(next);
    writePref(FIRE_KEY, next);
    if (next) startFire();
    else stopFire();
  }, [startFire, stopFire]);

  // Sound is only allowed after a gesture: start the fire on the first tap or key in the study.
  useEffect(() => {
    const kick = (e: Event) => {
      if ((e.target as Element | null)?.closest?.('[data-fire-toggle]')) return; // the toggle handles itself
      startFire();
    };
    // The fire goes quiet while the tab is hidden, and returns when it's back.
    const onVisibility = () => {
      if (document.hidden) stopFire();
      else if (ctxRef.current?.state === 'running') startFire();
    };
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [startFire, stopFire]);

  // Browsers only allow sound after a gesture: resume a remembered "on" at the first tap.
  useEffect(() => {
    if (!wantMusic.current) return;
    const resume = (e: Event) => {
      if ((e.target as Element | null)?.closest?.('[data-music-toggle]')) return;
      if (wantMusic.current && !playingRef.current) start();
    };
    window.addEventListener('pointerdown', resume, { once: true });
    window.addEventListener('keydown', resume, { once: true });
    return () => {
      window.removeEventListener('pointerdown', resume);
      window.removeEventListener('keydown', resume);
    };
  }, [start]);

  const value = useMemo(
    () => ({
      musicOn,
      track: TRACKS[trackIdx],
      toggleMusic,
      nextTrack,
      typingOn,
      toggleTyping,
      playKey,
      playBurnSound,
      playSfx,
      fireOn,
      toggleFire,
      setFireInView,
    }),
    [musicOn, trackIdx, toggleMusic, nextTrack, typingOn, toggleTyping, playKey, playBurnSound, playSfx, fireOn, toggleFire, setFireInView],
  );
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSound(): SoundState {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used inside <SoundProvider>');
  return ctx;
}
