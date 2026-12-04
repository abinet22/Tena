import React, { useState, useMemo } from 'react';
import {
  UserPlus, Edit3, Power, PowerOff, X, Search, CheckCircle2
} from 'lucide-react';
import { User, Tenant, RoleCode, Location, Role, AuditLog } from '../types/pharmacy';
import { createAuditLog } from '../utils/auditLogger';
import { resolveUserRoleCode, getRoleDisplayLabel } from '../utils/rbac';

interface ShopStaffManagementViewProps {
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  roles?: Role[];
  currentTenant: Tenant;
  locations: Location[];
  currentRole: RoleCode;
  currentUser?: User | null;
  language: 'en' | 'am';
  onAddAuditLog?: (entry: AuditLog) => void;
}

const ROLE_OPTIONS: { code: RoleCode; label: string; suffix: string }[] = [
  { code: 'ADMIN', label: 'Pharmacy Admin', suffix: 'admin' },
  { code: 'INVENTORY_MANAGER', label: 'Inventory Manager', suffix: 'inv' },
  { code: 'SALES_MANAGER', label: 'Sales Manager', suffix: 'sales' },
  { code: 'CASHIER_PHARMACIST', label: 'Pharmacist / Cashier', suffix: 'cashier' },
];

export const ShopStaffManagementView: React.FC<ShopStaffManagementViewProps> = ({
  users,
  setUsers,
  roles = [],
  currentTenant,
  locations,
  currentUser,
  language,
  onAddAuditLog,
}) => {
  const isAm = language === 'am';
  const tenantLocations = locations.filter((l) => l.tenantId === currentTenant.id);
  const availableBranches = useMemo(
    () => Array.from(new Set(tenantLocations.map((l) => l.branchName || l.name).filter(Boolean))),
    [tenantLocations]
  );
  const defaultBranch = availableBranches[0] || 'Main Branch';

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleCode | 'ALL'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<User | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+251 9');
  const [password, setPassword] = useState('password123');
  const [selectedRole, setSelectedRole] = useState<RoleCode>('INVENTORY_MANAGER');
  const [selectedBranches, setSelectedBranches] = useState<string[]>([defaultBranch]);
  const [formError, setFormError] = useState<string | null>(null);

  const tenantUsers = useMemo(
    () => users.filter((u) => u.tenantId === currentTenant.id && !u.isPlatformAdmin),
    [users, currentTenant.id]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenantUsers.filter((u) => {
      const code = resolveUserRoleCode(u, roles);
      if (roleFilter !== 'ALL' && code !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.branchName || '').toLowerCase().includes(q)
      );
    });
  }, [tenantUsers, search, roleFilter, roles]);

  const openAddModal = () => {
    setEditingStaff(null);
    setFullName('');
    setEmail('');
    setPhone('+251 9');
    setPassword('password123');
    setSelectedRole('INVENTORY_MANAGER');
    setSelectedBranches([defaultBranch]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (u: User) => {
    setEditingStaff(u);
    setFullName(u.fullName);
    setEmail(u.email);
    setPhone(u.phone || '+251 9');
    setPassword('');
    setSelectedRole(resolveUserRoleCode(u, roles));
    const branches = u.assignedBranchNames?.length
      ? u.assignedBranchNames
      : u.branchName
      ? [u.branchName]
      : [defaultBranch];
    setSelectedBranches(branches);
    setFormError(null);
    setIsModalOpen(true);
  };

  const toggleBranch = (branch: string) => {
    setSelectedBranches((prev) =>
      prev.includes(branch)
        ? prev.length > 1
          ? prev.filter((b) => b !== branch)
          : prev
        : [...prev, branch]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      setFormError('Full name and email are required.');
      return;
    }

    const roleMeta = ROLE_OPTIONS.find((r) => r.code === selectedRole) || ROLE_OPTIONS[1];
    const primaryBranch = selectedBranches[0] || defaultBranch;

    if (editingStaff) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingStaff.id
            ? {
                ...u,
                fullName: fullName.trim(),
                email: email.trim(),
                phone: phone.trim(),
                roleId: `r-${currentTenant.id}-${roleMeta.suffix}`,
                branchName: primaryBranch,
                assignedBranchNames: selectedRole === 'ADMIN' ? availableBranches : selectedBranches,
                ...(password.trim() ? { password: password.trim() } : {}),
              }
            : u
        )
      );
      setNotice(`Updated ${fullName.trim()}`);
    } else {
      const exists = users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (exists) {
        setFormError('An account with this email already exists.');
        return;
      }
      const newUser: User = {
        id: `u-${Date.now()}`,
        tenantId: currentTenant.id,
        roleId: `r-${currentTenant.id}-${roleMeta.suffix}`,
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: password.trim() || 'password123',
        branchName: primaryBranch,
        assignedBranchNames: selectedRole === 'ADMIN' ? availableBranches : selectedBranches,
        isPlatformAdmin: false,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      setUsers((prev) => [...prev, newUser]);
      if (onAddAuditLog) {
        onAddAuditLog(
          createAuditLog({
            tenantId: currentTenant.id,
            userName: currentUser?.fullName || 'Pharmacy Admin',
            userRole: 'ADMIN',
            action: 'STAFF_USER_CREATED',
            entity: 'User',
            entityId: newUser.id,
            entityName: `${newUser.fullName} (${selectedRole})`,
            category: 'USER_SECURITY',
            severity: 'INFO',
            reason: `Created staff account for ${newUser.fullName} with role ${selectedRole}.`,
          })
        );
      }
      setNotice(`Added ${newUser.fullName}`);
    }

    setIsModalOpen(false);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleToggleActive = (u: User) => {
    setUsers((prev) =>
      prev.map((item) => (item.id === u.id ? { ...item, isActive: item.isActive === false } : item))
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {isAm ? 'ሰራተኞች' : 'Staff & Accounts'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage pharmacy team members, roles, and branch access.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>{isAm ? 'አዲስ ሰራተኛ ጨምር' : 'Add Staff Member'}</span>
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

      {/* Search & Role Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or branch..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as any)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 bg-white focus:outline-hidden focus:border-emerald-600"
        >
          <option value="ALL">All Roles ({tenantUsers.length})</option>
          {ROLE_OPTIONS.map((r) => (
            <option key={r.code} value={r.code}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {/* Staff Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-5">Staff Member</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Assigned Branches</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredUsers.map((u) => {
                const roleCode = resolveUserRoleCode(u, roles);
                const branches =
                  roleCode === 'ADMIN'
                    ? 'All Branches'
                    : (u.assignedBranchNames?.length ? u.assignedBranchNames : [u.branchName || defaultBranch]).join(', ');
                const isActive = u.isActive !== false;

                return (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-slate-900">{u.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {u.email}
                        {u.phone ? ` · ${u.phone}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-700">
                      {getRoleDisplayLabel(roleCode)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{branches}</td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className={`font-semibold ${isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          title="Edit staff"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          title={isActive ? 'Deactivate account' : 'Activate account'}
                        >
                          {isActive ? <PowerOff className="w-4 h-4 text-rose-600" /> : <Power className="w-4 h-4 text-emerald-700" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    No staff members match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Staff Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingStaff ? 'Edit Staff Account' : 'Add Staff Member'}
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
              {formError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value as RoleCode)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-emerald-600"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {editingStaff ? 'New Password (optional)' : 'Password'}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={editingStaff ? 'Leave blank to keep' : 'password123'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>

              {selectedRole !== 'ADMIN' && availableBranches.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Assigned Branches
                  </label>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2.5">
                    {availableBranches.map((branch) => (
                      <label key={branch} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBranches.includes(branch)}
                          onChange={() => toggleBranch(branch)}
                          className="accent-emerald-700"
                        />
                        <span>{branch}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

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
                  {editingStaff ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
