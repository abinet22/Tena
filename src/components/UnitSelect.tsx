import React, { useMemo, useState } from 'react';
import { Plus, Check, X } from 'lucide-react';
import { Unit } from '../types/pharmacy';
import { syncCreateUnit } from '../utils/masterDataApi';

interface UnitSelectProps {
  value: string;
  onChange: (unitName: string) => void;
  units: Unit[];
  setUnits?: React.Dispatch<React.SetStateAction<Unit[]>>;
  tenantId: string;
  label?: string;
  required?: boolean;
  compact?: boolean;
  allowBlank?: boolean;
  blankLabel?: string;
  disabled?: boolean;
}

const ADD_NEW_SENTINEL = '__ADD_NEW_UNIT__';

export const UnitSelect: React.FC<UnitSelectProps> = ({
  value,
  onChange,
  units,
  setUnits,
  tenantId,
  label,
  required = false,
  compact = false,
  allowBlank = false,
  blankLabel = '-- None --',
  disabled = false,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAbbr, setNewAbbr] = useState('');

  // Deduplicate units by normalized name while preserving tenant overrides
  const uniqueUnits = useMemo(() => {
    const map = new Map<string, Unit>();
    units.forEach((u) => {
      const key = u.name.trim().toLowerCase();
      if (!key) return;
      if (!map.has(key) || u.tenantId === tenantId) {
        map.set(key, u);
      }
    });
    return Array.from(map.values());
  }, [units, tenantId]);

  const hasCurrentInList =
    !value || uniqueUnits.some((u) => u.name.trim().toLowerCase() === value.trim().toLowerCase());

  const handleSaveNewUnit = () => {
    const clean = newName.trim();
    if (!clean) return;
    const existing = uniqueUnits.find((u) => u.name.trim().toLowerCase() === clean.toLowerCase());
    if (existing) {
      onChange(existing.name);
      setIsAdding(false);
      setNewName('');
      setNewAbbr('');
      return;
    }

    const created: Unit = {
      id: `unit-${Date.now()}`,
      tenantId,
      name: clean,
      abbreviation: newAbbr.trim() || clean.slice(0, 4).toLowerCase(),
      isBase: true,
    };

    if (setUnits) {
      setUnits((prev) => [...prev, created]);
    }
    syncCreateUnit(created);
    onChange(created.name);
    setIsAdding(false);
    setNewName('');
    setNewAbbr('');
  };

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label className="font-semibold text-slate-700 mb-1 block text-xs">
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}

      <div className="flex items-center gap-1">
        <select
          value={value}
          required={required}
          disabled={disabled}
          onChange={(e) => {
            if (e.target.value === ADD_NEW_SENTINEL) {
              setIsAdding(true);
              return;
            }
            onChange(e.target.value);
          }}
          className={`w-full rounded-lg border border-slate-300 bg-white font-medium text-slate-900 focus:outline-hidden focus:border-emerald-600 ${
            compact ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
          }`}
        >
          {allowBlank && <option value="">{blankLabel}</option>}
          {!hasCurrentInList && value && (
            <option value={value}>{value}</option>
          )}
          {uniqueUnits.map((u) => (
            <option key={u.id} value={u.name}>
              {u.name} ({u.abbreviation})
            </option>
          ))}
          {setUnits && <option value={ADD_NEW_SENTINEL}>+ Add New Unit...</option>}
        </select>

        {setUnits && !isAdding && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setIsAdding(true)}
            title="Add new unit of measure"
            className={`shrink-0 rounded-lg border border-slate-300 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-400 text-slate-600 hover:text-emerald-700 cursor-pointer flex items-center justify-center ${
              compact ? 'p-1' : 'p-1.5'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isAdding && (
        <div className="p-2 rounded-lg border border-emerald-300 bg-emerald-50 flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Unit name (e.g. Bottle, Pcs)"
            className="flex-1 min-w-[110px] px-2 py-1 rounded border border-emerald-300 bg-white text-[11px] font-medium"
          />
          <input
            type="text"
            value={newAbbr}
            onChange={(e) => setNewAbbr(e.target.value)}
            placeholder="Abbr (btl)"
            className="w-16 px-2 py-1 rounded border border-emerald-200 bg-white text-[11px]"
          />
          <button
            type="button"
            onClick={handleSaveNewUnit}
            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-0.5 cursor-pointer"
          >
            <Check className="w-3 h-3" />
            <span>Add</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAdding(false);
              setNewName('');
              setNewAbbr('');
            }}
            className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
};
