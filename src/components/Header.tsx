import React, { useState } from 'react';
import {
  Menu, Globe, ShieldCheck, Calendar, SlidersHorizontal, X
} from 'lucide-react';
import { Tenant, Location, RoleCode, User } from '../types/pharmacy';
import { formatDualDate } from '../utils/ethiopianCalendar';
import { getRoleDisplayLabel } from '../utils/rbac';

interface HeaderProps {
  tenants: Tenant[];
  currentTenant: Tenant;
  onSelectTenant: (tenant: Tenant) => void;
  onOpenSuperAdmin: () => void;
  locations: Location[];
  currentLocation: Location;
  onSelectLocation?: (loc: Location) => void;
  currentRole: RoleCode;
  onSelectRole: (role: RoleCode) => void;
  language: 'en' | 'am';
  onToggleLanguage: () => void;
  useEthiopianCalendar: boolean;
  onToggleCalendar: () => void;
  currentUser?: User | null;
  onOpenAuth?: (mode?: 'LOGIN' | 'REGISTER' | 'PAYMENT' | 'VERIFICATION') => void;
  onLogout?: () => void;
  onOpenSaasPortal?: () => void;
  onGoToLanding?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  isMobileSidebarOpen?: boolean;
  onToggleMobileSidebar?: () => void;
}

const PREVIEW_ROLES: { code: RoleCode; label: string }[] = [
  { code: 'ADMIN', label: 'Pharmacy Admin' },
  { code: 'INVENTORY_MANAGER', label: 'Inventory Manager' },
  { code: 'SALES_MANAGER', label: 'Sales Manager' },
  { code: 'CASHIER_PHARMACIST', label: 'Pharmacist / Cashier' },
];

export const Header: React.FC<HeaderProps> = ({
  tenants,
  currentTenant,
  onSelectTenant,
  currentLocation,
  currentRole,
  onSelectRole,
  language,
  onToggleLanguage,
  useEthiopianCalendar,
  onToggleCalendar,
  currentUser,
  onOpenSaasPortal,
  isSidebarCollapsed,
  onToggleSidebar,
  isMobileSidebarOpen,
  onToggleMobileSidebar,
}) => {
  const [showRoleSwitcher, setShowRoleSwitcher] = useState(false);
  const dualDateStr = formatDualDate(new Date(), language);
  const isPlatformAdmin = !!currentUser?.isPlatformAdmin;
  const roleLabel = getRoleDisplayLabel(currentRole, isPlatformAdmin);

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 select-none">
      {/* Left: Sidebar Toggle & Breadcrumb Context */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {onToggleMobileSidebar && (
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer shrink-0"
            title={isMobileSidebarOpen ? 'Close menu' : 'Open menu'}
            aria-label="Toggle navigation menu"
            aria-expanded={!!isMobileSidebarOpen}
          >
            {isMobileSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        )}

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="hidden lg:flex w-8 h-8 items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle navigation sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-2 min-w-0 text-sm">
          <span className="font-semibold text-slate-900 truncate">
            {currentTenant.name}
          </span>
          <span className="text-slate-300 hidden sm:inline">/</span>
          <span className="text-slate-500 truncate hidden sm:inline">
            {currentLocation?.name || 'Main Location'}
          </span>
        </div>

        {/* Admin-only workspace role preview popover */}
        {(isPlatformAdmin || currentRole === 'ADMIN') && (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowRoleSwitcher((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              title="Switch preview role or tenant"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Switch View</span>
            </button>

            {showRoleSwitcher && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowRoleSwitcher(false)}
                  aria-hidden="true"
                />
                <div className="fixed inset-x-4 top-16 sm:inset-x-auto sm:absolute sm:left-0 sm:top-10 z-50 sm:w-72 bg-white rounded-xl shadow-lg border border-slate-200 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">Workspace View</span>
                    <button
                      type="button"
                      onClick={() => setShowRoleSwitcher(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Close"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {isPlatformAdmin && (
                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1.5">
                        Pharmacy Tenant
                      </label>
                      <select
                        value={currentTenant.id}
                        onChange={(e) => {
                          const ten = tenants.find((t) => t.id === e.target.value);
                          if (ten) {
                            onSelectTenant(ten);
                            setShowRoleSwitcher(false);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-800 bg-white focus:outline-hidden focus:border-emerald-600"
                      >
                        {tenants.map((ten) => (
                          <option key={ten.id} value={ten.id}>
                            {ten.name} ({ten.city})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">
                      Preview Role Interface
                    </label>
                    <div className="grid grid-cols-1 gap-1.5">
                      {PREVIEW_ROLES.map((r) => (
                        <button
                          key={r.code}
                          type="button"
                          onClick={() => {
                            onSelectRole(r.code);
                            setShowRoleSwitcher(false);
                          }}
                          className={`px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer border ${
                            currentRole === r.code
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold'
                              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Right: Date, Calendar/Language toggles, User identity */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>{dualDateStr}</span>
        </span>

        <button
          type="button"
          onClick={onToggleCalendar}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
          title="Switch calendar (Ethiopian / Gregorian)"
        >
          {useEthiopianCalendar ? 'EC' : 'GC'}
        </button>

        <button
          type="button"
          onClick={onToggleLanguage}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
          title="Switch language"
        >
          <Globe className="w-3.5 h-3.5 text-slate-400" />
          <span>{language === 'en' ? 'አማርኛ' : 'EN'}</span>
        </button>

        {isPlatformAdmin && onOpenSaasPortal && (
          <button
            type="button"
            onClick={onOpenSaasPortal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tenants</span>
          </button>
        )}

        <div className="hidden md:flex items-center gap-2.5 pl-3 border-l border-slate-200">
          <div className="w-7 h-7 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center justify-center text-xs shrink-0">
            {currentUser?.fullName?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="leading-tight">
            <p className="text-xs font-semibold text-slate-900 truncate max-w-[140px]">
              {currentUser?.fullName || 'User'}
            </p>
            <p className="text-[11px] text-slate-500 truncate max-w-[140px]">
              {roleLabel}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
};
