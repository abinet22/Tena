import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, Plus, Check, X } from 'lucide-react';

export interface ComboboxOption {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
  badgeColor?: string;
  searchText?: string;
}

interface SearchableCreatableSelectProps {
  label?: string;
  required?: boolean;
  value?: string;
  displayText?: string;
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  onSelect: (option: ComboboxOption) => void;
  onCreateNew?: (rawQuery: string) => void;
  onClear?: () => void;
  createButtonPrefix?: string;
  compact?: boolean;
  disabled?: boolean;
  emptyMessage?: string;
  helperText?: string;
  initialSearchQuery?: string;
}

export const SearchableCreatableSelect: React.FC<SearchableCreatableSelectProps> = ({
  label,
  required,
  value,
  displayText,
  options,
  placeholder = 'Select or search...',
  searchPlaceholder = 'Type to search...',
  onSelect,
  onCreateNew,
  onClear,
  createButtonPrefix = 'Add new',
  compact = false,
  disabled = false,
  emptyMessage = 'No matching registered records.',
  helperText,
  initialSearchQuery,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean }>({
    top: 0,
    left: 0,
    width: 280,
    openUp: false,
  });

  const triggerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => (value ? options.find((o) => o.id === value) : undefined),
    [options, value]
  );

  const shownLabel = selectedOption?.label || displayText || '';

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 120);
    return options
      .filter((opt) => {
        const hay = `${opt.label} ${opt.sublabel || ''} ${opt.badge || ''} ${opt.searchText || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 120);
  }, [options, query]);

  const hasExactMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return options.some((opt) => opt.label.trim().toLowerCase() === q);
  }, [options, query]);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 260 && rect.top > 260;
    const minWidth = compact ? Math.max(rect.width, 280) : rect.width;
    const left = Math.min(rect.left, Math.max(8, window.innerWidth - minWidth - 8));
    setCoords({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left,
      width: minWidth,
      openUp,
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen, compact]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 20);
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const handleOpenToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      setQuery(!value && initialSearchQuery ? initialSearchQuery : '');
      updatePosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative w-full">
      {label && (
        <label className="font-semibold text-slate-700 mb-1 block text-xs">
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}

      <div
        ref={triggerRef}
        onClick={handleOpenToggle}
        role="combobox"
        aria-expanded={isOpen}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpenToggle();
          }
        }}
        className={`w-full flex items-center justify-between gap-1.5 border rounded-lg bg-white transition-all cursor-pointer select-none ${
          disabled
            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
            : isOpen
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-slate-300 hover:border-slate-400'
        } ${compact ? 'px-2 py-1 text-[11px] min-h-[28px]' : 'px-3 py-2 text-xs min-h-[36px]'}`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-1.5">
          {shownLabel ? (
            <span className="font-semibold text-slate-900 truncate block">{shownLabel}</span>
          ) : (
            <span className="text-slate-400 truncate block">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onClear && shownLabel && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="p-0.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
              title="Clear selection"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-emerald-600' : ''}`}
          />
        </div>
      </div>

      {helperText && <p className="text-[10px] text-slate-500 mt-1">{helperText}</p>}

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
              left: coords.left,
              width: coords.width,
              zIndex: 9999,
            }}
            className="bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[300px]"
          >
            {/* Search Box */}
            <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center gap-1.5 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden font-medium"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Options Scroll Area */}
            <div className="overflow-y-auto flex-1 divide-y divide-slate-50">
              {filteredOptions.length === 0 ? (
                <div className="p-3 text-center text-[11px] text-slate-400">{emptyMessage}</div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = value === opt.id || (!value && displayText && opt.label.toLowerCase() === displayText.toLowerCase());
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onSelect(opt);
                        setIsOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected ? 'bg-emerald-50 text-emerald-900' : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold flex items-center gap-1.5 truncate">
                          <span className="truncate">{opt.label}</span>
                          {opt.badge && (
                            <span
                              className={`text-[9px] px-1.5 py-0.2 rounded font-bold shrink-0 ${
                                opt.badgeColor || 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.sublabel && (
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">{opt.sublabel}</div>
                        )}
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />}
                    </button>
                  );
                })
              )}
            </div>

            {/* Inline Create Action */}
            {onCreateNew && (query.trim().length > 0 ? !hasExactMatch : true) && (
              <div className="p-1.5 border-t border-slate-200 bg-emerald-50/70 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onCreateNew(query.trim());
                    setIsOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {query.trim()
                      ? `${createButtonPrefix}: "${query.trim()}"`
                      : `${createButtonPrefix}...`}
                  </span>
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
