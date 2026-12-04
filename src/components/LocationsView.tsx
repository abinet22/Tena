import React, { useState } from 'react';
import { Plus, Edit3, Power, PowerOff, X, Warehouse, Store } from 'lucide-react';
import { Location, LocationType, StockBalance, Product, Tenant, RoleCode, User } from '../types/pharmacy';

interface LocationsViewProps {
  locations: Location[];
  setLocations: React.Dispatch<React.SetStateAction<Location[]>>;
  accessibleLocations?: Location[];
  stockBalances: StockBalance[];
  products: Product[];
  currentTenantId: string;
  currentRole?: RoleCode;
  currentUser?: User | null;
  language: 'en' | 'am';
  currentTenant?: Tenant;
  tenants?: Tenant[];
}

export const LocationsView: React.FC<LocationsViewProps> = ({
  locations,
  setLocations,
  accessibleLocations,
  stockBalances,
  products,
  currentTenantId,
  currentRole = 'ADMIN',
  currentUser,
  language,
}) => {
  const isAm = language === 'am';
  const canManage = currentRole === 'ADMIN' || !!currentUser?.isPlatformAdmin;
  const displayedLocations = (accessibleLocations || locations).filter((l) => l.tenantId === currentTenantId);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Location | null>(null);

  const [name, setName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [code, setCode] = useState('');
  const [type, setType] = useState<LocationType>('DISPENSARY');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('+251 ');

  const openAdd = () => {
    setEditing(null);
    setName('');
    setBranchName('');
    setCode('');
    setType('DISPENSARY');
    setAddress('');
    setPhone('+251 ');
    setIsModalOpen(true);
  };

  const openEdit = (loc: Location) => {
    setEditing(loc);
    setName(loc.name);
    setBranchName(loc.branchName || '');
    setCode(loc.code);
    setType(loc.type);
    setAddress(loc.address || '');
    setPhone(loc.phone || '+251 ');
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;

    if (editing) {
      setLocations((prev) =>
        prev.map((l) =>
          l.id === editing.id
            ? {
                ...l,
                name: name.trim(),
                branchName: branchName.trim() || undefined,
                code: code.trim(),
                type,
                address: address.trim() || undefined,
                phone: phone.trim() || undefined,
              }
            : l
        )
      );
    } else {
      setLocations((prev) => [
        ...prev,
        {
          id: `loc-${Date.now()}`,
          tenantId: currentTenantId,
          name: name.trim(),
          branchName: branchName.trim() || undefined,
          code: code.trim(),
          type,
          isDefault: false,
          address: address.trim() || undefined,
          phone: phone.trim() || undefined,
          isActive: true,
        },
      ]);
    }
    setIsModalOpen(false);
  };

  const handleToggleActive = (locId: string) => {
    setLocations((prev) =>
      prev.map((l) => (l.id === locId ? { ...l, isActive: l.isActive === false } : l))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {isAm ? 'ቅርንጫፎችና መጋዘኖች' : 'Branches & Locations'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Store warehouses receive supplier deliveries; dispensaries fulfill retail POS sales.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAm ? 'አዲስ ቦታ ጨምር' : 'Add Location'}</span>
          </button>
        )}
      </div>

      {/* Locations Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-5">Location</th>
                <th className="py-3 px-4">Branch</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Stocked Units</th>
                <th className="py-3 px-4">Status</th>
                {canManage && <th className="py-3 px-5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {displayedLocations.map((loc) => {
                const locBalances = stockBalances.filter((sb) => sb.locationId === loc.id && sb.quantity > 0);
                const totalUnits = locBalances.reduce((sum, sb) => sum + sb.quantity, 0);
                const uniqueProducts = new Set(locBalances.map((sb) => sb.productId)).size;
                const isActive = loc.isActive !== false;

                return (
                  <tr key={loc.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2.5">
                        {loc.type === 'STORE' ? (
                          <Warehouse className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <Store className="w-4 h-4 text-emerald-700 shrink-0" />
                        )}
                        <div>
                          <p className="font-medium text-slate-900">{loc.name}</p>
                          <p className="text-xs text-slate-500 font-mono">
                            {loc.code}
                            {loc.address ? ` · ${loc.address}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{loc.branchName || 'Main'}</td>
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-700">
                      {loc.type === 'STORE' ? 'Store Warehouse' : 'Dispensary'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {totalUnits.toLocaleString()}
                      <span className="block text-[11px] text-slate-400 font-sans">
                        {uniqueProducts} items
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className={`font-semibold ${isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(loc)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            title="Edit location"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(loc.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            title={isActive ? 'Deactivate' : 'Activate'}
                          >
                            {isActive ? <PowerOff className="w-4 h-4 text-rose-600" /> : <Power className="w-4 h-4 text-emerald-700" />}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editing ? 'Edit Location' : 'Add Location'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Location Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Bole Main Dispensary"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Branch Group</label>
                  <input
                    type="text"
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="e.g., Bole Branch"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location Code</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g., BOLE-DSP-01"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as LocationType)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-emerald-600"
                  >
                    <option value="DISPENSARY">Dispensary</option>
                    <option value="STORE">Store Warehouse</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  {editing ? 'Save Changes' : 'Add Location'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
