import { useEffect, useRef, useState } from 'react';

export interface SearchableOption {
  id: number;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  label: string;
  required?: boolean;
  placeholder?: string;
  disabled?: boolean;
  value: number | null;
  initialLabel?: string | null;
  onChange: (id: number | null, label: string | null) => void;
  /** Called with the current query string; return matching options. */
  search: (query: string) => Promise<SearchableOption[]>;
  /** Minimum characters before searching (default 1 — empty query still runs an initial "recent" search). */
  minChars?: number;
}

/**
 * Debounced async-searchable dropdown. Shows the selected option's label when
 * closed; typing opens a dropdown of matching results fetched via `search`.
 */
export default function SearchableSelect({
  label, required, placeholder = 'Search...', disabled, value, initialLabel,
  onChange, search, minChars = 0,
}: SearchableSelectProps) {
  const [query, setQuery]   = useState('');
  const [open, setOpen]     = useState(false);
  const [options, setOptions] = useState<SearchableOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(initialLabel ?? null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setSelectedLabel(initialLabel ?? null); }, [initialLabel]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const runSearch = (q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      if (q.length < minChars) { setOptions([]); return; }
      setLoading(true);
      try {
        const results = await search(q);
        setOptions(results);
      } catch {
        setOptions([]);
      } finally {
        setLoading(false);
      }
    }, 300);
  };

  const handleFocus = () => {
    setOpen(true);
    if (!options.length) runSearch(query);
  };

  const handleInputChange = (v: string) => {
    setQuery(v);
    runSearch(v);
  };

  const select = (opt: SearchableOption) => {
    setSelectedLabel(opt.label);
    onChange(opt.id, opt.label);
    setQuery('');
    setOpen(false);
  };

  const clear = () => {
    setSelectedLabel(null);
    onChange(null, null);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>

      {!open && value && selectedLabel ? (
        <button type="button" disabled={disabled} onClick={() => !disabled && setOpen(true)}
          className="w-full flex items-center justify-between rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2.5 text-sm text-left disabled:opacity-60">
          <span className="text-gray-800 dark:text-white truncate">{selectedLabel}</span>
          <span onClick={(e) => { e.stopPropagation(); clear(); }}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 ml-2 flex-shrink-0" role="button" aria-label="Clear selection">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </span>
        </button>
      ) : (
        <input
          type="text"
          disabled={disabled}
          value={query}
          onFocus={handleFocus}
          onChange={e => handleInputChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2.5 text-sm text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:border-brand-400 focus:ring-1 focus:ring-brand-400/20"
        />
      )}

      {open && (
        <div className="absolute z-30 mt-1 w-full max-h-60 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg">
          {loading ? (
            <div className="px-3 py-3 text-sm text-gray-400 text-center">Searching...</div>
          ) : options.length === 0 ? (
            <div className="px-3 py-3 text-sm text-gray-400 text-center">
              {query.length < minChars ? `Type to search...` : 'No matches found'}
            </div>
          ) : (
            options.map(opt => (
              <button key={opt.id} type="button" onClick={() => select(opt)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 flex flex-col">
                <span className="text-gray-800 dark:text-white">{opt.label}</span>
                {opt.sublabel && <span className="text-xs text-gray-400">{opt.sublabel}</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
