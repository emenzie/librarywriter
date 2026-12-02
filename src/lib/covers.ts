export type CoverId = 'oxblood' | 'forest' | 'navy' | 'tan' | 'plum' | 'ebony' | 'teal' | 'ochre';

export interface Cover {
  id: CoverId;
  name: string;
  /** Base leather colour. */
  color: string;
  /** Gilt colour for the lettering and bands. */
  gilt: string;
}

export const COVERS: Cover[] = [
  { id: 'oxblood', name: 'Oxblood', color: '#5c1b1b', gilt: '#d9b46a' },
  { id: 'forest', name: 'Forest', color: '#1f3a2a', gilt: '#d4b36e' },
  { id: 'navy', name: 'Navy', color: '#1b2a46', gilt: '#d8bb7a' },
  { id: 'tan', name: 'Saddle', color: '#7a5532', gilt: '#f0d9a0' },
  { id: 'plum', name: 'Plum', color: '#3f2238', gilt: '#d6b26c' },
  { id: 'ebony', name: 'Ebony', color: '#1d1a17', gilt: '#c9a75f' },
  { id: 'teal', name: 'Peacock', color: '#173c40', gilt: '#d4b874' },
  { id: 'ochre', name: 'Ochre', color: '#8a6220', gilt: '#2a1a0c' },
];

export function cover(id: CoverId): Cover {
  return COVERS.find((c) => c.id === id) ?? COVERS[0];
}
