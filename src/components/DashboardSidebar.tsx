import React, { useEffect } from 'react';
import {
  LayoutDashboard, ShoppingCart, ArrowRightLeft, Truck, Users,
  Pill, Layers, MapPin, FileText, Cpu, Code2,
  ChevronLeft, ChevronRight, BarChart3, ShieldAlert,
  Globe, LogOut, LucideIcon, X, Warehouse, PlusCircle, ScanLine, ShieldCheck
} from 'lucide-react';
import { Tenant, Location, RoleCode, User } from '../types/pharmacy';
import { TenaPharmaIcon } from './TenaPharmaLogo';
import { getRoleDisplayLabel } from '../utils/rbac';

export type NavTabId =
  | 'OVERVIEW'
  | 'REPORTS'
  | 'STAFF'
  | 'POS'
  | 'INVENTORY_TRANSFERS'
  | 'PURCHASING'
  | 'CUSTOMERS'
  | 'PRODUCTS'
  | 'MASTERS'
  | 'LOCATIONS'
  | 'ROLES'
  | 'AUDIT_LOGS'
  | 'SAAS_ADMIN'
  | 'TESTS'
  | 'ARCHITECTURE';

interface SidebarItem {
  id: string;
  tabId?: NavTabId;
  action?: () => void;
  label: string;
  icon: LucideIcon;
  count?: number | string;
}

