import React, { useMemo, useState } from 'react';
import {
  ShoppingCart, Warehouse, Truck, Users, BarChart3, ArrowRight,
  AlertTriangle, Clock, FileDown, X, CheckCircle2, ArrowRightLeft, Pill
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import {
  Tenant, Product, Location, RoleCode, StockBalance,
  Category, Generic, Batch, SalesInvoice, Manufacturer, Supplier, AuditLog, User
} from '../types/pharmacy';
import { formatDualDate } from '../utils/ethiopianCalendar';
import { formatBaseQuantityInUnits } from '../utils/stockEngine';
import { generateEfdaExpiryPdf } from '../utils/efdaPdfExport';
import { createAuditLog } from '../utils/auditLogger';
import { canAccessTab, getRoleDisplayLabel } from '../utils/rbac';

interface OverviewViewProps {
  currentTenant: Tenant;
  currentLocation: Location;
  onSelectLocation?: (loc: Location) => void;
  products: Product[];
  batches?: Batch[];
  locations: Location[];
  stockBalances: StockBalance[];
  categories: Category[];
  generics?: Generic[];
  manufacturers?: Manufacturer[];
  suppliers?: Supplier[];
  salesInvoices?: SalesInvoice[];
  currentRole: RoleCode;
  currentUser?: User | null;
  language: 'en' | 'am';
  onNavigateTab: (tabId: string) => void;
  onOpenSuperAdmin: () => void;
  onAddAuditLog?: (entry: AuditLog) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  currentTenant,
  currentLocation,
  products: allProducts,
  batches: allBatches = [],
  locations: allLocations,
  stockBalances: allStockBalances,
  categories,
  generics = [],
  manufacturers = [],
  suppliers = [],
  salesInvoices: allSalesInvoices = [],
  currentRole,
  currentUser,
  language,
  onNavigateTab,
  onAddAuditLog,
}) => {
  const isAm = language === 'am';
  const isPlatformAdmin = !!currentUser?.isPlatformAdmin;
  const hideCost = currentRole === 'CASHIER_PHARMACIST';

  const locations = useMemo(
    () => allLocations.filter((l) => l.tenantId === currentTenant.id),
    [allLocations, currentTenant.id]
  );
  const locationIdSet = useMemo(() => new Set(locations.map((l) => l.id)), [locations]);
  const products = useMemo(
    () => allProducts.filter((p) => p.tenantId === currentTenant.id || p.tenantId === 'EFDA_MASTER'),
    [allProducts, currentTenant.id]
  );
  const batches = useMemo(
    () => allBatches.filter((b) => b.tenantId === currentTenant.id),
    [allBatches, currentTenant.id]
  );
  const stockBalances = useMemo(
    () => allStockBalances.filter((sb) => locationIdSet.has(sb.locationId)),
    [allStockBalances, locationIdSet]
  );
  const salesInvoices = useMemo(
    () => allSalesInvoices.filter((s) => s.tenantId === currentTenant.id && locationIdSet.has(s.locationId)),
    [allSalesInvoices, currentTenant.id, locationIdSet]
  );

  // EFDA PDF Export Modal State
  const [isEfdaPdfModalOpen, setIsEfdaPdfModalOpen] = useState(false);
  const [pdfScope, setPdfScope] = useState<'ALL_90' | 'CRITICAL_30' | 'WARNING_60' | 'ATTENTION_90' | 'EXPIRED'>('ALL_90');
  const [pdfLocationScope, setPdfLocationScope] = useState<'CURRENT' | 'ALL'>('CURRENT');
  const [pdfSignatoryName, setPdfSignatoryName] = useState(currentUser?.fullName || 'Lead Pharmacist');
  const [pdfSignatoryTitle, setPdfSignatoryTitle] = useState('Registered Pharmacist');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  // Sales metrics
  const completedSales = useMemo(
    () => salesInvoices.filter((s) => s.status !== 'RETURNED'),
    [salesInvoices]
  );
  const todaySales = useMemo(
    () => completedSales.filter((s) => (s.createdAt || '').slice(0, 10) === todayIso),
    [completedSales, todayIso]
  );
  const totalRevenue = useMemo(
    () => completedSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0),
    [completedSales]
  );
  const todayRevenue = useMemo(
    () => todaySales.reduce((sum, s) => sum + (s.totalAmount || 0), 0),
    [todaySales]
  );
  const currentLocRevenue = useMemo(
    () => completedSales.filter((s) => s.locationId === currentLocation.id).reduce((sum, s) => sum + (s.totalAmount || 0), 0),
    [completedSales, currentLocation.id]
  );

  // Payment breakdown for Sales Manager & Admin
  const paymentBreakdown = useMemo(() => {
    const totals: Record<string, number> = { CASH: 0, TELEBIRR: 0, CBE_BIRR: 0, CREDIT: 0 };
    completedSales.forEach((inv) => {
      if (inv.payments && inv.payments.length > 0) {
        inv.payments.forEach((p) => {
          totals[p.method] = (totals[p.method] || 0) + (p.amount || 0);
        });
      } else {
        totals.CASH += inv.totalAmount || 0;
      }
    });
    return [
      { key: 'CASH', label: 'Cash', amount: totals.CASH },
      { key: 'TELEBIRR', label: 'Telebirr', amount: totals.TELEBIRR },
      { key: 'CBE_BIRR', label: 'CBE Birr', amount: totals.CBE_BIRR },
      { key: 'CREDIT', label: 'Credit', amount: totals.CREDIT },
    ];
  }, [completedSales]);

  // 7-day sales chart data (Sales Manager & Admin)
  const dailyTrend = useMemo(() => {
    const days: { date: string; label: string; revenue: number; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const matching = completedSales.filter((s) => (s.createdAt || '').slice(0, 10) === iso);
      days.push({
        date: iso,
        label,
        revenue: matching.reduce((sum, s) => sum + (s.totalAmount || 0), 0),
        count: matching.length,
      });
    }
    return days;
  }, [completedSales]);

  // Low stock alerts (at current location)
  const lowStockItems = useMemo(() => {
    const stockedProductIds = new Set(stockBalances.map((sb) => sb.productId));
    return products
      .filter((p) => stockedProductIds.has(p.id) || p.tenantId === currentTenant.id)
      .map((prod) => {
        const currentQty = stockBalances
          .filter((b) => b.locationId === currentLocation.id && b.productId === prod.id)
          .reduce((sum, b) => sum + b.quantity, 0);
        const otherQty = stockBalances
          .filter((b) => b.locationId !== currentLocation.id && b.productId === prod.id)
          .reduce((sum, b) => sum + b.quantity, 0);
        const reorder = prod.reorderLevel || 50;
        return { product: prod, currentQty, otherQty, reorder };
      })
      .filter((item) => item.currentQty <= item.reorder)
      .sort((a, b) => a.currentQty - b.currentQty);
  }, [products, stockBalances, currentLocation.id, currentTenant.id]);

  // Expiring & expired batches (FEFO sorted)
  const expiryQueue = useMemo(() => {
    return batches
      .map((batch) => {
        const product = products.find((p) => p.id === batch.productId);
        if (!product) return null;
        const cat = categories.find((c) => c.id === product.categoryId);
        if (cat && !cat.trackExpiry) return null;

        const qtyHere = stockBalances
          .filter((sb) => sb.batchId === batch.id && sb.locationId === currentLocation.id)
          .reduce((sum, sb) => sum + sb.quantity, 0);
        const qtyAll = stockBalances
          .filter((sb) => sb.batchId === batch.id)
          .reduce((sum, sb) => sum + sb.quantity, 0);

        const relevantQty = currentRole === 'CASHIER_PHARMACIST' ? qtyHere : qtyAll;
        if (relevantQty <= 0) return null;

        const diffDays = Math.ceil((new Date(batch.expiryDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return {
          batch,
          product,
          qty: relevantQty,
          diffDays,
          status: diffDays <= 0 ? 'EXPIRED' : diffDays <= 30 ? 'CRITICAL' : diffDays <= 90 ? 'SOON' : 'OK',
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null && x.diffDays <= 90)
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [batches, products, categories, stockBalances, currentLocation.id, currentRole]);

  // Inventory valuation & counts
  const totalStockValue = useMemo(() => {
    return stockBalances.reduce((sum, sb) => {
      const batch = batches.find((b) => b.id === sb.batchId);
      const prod = products.find((p) => p.id === sb.productId);
      const unitVal = batch?.costPrice || prod?.standardSellingPrice || 0;
      return sum + sb.quantity * unitVal;
    }, 0);
  }, [stockBalances, batches, products]);

  const activeSkusAtLocation = useMemo(() => {
    const ids = new Set(
      stockBalances
        .filter((sb) => sb.locationId === currentLocation.id && sb.quantity > 0)
        .map((sb) => sb.productId)
    );
    return ids.size;
  }, [stockBalances, currentLocation.id]);

  const criticalExpiryCount = expiryQueue.filter((e) => e.diffDays <= 30).length;

  const handleExportEfdaPdf = () => {
    const result = generateEfdaExpiryPdf({
      tenant: currentTenant,
      location: currentLocation,
      locations,
      products,
      batches,
      stockBalances,
      categories,
      generics,
      manufacturers,
      suppliers,
      scope: pdfScope,
      locationScope: pdfLocationScope,
      signatoryName: pdfSignatoryName,
      signatoryTitle: pdfSignatoryTitle,
    });
    result.doc.save(result.filename);
    setExportNotice(`Downloaded ${result.filename} (${result.totalBatches} batches)`);
    setIsEfdaPdfModalOpen(false);
    if (onAddAuditLog) {
      onAddAuditLog(
        createAuditLog({
          tenantId: currentTenant.id,
          userName: currentUser?.fullName || 'User',
          userRole: currentRole,
          action: 'REPORT_EXPORT',
          entity: 'EFDA Expiry Report',
          entityId: result.docId,
          entityName: result.filename,
          category: 'COMPLIANCE',
          severity: 'INFO',
          locationId: currentLocation.id,
          locationName: currentLocation.name,
          efdaComplianceCode: 'EFDA-EXP-PDF',
          reason: `Exported EFDA expiry PDF (${pdfScope}, ${result.totalBatches} batches).`,
        })
      );
    }
  };

  // Role-specific KPIs ("What is happening?")
  const kpis = useMemo(() => {
    if (currentRole === 'INVENTORY_MANAGER') {
      return [
        { label: isAm ? 'በመጋዘን ያሉ መድኃኒቶች' : 'Stocked Items Here', value: String(activeSkusAtLocation), sub: currentLocation.name },
        { label: isAm ? 'ዝቅተኛ ክምችት' : 'Below Reorder Level', value: String(lowStockItems.length), sub: 'Needs replenishment', tone: lowStockItems.length > 0 ? 'amber' : 'neutral' },
        { label: isAm ? 'በ30 ቀን የሚያልቁ' : 'Expiring ≤ 30 Days', value: String(criticalExpiryCount), sub: `${expiryQueue.length} within 90 days`, tone: criticalExpiryCount > 0 ? 'rose' : 'neutral' },
        { label: isAm ? 'ጠቅላላ የስቶክ ዋጋ' : 'Branch Stock Value', value: `${Math.round(totalStockValue).toLocaleString()} ETB`, sub: `${locations.length} locations` },
      ];
    }
    if (currentRole === 'SALES_MANAGER') {
      const avgTicket = completedSales.length > 0 ? totalRevenue / completedSales.length : 0;
      return [
        { label: isAm ? 'የዛሬ ሽያጭ' : "Today's Revenue", value: `${todayRevenue.toLocaleString()} ETB`, sub: `${todaySales.length} receipts today` },
        { label: isAm ? 'ጠቅላላ ሽያጭ' : 'Total Sales', value: `${totalRevenue.toLocaleString()} ETB`, sub: `${completedSales.length} invoices` },
        { label: isAm ? 'አማካይ ደረሰኝ' : 'Average Receipt', value: `${Math.round(avgTicket).toLocaleString()} ETB`, sub: 'Per transaction' },
        { label: isAm ? 'ዝቅተኛ ክምችት' : 'Low Counter Stock', value: String(lowStockItems.length), sub: currentLocation.name, tone: lowStockItems.length > 0 ? 'amber' : 'neutral' },
      ];
    }
    if (currentRole === 'CASHIER_PHARMACIST') {
      return [
        { label: isAm ? 'የዛሬ ሽያጭ' : "Today's Counter Sales", value: `${todayRevenue.toLocaleString()} ETB`, sub: `${todaySales.length} prescriptions` },
        { label: isAm ? 'ዝግጁ መድኃኒቶች' : 'Available at Counter', value: String(activeSkusAtLocation), sub: currentLocation.name },
        { label: isAm ? 'ቅድሚያ የሚሸጡ (FEFO)' : 'Expiring ≤ 30 Days', value: String(criticalExpiryCount), sub: 'Dispense first', tone: criticalExpiryCount > 0 ? 'rose' : 'neutral' },
        { label: isAm ? 'መጋዘን የሚጠየቁ' : 'Low Stock Items', value: String(lowStockItems.length), sub: 'Request from store', tone: lowStockItems.length > 0 ? 'amber' : 'neutral' },
      ];
    }
    // ADMIN / Platform Admin
    return [
      { label: isAm ? 'ጠቅላላ ሽያጭ' : 'Total Revenue', value: `${totalRevenue.toLocaleString()} ETB`, sub: `${todayRevenue.toLocaleString()} ETB today` },
      { label: isAm ? 'የስቶክ ዋጋ' : 'Inventory Value', value: `${Math.round(totalStockValue).toLocaleString()} ETB`, sub: `${locations.length} active locations` },
      { label: isAm ? 'ዝቅተኛ ክምችት' : 'Reorder Alerts', value: String(lowStockItems.length), sub: 'At active location', tone: lowStockItems.length > 0 ? 'amber' : 'neutral' },
      { label: isAm ? 'በ30 ቀን የሚያልቁ' : 'Expiring ≤ 30 Days', value: String(criticalExpiryCount), sub: `${expiryQueue.length} within 90 days`, tone: criticalExpiryCount > 0 ? 'rose' : 'neutral' },
    ];
  }, [
    currentRole, isAm, activeSkusAtLocation, currentLocation.name, lowStockItems.length,
    criticalExpiryCount, expiryQueue.length, totalStockValue, locations.length,
    completedSales.length, totalRevenue, todayRevenue, todaySales.length
  ]);

  // Role-specific Quick Actions ("What should I do next?")
  const quickActions = useMemo(() => {
    const actions: { label: string; desc: string; tab: string; icon: React.ComponentType<{ className?: string }>; primary?: boolean }[] = [];
    if (currentRole === 'CASHIER_PHARMACIST') {
      actions.push(
        { label: 'Open Dispensing POS', desc: 'Bill prescriptions with FEFO batch selection', tab: 'POS', icon: ShoppingCart, primary: true },
        { label: 'Request Stock from Store', desc: 'Replenish low dispensary medicines', tab: 'INVENTORY_TRANSFERS', icon: ArrowRightLeft },
        { label: 'Patient & Credit List', desc: 'Look up regular patients and balances', tab: 'CUSTOMERS', icon: Users }
      );
    } else if (currentRole === 'INVENTORY_MANAGER') {
      actions.push(
        { label: 'Manage Store Stock', desc: 'Add stock, scan receipts (OCR), or transfer', tab: 'INVENTORY_TRANSFERS', icon: Warehouse, primary: true },
        { label: 'Receive Supplier GRN', desc: 'Record multi-item supplier deliveries', tab: 'PURCHASING', icon: Truck },
        { label: 'Medicine Catalog', desc: 'Review generics, brands, and reorder rules', tab: 'PRODUCTS', icon: Pill },
        { label: 'Stock Reports', desc: 'Export valuation and expiry summaries', tab: 'REPORTS', icon: BarChart3 }
      );
    } else if (currentRole === 'SALES_MANAGER') {
      actions.push(
        { label: 'Open Dispensing POS', desc: 'Process retail sales and returns', tab: 'POS', icon: ShoppingCart, primary: true },
        { label: 'Sales Reports', desc: 'Review revenue by branch and payment channel', tab: 'REPORTS', icon: BarChart3 },
        { label: 'Customers & Credit', desc: 'Manage credit accounts and repayments', tab: 'CUSTOMERS', icon: Users },
        { label: 'Dispensary Stock', desc: 'Check availability or request replenishment', tab: 'INVENTORY_TRANSFERS', icon: ArrowRightLeft }
      );
    } else {
      actions.push(
        { label: 'Open Dispensing POS', desc: 'Process sales and prescriptions', tab: 'POS', icon: ShoppingCart, primary: true },
        { label: 'Store & Transfers', desc: 'Monitor batches, OCR intake, and branches', tab: 'INVENTORY_TRANSFERS', icon: Warehouse },
        { label: 'Staff & Roles', desc: 'Manage branch accounts and access', tab: 'STAFF', icon: Users },
        { label: 'Financial Reports', desc: 'View branch revenue and EFDA exports', tab: 'REPORTS', icon: BarChart3 }
      );
    }
    return actions.filter((a) => canAccessTab(a.tab as any, currentRole, isPlatformAdmin));
  }, [currentRole, isPlatformAdmin]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {isAm ? 'ዳሽቦርድ' : 'Dashboard'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {getRoleDisplayLabel(currentRole, isPlatformAdmin)} · {currentLocation.name} · {formatDualDate(now, language)}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {!hideCost && (
            <button
              type="button"
              onClick={() => setIsEfdaPdfModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-slate-500" />
              <span>{isAm ? 'EFDA ሪፖርት (PDF)' : 'Export EFDA Expiry PDF'}</span>
            </button>
          )}
          {quickActions[0] && (
            <button
              type="button"
              onClick={() => onNavigateTab(quickActions[0].tab)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>{quickActions[0].label}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {exportNotice && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{exportNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. What is happening? — KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
          >
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p
              className={`mt-2 font-display text-2xl font-bold tabular-nums tracking-tight ${
                kpi.tone === 'rose'
                  ? 'text-rose-700'
                  : kpi.tone === 'amber'
                  ? 'text-amber-700'
                  : 'text-slate-900'
              }`}
            >
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-400 truncate">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* 2. What should I do next? — Focused Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.tab}
              type="button"
              onClick={() => onNavigateTab(act.tab)}
              className="group bg-white border border-slate-200 hover:border-emerald-300 rounded-xl p-4 text-left transition-colors flex items-start gap-3 cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 group-hover:bg-emerald-700 group-hover:text-white transition-colors">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-800 truncate">
                  {act.label}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{act.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. What requires my attention? — Role-tailored Operational Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Primary Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Sales Trend for Admin & Sales Manager */}
          {(currentRole === 'ADMIN' || currentRole === 'SALES_MANAGER' || isPlatformAdmin) && (
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {isAm ? 'የ7 ቀን ሽያጭ' : '7-Day Revenue Trend'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {currentLocation.name}: <span className="font-mono font-medium text-slate-700">{currentLocRevenue.toLocaleString()} ETB</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('REPORTS')}
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  Full Report →
                </button>
              </div>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e2e8f0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: any) => [`${Number(val).toLocaleString()} ETB`, 'Revenue']}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#047857"
                      strokeWidth={2}
                      fill="#ecfdf5"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Payment Channel Breakdown */}
              <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {paymentBreakdown.map((pm) => (
                  <div key={pm.key}>
                    <p className="text-xs text-slate-500">{pm.label}</p>
                    <p className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                      {pm.amount.toLocaleString()} ETB
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Expiring / FEFO Priority Queue (Shown for Inventory, Admin, and Pharmacist/Cashier) */}
          {(currentRole !== 'SALES_MANAGER' || expiryQueue.length > 0) && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    {currentRole === 'CASHIER_PHARMACIST'
                      ? 'FEFO Priority Batches (Dispense First)'
                      : 'Expiring Batches (Next 90 Days)'}
                  </h2>
                </div>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {expiryQueue.length} batches
                </span>
              </div>

              {expiryQueue.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No batches expiring within the next 90 days.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                        <th className="py-2.5 px-5">Medicine</th>
                        <th className="py-2.5 px-3">Batch</th>
                        <th className="py-2.5 px-3">Expiry</th>
                        <th className="py-2.5 px-5 text-right">Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {expiryQueue.slice(0, 6).map((item) => (
                        <tr key={item.batch.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-5">
                            <p className="font-medium text-slate-900">{item.product.brandName}</p>
                            <p className="text-xs text-slate-500">{item.product.strength}</p>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-700">
                            {item.batch.batchNumber}
                          </td>
                          <td className="py-3 px-3 text-xs tabular-nums">
                            <span
                              className={`font-semibold ${
                                item.diffDays <= 0
                                  ? 'text-rose-700'
                                  : item.diffDays <= 30
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {item.batch.expiryDate}
                            </span>
                            <span className="block text-[11px] text-slate-400">
                              {item.diffDays <= 0 ? 'Expired' : `${item.diffDays}d left`}
                            </span>
                          </td>
                          <td className="py-3 px-5 text-right text-xs font-mono text-slate-800 tabular-nums">
                            {formatBaseQuantityInUnits(item.product, item.qty)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Secondary Column: Low Stock Alerts & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Low Stock Attention List */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  {isAm ? 'ዝቅተኛ ክምችት' : 'Low Stock Attention'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('INVENTORY_TRANSFERS')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
              >
                Manage →
              </button>
            </div>

            {lowStockItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                All stocked medicines are above reorder levels.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {lowStockItems.slice(0, 6).map(({ product, currentQty, otherQty, reorder }) => (
                  <li key={product.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{product.brandName}</p>
                      <p className="text-xs text-slate-500">
                        Reorder at {reorder} · {otherQty > 0 ? `${otherQty} available in other hub` : 'Order from supplier'}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-amber-700 tabular-nums shrink-0">
                      {currentQty} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Sales Activity (Admin, Sales Manager, Cashier) */}
          {currentRole !== 'INVENTORY_MANAGER' && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  {isAm ? 'የቅርብ ጊዜ ሽያጮች' : 'Recent Sales'}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('POS')}
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  Open POS →
                </button>
              </div>

              {completedSales.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No sales recorded yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {completedSales.slice(0, 5).map((inv) => (
                    <li key={inv.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {inv.invoiceNumber}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {inv.customerName || 'Walk-in Patient'} · {inv.payments?.[0]?.method || 'CASH'}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                        {inv.totalAmount.toLocaleString()} ETB
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>

      {/* EFDA Regulatory Expiry PDF Export Modal */}
      {isEfdaPdfModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Export EFDA Expiry Report</h3>
              <button
                type="button"
                onClick={() => setIsEfdaPdfModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Expiry Window</label>
                <select
                  value={pdfScope}
                  onChange={(e) => setPdfScope(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-800 bg-white focus:outline-hidden focus:border-emerald-600"
                >
                  <option value="ALL_90">All Expiring ≤ 90 Days & Expired</option>
                  <option value="CRITICAL_30">Critical (≤ 30 Days)</option>
                  <option value="WARNING_60">Warning (≤ 60 Days)</option>
                  <option value="EXPIRED">Expired Quarantine Only</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Location Scope</label>
                <select
                  value={pdfLocationScope}
                  onChange={(e) => setPdfLocationScope(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-800 bg-white focus:outline-hidden focus:border-emerald-600"
                >
                  <option value="CURRENT">Current Location ({currentLocation.name})</option>
                  <option value="ALL">All Pharmacy Locations ({locations.length})</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Signatory Name</label>
                  <input
                    type="text"
                    value={pdfSignatoryName}
                    onChange={(e) => setPdfSignatoryName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Title</label>
                  <input
                    type="text"
                    value={pdfSignatoryTitle}
                    onChange={(e) => setPdfSignatoryTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEfdaPdfModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExportEfdaPdf}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
