import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldAlert,
  Receipt,
  Users,
  BellRing,
  Search,
  Lock,
  CheckCircle2,
  Ban,
  Eye,
  EyeOff,
  FileText,
  Plus,
  Minus,
} from 'lucide-react';
import { EXPLORER_GUARD_BATCHES, ExplorerBatchGuardItem } from './landingData';

interface Act3FunctionsExplorerProps {
  language: 'en' | 'am';
}

const SPRING = { type: 'spring' as const, stiffness: 120, damping: 22 };

type FunctionTabId = 'GUARD' | 'POS' | 'ROLES' | 'ALERTS';
type BatchFilter = 'ALL' | 'EXPIRING_SOON' | 'EXPIRED_BLOCKED';

interface QuickPosProduct {
  id: string;
  name: string;
  generic: string;
  batch: string;
  price: number;
}

const QUICK_POS_CATALOG: QuickPosProduct[] = [
  { id: 'amx', name: 'Amoxicillin 500mg Caps', generic: 'Amoxicillin', batch: 'AMX-25-118', price: 195 },
  { id: 'omp', name: 'Omeprazole 20mg DR', generic: 'Omeprazole', batch: 'OMP-26-112', price: 185 },
  { id: 'pcm', name: 'Paracetamol 500mg Tabs', generic: 'Paracetamol', batch: 'PCM-26-884', price: 65 },
  { id: 'ctz', name: 'Cetirizine 10mg Tabs', generic: 'Cetirizine', batch: 'CTZ-26-410', price: 90 },
  { id: 'beb', name: 'Bebelac 1 Infant Formula', generic: 'Non-Medicine · Nutrition', batch: 'BEB-26-092', price: 1150 },
];

interface StockAlertItem {
  id: string;
  name: string;
  supplier: string;
  currentPacks: number;
  unitCostEtb: number;
  suggestedOrder: number;
}

const LOW_STOCK_ITEMS: StockAlertItem[] = [
  {
    id: 'st-1',
    name: 'Insulin Mixtard 100 IU',
    supplier: 'EPSS Central Hub',
    currentPacks: 14,
    unitCostEtb: 480,
    suggestedOrder: 40,
  },
  {
    id: 'st-2',
    name: 'Metformin 850mg Tabs',
    supplier: 'Beker Pharma Imports',
    currentPacks: 22,
    unitCostEtb: 96,
    suggestedOrder: 50,
  },
  {
    id: 'st-3',
    name: 'Amoxicillin 500mg Caps',
    supplier: 'Addis Wholesale Pharma',
    currentPacks: 35,
    unitCostEtb: 145,
    suggestedOrder: 60,
  },
  {
    id: 'st-4',
    name: 'Salbutamol 100mcg Inhaler',
    supplier: 'EPSS Central Hub',
    currentPacks: 58,
    unitCostEtb: 310,
    suggestedOrder: 30,
  },
];