interface DashboardSidebarProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  onQuickStoreAction?: (mode: 'MANUAL' | 'OCR') => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  currentUser: User | null;
  currentRole: RoleCode;
  currentTenant: Tenant;
  locations: Location[];
  currentLocation: Location;
  onSelectLocation: (loc: Location) => void;
  onGoToLanding: () => void;
  onLogout: () => void;
  language: 'en' | 'am';
  badges: {
    transfersCount: number;
    grnsCount: number;
    customersCount: number;
    productsCount: number;
    auditLogsCount: number;
    tenantsCount: number;
    staffCount: number;
    testsSummary?: { passed: number; total: number; failed: number };
  };
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  activeTab,
  onSelectTab,
  onQuickStoreAction,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
  currentUser,
  currentRole,
  currentTenant,
  locations,
  currentLocation,
  onSelectLocation,
  onGoToLanding,
  onLogout,
  language,
  badges,
}) => {
  const isAm = language === 'am';
  const isPlatformAdmin = !!currentUser?.isPlatformAdmin;

  useEffect(() => {
    if (!isMobileOpen || !onCloseMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const getNavSections = (): { section: string; items: SidebarItem[] }[] => {
    // 1. Platform Admin
    if (isPlatformAdmin) {
      return [
        {
          section: isAm ? 'ፕላትፎርም' : 'Platform',
          items: [
            { id: 'SAAS_ADMIN', tabId: 'SAAS_ADMIN', label: isAm ? 'ፋርማሲዎች' : 'Pharmacies', icon: ShieldAlert, count: badges.tenantsCount },
            { id: 'OVERVIEW', tabId: 'OVERVIEW', label: isAm ? 'ዳሽቦርድ' : 'Dashboard', icon: LayoutDashboard },
            { id: 'REPORTS', tabId: 'REPORTS', label: isAm ? 'ሪፖርቶች' : 'Reports', icon: BarChart3 },
            { id: 'AUDIT_LOGS', tabId: 'AUDIT_LOGS', label: isAm ? 'ኦዲት ሎግ' : 'Audit Log', icon: FileText },
          ],
        },
        {
          section: isAm ? 'ሲስተም' : 'System',
          items: [
            { id: 'TESTS', tabId: 'TESTS', label: isAm ? 'የስቶክ ሙከራ' : 'Stock Tests', icon: Cpu },
            { id: 'ARCHITECTURE', tabId: 'ARCHITECTURE', label: isAm ? 'አርክቴክቸር' : 'Architecture', icon: Code2 },
          ],
        },
      ];
    }

    // 2. Pharmacy Owner / Admin
    if (currentRole === 'ADMIN') {
      return [
        {
          section: isAm ? 'ዋና' : 'Operations',
          items: [
            { id: 'OVERVIEW', tabId: 'OVERVIEW', label: isAm ? 'ዳሽቦርድ' : 'Dashboard', icon: LayoutDashboard },
            { id: 'POS', tabId: 'POS', label: isAm ? 'ሽያጭ (POS)' : 'Dispensing POS', icon: ShoppingCart },
            { id: 'CUSTOMERS', tabId: 'CUSTOMERS', label: isAm ? 'ደንበኞች' : 'Customers', icon: Users, count: badges.customersCount },
          ],
        },
        {
          section: isAm ? 'መጋዘንና ግዢ' : 'Inventory & Supply',
          items: [
            { id: 'INVENTORY_TRANSFERS', tabId: 'INVENTORY_TRANSFERS', label: isAm ? 'ስቶክ እና መጋዘን' : 'Store & Stock', icon: Warehouse },
            ...(onQuickStoreAction
              ? [
                  {
                    id: 'QUICK_ADD_STORE',
                    action: () => onQuickStoreAction('MANUAL'),
                    label: isAm ? 'ወደ ስቶክ ጨምር' : 'Add to Store',
                    icon: PlusCircle,
                  },
                  {
                    id: 'QUICK_OCR_STORE',
                    action: () => onQuickStoreAction('OCR'),
                    label: isAm ? 'ደረሰኝ ስካን (OCR)' : 'Scan Receipt (OCR)',
                    icon: ScanLine,
                  },
                ]
              : []),
            { id: 'PURCHASING', tabId: 'PURCHASING', label: isAm ? 'ግዢና GRN' : 'Purchasing', icon: Truck, count: badges.grnsCount },
            { id: 'PRODUCTS', tabId: 'PRODUCTS', label: isAm ? 'የመድኃኒት ዝርዝር' : 'Catalog', icon: Pill, count: badges.productsCount },
            { id: 'MASTERS', tabId: 'MASTERS', label: isAm ? 'ምድቦችና ጄኔሪኮች' : 'Master Data', icon: Layers },
          ],
        },
        {
          section: isAm ? 'አስተዳደር' : 'Administration',
          items: [
            { id: 'REPORTS', tabId: 'REPORTS', label: isAm ? 'ሪፖርቶች' : 'Reports', icon: BarChart3 },
            { id: 'STAFF', tabId: 'STAFF', label: isAm ? 'ሰራተኞች' : 'Staff', icon: Users, count: badges.staffCount },
            { id: 'ROLES', tabId: 'ROLES', label: isAm ? 'ፈቃዶች' : 'Permissions', icon: ShieldCheck },
            { id: 'LOCATIONS', tabId: 'LOCATIONS', label: isAm ? 'ቅርንጫፎች' : 'Branches', icon: MapPin },
            { id: 'AUDIT_LOGS', tabId: 'AUDIT_LOGS', label: isAm ? 'ኦዲት ሎግ' : 'Audit Log', icon: FileText },
          ],
        },
      ];
    }

    // 3. Inventory Manager
    if (currentRole === 'INVENTORY_MANAGER') {
      return [
        {
          section: isAm ? 'መጋዘን' : 'Store Operations',
          items: [
            { id: 'OVERVIEW', tabId: 'OVERVIEW', label: isAm ? 'ዳሽቦርድ' : 'Dashboard', icon: LayoutDashboard },
            { id: 'INVENTORY_TRANSFERS', tabId: 'INVENTORY_TRANSFERS', label: isAm ? 'ስቶክ እና መጋዘን' : 'Store & Stock', icon: Warehouse },
            ...(onQuickStoreAction
              ? [
                  {
                    id: 'QUICK_ADD_STORE',
                    action: () => onQuickStoreAction('MANUAL'),
                    label: isAm ? 'ወደ ስቶክ ጨምር' : 'Add to Store',
                    icon: PlusCircle,
                  },
                  {
                    id: 'QUICK_OCR_STORE',
                    action: () => onQuickStoreAction('OCR'),
                    label: isAm ? 'ደረሰኝ ስካን (OCR)' : 'Scan Receipt (OCR)',
                    icon: ScanLine,
                  },
                ]
              : []),
            { id: 'PURCHASING', tabId: 'PURCHASING', label: isAm ? 'ግዢና GRN' : 'Purchasing', icon: Truck, count: badges.grnsCount },
          ],
        },
        {
          section: isAm ? 'ካታሎግና ሪፖርት' : 'Catalog & Oversight',
          items: [
            { id: 'PRODUCTS', tabId: 'PRODUCTS', label: isAm ? 'የመድኃኒት ዝርዝር' : 'Catalog', icon: Pill, count: badges.productsCount },
            { id: 'MASTERS', tabId: 'MASTERS', label: isAm ? 'ምድቦችና ጄኔሪኮች' : 'Master Data', icon: Layers },
            { id: 'LOCATIONS', tabId: 'LOCATIONS', label: isAm ? 'ቅርንጫፎች' : 'Branches', icon: MapPin },
            { id: 'REPORTS', tabId: 'REPORTS', label: isAm ? 'ሪፖርቶች' : 'Stock Reports', icon: BarChart3 },
            { id: 'AUDIT_LOGS', tabId: 'AUDIT_LOGS', label: isAm ? 'ኦዲት ሎግ' : 'Audit Log', icon: FileText },
          ],
        },
      ];
    }

    // 4. Sales Manager
    if (currentRole === 'SALES_MANAGER') {
      return [
        {
          section: isAm ? 'ሽያጭ' : 'Sales Workspace',
          items: [
            { id: 'OVERVIEW', tabId: 'OVERVIEW', label: isAm ? 'ዳሽቦርድ' : 'Dashboard', icon: LayoutDashboard },
            { id: 'POS', tabId: 'POS', label: isAm ? 'ሽያጭ (POS)' : 'Dispensing POS', icon: ShoppingCart },
            { id: 'REPORTS', tabId: 'REPORTS', label: isAm ? 'የሽያጭ ሪፖርት' : 'Sales Reports', icon: BarChart3 },
            { id: 'CUSTOMERS', tabId: 'CUSTOMERS', label: isAm ? 'ደንበኞች' : 'Customers', icon: Users, count: badges.customersCount },
            { id: 'PRODUCTS', tabId: 'PRODUCTS', label: isAm ? 'የመድኃኒት ዝርዝር' : 'Catalog', icon: Pill },
            { id: 'INVENTORY_TRANSFERS', tabId: 'INVENTORY_TRANSFERS', label: isAm ? 'ስቶክ ጥያቄ' : 'Stock Requests', icon: ArrowRightLeft },
          ],
        },
      ];
    }

    // 5. Pharmacist / Cashier
    return [
      {
        section: isAm ? 'መሸጫ' : 'Dispensary Counter',
        items: [
          { id: 'OVERVIEW', tabId: 'OVERVIEW', label: isAm ? 'ዳሽቦርድ' : 'Dashboard', icon: LayoutDashboard },
          { id: 'POS', tabId: 'POS', label: isAm ? 'ሽያጭ (POS)' : 'Dispensing POS', icon: ShoppingCart },
          { id: 'CUSTOMERS', tabId: 'CUSTOMERS', label: isAm ? 'ደንበኞች' : 'Customers', icon: Users },
          { id: 'INVENTORY_TRANSFERS', tabId: 'INVENTORY_TRANSFERS', label: isAm ? 'ስቶክ ጥያቄ' : 'Stock Requests', icon: ArrowRightLeft },
        ],
      },
    ];
  };

  const navSections = getNavSections();
  const roleLabel = getRoleDisplayLabel(currentRole, isPlatformAdmin);

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 max-w-[82vw] lg:static lg:translate-x-0 lg:z-30 bg-white text-slate-700 border-r border-slate-200 flex flex-col shrink-0 transition-all duration-200 select-none ${
          isMobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'
        } ${isCollapsed ? 'lg:w-[70px]' : 'lg:w-60'}`}
        aria-label="Primary Navigation"
      >
        {/* Top Brand Row */}
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <TenaPharmaIcon className="w-7 h-7 shrink-0" />
            <div className={`min-w-0 leading-tight ${isCollapsed ? 'lg:hidden' : ''}`}>
              <span className="font-display font-bold text-slate-900 text-sm block truncate">
                TenaPharm
              </span>
              <span className="text-[11px] text-slate-500 block truncate">
                {currentTenant.licenseNumber || 'Pharmacy Suite'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar width"
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Active Location Switcher */}
        <div className={`px-3 py-3 border-b border-slate-100 ${isCollapsed ? 'lg:hidden' : ''}`}>
          <label
            htmlFor="sidebar-location-select"
            className="text-[11px] font-medium text-slate-500 block mb-1.5"
          >
            {isAm ? 'መጋዘን / መሸጫ' : 'Active Location'}
          </label>
          <select
            id="sidebar-location-select"
            value={currentLocation.id}
            onChange={(e) => {
              const sel = locations.find((l) => l.id === e.target.value);
              if (sel) {
                onSelectLocation(sel);
                onCloseMobile?.();
              }
            }}
            className="w-full bg-slate-50 hover:bg-slate-100/80 text-xs font-medium text-slate-800 border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-hidden focus:border-emerald-600 truncate cursor-pointer"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.branchName ? `${loc.branchName} · ` : ''}
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5">
          {navSections.map((section, idx) => (
            <div key={idx} className="space-y-0.5">
              <p
                className={`px-2.5 pb-1 text-[11px] font-medium text-slate-400 ${
                  isCollapsed ? 'lg:hidden' : ''
                }`}
              >
                {section.section}
              </p>

              {section.items.map((item) => {
                const Icon = item.icon;
                const resolvedTabId = item.tabId || (item.id as NavTabId);
                const isActive = !item.action && activeTab === resolvedTabId;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.action) {
                        item.action();
                      } else {
                        onSelectTab(resolvedTabId);
                      }
                      onCloseMobile?.();
                    }}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors relative group text-left cursor-pointer ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-emerald-700' : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    />
                    <span className={`truncate flex-1 ${isCollapsed ? 'lg:hidden' : ''}`}>
                      {item.label}
                    </span>
                    {item.count !== undefined && (
                      <span
                        className={`text-[11px] tabular-nums shrink-0 ${
                          isCollapsed ? 'lg:hidden' : ''
                        } ${isActive ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}
                      >
                        {item.count}
                      </span>
                    )}

                    {isCollapsed && (
                      <div className="hidden lg:block absolute left-full ml-2 px-2.5 py-1 bg-slate-900 text-white text-xs font-medium rounded-md shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                        {item.label}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer: User & Sign Out */}
        <div className="p-3 border-t border-slate-200 space-y-2 shrink-0 bg-slate-50/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-semibold text-xs shrink-0">
              {currentUser?.fullName?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className={`min-w-0 leading-tight flex-1 ${isCollapsed ? 'lg:hidden' : ''}`}>
              <p className="text-xs font-semibold text-slate-900 truncate">
                {currentUser?.fullName || 'User'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{roleLabel}</p>
            </div>
          </div>

          <div
            className={`flex items-center gap-1 pt-2 border-t border-slate-200/80 ${
              isCollapsed ? 'lg:justify-center justify-between' : 'justify-between'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onCloseMobile?.();
                onGoToLanding();
              }}
              className="px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              title="Home"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span className={isCollapsed ? 'lg:hidden' : ''}>
                {isAm ? 'መነሻ' : 'Home'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMobile?.();
                onLogout();
              }}
              className="px-2 py-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className={isCollapsed ? 'lg:hidden' : ''}>
                {isAm ? 'ውጣ' : 'Sign Out'}
              </span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
