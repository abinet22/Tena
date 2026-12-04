import React, { useState, useEffect } from 'react';
import { setAuthToken, getAuthToken, clearAuthToken } from './utils/authSession';
import {
  Tenant, Role, User, Location, Category, Generic,
  Manufacturer, Supplier, Unit, Product, Batch,
  StockBalance, RoleCode, SubscriptionStatus, SubscriptionPlan,
  PurchaseOrder, GRN, TransferOrder, SalesInvoice, Customer, AuditLog,
  SupplierInvoice, StockMovement
} from './types/pharmacy';
import {
  initialTenants, initialRoles, initialUsers, initialLocations,
  initialCategories, initialGenerics, initialManufacturers,
  initialSuppliers, initialUnits, initialProducts, initialBatches,
  initialStockBalances, initialPurchaseOrders, initialGRNs,
  initialTransfers, initialSalesInvoices, initialCustomers, initialAuditLogs,
  initialSupplierInvoices, initialStockMovements
} from './data/initialData';
import { mergeEfdaCatalogDefaults, mergeDefaultUnits } from './data/efdaCatalog';
import { syncCreateProduct, syncUpdateProduct } from './utils/masterDataApi';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { ProductsRegisterView } from './components/ProductsRegisterView';
import { PurchasingView } from './components/PurchasingView';
import { InventoryTransfersView } from './components/InventoryTransfersView';
import { POSView } from './components/POSView';
import { CustomersView } from './components/CustomersView';
import { MasterDataView } from './components/MasterDataView';
import { LocationsView } from './components/LocationsView';
import { RolesPermissionsView } from './components/RolesPermissionsView';
import { StockEngineTestsView } from './components/StockEngineTestsView';
import { AuditLogView } from './components/AuditLogView';
import { SaasAdminView } from './components/SaasAdminView';
import { ShopReportsView } from './components/ShopReportsView';
import { ShopStaffManagementView } from './components/ShopStaffManagementView';
import { DashboardSidebar, NavTabId } from './components/DashboardSidebar';
import { AuthView, AuthMode } from './components/AuthView';
import { LandingPageView } from './components/LandingPageView';
import { SaasAdminLoginView } from './components/SaasAdminLoginView';
import { ArchitectureViewer } from './components/ArchitectureViewer';
import { SuperAdminModal } from './components/SuperAdminModal';
import { ProductModal } from './components/ProductModal';
import { AccessDeniedView } from './components/AccessDeniedView';
import { translations } from './utils/translations';
import { createAuditLog } from './utils/auditLogger';
import { runStockEngineTests } from './utils/stockEngine';
import {
  resolveUserRoleCode,
  canAccessTab,
  getRoleDefaultTab,
  getRequiredRoleLabelForTab,
  getAccessibleLocationsForUser,
  resolveInitialLocationForUser,
} from './utils/rbac';