export const Act3FunctionsExplorer: React.FC<Act3FunctionsExplorerProps> = ({ language }) => {
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<FunctionTabId>('GUARD');

  // Tab 1: Expiry & Batch Guard
  const [batchFilter, setBatchFilter] = useState<BatchFilter>('ALL');
  const [scanCheckResult, setScanCheckResult] = useState<{
    item: ExplorerBatchGuardItem;
    blocked: boolean;
  } | null>(null);

  // Tab 2: Counter POS & Receipts
  const [posSearch, setPosSearch] = useState<string>('');
  const [receiptCart, setReceiptCart] = useState<{ product: QuickPosProduct; qty: number }[]>([
    { product: QUICK_POS_CATALOG[0], qty: 2 },
    { product: QUICK_POS_CATALOG[2], qty: 1 },
  ]);
  const [discountPct, setDiscountPct] = useState<0 | 5 | 10>(0);
  const [receiptPayMethod, setReceiptPayMethod] = useState<'Telebirr' | 'Cash'>('Telebirr');

  // Tab 3: Multi-Branch & Staff Roles
  const [roleView, setRoleView] = useState<'OWNER' | 'CASHIER'>('OWNER');

  // Tab 4: Supplier & Low-Stock Alerts
  const [reorderThreshold, setReorderThreshold] = useState<number>(30);
  const [poDraftedForCount, setPoDraftedForCount] = useState<number | null>(null);

  const tabs: { id: FunctionTabId; title: string; subtitle: string; icon: React.ReactNode }[] = [
    {
      id: 'GUARD',
      title: isAm ? 'የማብቂያ ቀን እና ባች ጥበቃ' : 'Expiry & Batch Guard',
      subtitle: isAm ? 'ጊዜ ያለፈበት ባች በPOS እንዳይሸጥ ማገድ' : 'Block expired batches at counter scan',
      icon: <ShieldAlert className="w-4 h-4" />,
    },
    {
      id: 'POS',
      title: isAm ? 'ፈጣን POS እና ደረሰኞች' : 'Counter POS & Receipts',
      subtitle: isAm ? 'ፈጣን ፍለጋ፣ ቅናሽ እና የደረሰኝ እይታ' : 'Quick-search billing & live receipt preview',
      icon: <Receipt className="w-4 h-4" />,
    },
    {
      id: 'ROLES',
      title: isAm ? 'ቅርንጫፎች እና የሰራተኛ ሚና' : 'Multi-Branch & Staff Roles',
      subtitle: isAm ? 'የባለቤት ትርፍ vs የገንዘብ ተቀባይ እይታ' : 'Compare Owner margins vs Cashier access',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'ALERTS',
      title: isAm ? 'የአቅራቢ እና ስቶክ ማንቂያ' : 'Supplier & Low-Stock Alerts',
      subtitle: isAm ? 'ዝቅተኛ ስቶክ ገደብ እና PO ማዘጋጀት' : 'Threshold slider & 1-click PO draft',
      icon: <BellRing className="w-4 h-4" />,
    },
  ];

  const filteredGuardBatches = useMemo(() => {
    if (batchFilter === 'ALL') return EXPLORER_GUARD_BATCHES;
    return EXPLORER_GUARD_BATCHES.filter((b) => b.status === batchFilter);
  }, [batchFilter]);

  const filteredPosCatalog = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    if (!q) return QUICK_POS_CATALOG;
    return QUICK_POS_CATALOG.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.generic.toLowerCase().includes(q) ||
        p.batch.toLowerCase().includes(q)
    );
  }, [posSearch]);

  const addOrIncrementPos = (product: QuickPosProduct) => {
    setReceiptCart((prev) => {
      const exists = prev.find((row) => row.product.id === product.id);
      if (exists) {
        return prev.map((row) =>
          row.product.id === product.id ? { ...row, qty: Math.min(25, row.qty + 1) } : row
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateCartQty = (id: string, delta: number) => {
    setReceiptCart((prev) =>
      prev
        .map((row) => (row.product.id === id ? { ...row, qty: row.qty + delta } : row))
        .filter((row) => row.qty > 0)
    );
  };

  const receiptSubtotal = receiptCart.reduce((s, r) => s + r.qty * r.product.price, 0);
  const receiptDiscount = Math.round((receiptSubtotal * discountPct) / 100);
  const receiptTotal = receiptSubtotal - receiptDiscount;

  const branchRoleRows = [
    {
      branch: 'Bole Main Branch',
      item: 'Amoxicillin 500mg Caps',
      qty: '142 packs',
      retailEtb: 195,
      wholesaleEtb: 145,
      marginPct: '25.6%',
      todayProfitEtb: '18,450',
    },
    {
      branch: 'Bole Main Branch',
      item: 'Omeprazole 20mg DR',
      qty: '88 packs',
      retailEtb: 185,
      wholesaleEtb: 128,
      marginPct: '30.8%',
      todayProfitEtb: '12,180',
    },
    {
      branch: 'Megenagna Branch',
      item: 'Insulin Glargine Pen',
      qty: '26 pens',
      retailEtb: 890,
      wholesaleEtb: 690,
      marginPct: '22.5%',
      todayProfitEtb: '9,600',
    },
  ];

  const lowStockFlagged = LOW_STOCK_ITEMS.filter((item) => item.currentPacks <= reorderThreshold);

  return (
    <section
      id="functions"
      className="py-16 sm:py-20 bg-[#F8FAFC] border-b border-slate-200 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="text-xs font-medium text-[#059669] mb-2">
            {isAm ? 'ሁሉንም መሳሪያዎች ይሞክሩ' : 'Interactive Functions Explorer'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight text-balance">
            {isAm
              ? 'ከመመዝገብዎ በፊት እያንዳንዱን የፋርማሲ መሳሪያ እዚህ ይሞክሩ።'
              : 'Test every clinical and retail tool before you sign up.'}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Navigation Tabs */}
          <div className="lg:col-span-4 space-y-2.5" role="tablist" aria-label="Pharmacy module tabs">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isActive
                      ? 'border-emerald-600 text-slate-950'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="explorer-tab-pill"
                      transition={SPRING}
                      className="absolute inset-0 bg-white border border-emerald-600 rounded-xl shadow-2xs"
                    />
                  )}
                  <div className="relative z-10 flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                        isActive
                          ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      {tab.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-slate-950">
                        {tab.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                        {tab.subtitle}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Interactive Mini-Tool Panel */}
          <div className="lg:col-span-8">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 min-h-[460px] flex flex-col">
              <AnimatePresence mode="wait">
                {/* 1. EXPIRY & BATCH GUARD */}
                {activeTab === 'GUARD' && (
                  <motion.div
                    key="tab-guard"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING}
                    className="flex-1 flex flex-col justify-between space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <h3 className="font-display text-base font-semibold text-slate-950">
                          {isAm ? 'የባች ማብቂያ ቀን መከታተያ እና እገዳ' : 'Live Expiry & Batch Guard Filter'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {isAm
                            ? 'ጊዜ ያለፈባቸውን ባቾች በማጣራት POS እንዴት እንደሚቆልፋቸው ይሞክሩ'
                            : 'Filter batch statuses and click "Test Scan" to verify the EFDA counter lock.'}
                        </p>
                      </div>

                      {/* Segmented Filter */}
                      <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
                        {(
                          [
                            { id: 'ALL', label: isAm ? 'ሁሉም' : 'All Batches' },
                            { id: 'EXPIRING_SOON', label: isAm ? 'በቅርብ የሚያበቁ' : 'Expiring Soon' },
                            { id: 'EXPIRED_BLOCKED', label: isAm ? 'የታገዱ' : 'Expired Blocked' },
                          ] as { id: BatchFilter; label: string }[]
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setBatchFilter(f.id);
                              setScanCheckResult(null);
                            }}
                            className={`relative px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                              batchFilter === f.id
                                ? 'text-slate-950'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {batchFilter === f.id && (
                              <motion.span
                                layoutId="guard-filter-pill"
                                transition={SPRING}
                                className="absolute inset-0 bg-white border border-slate-200 rounded-md"
                              />
                            )}
                            <span className="relative z-10">{f.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5 flex-1">
                      {filteredGuardBatches.map((batch) => {
                        const isExpired = batch.status === 'EXPIRED_BLOCKED';
                        const isSoon = batch.status === 'EXPIRING_SOON';
                        return (
                          <div
                            key={batch.id}
                            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              isExpired
                                ? 'bg-rose-50/50 border-rose-200'
                                : isSoon
                                ? 'bg-amber-50/50 border-amber-200'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {batch.medicine}
                                </span>
                                <span className="font-mono text-xs text-slate-500 tabular-nums">
                                  {batch.batchNumber}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-xs mt-1 text-slate-600 font-mono tabular-nums">
                                <span>{batch.branch}</span>
                                <span aria-hidden="true">·</span>
                                <span>Exp: {batch.expiryDate}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold ${
                                    isExpired
                                      ? 'text-[#E11D48]'
                                      : isSoon
                                      ? 'text-[#D97706]'
                                      : 'text-[#059669]'
                                  }`}
                                >
                                  {isExpired
                                    ? isAm
                                      ? `ከ${Math.abs(batch.daysDelta)} ቀን በፊት አልፏል`
                                      : `Expired ${Math.abs(batch.daysDelta)}d ago`
                                    : isSoon
                                    ? isAm
                                      ? `${batch.daysDelta} ቀን ቀረው`
                                      : `${batch.daysDelta}d left`
                                    : isAm
                                    ? `${batch.daysDelta} ቀን ቀረው`
                                    : `${batch.daysDelta}d healthy`}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-mono text-xs text-slate-700 tabular-nums">
                                {batch.packsRemaining} {isAm ? 'ሳጥን' : 'packs'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setScanCheckResult({
                                    item: batch,
                                    blocked: batch.status === 'EXPIRED_BLOCKED',
                                  })
                                }
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap ${
                                  isExpired
                                    ? 'bg-white border-rose-300 text-[#E11D48] hover:bg-rose-50'
                                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                                }`}
                              >
                                {isAm ? 'በPOS ፈትሽ' : 'Test POS Scan'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {scanCheckResult && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={SPRING}
                        className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
                          scanCheckResult.blocked
                            ? 'bg-rose-50 border-rose-300 text-rose-900'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        {scanCheckResult.blocked ? (
                          <Ban className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-semibold">
                            {scanCheckResult.blocked
                              ? isAm
                                ? `POS ሽያጩን አግዷል · ባች ${scanCheckResult.item.batchNumber}`
                                : `Checkout Locked by Expiry Guard · Batch ${scanCheckResult.item.batchNumber}`
                              : isAm
                              ? `ሽያጭ ተፈቅዷል · ባች ${scanCheckResult.item.batchNumber}`
                              : `Safe to Dispense · Batch ${scanCheckResult.item.batchNumber}`}
                          </p>
                          <p className="mt-0.5 opacity-90">
                            {scanCheckResult.blocked
                              ? isAm
                                ? 'ይህ ባች ጊዜው ስላለፈበት ለታካሚ መሸጥ አይቻልም፤ በEFDA ደንብ መሰረት ወደ ማስወገጃ ተመዝግቧል።'
                                : 'Expired stock cannot be added to customer bills. Automatically quarantined for EFDA disposal log.'
                              : isAm
                              ? 'መድሃኒቱ በFEFO ቅደም ተከተል ለመሸጥ ዝግጁ ነው።'
                              : 'Verified valid expiry window and queued under FEFO counter rules.'}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                )}

                {/* 2. COUNTER POS & RECEIPTS */}
                {activeTab === 'POS' && (
                  <motion.div
                    key="tab-pos"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING}
                    className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-5"
                  >
                    <div className="md:col-span-7 flex flex-col justify-between space-y-4">
                      <div>
                        <h3 className="font-display text-base font-semibold text-slate-950">
                          {isAm ? 'ፈጣን የPOS ፍለጋ እና ቅናሽ' : 'Counter Quick-Search & Discount'}
                        </h3>
                        <div className="relative mt-3">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={posSearch}
                            onChange={(e) => setPosSearch(e.target.value)}
                            placeholder={
                              isAm ? 'መድሃኒት ወይም ባች ይፈልጉ...' : 'Search trade name, generic, or batch...'
                            }
                            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                          />
                        </div>
                      </div>

                      <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                        {filteredPosCatalog.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => addOrIncrementPos(item)}
                            className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:border-emerald-600 bg-white transition-colors cursor-pointer flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono truncate">
                                {item.generic} · {item.batch}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-semibold text-[#059669] tabular-nums shrink-0">
                              +{item.price} ETB
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-slate-500 mr-1">
                            {isAm ? 'ቅናሽ:' : 'Discount:'}
                          </span>
                          {([0, 5, 10] as const).map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setDiscountPct(pct)}
                              className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md border cursor-pointer tabular-nums ${
                                discountPct === pct
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              {pct}%
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {(['Telebirr', 'Cash'] as const).map((method) => (
                            <button
                              key={method}
                              type="button"
                              onClick={() => setReceiptPayMethod(method)}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                                receiptPayMethod === method
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : 'bg-white text-slate-600 border-slate-200'
                              }`}
                            >
                              {method}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Live Patient Receipt Preview */}
                    <div className="md:col-span-5 bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
                      <div>
                        <div className="border-b border-dashed border-slate-300 pb-3 text-center">
                          <p className="font-display text-xs font-bold text-slate-950 uppercase tracking-wide">
                            Bole Main Pharmacy
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                            TIN 0048192041 · 27 Hidar 2019 EC
                          </p>
                        </div>

                        <div className="py-3 space-y-2 border-b border-dashed border-slate-300 min-h-[150px]">
                          {receiptCart.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-6">
                              {isAm ? 'መድሃኒት ከግራ በኩል ይምረጡ' : 'Click any medicine on the left to bill'}
                            </p>
                          ) : (
                            receiptCart.map((row) => (
                              <div key={row.product.id} className="flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-900 truncate">
                                    {row.product.name}
                                  </p>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => updateCartQty(row.product.id, -1)}
                                      className="p-0.5 border border-slate-200 rounded bg-white text-slate-600 cursor-pointer"
                                      aria-label={`Remove ${row.product.name}`}
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                                      {row.qty} × {row.product.price}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => updateCartQty(row.product.id, 1)}
                                      className="p-0.5 border border-slate-200 rounded bg-white text-slate-600 cursor-pointer"
                                      aria-label={`Add ${row.product.name}`}
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                </div>
                                <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                                  {(row.qty * row.product.price).toLocaleString()}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="pt-3 space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-500 font-mono tabular-nums">
                          <span>{isAm ? 'ንዑስ ድምር' : 'Subtotal'}</span>
                          <span>{receiptSubtotal.toLocaleString()} ETB</span>
                        </div>
                        {discountPct > 0 && (
                          <div className="flex justify-between text-amber-700 font-mono tabular-nums">
                            <span>Discount ({discountPct}%)</span>
                            <span>-{receiptDiscount.toLocaleString()} ETB</span>
                          </div>
                        )}
                        <div className="flex justify-between items-baseline pt-2 border-t border-slate-200">
                          <span className="font-semibold text-slate-900">
                            {receiptPayMethod} Total
                          </span>
                          <span className="font-mono text-base font-bold text-[#059669] tabular-nums">
                            {receiptTotal.toLocaleString()} ETB
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* 3. MULTI-BRANCH & STAFF ROLES */}
                {activeTab === 'ROLES' && (
                  <motion.div
                    key="tab-roles"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING}
                    className="flex-1 flex flex-col justify-between space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <h3 className="font-display text-base font-semibold text-slate-950">
                          {isAm ? 'በሚና የተገደበ የውሂብ እይታ' : 'Role-Scoped Margin & Audit Visibility'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {isAm
                            ? 'የባለቤት እይታን እና የገንዘብ ተቀባይ እይታን ቀይረው ልዩነቱን ይመልከቱ'
                            : 'Toggle between Owner and Cashier to see sensitive wholesale costs lock automatically.'}
                        </p>
                      </div>

                      <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
                        <button
                          type="button"
                          onClick={() => setRoleView('OWNER')}
                          className={`relative px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                            roleView === 'OWNER' ? 'text-emerald-800' : 'text-slate-600'
                          }`}
                        >
                          {roleView === 'OWNER' && (
                            <motion.span
                              layoutId="explorer-role-pill"
                              transition={SPRING}
                              className="absolute inset-0 bg-white border border-emerald-200 rounded-md"
                            />
                          )}
                          <Eye className="w-3.5 h-3.5 relative z-10" />
                          <span className="relative z-10">{isAm ? 'የባለቤት እይታ' : 'Owner View'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRoleView('CASHIER')}
                          className={`relative px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                            roleView === 'CASHIER' ? 'text-slate-950' : 'text-slate-600'
                          }`}
                        >
                          {roleView === 'CASHIER' && (
                            <motion.span
                              layoutId="explorer-role-pill"
                              transition={SPRING}
                              className="absolute inset-0 bg-white border border-slate-200 rounded-md"
                            />
                          )}
                          <EyeOff className="w-3.5 h-3.5 relative z-10" />
                          <span className="relative z-10">{isAm ? 'የገንዘብ ተቀባይ እይታ' : 'Cashier View'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                          <tr>
                            <th className="py-2.5 px-3">{isAm ? 'ቅርንጫፍ' : 'Branch'}</th>
                            <th className="py-2.5 px-3">{isAm ? 'መድሃኒት' : 'Product'}</th>
                            <th className="py-2.5 px-3 text-right">{isAm ? 'መሸጫ' : 'POS Price'}</th>
                            <th className="py-2.5 px-3 text-right">{isAm ? 'የግዢ ዋጋ' : 'Buy Cost'}</th>
                            <th className="py-2.5 px-3 text-right">{isAm ? 'ትርፍ (%)' : 'Gross Margin'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {branchRoleRows.map((row) => (
                            <tr key={`${row.branch}-${row.item}`}>
                              <td className="py-3 px-3 text-slate-600">{row.branch}</td>
                              <td className="py-3 px-3 font-medium text-slate-900">
                                {row.item}
                                <span className="block text-[11px] font-mono text-slate-400 tabular-nums">
                                  {row.qty}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                {row.retailEtb} ETB
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">
                                {roleView === 'OWNER' ? (
                                  <span className="text-slate-700">{row.wholesaleEtb} ETB</span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-slate-400">
                                    <Lock className="w-3 h-3" />
                                    Hidden
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">
                                {roleView === 'OWNER' ? (
                                  <span className="font-semibold text-[#059669]">
                                    {row.marginPct} ({row.todayProfitEtb} ETB)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-slate-400">
                                    <Lock className="w-3 h-3" />
                                    Restricted
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-4 text-xs">
                      {roleView === 'OWNER' ? (
                        <>
                          <span className="text-slate-700">
                            <strong className="text-slate-950">Audit Log Active:</strong> Dawit T. posted GRN #442 · Sara M. processed 19 POS bills
                          </span>
                          <span className="font-mono font-semibold text-[#059669] tabular-nums shrink-0">
                            Net Profit: 40,230 ETB
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-slate-600 flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                            {isAm
                              ? 'ገንዘብ ተቀባዮች የግዢ ዋጋ፣ ትርፍ እና ኦዲት መዝገብ ማየት አይችሉም።'
                              : 'Cashier session restricted to POS billing and shelf stock lookup only.'}
                          </span>
                          <span className="font-mono text-slate-500 shrink-0">Role: CASHIER</span>
                        </>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* 4. SUPPLIER & LOW-STOCK ALERTS */}
                {activeTab === 'ALERTS' && (
                  <motion.div
                    key="tab-alerts"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING}
                    className="flex-1 flex flex-col justify-between space-y-5"
                  >
                    <div className="pb-4 border-b border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-base font-semibold text-slate-950">
                            {isAm ? 'ዝቅተኛ የስቶክ ገደብ እና አቅራቢ PO' : 'Reorder Threshold & Supplier PO Simulator'}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {isAm
                              ? 'የመጠን ገደቡን በማንቀሳቀስ መድሃኒቶች እንዴት ማንቂያ እንደሚሰጡ ይመልከቱ'
                              : 'Drag the minimum stock threshold slider to trigger live reorder alerts.'}
                          </p>
                        </div>
                        <div className="font-mono text-sm font-bold text-slate-950 tabular-nums bg-[#F8FAFC] px-3 py-1.5 rounded-lg border border-slate-200">
                          {isAm ? 'ገደብ:' : 'Alert below:'} {reorderThreshold} {isAm ? 'ሳጥን' : 'packs'}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-slate-500 tabular-nums">10</span>
                        <input
                          type="range"
                          min={10}
                          max={80}
                          step={5}
                          value={reorderThreshold}
                          aria-label="Minimum stock alert threshold"
                          onChange={(e) => {
                            setReorderThreshold(Number(e.target.value));
                            setPoDraftedForCount(null);
                          }}
                          className="w-full accent-[#059669] cursor-pointer"
                        />
                        <span className="font-mono text-xs text-slate-500 tabular-nums">80</span>
                      </div>
                    </div>

                    <div className="space-y-2.5 flex-1">
                      {LOW_STOCK_ITEMS.map((item) => {
                        const needsReorder = item.currentPacks <= reorderThreshold;
                        return (
                          <div
                            key={item.id}
                            className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 transition-colors ${
                              needsReorder
                                ? 'bg-amber-50/60 border-amber-300'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                              <p className="text-xs text-slate-500">{item.supplier}</p>
                            </div>

                            <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                              <span className="text-slate-700">
                                {item.currentPacks} {isAm ? 'ሳጥን አለ' : 'in stock'}
                              </span>
                              <span
                                className={`font-semibold ${
                                  needsReorder ? 'text-[#D97706]' : 'text-[#059669]'
                                }`}
                              >
                                {needsReorder
                                  ? isAm
                                    ? 'እንደገና ይዘዙ'
                                    : 'Reorder Needed'
                                  : isAm
                                  ? 'በቂ ስቶክ'
                                  : 'Healthy'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
                      <div className="text-xs text-slate-600">
                        <span className="font-mono font-semibold text-slate-950 tabular-nums">
                          {lowStockFlagged.length}
                        </span>{' '}
                        {isAm
                          ? 'መድሃኒቶች ከገደቡ በታች ናቸው'
                          : 'products currently below your threshold'}
                      </div>

                      <button
                        type="button"
                        disabled={lowStockFlagged.length === 0}
                        onClick={() => setPoDraftedForCount(lowStockFlagged.length)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#059669] hover:bg-emerald-700 disabled:opacity-45 rounded-lg cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>
                          {poDraftedForCount !== null
                            ? isAm
                              ? `ለ${poDraftedForCount} እቃዎች የPO ረቂቅ ተዘጋጅቷል`
                              : `Draft PO Created (${poDraftedForCount} items)`
                            : isAm
                            ? 'የአቅራቢ ግዢ ትዕዛዝ (PO) አዘጋጅ'
                            : 'Draft Supplier Purchase Order'}
                        </span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
