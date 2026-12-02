export type FontId = 'courier-prime' | 'special-elite' | 'cutive-mono' | 'xanh-mono';

export interface TypeFont {
  id: FontId;
  name: string;
  family: string;
  description: string;
}

/** The four typewriter faces available for writing. All are free Google Fonts. */
export const FONTS: TypeFont[] = [
  {
    id: 'courier-prime',
    name: 'Courier Prime',
    family: "'Courier Prime', 'Courier New', monospace",
    description: 'Clean and classic',
  },
  {
    id: 'special-elite',
    name: 'Special Elite',
    family: "'Special Elite', 'Courier New', monospace",
    description: 'Inked and worn',
  },
  {
    id: 'cutive-mono',
    name: 'Cutive Mono',
    family: "'Cutive Mono', 'Courier New', monospace",
    description: 'Light, mid-century',
  },
  {
    id: 'xanh-mono',
    name: 'Xanh Mono',
    family: "'Xanh Mono', 'Courier New', monospace",
    description: 'Refined, literary',
  },
];

export const DEFAULT_FONT: FontId = 'courier-prime';

export type Instrument = 'typewriter' | 'pen';

/** Writing with the fountain pen uses a period letter-writing hand in iron-gall ink. */
export const PEN_FONT = "'La Belle Aurore', 'Homemade Apple', cursive";

export function fontFamily(id: FontId): string {
  return (FONTS.find((f) => f.id === id) ?? FONTS[0]).family;
}
