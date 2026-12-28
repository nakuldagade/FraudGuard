import { useId, type ReactNode } from 'react';

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

// One choice out of a few. Arrow keys move the choice, as in any radio group.
export function Segmented<T extends string | number>({ label, value, options, onChange }: SegmentedProps<T>) {
  const move = (step: number) => {
    const i = options.findIndex((o) => o.value === value);
    onChange(options[(i + step + options.length) % options.length].value);
  };
  return (
    <div
      className="segmented"
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        move(step);
        const buttons = e.currentTarget.querySelectorAll('button');
        const i = options.findIndex((o) => o.value === value);
        buttons[(i + step + options.length) % options.length].focus();
      }}
    >
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return <button type="button" className="switch" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />;
}

// A labelled control with an optional hint or error. `children` gets the id and the aria attributes to spread on the input.
interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
}
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const described = error || hint ? `${id}-note` : undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': described })}
      {error ? <p className="field-error" id={described}>{error}</p> : hint ? <p className="field-hint" id={described}>{hint}</p> : null}
    </div>
  );
}
