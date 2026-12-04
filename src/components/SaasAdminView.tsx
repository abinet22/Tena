import React, { useState, useMemo } from 'react';
import { Plus, Search, CheckCircle2, X, ExternalLink } from 'lucide-react';
import { Tenant, User, SubscriptionPlan, SubscriptionStatus } from '../types/pharmacy';

interface SaasAdminViewProps {
  tenants: Tenant[];
  users: User[];
  currentTenant: Tenant;
  onSelectTenant: (tenant: Tenant) => void;
  onUpdateTenantStatus: (tenantId: string, status: SubscriptionStatus, paymentRef?: string) => void;
  onUpdateTenantPlan: (tenantId: string, plan: SubscriptionPlan) => void;
  onAddTenant: (newTenant: Omit<Tenant, 'id'>) => void;
  language: 'en' | 'am';
}

const PLAN_RATES: Record<SubscriptionPlan, number> = {
  STARTER: 2500,
  PROFESSIONAL: 4900,
  ENTERPRISE: 9500,
};

export const SaasAdminView: React.FC<SaasAdminViewProps> = ({
  tenants,
  users,
  currentTenant,
  onSelectTenant,
  onUpdateTenantStatus,
  onUpdateTenantPlan,
  onAddTenant,
  language,
}) => {
  const isAm = language === 'am';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SubscriptionStatus | 'ALL'>('ALL');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('Addis Ababa');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('+251 911 ');
  const [newLicense, setNewLicense] = useState('');
  const [newTin, setNewTin] = useState('');
  const [newPlan, setNewPlan] = useState<SubscriptionPlan>('PROFESSIONAL');

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.licenseNumber.toLowerCase().includes(q)
      );
    });
  }, [tenants, search, statusFilter]);

  const activeCount = tenants.filter((t) => t.status === 'ACTIVE').length;
  const pendingCount = tenants.filter((t) => t.status === 'PENDING_PAYMENT' || t.status === 'PENDING_VERIFICATION').length;
  const monthlyMrr = tenants
    .filter((t) => t.status === 'ACTIVE')
    .reduce((sum, t) => sum + (PLAN_RATES[t.plan] || 0), 0);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;
    const slug = newName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    onAddTenant({
      name: newName.trim(),
      slug,
      tinNumber: newTin.trim() || '00' + Math.floor(10000000 + Math.random() * 90000000),
      licenseNumber: newLicense.trim() || `EFDA/LIC/${Math.floor(1000 + Math.random() * 9000)}/2026`,
      region: newCity,
      city: newCity,
      subCity: '',
      woreda: '01',
      phone: newPhone.trim(),
      email: newEmail.trim(),
      plan: newPlan,
      status: 'ACTIVE',
      paymentMethod: 'CBE_BIRR',
      paymentAmount: PLAN_RATES[newPlan],
      trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      useEthiopianCalendar: true,
      defaultLanguage: 'am',
      registeredAt: new Date().toISOString(),
    });
    setIsAddOpen(false);
    setNewName('');
    setNewEmail('');
    setNotice(`Provisioned ${newName.trim()}`);
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {isAm ? 'የፋርማሲ ድርጅቶች' : 'Pharmacy Tenants'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage pharmacy subscriptions, activation status, and workspace access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Pharmacy</span>
        </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Pharmacies</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">{tenants.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Active Subscriptions</p>
          <p className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">{activeCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending Activation</p>
          <p className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums">{pendingCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Monthly Recurring Revenue</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {monthlyMrr.toLocaleString()} ETB
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pharmacy name, city, or license..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-emerald-600"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="TRIAL">Trial</option>
          <option value="PENDING_PAYMENT">Pending Payment</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {/* Tenants Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-5">Pharmacy</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Staff</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredTenants.map((t) => {
                const staffCount = users.filter((u) => u.tenantId === t.id && !u.isPlatformAdmin).length;
                const isSelected = t.id === currentTenant.id;
                return (
                  <tr key={t.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-slate-900">
                        {t.name}
                        {isSelected && (
                          <span className="ml-2 text-[11px] font-semibold text-emerald-700">(Selected)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {t.city} · {t.licenseNumber}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={t.plan}
                        onChange={(e) => onUpdateTenantPlan(t.id, e.target.value as SubscriptionPlan)}
                        className="px-2 py-1 rounded border border-slate-200 text-xs font-medium bg-white"
                      >
                        <option value="STARTER">Starter</option>
                        <option value="PROFESSIONAL">Professional</option>
                        <option value="ENTERPRISE">Enterprise</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono text-slate-700 tabular-nums">
                      {staffCount}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      <span
                        className={
                          t.status === 'ACTIVE'
                            ? 'text-emerald-700'
                            : t.status === 'SUSPENDED'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }
                      >
                        {t.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectTenant(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTenantStatus(t.id, t.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE')
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                        >
                          {t.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Tenant Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Add Pharmacy Tenant</h2>
              <button type="button" onClick={() => setIsAddOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Pharmacy Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">EFDA License</label>
                  <input
                    type="text"
                    value={newLicense}
                    onChange={(e) => setNewLicense(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">TIN Number</label>
                  <input
                    type="text"
                    value={newTin}
                    onChange={(e) => setNewTin(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Plan</label>
                  <select
                    value={newPlan}
                    onChange={(e) => setNewPlan(e.target.value as SubscriptionPlan)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-emerald-600"
                  >
                    <option value="STARTER">Starter (2,500 ETB)</option>
                    <option value="PROFESSIONAL">Professional (4,900 ETB)</option>
                    <option value="ENTERPRISE">Enterprise (9,500 ETB)</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Create Pharmacy
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
