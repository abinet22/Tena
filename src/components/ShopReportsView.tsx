import React, { useState, useMemo } from 'react';
import { FileDown, FileSpreadsheet, CheckCircle2, X } from 'lucide-react';
import {
  Tenant, Location, RoleCode, StockBalance, Product, Batch,
  SalesInvoice, Category, Generic, AuditLog, User
} from '../types/pharmacy';
import { generateEfdaExpiryPdf } from '../utils/efdaPdfExport';
import { createAuditLog } from '../utils/auditLogger';
import * as XLSX from 'xlsx';

interface ShopReportsViewProps {
  currentTenant: Tenant;
  locations: Location[];
  products: Product[];
  batches: Batch[];
  stockBalances: StockBalance[];
  salesInvoices: SalesInvoice[];
  categories: Category[];
  generics: Generic[];
  currentRole: RoleCode;
  currentUser?: User | null;
  language: 'en' | 'am';
  onAddAuditLog?: (entry: AuditLog) => void;
}

export const ShopReportsView: React.FC<ShopReportsViewProps> = ({
  currentTenant,
  locations,
  products,
  batches,
  stockBalances,
  salesInvoices,
  categories,
  generics,
  currentRole,
  currentUser,
  language,
  onAddAuditLog,
}) => {
  const isAm = language === 'am';
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const now = new Date();
  const branchNames = useMemo(
    () => Array.from(new Set(locations.filter((l) => l.tenantId === currentTenant.id).map((l) => l.branchName || l.name))),
    [locations, currentTenant.id]
  );

  const tenantBalances = useMemo(() => {
    return stockBalances.filter((b) => {
      const loc = locations.find((l) => l.id === b.locationId);
      if (!loc || loc.tenantId !== currentTenant.id) return false;
      if (selectedBranch !== 'ALL' && (loc.branchName || loc.name) !== selectedBranch) return false;
      return b.quantity > 0;
    });
  }, [stockBalances, locations, currentTenant.id, selectedBranch]);

  const tenantSales = useMemo(() => {
    return salesInvoices.filter((s) => {
      if (s.tenantId !== currentTenant.id || s.status === 'RETURNED') return false;
      const loc = locations.find((l) => l.id === s.locationId);
      if (!loc) return false;
      if (selectedBranch !== 'ALL' && (loc.branchName || loc.name) !== selectedBranch) return false;
      return true;
    });
  }, [salesInvoices, currentTenant.id, locations, selectedBranch]);

  const calcValuation = (list: StockBalance[]) =>
    list.reduce((sum, b) => {
      const prod = products.find((p) => p.id === b.productId);
      return sum + b.quantity * (prod?.standardSellingPrice || 0);
    }, 0);

  const storeValuation = useMemo(
    () => calcValuation(tenantBalances.filter((b) => locations.find((l) => l.id === b.locationId)?.type === 'STORE')),
    [tenantBalances, locations, products]
  );
  const dispensaryValuation = useMemo(
    () => calcValuation(tenantBalances.filter((b) => locations.find((l) => l.id === b.locationId)?.type === 'DISPENSARY')),
    [tenantBalances, locations, products]
  );
  const totalRevenue = useMemo(
    () => tenantSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0),
    [tenantSales]
  );

  const paymentSummary = useMemo(() => {
    const map: Record<string, number> = { CASH: 0, TELEBIRR: 0, CBE_BIRR: 0, CREDIT: 0 };
    tenantSales.forEach((inv) => {
      if (inv.payments && inv.payments.length > 0) {
        inv.payments.forEach((p) => {
          map[p.method] = (map[p.method] || 0) + p.amount;
        });
      } else {
        map.CASH += inv.totalAmount || 0;
      }
    });
    return [
      { label: 'Cash', value: map.CASH },
      { label: 'Telebirr', value: map.TELEBIRR },
      { label: 'CBE Birr', value: map.CBE_BIRR },
      { label: 'Credit', value: map.CREDIT },
    ];
  }, [tenantSales]);

  const expiryBuckets = useMemo(() => {
    const buckets = { expiredVal: 0, expiredCnt: 0, d30Val: 0, d30Cnt: 0, d90Val: 0, d90Cnt: 0 };
    tenantBalances.forEach((b) => {
      const batch = batches.find((bat) => bat.id === b.batchId);
      const prod = products.find((p) => p.id === b.productId);
      if (!batch || !prod) return;
      const diffDays = Math.ceil((new Date(batch.expiryDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const val = b.quantity * (prod.standardSellingPrice || batch.sellingPrice || 0);
      if (diffDays <= 0) {
        buckets.expiredVal += val;
        buckets.expiredCnt += 1;
      } else if (diffDays <= 30) {
        buckets.d30Val += val;
        buckets.d30Cnt += 1;
      } else if (diffDays <= 90) {
        buckets.d90Val += val;
        buckets.d90Cnt += 1;
      }
    });
    return buckets;
  }, [tenantBalances, batches, products]);

  const topMedicines = useMemo(() => {
    const map: Record<string, { name: string; units: number; revenue: number }> = {};
    tenantSales.forEach((inv) => {
      inv.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const name = prod?.brandName || 'Item';
        if (!map[name]) map[name] = { name, units: 0, revenue: 0 };
        map[name].units += item.quantityInUnit;
        map[name].revenue += item.totalPrice;
      });
    });
    return Object.values(map)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
  }, [tenantSales, products]);

  const handleExportPdf = () => {
    const defaultLoc = locations.find((l) => l.tenantId === currentTenant.id) || locations[0];
    if (!defaultLoc) return;
    const res = generateEfdaExpiryPdf({
      tenant: currentTenant,
      location: defaultLoc,
      locations: locations.filter((l) => l.tenantId === currentTenant.id),
      products,
      batches,
      stockBalances: tenantBalances,
      categories,
      generics,
      scope: 'ALL_90',
      locationScope: 'ALL',
      signatoryName: currentUser?.fullName || 'Lead Pharmacist',
      signatoryTitle: 'Registered Pharmacist',
    });
    res.doc.save(res.filename);
    setExportNotice(`Exported ${res.filename}`);
    if (onAddAuditLog) {
      onAddAuditLog(
        createAuditLog({
          tenantId: currentTenant.id,
          userName: currentUser?.fullName || 'User',
          userRole: currentRole,
          action: 'REPORT_EXPORT',
          entity: 'EFDA Expiry PDF',
          entityId: res.docId,
          entityName: res.filename,
          category: 'COMPLIANCE',
          severity: 'INFO',
          reason: 'Exported EFDA expiry report PDF from Reports.',
        })
      );
    }
  };

  const handleExportExcel = () => {
    const rows = tenantBalances.map((b) => {
      const loc = locations.find((l) => l.id === b.locationId);
      const prod = products.find((p) => p.id === b.productId);
      const batch = batches.find((bat) => bat.id === b.batchId);
      return {
        Branch: loc?.branchName || loc?.name || '',
        Location: loc?.name || '',
        Type: loc?.type || '',
        Medicine: prod?.brandName || '',
        Batch: batch?.batchNumber || '',
        ExpiryDate: batch?.expiryDate || '',
        Quantity: b.quantity,
        ValuationETB: Number((b.quantity * (prod?.standardSellingPrice || 0)).toFixed(2)),
      };
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Inventory Report');
    const filename = `${currentTenant.slug || 'pharmacy'}-report-${now.toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, filename);
    setExportNotice(`Exported ${filename}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {isAm ? 'ሪፖርቶች' : 'Reports'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Branch sales, stock valuation, and EFDA expiry exposure.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-hidden focus:border-emerald-600"
          >
            <option value="ALL">All Branches</option>
            {branchNames.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-slate-500" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>EFDA Expiry PDF</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            {exportNotice}
          </span>
          <button type="button" onClick={() => setExportNotice(null)} className="text-emerald-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Revenue</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalRevenue.toLocaleString()} ETB
          </p>
          <p className="mt-1 text-xs text-slate-400">{tenantSales.length} invoices</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Store Stock Value</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {Math.round(storeValuation).toLocaleString()} ETB
          </p>
          <p className="mt-1 text-xs text-slate-400">Warehouse reserve</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Dispensary Value</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {Math.round(dispensaryValuation).toLocaleString()} ETB
          </p>
          <p className="mt-1 text-xs text-slate-400">Ready to dispense</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">At-Risk Expiry (≤ 30d)</p>
          <p className="mt-2 font-display text-2xl font-bold text-rose-700 tabular-nums">
            {Math.round(expiryBuckets.expiredVal + expiryBuckets.d30Val).toLocaleString()} ETB
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {expiryBuckets.expiredCnt + expiryBuckets.d30Cnt} batches
          </p>
        </div>
      </div>

      {/* Two-Column Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top Dispensed Medicines */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Top Dispensed Medicines</h2>
          </div>
          {topMedicines.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No sales recorded for this selection.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-5">Medicine</th>
                    <th className="py-2.5 px-4 text-right">Units Sold</th>
                    <th className="py-2.5 px-5 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {topMedicines.map((item) => (
                    <tr key={item.name}>
                      <td className="py-3 px-5 font-medium text-slate-900">{item.name}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {item.units}
                      </td>
                      <td className="py-3 px-5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {item.revenue.toLocaleString()} ETB
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Column: Payment Channels & Expiry Exposure */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Payment Channels</h2>
            <dl className="divide-y divide-slate-100 text-sm">
              {paymentSummary.map((p) => (
                <div key={p.label} className="py-2.5 flex items-center justify-between">
                  <dt className="text-slate-600">{p.label}</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {p.value.toLocaleString()} ETB
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Expiry Risk Summary</h2>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-rose-700 font-medium">Expired ({expiryBuckets.expiredCnt} batches)</dt>
                <dd className="font-mono font-semibold text-rose-700 tabular-nums">
                  {Math.round(expiryBuckets.expiredVal).toLocaleString()} ETB
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-amber-700 font-medium">≤ 30 Days ({expiryBuckets.d30Cnt} batches)</dt>
                <dd className="font-mono font-semibold text-amber-700 tabular-nums">
                  {Math.round(expiryBuckets.d30Val).toLocaleString()} ETB
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600">31–90 Days ({expiryBuckets.d90Cnt} batches)</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {Math.round(expiryBuckets.d90Val).toLocaleString()} ETB
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
};
