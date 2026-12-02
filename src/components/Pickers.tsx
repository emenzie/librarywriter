import { COVERS, type CoverId } from '../lib/covers';
import { FONTS, type FontId } from '../lib/fonts';

export function CoverPicker({ value, onChange }: { value: CoverId; onChange: (c: CoverId) => void }) {
  return (
    <fieldset className="field">
      <legend>Binding</legend>
      <div className="swatches">
        {COVERS.map((c) => (
          <label key={c.id} className="swatch" title={c.name}>
            <input type="radio" name="cover" value={c.id} checked={value === c.id} onChange={() => onChange(c.id)} />
            <span style={{ background: c.color, borderLeftColor: c.gilt }} />
            <span className="sr-only">{c.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FontPicker({ value, onChange }: { value: FontId; onChange: (f: FontId) => void }) {
  return (
    <fieldset className="field">
      <legend>Typeface</legend>
      <div className="font-options">
        {FONTS.map((f) => (
          <label key={f.id} className="font-option">
            <input type="radio" name="font" value={f.id} checked={value === f.id} onChange={() => onChange(f.id)} />
            <span className="font-sample" style={{ fontFamily: f.family }}>
              The quick brown fox
            </span>
            <span className="font-meta">
              {f.name} · {f.description}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
