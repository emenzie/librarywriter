export interface Track {
  src: string;
  title: string;
}

export type KeyKind = 'key' | 'space' | 'back' | 'enter';

const MUSIC = `${import.meta.env.BASE_URL}music/`;

export const ARTIST_CREDIT = 'Kevin MacLeod (incompetech.com) · CC BY 4.0';

export const TRACKS: Track[] = [
  { src: MUSIC + 'backbay-lounge.mp3', title: 'Backbay Lounge' },
  { src: MUSIC + 'lobby-time.mp3', title: 'Lobby Time' },
  { src: MUSIC + 'bass-walker.mp3', title: 'Bass Walker' },
  { src: MUSIC + 'jazz-brunch.mp3', title: 'Jazz Brunch' },
];
