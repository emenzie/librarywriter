import { useSound } from '../lib/sound';

/** Small phonograph controls for rooms other than the study. */
export function MusicToggle() {
  const { musicOn, toggleMusic, nextTrack, track } = useSound();
  return (
    <div className="music-dock">
      {musicOn && (
        <button type="button" className="pixel-btn small" onClick={nextTrack} aria-label="Next track" title="Next track" data-music-toggle>
          ▶▶
        </button>
      )}
      <button
        type="button"
        className={`pixel-btn small ${musicOn ? 'on' : ''}`}
        onClick={toggleMusic}
        aria-pressed={musicOn}
        aria-label={musicOn ? `Stop the music (${track.title})` : 'Play music'}
        title={musicOn ? `Playing: ${track.title}` : 'Play music'}
        data-music-toggle
      >
        {musicOn ? '♫' : '♪'}
        {musicOn && (
          <span className="music-bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
      </button>
    </div>
  );
}
