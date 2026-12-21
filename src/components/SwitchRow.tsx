interface SwitchRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

export function SwitchRow({
  id,
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: SwitchRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <label htmlFor={id} className="cursor-pointer select-none pr-2">
        <div className="text-sm font-semibold text-slate-900">{label}</div>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
      </label>
      <div className="flex shrink-0 items-center gap-3 pt-0.5">
        <span
          className={`w-7 text-right font-mono text-xs font-medium ${
            checked ? 'text-emerald-800' : 'text-slate-500'
          }`}
        >
          {checked ? 'ON' : 'OFF'}
        </span>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
            checked
              ? 'border-emerald-800 bg-emerald-800'
              : 'border-slate-300 bg-slate-200'
          }`}
        >
          <span
            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
              checked ? 'translate-x-7' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