export default function App() {
  // SaaS Public Portal View vs. Authenticated Pharmacy Operational Workspace vs. Dedicated SaaS Admin Portal
  const [currentView, setCurrentView] = useState<'LANDING' | 'APP' | 'SAAS_ADMIN_LOGIN'>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const hash = window.location.hash;
      const search = new URLSearchParams(window.location.search);
      if (
        path === '/saas-admin' ||
        path.startsWith('/saas-admin') ||
        path === '/admin' ||
        hash === '#saas-admin' ||
        search.get('portal') === 'saas-admin' ||
        search.get('admin') === 'true'
      ) {
        return 'SAAS_ADMIN_LOGIN';
      }
      const savedUser = localStorage.getItem('tenapharm_current_user');
      if (savedUser) {
        try {
          const parsed = JSON.parse(savedUser);
          if (parsed && parsed.id) return 'APP';
        } catch {
          // invalid saved session -> stay on LANDING
        }
      }
    }
    return 'LANDING';
  });

  // Listen to browser URL navigation (history popstate / hashchange)
  useEffect(() => {
    const handleUrlChange = () => {
      const path = window.location.pathname;
      const hash = window.location.hash;
      const search = new URLSearchParams(window.location.search);
      if (
        path === '/saas-admin' ||
        path.startsWith('/saas-admin') ||
        path === '/admin' ||
        hash === '#saas-admin' ||
        search.get('portal') === 'saas-admin' ||
        search.get('admin') === 'true'
      ) {
        setCurrentView('SAAS_ADMIN_LOGIN');
      } else if (path === '/' && !hash && !search.get('portal')) {
        // Return to landing if user navigated to root and is not in APP
      }
    };
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
    };
  }, []);

  // State management with initial Ethiopian pharmaceutical seed data
  const [tenants, setTenants] = useState<Tenant[]>(() => {
    const saved = localStorage.getItem('tenapharm_tenants');
    return saved ? JSON.parse(saved) : initialTenants;
  });

  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('tenapharm_users');
    return saved ? JSON.parse(saved) : initialUsers;
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('tenapharm_current_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id) return parsed;
      } catch {
        localStorage.removeItem('tenapharm_current_user');
      }
    }
    return null;
  });

  const [roles, setRoles] = useState<Role[]>(() => {
    const saved = localStorage.getItem('tenapharm_roles');
    return saved ? JSON.parse(saved) : initialRoles;
  });

  const [currentTenant, setCurrentTenant] = useState<Tenant>(() => {
    if (currentUser && !currentUser.isPlatformAdmin) {
      const matched = tenants.find((t) => t.id === currentUser.tenantId);
      if (matched) return matched;
    }
    return tenants[0] || initialTenants[0];
  });

  const [locations, setLocations] = useState<Location[]>(() => {
    const saved = localStorage.getItem('tenapharm_locations');
    if (!saved) return initialLocations;
    try {
      const parsed: Location[] = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.length === 0) return initialLocations;
      const existingIds = new Set(parsed.map((l) => l.id));
      const missingSeeded = initialLocations.filter((l) => !existingIds.has(l.id));
      return missingSeeded.length > 0 ? [...parsed, ...missingSeeded] : parsed;
    } catch {
      return initialLocations;
    }
  });

  const [currentRole, setCurrentRole] = useState<RoleCode>(() =>
    resolveUserRoleCode(currentUser, roles)
  );

  const [currentLocation, setCurrentLocation] = useState<Location>(() => {
    const initialRoleCode = resolveUserRoleCode(currentUser, roles);
    const initialTenantId =
      currentUser && !currentUser.isPlatformAdmin
        ? currentUser.tenantId
        : (tenants[0] || initialTenants[0]).id;
    return (
      resolveInitialLocationForUser(locations, initialTenantId, currentUser, initialRoleCode) ||
      locations.find((l) => l.isDefault) ||
      locations[0] ||
      initialLocations[0]
    );
  });

  const [language, setLanguage] = useState<'en' | 'am'>('en');
  const [useEthiopianCalendar, setUseEthiopianCalendar] = useState<boolean>(true);

  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem('tenapharm_categories');
    const base = saved ? JSON.parse(saved) : initialCategories;
    return mergeEfdaCatalogDefaults(base, [], []).categories;
  });

  const [generics, setGenerics] = useState<Generic[]>(() => {
    const saved = localStorage.getItem('tenapharm_generics');
    const base = saved ? JSON.parse(saved) : initialGenerics;
    return mergeEfdaCatalogDefaults([], base, []).generics;
  });

  const [manufacturers, setManufacturers] = useState<Manufacturer[]>(() => {
    const saved = localStorage.getItem('tenapharm_manufacturers');
    return saved ? JSON.parse(saved) : initialManufacturers;
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const saved = localStorage.getItem('tenapharm_suppliers');
    return saved ? JSON.parse(saved) : initialSuppliers;
  });

  const [units, setUnits] = useState<Unit[]>(() => {
    const saved = localStorage.getItem('tenapharm_units');
    const base = saved ? JSON.parse(saved) : initialUnits;
    return mergeDefaultUnits(base);
  });

  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('tenapharm_products');
    const base = saved ? JSON.parse(saved) : initialProducts;
    return mergeEfdaCatalogDefaults([], [], base).products;
  });

  const [batches, setBatches] = useState<Batch[]>(() => {
    const saved = localStorage.getItem('tenapharm_batches');
    return saved ? JSON.parse(saved) : initialBatches;
  });

  const [stockBalances, setStockBalances] = useState<StockBalance[]>(() => {
    const saved = localStorage.getItem('tenapharm_stock_balances');
    return saved ? JSON.parse(saved) : initialStockBalances;
  });

  // Phase 2 Datasets
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() => {
    const saved = localStorage.getItem('tenapharm_pos');
    return saved ? JSON.parse(saved) : initialPurchaseOrders;
  });

  const [grns, setGrns] = useState<GRN[]>(() => {
    const saved = localStorage.getItem('tenapharm_grns');
    return saved ? JSON.parse(saved) : initialGRNs;
  });

  const [transfers, setTransfers] = useState<TransferOrder[]>(() => {
    const saved = localStorage.getItem('tenapharm_transfers');
    return saved ? JSON.parse(saved) : initialTransfers;
  });

  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>(() => {
    const saved = localStorage.getItem('tenapharm_sales');
    return saved ? JSON.parse(saved) : initialSalesInvoices;
  });

  const [customers, setCustomers] = useState<Customer[]>(() => {
    const saved = localStorage.getItem('tenapharm_customers');
    return saved ? JSON.parse(saved) : initialCustomers;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem('tenapharm_audit_logs');
    return saved ? JSON.parse(saved) : initialAuditLogs;
  });

  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvoice[]>(() => {
    const saved = localStorage.getItem('tenapharm_supplier_invoices');
    return saved ? JSON.parse(saved) : initialSupplierInvoices;
  });

  const [stockMovements, setStockMovements] = useState<StockMovement[]>(() => {
    const saved = localStorage.getItem('tenapharm_stock_movements');
    return saved ? JSON.parse(saved) : initialStockMovements;
  });

  // UI Navigation & Modals
  const [activeTab, setActiveTab] = useState<NavTabId>(() =>
    getRoleDefaultTab(resolveUserRoleCode(currentUser, roles), !!currentUser?.isPlatformAdmin)
  );
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSuperAdminOpen, setIsSuperAdminOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>('LOGIN');
  const [selectedRegisterPlan, setSelectedRegisterPlan] = useState<SubscriptionPlan | undefined>(undefined);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [storeIntakeRequest, setStoreIntakeRequest] = useState<{ mode: 'MANUAL' | 'OCR'; nonce: number } | null>(null);

  // Enforce authenticated session when entering APP view and keep in-memory API token synced after page reload
  useEffect(() => {
    if (!currentUser && currentView === 'APP') {
      setCurrentView('LANDING');
      return;
    }
    if (currentUser && !getAuthToken()) {
      const endpoint = currentUser.isPlatformAdmin ? '/api/auth/saas-login' : '/api/auth/login';
      const pwd = currentUser.password || (currentUser.isPlatformAdmin ? 'superadmin123' : 'password123');
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: currentUser.email, password: pwd }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.token) setAuthToken(data.token);
        })
        .catch(() => {
          // ignore offline fallback
        });
    }
  }, [currentUser, currentView]);

  // Branch & tenant scoped locations available to the logged-in user
  const accessibleLocations = React.useMemo(
    () => getAccessibleLocationsForUser(locations, currentTenant.id, currentUser, currentRole),
    [locations, currentTenant.id, currentUser, currentRole]
  );

  useEffect(() => {
    const hasTenantLocations = locations.some((l) => l.tenantId === currentTenant.id);
    if (!hasTenantLocations) {
      const branchLabel = currentTenant.subCity ? `${currentTenant.subCity} Branch` : 'Main Branch';
      const stamp = Date.now();
      const autoStore: Location = {
        id: `loc-${currentTenant.id}-store-${stamp}`,
        tenantId: currentTenant.id,
        name: `${currentTenant.name} Central Store`,
        code: 'STORE-01',
        branchName: branchLabel,
        type: 'STORE',
        isDefault: false,
        address: `${currentTenant.city}${currentTenant.subCity ? `, ${currentTenant.subCity}` : ''}`,
        isActive: true,
      };
      const autoDisp: Location = {
        id: `loc-${currentTenant.id}-disp-${stamp}`,
        tenantId: currentTenant.id,
        name: `${currentTenant.name} Dispensary`,
        code: 'DISP-01',
        branchName: branchLabel,
        type: 'DISPENSARY',
        isDefault: true,
        address: `${currentTenant.city}${currentTenant.subCity ? `, ${currentTenant.subCity}` : ''}`,
        isActive: true,
      };
      setLocations((prev) => [...prev, autoStore, autoDisp]);
      setCurrentLocation(currentRole === 'INVENTORY_MANAGER' ? autoStore : autoDisp);
      return;
    }

    if (accessibleLocations.length > 0 && !accessibleLocations.some((l) => l.id === currentLocation?.id)) {
      const nextLoc = resolveInitialLocationForUser(locations, currentTenant.id, currentUser, currentRole);
      if (nextLoc) setCurrentLocation(nextLoc);
    }
  }, [accessibleLocations, currentLocation?.id, locations, currentTenant, currentUser, currentRole]);

  useEffect(() => {
    if (!canAccessTab(activeTab, currentRole, !!currentUser?.isPlatformAdmin)) {
      setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin));
    }
  }, [activeTab, currentRole, currentUser?.isPlatformAdmin]);

  // Live computed test runner summary for sidebar badges and test banner
  const [testsSummary, setTestsSummary] = useState<{ passed: number; total: number; failed: number } | undefined>(undefined);

  useEffect(() => {
    const results = runStockEngineTests(products, batches, stockBalances, categories);
    const passed = results.filter((t) => t.passed).length;
    const total = results.length;
    const failed = total - passed;
    setTestsSummary({ passed, total, failed });
  }, [products, batches, stockBalances, categories]);

  // Tenant switch helper: sets tenant, switches active branch/dispensary to that tenant
  const handleSelectTenant = (ten: Tenant) => {
    setCurrentTenant(ten);
    const nextLoc = resolveInitialLocationForUser(locations, ten.id, currentUser, currentRole);
    if (nextLoc) {
      setCurrentLocation(nextLoc);
    }
  };

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('tenapharm_tenants', JSON.stringify(tenants));
    localStorage.setItem('tenapharm_users', JSON.stringify(users));
    if (currentUser) {
      localStorage.setItem('tenapharm_current_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('tenapharm_current_user');
    }
    localStorage.setItem('tenapharm_roles', JSON.stringify(roles));
    localStorage.setItem('tenapharm_locations', JSON.stringify(locations));
    localStorage.setItem('tenapharm_categories', JSON.stringify(categories));
    localStorage.setItem('tenapharm_generics', JSON.stringify(generics));
    localStorage.setItem('tenapharm_manufacturers', JSON.stringify(manufacturers));
    localStorage.setItem('tenapharm_suppliers', JSON.stringify(suppliers));
    localStorage.setItem('tenapharm_units', JSON.stringify(units));
    localStorage.setItem('tenapharm_products', JSON.stringify(products));
    localStorage.setItem('tenapharm_batches', JSON.stringify(batches));
    localStorage.setItem('tenapharm_stock_balances', JSON.stringify(stockBalances));
    localStorage.setItem('tenapharm_pos', JSON.stringify(purchaseOrders));
    localStorage.setItem('tenapharm_grns', JSON.stringify(grns));
    localStorage.setItem('tenapharm_transfers', JSON.stringify(transfers));
    localStorage.setItem('tenapharm_sales', JSON.stringify(salesInvoices));
    localStorage.setItem('tenapharm_customers', JSON.stringify(customers));
    localStorage.setItem('tenapharm_audit_logs', JSON.stringify(auditLogs));
    localStorage.setItem('tenapharm_supplier_invoices', JSON.stringify(supplierInvoices));
    localStorage.setItem('tenapharm_stock_movements', JSON.stringify(stockMovements));
  }, [
    tenants, users, currentUser, roles, locations, categories, generics, manufacturers,
    suppliers, units, products, batches, stockBalances,
    purchaseOrders, grns, transfers, salesInvoices, customers, auditLogs,
    supplierInvoices, stockMovements
  ]);

  const handleAddAuditLog = (entry: AuditLog) => {
    setAuditLogs((prev) => [entry, ...prev]);
  };

  // Handlers for Tenant Management (Super Admin & SaaS Platform)
  const handleUpdateTenantStatus = (tenantId: string, status: SubscriptionStatus, paymentRef?: string) => {
    setTenants((prev) =>
      prev.map((t) => (t.id === tenantId ? { ...t, status, paymentReference: paymentRef || t.paymentReference } : t))
    );
    if (currentTenant.id === tenantId) {
      setCurrentTenant((prev) => ({ ...prev, status, paymentReference: paymentRef || prev.paymentReference }));
    }
    handleAddAuditLog(
      createAuditLog({
        tenantId,
        userName: currentUser?.fullName || 'Super Administrator',
        userRole: 'ADMIN',
        action: 'TENANT_SUBSCRIPTION_UPDATE',
        entity: 'Tenant',
        entityId: tenantId,
        entityName: `Tenant Subscription -> ${status}`,
        category: 'TENANT_ADMIN',
        severity: 'WARNING',
        efdaComplianceCode: 'EFDA-PLATFORM-AUTH',
        reason: `Platform admin updated tenant subscription status to ${status}. Payment ref: ${paymentRef || 'N/A'}.`,
        newValues: { status, paymentRef },
      })
    );
  };

  const handleUpdateTenantPlan = (tenantId: string, plan: SubscriptionPlan) => {
    setTenants((prev) => prev.map((t) => (t.id === tenantId ? { ...t, plan } : t)));
    if (currentTenant.id === tenantId) {
      setCurrentTenant((prev) => ({ ...prev, plan }));
    }
    handleAddAuditLog(
      createAuditLog({
        tenantId,
        userName: currentUser?.fullName || 'SaaS Super Admin',
        userRole: 'ADMIN',
        action: 'TENANT_SUBSCRIPTION_UPDATE',
        entity: 'Tenant',
        entityId: tenantId,
        entityName: `Subscription Tier Updated -> ${plan}`,
        category: 'TENANT_ADMIN',
        severity: 'INFO',
        efdaComplianceCode: 'EFDA-PLAN-TIER',
        reason: `SaaS Administrator modified tenant subscription plan to ${plan}.`,
        newValues: { plan },
      })
    );
  };

  const handleAddTenant = (newTenantData: Omit<Tenant, 'id'>) => {
    const newTenantId = `t-${Date.now()}`;
    const newTenant: Tenant = {
      ...newTenantData,
      id: newTenantId,
    };

    // Create 2 default isolated locations for this pharmacy
    const storeLoc: Location = {
      id: `loc-${Date.now()}-store`,
      tenantId: newTenantId,
      name: `${newTenant.name} Store`,
      code: 'STORE-01',
      type: 'STORE',
      isDefault: false,
      address: `${newTenant.city}, ${newTenant.subCity || 'Main'}`,
      isActive: true,
    };
    const dispLoc: Location = {
      id: `loc-${Date.now()}-disp`,
      tenantId: newTenantId,
      name: `${newTenant.name} Dispensary`,
      code: 'DISP-01',
      type: 'DISPENSARY',
      isDefault: true,
      address: `${newTenant.city}, ${newTenant.subCity || 'Main'}`,
      isActive: true,
    };

    // Create standard starter medicine categories for this specific pharmacy
    const newCats: Category[] = [
      {
        id: `cat-${Date.now()}-1`,
        tenantId: newTenantId,
        name: 'Essential Antibiotics & Anti-infectives',
        description: `${newTenant.name} Formulary Category`,
        isMedicine: true,
        trackBatch: true,
        trackExpiry: true,
      },
      {
        id: `cat-${Date.now()}-2`,
        tenantId: newTenantId,
        name: 'Cardiovascular & Anti-hypertensives',
        description: `${newTenant.name} Formulary Category`,
        isMedicine: true,
        trackBatch: true,
        trackExpiry: true,
      },
      {
        id: `cat-${Date.now()}-3`,
        tenantId: newTenantId,
        name: 'Analgesics & Pain Management',
        description: `${newTenant.name} Formulary Category`,
        isMedicine: true,
        trackBatch: true,
        trackExpiry: true,
      },
      {
        id: `cat-${Date.now()}-4`,
        tenantId: newTenantId,
        name: 'Controlled & Psychotropic Drugs (EFDA)',
        description: `${newTenant.name} Formulary Category`,
        isMedicine: true,
        trackBatch: true,
        trackExpiry: true,
      },
    ];

    setTenants((prev) => [...prev, newTenant]);
    setLocations((prev) => [...prev, storeLoc, dispLoc]);
    setCategories((prev) => [...prev, ...newCats]);
    setCurrentTenant(newTenant);
    setCurrentLocation(dispLoc);

    handleAddAuditLog(
      createAuditLog({
        tenantId: newTenantId,
        userName: currentUser?.fullName || 'Super Administrator',
        userRole: 'ADMIN',
        action: 'TENANT_SUBSCRIPTION_UPDATE',
        entity: 'Tenant',
        entityId: newTenantId,
        entityName: newTenant.name,
        category: 'TENANT_ADMIN',
        severity: 'INFO',
        efdaComplianceCode: 'EFDA-REG-TENANT-DIRECT',
        reason: `Direct registration of pharmacy tenant ${newTenant.name} with dedicated store and dispensary partitions.`,
      })
    );
  };

  // SaaS Register Wizard Handler
  const handleRegisterTenant = (
    newTenantData: Omit<Tenant, 'id'>,
    adminUserData: Omit<User, 'id' | 'tenantId'>
  ) => {
    const newTenantId = `t-${Date.now()}`;
    const activationCode = newTenantData.activationCode || Math.floor(100000 + Math.random() * 900000).toString();

    const newTenant: Tenant = {
      ...newTenantData,
      id: newTenantId,
      status: 'PENDING_PAYMENT',
      activationCode,
      registeredAt: new Date().toISOString(),
      trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      useEthiopianCalendar: true,
      defaultLanguage: 'am',
    };

    const adminRoleId = `r-${newTenantId}-admin`;
    const tenantRoles: Role[] = [
      {
        id: adminRoleId,
        tenantId: newTenantId,
        name: 'Pharmacy Administrator',
        code: 'ADMIN',
        description: `Full administrative access for ${newTenant.name}.`,
        isSystem: true,
        permissions: [
          'tenants:manage', 'users:read', 'users:write', 'roles:manage',
          'locations:read', 'locations:write', 'products:read', 'products:write', 'products:delete',
          'master_data:manage', 'stock:read', 'stock:write', 'stock:adjust', 'stock:transfer',
          'cost:view', 'pos:access', 'sales:discount', 'sales:return', 'customers:credit',
          'reports:inventory', 'reports:sales', 'audit:view'
        ],
      },
      {
        id: `r-${newTenantId}-inv`,
        tenantId: newTenantId,
        name: 'Inventory Manager',
        code: 'INVENTORY_MANAGER',
        description: `Stock management & GRN intake for ${newTenant.name}.`,
        isSystem: true,
        permissions: [
          'locations:read', 'products:read', 'products:write', 'master_data:manage',
          'stock:read', 'stock:write', 'stock:adjust', 'stock:transfer', 'cost:view',
          'reports:inventory'
        ],
      },
      {
        id: `r-${newTenantId}-sales`,
        tenantId: newTenantId,
        name: 'Sales & Billing Manager',
        code: 'SALES_MANAGER',
        description: `Sales operations, discounts, returns & customer credit management for ${newTenant.name}.`,
        isSystem: true,
        permissions: [
          'products:read', 'stock:read', 'stock:transfer', 'pos:access',
          'sales:discount', 'sales:return', 'customers:credit', 'reports:sales'
        ],
      },
      {
        id: `r-${newTenantId}-cashier`,
        tenantId: newTenantId,
        name: 'Cashier / Dispensing Pharmacist',
        code: 'CASHIER_PHARMACIST',
        description: `POS retail counter access for ${newTenant.name}.`,
        isSystem: true,
        permissions: ['products:read', 'stock:read', 'pos:access'],
      },
    ];
    setRoles((prev) => [...prev, ...tenantRoles]);

    const newUserId = `u-${Date.now()}`;
    const newUser: User = {
      ...adminUserData,
      id: newUserId,
      tenantId: newTenantId,
      roleId: adminRoleId,
      branchName: 'Main Branch',
      assignedBranchNames: ['Main Branch'],
      isActive: true,
      isPlatformAdmin: false,
      createdAt: new Date().toISOString(),
    };

    const storeLoc: Location = {
      id: `loc-${Date.now()}-store`,
      tenantId: newTenantId,
      name: `${newTenant.name} Central Store`,
      branchName: 'Main Branch',
      code: 'STORE-01',
      type: 'STORE',
      isDefault: false,
      address: `${newTenant.city}, ${newTenant.subCity || 'Main'}`,
      isActive: true,
    };
    const dispLoc: Location = {
      id: `loc-${Date.now()}-disp`,
      tenantId: newTenantId,
      name: `${newTenant.name} Main Dispensary`,
      branchName: 'Main Branch',
      code: 'DISP-01',
      type: 'DISPENSARY',
      isDefault: true,
      address: `${newTenant.city}, ${newTenant.subCity || 'Main'}`,
      isActive: true,
    };

    const newCats: Category[] = [
      {
        id: `cat-${Date.now()}-1`,
        tenantId: newTenantId,
        name: 'Essential Antibiotics & Anti-infectives',
        description: `${newTenant.name} Antibiotic Formulary`,
        isMedicine: true,
        trackBatch: true,
        trackExpiry: true,
      },
      {
        id: `cat-${Date.now()}-2`,
        tenantId: newTenantId,
        name: 'Cardiovascular & Hypertension',
        description: `${newTenant.name} Chronic Care Formulary`,
        isMedicine: true,
        trackBatch: true,
        trackExpiry: true,
      },
      {
        id: `cat-${Date.now()}-3`,
        tenantId: newTenantId,
        name: 'Analgesics & Anti-inflammatory',
        description: `${newTenant.name} Pain Management`,
        isMedicine: true,
        trackBatch: true,
        trackExpiry: true,
      },
      {
        id: `cat-${Date.now()}-4`,
        tenantId: newTenantId,
        name: 'Controlled & Psychotropic Drugs (EFDA)',
        description: `${newTenant.name} Restricted Inventory`,
        isMedicine: true,
        trackBatch: true,
        trackExpiry: true,
      },
    ];

    setTenants((prev) => [...prev, newTenant]);
    setUsers((prev) => [...prev, newUser]);
    setLocations((prev) => [...prev, storeLoc, dispLoc]);
    setCategories((prev) => [...prev, ...newCats]);
    setCurrentTenant(newTenant);
    setCurrentLocation(dispLoc);

    handleAddAuditLog(
      createAuditLog({
        tenantId: newTenantId,
        userName: newUser.fullName,
        userRole: 'ADMIN',
        action: 'TENANT_SUBSCRIPTION_UPDATE',
        entity: 'Tenant',
        entityId: newTenantId,
        entityName: newTenant.name,
        category: 'TENANT_ADMIN',
        severity: 'INFO',
        efdaComplianceCode: 'EFDA-REG-TENANT-01',
        reason: `New pharmacy tenant registered. License: ${newTenant.licenseNumber}, TIN: ${newTenant.tinNumber}. Awaiting payment & verification.`,
      })
    );

    return { tenant: newTenant, user: newUser };
  };

  // SaaS Payment Submission Handler
  const handleUpdateTenantPayment = (
    tenantId: string,
    paymentMethod: 'TELEBIRR' | 'CBE_BIRR' | 'CHAPA_BANK',
    paymentRef: string,
    amount: number
  ) => {
    const generatedFallback = String(Math.floor(100000 + Math.random() * 900000));
    setTenants((prev) =>
      prev.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              status: 'PENDING_VERIFICATION',
              paymentMethod,
              paymentReference: paymentRef,
              paymentAmount: amount,
              activationCode: t.activationCode || generatedFallback,
            }
          : t
      )
    );
    if (currentTenant.id === tenantId) {
      setCurrentTenant((prev) => ({
        ...prev,
        status: 'PENDING_VERIFICATION',
        paymentMethod,
        paymentReference: paymentRef,
        paymentAmount: amount,
        activationCode: prev.activationCode || generatedFallback,
      }));
    }

    handleAddAuditLog(
      createAuditLog({
        tenantId,
        userName: currentUser?.fullName || 'Pharmacy Billing',
        userRole: 'ADMIN',
        action: 'TENANT_SUBSCRIPTION_UPDATE',
        entity: 'Tenant',
        entityId: tenantId,
        entityName: `Payment Submitted: ${paymentMethod} (${amount} ETB)`,
        category: 'TENANT_ADMIN',
        severity: 'INFO',
        efdaComplianceCode: 'EFDA-FIN-PAY-02',
        reason: `Tenant submitted ${paymentMethod} payment reference ${paymentRef} for subscription amount ${amount} ETB. Verification code dispatched.`,
      })
    );
  };

  // SaaS Activation Code Verification Handler
  const handleVerifyTenantAccount = (tenantId: string, activationCode: string): boolean => {
    const targetTenant = tenants.find((t) => t.id === tenantId);
    if (!targetTenant) return false;

    const cleanEntered = activationCode.trim();
    const expectedCode = (targetTenant.activationCode || '').trim();
    const isValid = Boolean(expectedCode ? expectedCode === cleanEntered : cleanEntered.length === 6);
    if (!isValid) return false;

    setTenants((prev) =>
      prev.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              status: 'ACTIVE',
              subscriptionExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
            }
          : t
      )
    );

    if (currentTenant.id === tenantId) {
      setCurrentTenant((prev) => ({
        ...prev,
        status: 'ACTIVE',
        subscriptionExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      }));
    }

    handleAddAuditLog(
      createAuditLog({
        tenantId,
        userName: currentUser?.fullName || 'System Automated Activator',
        userRole: 'ADMIN',
        action: 'TENANT_SUBSCRIPTION_UPDATE',
        entity: 'Tenant',
        entityId: tenantId,
        entityName: `Account Verified & Activated`,
        category: 'TENANT_ADMIN',
        severity: 'INFO',
        efdaComplianceCode: 'EFDA-AUTH-ACTIVE-01',
        reason: `Pharmacy tenant account verified and activated successfully via email verification token.`,
      })
    );

    return true;
  };

  // Auth Login Handler
  const handleLoginSuccess = (user: User, tenant?: Tenant) => {
    const resolvedRole = resolveUserRoleCode(user, roles);
    const activeTenant =
      tenant ||
      (user.isPlatformAdmin ? currentTenant : tenants.find((t) => t.id === user.tenantId)) ||
      currentTenant;

    setCurrentUser(user);
    setCurrentTenant(activeTenant);
    setCurrentRole(resolvedRole);

    const initialLoc = resolveInitialLocationForUser(locations, activeTenant.id, user, resolvedRole);
    if (initialLoc) {
      setCurrentLocation(initialLoc);
    }

    setActiveTab(getRoleDefaultTab(resolvedRole, !!user.isPlatformAdmin));
    setIsAuthModalOpen(false);
    setCurrentView('APP');

    handleAddAuditLog(
      createAuditLog({
        tenantId: activeTenant.id || 'saas-platform',
        userName: user.fullName,
        userRole: user.isPlatformAdmin ? 'SaaS Platform Admin' : resolvedRole,
        action: 'USER_LOGIN',
        entity: 'User',
        entityId: user.id,
        entityName: `${user.fullName} (${user.email})`,
        category: 'USER_SECURITY',
        severity: 'INFO',
        efdaComplianceCode: 'EFDA-AUTH-SESSION-01',
        reason: `Authenticated user session created for ${user.fullName} (${resolvedRole}).`,
      })
    );
  };

  // Auth Logout Handler
  const handleLogout = () => {
    if (currentUser) {
      handleAddAuditLog(
        createAuditLog({
          tenantId: currentTenant.id,
          userName: currentUser.fullName,
          userRole: currentUser.isPlatformAdmin ? 'SaaS Platform Admin' : currentRole,
          action: 'USER_LOGOUT',
          entity: 'User',
          entityId: currentUser.id,
          entityName: currentUser.fullName,
          category: 'USER_SECURITY',
          severity: 'INFO',
          efdaComplianceCode: 'EFDA-AUTH-SESSION-02',
          reason: `User signed out of the current session.`,
        })
      );
    }
    clearAuthToken();
    setCurrentUser(null);
    setCurrentView('LANDING');
    setAuthInitialMode('LOGIN');
    setIsAuthModalOpen(false);
  };

  // Handlers for Products
  const handleSaveProduct = (prodData: Partial<Product>) => {
    if (productToEdit) {
      // Update existing
      const updatedProd = { ...productToEdit, ...prodData } as Product;
      setProducts((prev) =>
        prev.map((p) => (p.id === productToEdit.id ? updatedProd : p))
      );
      syncUpdateProduct(updatedProd);
      const gen = generics.find((g) => g.id === (prodData.genericId || productToEdit.genericId));
      const genName = gen ? ` (${gen.name})` : '';

      // Calculate real field diffs
      const diffOld: Record<string, any> = {};
      const diffNew: Record<string, any> = {};
      const fieldsToCheck: (keyof Product)[] = [
        'brandName', 'standardSellingPrice', 'isControlled', 'prescriptionRequired',
        'isVatExempt', 'efdaRegistrationNo', 'dosageForm', 'strength', 'packSize',
        'baseUnit', 'secondaryUnit', 'secondaryRatio', 'tertiaryUnit', 'tertiaryRatio',
        'reorderLevel', 'reorderQuantity'
      ];

      fieldsToCheck.forEach((key) => {
        if (prodData[key] !== undefined && prodData[key] !== productToEdit[key]) {
          diffOld[key] = productToEdit[key];
          diffNew[key] = prodData[key];
        }
      });

      const priceChanged = diffOld.standardSellingPrice !== undefined;
      const isControlledChanged = diffOld.isControlled !== undefined;

      const action = priceChanged
        ? 'PRICE_UPDATE'
        : isControlledChanged
        ? 'REGULATORY_SCHEDULE_UPDATE'
        : 'PRODUCT_UPDATE';

      const reason = priceChanged
        ? `Product price updated from ${diffOld.standardSellingPrice ?? 'N/A'} ETB to ${diffNew.standardSellingPrice} ETB.`
        : isControlledChanged
        ? `Narcotic / Controlled substance schedule updated for EFDA compliance.`
        : `Product catalog record updated: changed [${Object.keys(diffNew).join(', ')}].`;

      handleAddAuditLog(
        createAuditLog({
          tenantId: currentTenant.id,
          userName: currentUser?.fullName || (currentRole === 'ADMIN' ? 'Shop Administrator' : 'Responsible Pharmacist'),
          userRole: currentRole.replace('_', ' '),
          action,
          entity: 'Product',
          entityId: productToEdit.id,
          entityName: `${prodData.brandName || productToEdit.brandName}${genName}`,
          category: priceChanged ? 'PRICE_MASTER' : isControlledChanged ? 'CONTROLLED_DRUGS' : 'COMPLIANCE',
          severity: 'INFO',
          locationId: currentLocation.id,
          locationName: currentLocation.name,
          efdaComplianceCode: priceChanged ? 'EFDA-PRICE-NOTIFY-03' : 'EFDA-MED-CATALOG-01',
          reason,
          oldValues: diffOld,
          newValues: diffNew,
        })
      );
    } else {
      // Create new
      const newProd: Product = {
        ...prodData,
        id: `prod-${Date.now()}`,
        tenantId: currentTenant.id,
      } as Product;
      setProducts((prev) => [newProd, ...prev]);
      syncCreateProduct(newProd);

      const gen = generics.find((g) => g.id === newProd.genericId);
      const genName = gen ? ` (${gen.name})` : '';

      handleAddAuditLog(
        createAuditLog({
          tenantId: currentTenant.id,
          userName: currentUser?.fullName || (currentRole === 'ADMIN' ? 'Shop Administrator' : 'Responsible Pharmacist'),
          userRole: currentRole.replace('_', ' '),
          action: 'PRODUCT_CREATED',
          entity: 'Product',
          entityId: newProd.id,
          entityName: `${newProd.brandName}${genName}`,
          category: 'PRICE_MASTER',
          severity: 'INFO',
          locationId: currentLocation.id,
          locationName: currentLocation.name,
          efdaComplianceCode: 'EFDA-FORMULARY-ENTRY',
          reason: `Registered new medicine into pharmacy tenant master catalog under EFDA formulary standards.`,
          newValues: {
            brandName: newProd.brandName,
            price: newProd.standardSellingPrice,
            isControlled: newProd.isControlled,
          },
        })
      );
    }
    setProductToEdit(null);
  };

  if (currentView === 'SAAS_ADMIN_LOGIN') {
    return (
      <SaasAdminLoginView
        users={users}
        language={language}
        onReturnToPublic={() => {
          if (typeof window !== 'undefined') {
            window.history.pushState({}, '', '/');
          }
          setCurrentView('LANDING');
        }}
        onLoginSuccess={(superAdminUser) => {
          handleLoginSuccess(superAdminUser, undefined);
          setActiveTab('SAAS_ADMIN');
          setCurrentView('APP');
        }}
      />
    );
  }

  if (currentView === 'LANDING' || !currentUser) {
    return (
      <div className="min-h-screen bg-white flex flex-col font-sans text-slate-900 selection:bg-emerald-600 selection:text-white">
        <LandingPageView
          onEnterApp={() => {
            if (!currentUser) {
              setAuthInitialMode('LOGIN');
              setIsAuthModalOpen(true);
            } else {
              setCurrentView('APP');
            }
          }}
          onOpenLogin={() => {
            setAuthInitialMode('LOGIN');
            setIsAuthModalOpen(true);
          }}
          onOpenRegister={(plan) => {
            setSelectedRegisterPlan(plan);
            setAuthInitialMode('REGISTER');
            setIsAuthModalOpen(true);
          }}
          onOpenSaasAdmin={() => {
            if (typeof window !== 'undefined') {
              window.history.pushState({}, '', '/saas-admin');
            }
            setCurrentView('SAAS_ADMIN_LOGIN');
          }}
          onLogout={handleLogout}
          currentUser={currentUser}
          currentTenant={currentTenant}
          language={language}
          onToggleLanguage={() => setLanguage(language === 'en' ? 'am' : 'en')}
        />

        {/* Auth & Onboarding Modal */}
        {isAuthModalOpen && (
          <AuthView
            initialMode={authInitialMode}
            initialPlan={selectedRegisterPlan}
            onClose={() => setIsAuthModalOpen(false)}
            tenants={tenants}
            users={users}
            onLoginSuccess={handleLoginSuccess}
            onRegisterTenant={handleRegisterTenant}
            onUpdateTenantPayment={handleUpdateTenantPayment}
            onVerifyTenantAccount={handleVerifyTenantAccount}
            language={language}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900 selection:bg-emerald-600 selection:text-white">
      {/* Header with Tenant Selector, Location, Role Switcher, Calendar & Language Toggles */}
      <Header
        tenants={tenants}
        currentTenant={currentTenant}
        onSelectTenant={handleSelectTenant}
        onOpenSuperAdmin={() => setIsSuperAdminOpen(true)}
        locations={accessibleLocations}
        currentLocation={currentLocation}
        onSelectLocation={(loc) => setCurrentLocation(loc)}
        currentRole={currentRole}
        onSelectRole={(r) => setCurrentRole(r)}
        language={language}
        onToggleLanguage={() => setLanguage(language === 'en' ? 'am' : 'en')}
        useEthiopianCalendar={useEthiopianCalendar}
        onToggleCalendar={() => setUseEthiopianCalendar(!useEthiopianCalendar)}
        currentUser={currentUser}
        onOpenAuth={(mode) => {
          setAuthInitialMode(mode || 'LOGIN');
          setIsAuthModalOpen(true);
        }}
        onLogout={handleLogout}
        onOpenSaasPortal={() => setActiveTab('SAAS_ADMIN')}
        onGoToLanding={() => setCurrentView('LANDING')}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onToggleMobileSidebar={() => setIsMobileSidebarOpen((v) => !v)}
      />

      {/* Main Dashboard Layout: Collapsible Desktop Sidebar / Mobile Drawer + Content View */}
      <div className="flex-1 flex min-w-0 relative">
        <DashboardSidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (canAccessTab(tab, currentRole, !!currentUser?.isPlatformAdmin)) {
              setActiveTab(tab);
            }
          }}
          onQuickStoreAction={(mode) => {
            setActiveTab('INVENTORY_TRANSFERS');
            setStoreIntakeRequest({ mode, nonce: Date.now() });
          }}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          currentUser={currentUser}
          currentRole={currentRole}
          currentTenant={currentTenant}
          locations={accessibleLocations}
          currentLocation={currentLocation}
          onSelectLocation={(loc) => setCurrentLocation(loc)}
          onGoToLanding={() => setCurrentView('LANDING')}
          onLogout={handleLogout}
          language={language}
          badges={{
            transfersCount: transfers.filter((tr) => tr.tenantId === currentTenant.id).length,
            grnsCount: grns.filter((g) => g.tenantId === currentTenant.id).length,
            customersCount: customers.filter((c) => c.tenantId === currentTenant.id).length,
            productsCount: products.filter((p) => p.tenantId === currentTenant.id || p.tenantId === 'EFDA_MASTER').length,
            auditLogsCount: auditLogs.filter((a) => a.tenantId === currentTenant.id).length,
            tenantsCount: tenants.length,
            staffCount: users.filter((u) => u.tenantId === currentTenant.id && !u.isPlatformAdmin).length,
            testsSummary,
          }}
        />

        {/* Scrollable Main Content Area */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-4 sm:p-6 lg:p-8 bg-slate-50 flex flex-col justify-between">
          <div className="max-w-[1440px] mx-auto w-full space-y-6 min-w-0">
            {activeTab === 'OVERVIEW' && (
              canAccessTab('OVERVIEW', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <OverviewView
                  currentTenant={currentTenant}
                  currentLocation={currentLocation}
                  onSelectLocation={setCurrentLocation}
                  products={products}
                  batches={batches}
                  locations={accessibleLocations}
                  stockBalances={stockBalances}
                  categories={categories}
                  generics={generics}
                  manufacturers={manufacturers}
                  suppliers={suppliers}
                  salesInvoices={salesInvoices}
                  currentRole={currentRole}
                  currentUser={currentUser}
                  language={language}
                  onNavigateTab={(tabId) => setActiveTab(tabId as any)}
                  onOpenSuperAdmin={() => setIsSuperAdminOpen(true)}
                  onAddAuditLog={handleAddAuditLog}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('OVERVIEW')}
                  featureName="Operational Overview & Analytics"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'REPORTS' && (
              canAccessTab('REPORTS', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <ShopReportsView
                  currentTenant={currentTenant}
                  locations={accessibleLocations}
                  products={products}
                  batches={batches}
                  stockBalances={stockBalances}
                  salesInvoices={salesInvoices}
                  categories={categories}
                  generics={generics}
                  currentRole={currentRole}
                  currentUser={currentUser}
                  language={language}
                  onAddAuditLog={handleAddAuditLog}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('REPORTS')}
                  featureName="Branch Financial & Stock Reports"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'STAFF' && (
              canAccessTab('STAFF', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <ShopStaffManagementView
                  users={users}
                  setUsers={setUsers}
                  roles={roles}
                  currentTenant={currentTenant}
                  locations={locations.filter((l) => l.tenantId === currentTenant.id)}
                  currentRole={currentRole}
                  currentUser={currentUser}
                  language={language}
                  onAddAuditLog={handleAddAuditLog}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('STAFF')}
                  featureName="Staff & Roles Management"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'POS' && (
              canAccessTab('POS', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <POSView
                  key={`${currentTenant.id}-${currentLocation.id}`}
                  products={products}
                  batches={batches}
                  stockBalances={stockBalances}
                  setStockBalances={setStockBalances}
                  generics={generics}
                  categories={categories}
                  locations={locations.filter((l) => l.tenantId === currentTenant.id)}
                  accessibleLocations={accessibleLocations}
                  currentLocation={currentLocation}
                  customers={customers}
                  setCustomers={setCustomers}
                  salesInvoices={salesInvoices}
                  setSalesInvoices={setSalesInvoices}
                  currentTenantId={currentTenant.id}
                  currentTenantName={currentTenant.name}
                  tinNumber={currentTenant.tinNumber}
                  licenseNumber={currentTenant.licenseNumber}
                  currentRole={currentRole}
                  currentUser={currentUser}
                  language={language}
                  stockMovements={stockMovements}
                  setStockMovements={setStockMovements}
                  onAddAuditLog={handleAddAuditLog}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('POS')}
                  featureName="Retail POS Dispensing Counter"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'INVENTORY_TRANSFERS' && (
              <InventoryTransfersView
                stockBalances={stockBalances}
                setStockBalances={setStockBalances}
                products={products}
                setProducts={setProducts}
                batches={batches}
                setBatches={setBatches}
                generics={generics}
                setGenerics={setGenerics}
                suppliers={suppliers}
                units={units}
                setUnits={setUnits}
                manufacturers={manufacturers}
                locations={locations.filter((l) => l.tenantId === currentTenant.id)}
                accessibleLocations={accessibleLocations}
                currentLocation={currentLocation}
                categories={categories}
                setCategories={setCategories}
                transfers={transfers}
                setTransfers={setTransfers}
                currentTenantId={currentTenant.id}
                currentRole={currentRole}
                language={language}
                currentUser={currentUser}
                stockMovements={stockMovements}
                setStockMovements={setStockMovements}
                onAddAuditLog={handleAddAuditLog}
                externalIntakeRequest={storeIntakeRequest}
              />
            )}

            {activeTab === 'PURCHASING' && (
              canAccessTab('PURCHASING', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <PurchasingView
                  purchaseOrders={purchaseOrders}
                  setPurchaseOrders={setPurchaseOrders}
                  grns={grns}
                  setGrns={setGrns}
                  suppliers={suppliers}
                  setSuppliers={setSuppliers}
                  products={products}
                  setProducts={setProducts}
                  generics={generics}
                  setGenerics={setGenerics}
                  categories={categories}
                  setCategories={setCategories}
                  batches={batches}
                  setBatches={setBatches}
                  stockBalances={stockBalances}
                  setStockBalances={setStockBalances}
                  locations={accessibleLocations}
                  currentLocation={currentLocation}
                  currentTenantId={currentTenant.id}
                  currentRole={currentRole}
                  currentUser={currentUser}
                  language={language}
                  supplierInvoices={supplierInvoices}
                  setSupplierInvoices={setSupplierInvoices}
                  stockMovements={stockMovements}
                  setStockMovements={setStockMovements}
                  units={units}
                  setUnits={setUnits}
                  manufacturers={manufacturers}
                  onAddAuditLog={handleAddAuditLog}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('PURCHASING')}
                  featureName="Purchasing, POs & Inbound GRN Intake"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'CUSTOMERS' && (
              canAccessTab('CUSTOMERS', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <CustomersView
                  customers={customers}
                  setCustomers={setCustomers}
                  currentTenantId={currentTenant.id}
                  currentRole={currentRole}
                  language={language}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('CUSTOMERS')}
                  featureName="Patient Directory & Credit Accounts"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'PRODUCTS' && (
              canAccessTab('PRODUCTS', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <ProductsRegisterView
                  products={products}
                  setProducts={setProducts}
                  categories={categories}
                  generics={generics}
                  manufacturers={manufacturers}
                  currentRole={currentRole}
                  onOpenAddModal={() => {
                    setProductToEdit(null);
                    setIsProductModalOpen(true);
                  }}
                  onEditProduct={(p) => {
                    setProductToEdit(p);
                    setIsProductModalOpen(true);
                  }}
                  language={language}
                  currentTenant={currentTenant}
                  tenants={tenants}
                  currentTenantId={currentTenant.id}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('PRODUCTS')}
                  featureName="Medicine & Product Formulary Register"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'MASTERS' && (
              canAccessTab('MASTERS', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <MasterDataView
                  categories={categories}
                  setCategories={setCategories}
                  generics={generics}
                  setGenerics={setGenerics}
                  manufacturers={manufacturers}
                  setManufacturers={setManufacturers}
                  suppliers={suppliers}
                  setSuppliers={setSuppliers}
                  units={units}
                  setUnits={setUnits}
                  products={products}
                  setProducts={setProducts}
                  currentTenantId={currentTenant.id}
                  currentTenant={currentTenant}
                  tenants={tenants}
                  onSelectTenant={(t) => {
                    setCurrentTenant(t);
                    const nextLoc = resolveInitialLocationForUser(locations, t.id, currentUser, currentRole);
                    if (nextLoc) setCurrentLocation(nextLoc);
                  }}
                  isPlatformAdmin={!!currentUser?.isPlatformAdmin}
                  language={language}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('MASTERS')}
                  featureName="Master Data Configuration"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'SAAS_ADMIN' && (
              canAccessTab('SAAS_ADMIN', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <SaasAdminView
                  tenants={tenants}
                  users={users}
                  currentTenant={currentTenant}
                  onSelectTenant={handleSelectTenant}
                  onUpdateTenantStatus={handleUpdateTenantStatus}
                  onUpdateTenantPlan={handleUpdateTenantPlan}
                  onAddTenant={handleAddTenant}
                  language={language}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('SAAS_ADMIN')}
                  featureName="SaaS Platform Multi-Tenant Portal"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'LOCATIONS' && (
              canAccessTab('LOCATIONS', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <LocationsView
                  locations={locations}
                  setLocations={setLocations}
                  accessibleLocations={accessibleLocations}
                  stockBalances={stockBalances}
                  products={products}
                  currentTenantId={currentTenant.id}
                  currentTenant={currentTenant}
                  currentRole={currentRole}
                  currentUser={currentUser}
                  tenants={tenants}
                  language={language}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('LOCATIONS')}
                  featureName="Store & Branch Locations Management"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'ROLES' && (
              canAccessTab('ROLES', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <RolesPermissionsView
                  roles={roles}
                  activeRole={currentRole}
                  onSelectRole={(r) => setCurrentRole(r)}
                  language={language}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('ROLES')}
                  featureName="Roles & Permissions Configuration"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'AUDIT_LOGS' && (
              canAccessTab('AUDIT_LOGS', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <AuditLogView
                  auditLogs={auditLogs}
                  setAuditLogs={setAuditLogs}
                  currentTenant={currentTenant}
                  currentLocation={currentLocation}
                  locations={accessibleLocations}
                  currentRole={currentRole}
                  currentUser={currentUser}
                  language={language}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('AUDIT_LOGS')}
                  featureName="EFDA Regulatory Audit Trail"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'TESTS' && (
              canAccessTab('TESTS', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <StockEngineTestsView
                  products={products}
                  batches={batches}
                  balances={stockBalances}
                  categories={categories}
                  onResultsUpdate={setTestsSummary}
                />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('TESTS')}
                  featureName="Stock Engine Verification Tests"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}

            {activeTab === 'ARCHITECTURE' && (
              canAccessTab('ARCHITECTURE', currentRole, !!currentUser?.isPlatformAdmin) ? (
                <ArchitectureViewer />
              ) : (
                <AccessDeniedView
                  currentRole={currentRole}
                  requiredRole={getRequiredRoleLabelForTab('ARCHITECTURE')}
                  featureName="Architecture & Schema Viewer"
                  onGoBack={() => setActiveTab(getRoleDefaultTab(currentRole, !!currentUser?.isPlatformAdmin))}
                  language={language}
                />
              )
            )}
          </div>

          <footer className="max-w-[1440px] mx-auto w-full mt-10 pt-4 border-t border-slate-200 text-xs text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>TenaPharm · {currentTenant.name}</span>
            <span>EFDA Pharmacy Operations</span>
          </footer>
        </main>
      </div>

      {/* Modals */}
      {isAuthModalOpen && (
        <AuthView
          initialMode={authInitialMode}
          onClose={() => setIsAuthModalOpen(false)}
          tenants={tenants}
          users={users}
          onLoginSuccess={handleLoginSuccess}
          onRegisterTenant={handleRegisterTenant}
          onUpdateTenantPayment={handleUpdateTenantPayment}
          onVerifyTenantAccount={handleVerifyTenantAccount}
          language={language}
        />
      )}

      <SuperAdminModal
        isOpen={isSuperAdminOpen}
        onClose={() => setIsSuperAdminOpen(false)}
        tenants={tenants}
        onUpdateTenantStatus={handleUpdateTenantStatus}
        onAddTenant={handleAddTenant}
        language={language}
      />

      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => {
          setIsProductModalOpen(false);
          setProductToEdit(null);
        }}
        productToEdit={productToEdit}
        onSave={handleSaveProduct}
        categories={categories}
        generics={generics}
        manufacturers={manufacturers}
        units={units}
        setUnits={setUnits}
        tenantId={currentTenant.id}
        language={language}
      />
    </div>
  );
}
