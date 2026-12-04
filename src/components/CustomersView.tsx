import React, { useState } from 'react';
import { Plus, Search, X, CheckCircle2 } from 'lucide-react';
import { Customer, RoleCode } from '../types/pharmacy';

interface CustomersViewProps {
  customers: Customer[];
  setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
  currentTenantId: string;
  currentRole: RoleCode;
  language: 'en' | 'am';
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  setCustomers,
  currentTenantId,
  currentRole,
  language,
}) => {
  const isAm = language === 'am';
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+251 ');
  const [email, setEmail] = useState('');
  const [creditLimit, setCreditLimit] = useState(5000);
  const [paymentAmount, setPaymentAmount] = useState(0);

  const canManageCredit = currentRole === 'ADMIN' || currentRole === 'SALES_MANAGER';
  const tenantCustomers = customers.filter((c) => c.tenantId === currentTenantId);

  const filteredCustomers = tenantCustomers.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return c.fullName.toLowerCase().includes(q) || c.phone.includes(q);
  });

  const totalDebt = tenantCustomers.reduce((sum, c) => sum + c.currentDebt, 0);
  const totalLimit = tenantCustomers.reduce((sum, c) => sum + c.creditLimit, 0);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) return;
    setCustomers((prev) => [
      ...prev,
      {
        id: `cust-${Date.now()}`,
        tenantId: currentTenantId,
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        creditLimit: Number(creditLimit) || 0,
        currentDebt: 0,
        isActive: true,
      },
    ]);
    setShowAddModal(false);
    setFullName('');
    setPhone('+251 ');
    setEmail('');
    setNotice('Customer account added.');
    setTimeout(() => setNotice(null), 3500);
  };

  const handleSettlePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || paymentAmount <= 0) return;
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === selectedCustomer.id
          ? { ...c, currentDebt: Math.max(0, c.currentDebt - paymentAmount) }
          : c
      )
    );
    setNotice(`Recorded ${paymentAmount.toLocaleString()} ETB payment for ${selectedCustomer.fullName}.`);
    setSelectedCustomer(null);
    setPaymentAmount(0);
    setTimeout(() => setNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {isAm ? 'ደንበኞችና ብድር' : 'Customers & Credit'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track registered patients, corporate credit accounts, and repayments.
          </p>
        </div>

        {canManageCredit && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        )}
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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Registered Accounts</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {tenantCustomers.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Outstanding Balance</p>
          <p className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {totalDebt.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Credit Limit</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalLimit.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by customer name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-5">Customer</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4 text-right">Credit Limit</th>
                <th className="py-3 px-4 text-right">Current Debt</th>
                <th className="py-3 px-4 text-right">Available</th>
                {canManageCredit && <th className="py-3 px-5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredCustomers.map((c) => {
                const available = Math.max(0, c.creditLimit - c.currentDebt);
                return (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5 font-medium text-slate-900">{c.fullName}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <span className="block">{c.phone}</span>
                      {c.email && <span className="text-slate-400">{c.email}</span>}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {c.creditLimit.toLocaleString()} ETB
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                      <span className={c.currentDebt > 0 ? 'text-amber-700' : 'text-slate-500'}>
                        {c.currentDebt.toLocaleString()} ETB
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-emerald-700 tabular-nums">
                      {available.toLocaleString()} ETB
                    </td>
                    {canManageCredit && (
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          disabled={c.currentDebt <= 0}
                          onClick={() => {
                            setSelectedCustomer(c);
                            setPaymentAmount(c.currentDebt);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                        >
                          Record Payment
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={canManageCredit ? 6 : 5} className="py-10 text-center text-sm text-slate-500">
                    No customers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Add Customer</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCustomer} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name or Organization</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Credit Limit (ETB)</label>
                  <input
                    type="number"
                    min={0}
                    value={creditLimit}
                    onChange={(e) => setCreditLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Record Repayment</h2>
              <button type="button" onClick={() => setSelectedCustomer(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSettlePayment} className="p-6 space-y-4">
              <p className="text-sm text-slate-600">
                <strong className="text-slate-900">{selectedCustomer.fullName}</strong> owes{' '}
                <span className="font-mono font-semibold text-amber-700">
                  {selectedCustomer.currentDebt.toLocaleString()} ETB
                </span>
                .
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Amount Paid (ETB)</label>
                <input
                  type="number"
                  min={1}
                  max={selectedCustomer.currentDebt}
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono focus:outline-hidden focus:border-emerald-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
