import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileUp,
  CheckCircle2,
  Layers,
  CreditCard,
  Plus,
  Minus,
  RotateCcw,
  Info,
  Banknote,
  Smartphone,
} from 'lucide-react';
import { FEFO_SHELF_BATCHES, SAMPLE_INVOICE_LINES } from './landingData';

interface Act2PipelineProps {
  language: 'en' | 'am';
}

const SPRING = { type: 'spring' as const, stiffness: 120, damping: 22 };

interface PosDemoItem {
  id: string;
  name: string;
  batch: string;
  unitPrice: number;
  unitCost: number;
  qty: number;
}

export const Act2Pipeline: React.FC<Act2PipelineProps> = ({ language }) => {
  const isAm = language === 'am';
  const [activeStep, setActiveStep] = useState<0 | 1 | 2>(0);

  // Step 1 state: AI Invoice Scan simulation
  const [invoiceStatus, setInvoiceStatus] = useState<'IDLE' | 'SCANNING' | 'PARSED'>('IDLE');

  // Step 2 state: FEFO hovered/selected batch tooltip
  const [selectedBatchId, setSelectedBatchId] = useState<string>(FEFO_SHELF_BATCHES[0].id);

  // Step 3 state: Interactive Mini-Checkout POS & Live Owner Profit Counter
  const [posItems, setPosItems] = useState<PosDemoItem[]>([
    {
      id: 'omp',
      name: 'Omeprazole 20mg',
      batch: 'OMP-26-112',
      unitPrice: 185,
      unitCost: 128,
      qty: 2,
    },
    {
      id: 'pcm',
      name: 'Paracetamol 500mg',
      batch: 'PCM-26-884',
      unitPrice: 65,
      unitCost: 42,
      qty: 3,
    },
  ]);
  const [payMethod, setPayMethod] = useState<'CASH' | 'TELEBIRR'>('TELEBIRR');
  const [recordedSalesCount, setRecordedSalesCount] = useState<number>(18);
  const [baseOwnerProfit, setBaseOwnerProfit] = useState<number>(14250);
  const [saleConfirmedFlash, setSaleConfirmedFlash] = useState<boolean>(false);

  const steps = isAm
    ? [
        {
          index: '01.',
          title: 'በሰከንዶች ውስጥ ስቶክ ማስገባት (AI ደረሰኝ ስካን)',
          summary: 'የአቅራቢውን ደረሰኝ ፎቶ ወይም PDF ሲጭኑ የመድሃኒት ስም፣ ባች፣ ማብቂያ ቀን እና ዋጋ በራስ-ሰር ይነበባል።',
        },
        {
          index: '02.',
          title: 'ብልህ መደርደሪያ እና የFEFO ጥበቃ',
          summary: 'መድሃኒቶች በቅርብ የሚያበቃበት ቀን ቅደም ተከተል ስለሚደረደሩ አንዱም ሳይበላሽ ይሸጣል።',
        },
        {
          index: '03.',
          title: 'ፈጣን POS መሸጫ እና የባለቤት ቀጥታ ትርፍ',
          summary: 'ገንዘብ ተቀባዩ በቴሌብር ወይም በጥሬ ገንዘብ ሲሸጥ ባለቤቱ የተጣራ ትርፍን በቀጥታ ይመለከታል።',
        },
      ]
    : [
        {
          index: '01.',
          title: 'Stock-In in Seconds (AI Invoice Scan)',
          summary: 'Upload any wholesaler PDF or photo invoice to parse trade names, batches, expiries, and unit cost cleanly.',
        },
        {
          index: '02.',
          title: 'Smart Shelf & FEFO Protection',
          summary: 'Batches automatically queue First-Expired, First-Out so near-expiry packs clear before newer arrivals.',
        },
        {
          index: '03.',
          title: 'Fast Counter POS & Live Owner Sync',
          summary: 'Run 12-second cash or Telebirr checkouts at the counter while owner net profit updates in real time.',
        },
      ];

  const handleSimulateInvoice = () => {
    setInvoiceStatus('SCANNING');
    window.setTimeout(() => {
      setInvoiceStatus('PARSED');
    }, 650);
  };

  const adjustPosQty = (id: string, delta: number) => {
    setPosItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, qty: Math.max(0, Math.min(20, item.qty + delta)) } : item
      )
    );
  };

  const cartRevenue = posItems.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const cartProfit = posItems.reduce(
    (sum, item) => sum + item.qty * (item.unitPrice - item.unitCost),
    0
  );
  const liveOwnerProfit = baseOwnerProfit + cartProfit;

  const handleRecordDemoCheckout = () => {
    if (cartRevenue <= 0) return;
    setBaseOwnerProfit((p) => p + cartProfit);
    setRecordedSalesCount((c) => c + 1);
    setSaleConfirmedFlash(true);
    window.setTimeout(() => setSaleConfirmedFlash(false), 1600);
  };

  // Animated SVG line height percentage (0 -> 0.5 -> 1)
  const lineProgress = activeStep === 0 ? 0.16 : activeStep === 1 ? 0.58 : 1;

  return (
    <section
      id="how-it-works"
      className="py-16 sm:py-20 bg-white border-b border-slate-200 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="text-xs font-medium text-[#059669] mb-2">
            {isAm ? 'ሲስተሙ እንዴት ይሰራል' : 'How the System Works'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight text-balance">
            {isAm
              ? 'ከአቅራቢ ደረሰኝ እስከ መሸጫ ቆጣሪ በሶስት ደረጃዎች።'
              : 'From wholesaler delivery to owner profit in three connected stages.'}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Side: 3 Clickable Stages + Animated SVG Progress Line */}
          <div className="lg:col-span-5 relative pl-8 space-y-4">
            {/* Animated Vertical SVG Track */}
            <svg
              aria-hidden="true"
              className="absolute left-3 top-5 bottom-5 w-1 h-[calc(100%-40px)] overflow-visible"
              viewBox="0 0 2 100"
              preserveAspectRatio="none"
            >
              <line
                x1="1"
                y1="0"
                x2="1"
                y2="100"
                stroke="#E2E8F0"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
              <motion.line
                x1="1"
                y1="0"
                x2="1"
                y2="100"
                stroke="#059669"
                strokeWidth="2.5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                initial={{ pathLength: lineProgress }}
                animate={{ pathLength: lineProgress }}
                transition={SPRING}
              />
            </svg>

            {steps.map((step, idx) => {
              const stepIdx = idx as 0 | 1 | 2;
              const isActive = activeStep === stepIdx;
              const isCompleted = activeStep > stepIdx;
              return (
                <button
                  key={step.index}
                  type="button"
                  onClick={() => setActiveStep(stepIdx)}
                  className={`relative w-full text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F8FAFC] border-emerald-600'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Node marker sitting on SVG rail */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[25px] top-6 w-3.5 h-3.5 rounded-full border-2 transition-colors ${
                      isActive
                        ? 'bg-[#059669] border-white ring-2 ring-emerald-600/30'
                        : isCompleted
                        ? 'bg-[#059669] border-white'
                        : 'bg-white border-slate-300'
                    }`}
                  />

                  <div className="flex items-baseline gap-2.5">
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isActive ? 'text-[#059669]' : 'text-slate-400'
                      }`}
                    >
                      {step.index}
                    </span>
                    <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed mt-1.5 pl-6">
                    {step.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Side: Live Morphing Preview Card */}
          <div className="lg:col-span-7">
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-5 sm:p-6 min-h-[420px] flex flex-col justify-between">
              <AnimatePresence mode="wait">
                {activeStep === 0 && (
                  <motion.div
                    key="pipeline-step-1"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING}
                    className="space-y-4 flex-1 flex flex-col justify-between"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <p className="text-xs text-slate-500">
                          {isAm ? 'ደረጃ 01 · AI የደረሰኝ ቅበላ' : 'Stage 01 · AI Invoice OCR'}
                        </p>
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          {isAm
                            ? 'የአዲስ አበባ መድሃኒት አቅራቢ ደረሰኝ (#EPSS-8841)'
                            : 'Wholesaler Delivery Note (#EPSS-8841)'}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        {invoiceStatus === 'PARSED' && (
                          <button
                            type="button"
                            onClick={() => setInvoiceStatus('IDLE')}
                            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{isAm ? 'ዳግም ጀምር' : 'Reset'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSimulateInvoice}
                          disabled={invoiceStatus === 'SCANNING'}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#059669] hover:bg-emerald-700 disabled:opacity-60 rounded-lg cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <FileUp className="w-3.5 h-3.5" />
                          <span>
                            {invoiceStatus === 'SCANNING'
                              ? isAm
                                ? 'በመቃኘት ላይ...'
                                : 'Parsing Invoice...'
                              : isAm
                              ? 'የደረሰኝ መጫንን ይሞክሩ'
                              : 'Simulate Invoice Upload'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {invoiceStatus === 'IDLE' && (
                      <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-3 my-auto">
                        <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-[#059669] flex items-center justify-center mx-auto">
                          <FileUp className="w-5 h-5" />
                        </div>
                        <p className="font-display text-sm font-semibold text-slate-900">
                          {isAm
                            ? 'የEPSS ወይም የግል አቅራቢ PDF/ፎቶ ደረሰኝ ዝግጁ ነው'
                            : 'Sample Wholesaler PDF / Photo Ready to Extract'}
                        </p>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          {isAm
                            ? 'ከላይ ያለውን "የደረሰኝ መጫንን ይሞክሩ" ቁልፍ በመጫን መድሃኒቶች፣ ባች ቁጥር እና ዋጋ በራስ-ሰር እንዴት እንደሚገቡ ይመልከቱ።'
                            : 'Click "Simulate Invoice Upload" above to watch trade names, batch codes, expiry dates, and unit costs extract automatically.'}
                        </p>
                      </div>
                    )}

                    {invoiceStatus === 'SCANNING' && (
                      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2 my-auto">
                        <p className="font-display text-sm font-semibold text-slate-900">
                          {isAm
                            ? 'የደረሰኝ ሰንጠረዥን በማንበብ ላይ...'
                            : 'Extracting table lines & matching registered brands...'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {isAm ? 'ባች ቁጥር እና የማብቂያ ቀን እየተረጋገጠ ነው' : 'Verifying batch numbers and expiry formats (EC/GC)'}
                        </p>
                      </div>
                    )}

                    {invoiceStatus === 'PARSED' && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={SPRING}
                        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                      >
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                              <tr>
                                <th className="py-2.5 px-3">{isAm ? 'መድሃኒት' : 'Medicine'}</th>
                                <th className="py-2.5 px-3">{isAm ? 'ባች #' : 'Batch #'}</th>
                                <th className="py-2.5 px-3">{isAm ? 'ማብቂያ' : 'Expiry'}</th>
                                <th className="py-2.5 px-3 text-right">{isAm ? 'ብዛት' : 'Qty'}</th>
                                <th className="py-2.5 px-3 text-right">{isAm ? 'ዋጋ' : 'Unit Cost'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {SAMPLE_INVOICE_LINES.map((line, i) => (
                                <motion.tr
                                  key={line.id}
                                  initial={{ opacity: 0, x: -6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ ...SPRING, delay: i * 0.05 }}
                                >
                                  <td className="py-2.5 px-3 font-medium text-slate-900">
                                    {line.medicine}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-slate-700 tabular-nums">
                                    {line.batch}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-slate-700 tabular-nums">
                                    {line.expiry}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums">
                                    {line.qty}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                    {line.unitCost} ETB
                                  </td>
                                </motion.tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="px-3.5 py-2.5 bg-emerald-50/70 border-t border-emerald-200 flex items-center justify-between text-xs">
                          <span className="font-medium text-emerald-800 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                            {isAm ? '4 መድሃኒቶች በተሳካ ሁኔታ ተነበዋል' : '4 invoice rows parsed & ready for Store intake'}
                          </span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            14,400 ETB
                          </span>
                        </div>
                      </motion.div>
                    )}

                    <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                      <span>{isAm ? 'የተመዘገቡ ንግድ ስሞች ብቻ ይገባሉ' : 'Maps to verified registered brand names'}</span>
                      <button
                        type="button"
                        onClick={() => setActiveStep(1)}
                        className="font-semibold text-[#059669] hover:text-emerald-800 cursor-pointer whitespace-nowrap"
                      >
                        {isAm ? 'ቀጣይ፡ የFEFO መደርደሪያ →' : 'Next: Smart Shelf FEFO →'}
                      </button>
                    </div>
                  </motion.div>
                )}

                {activeStep === 1 && (
                  <motion.div
                    key="pipeline-step-2"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING}
                    className="space-y-4 flex-1 flex flex-col justify-between"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                      <div>
                        <p className="text-xs text-slate-500">
                          {isAm ? 'ደረጃ 02 · FEFO ራስ-ሰር ቅደም ተከተል' : 'Stage 02 · First-Expired, First-Out Queue'}
                        </p>
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          Amoxicillin 500mg Capsules — {isAm ? 'ባች ቅደም ተከተል' : 'Active Batch Queue'}
                        </h3>
                      </div>
                      <span className="text-xs text-slate-500">
                        {isAm ? 'ዝርዝር ለማየት ባቹን ይንኩ' : 'Hover or select a batch row'}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {FEFO_SHELF_BATCHES.map((batch) => {
                        const isSelected = selectedBatchId === batch.id;
                        const isNear = batch.status === 'NEAR_EXPIRY';
                        return (
                          <div
                            key={batch.id}
                            onMouseEnter={() => setSelectedBatchId(batch.id)}
                            onClick={() => setSelectedBatchId(batch.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedBatchId(batch.id);
                              }
                            }}
                            className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                              isSelected
                                ? isNear
                                  ? 'bg-amber-50/70 border-amber-400'
                                  : 'bg-white border-emerald-600'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`font-mono text-xs font-bold w-6 h-6 rounded-md flex items-center justify-center tabular-nums shrink-0 ${
                                  batch.rank === 1
                                    ? 'bg-[#D97706] text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                #{batch.rank}
                              </span>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                    {batch.batchNumber}
                                  </span>
                                  <span className="text-xs text-slate-500">·</span>
                                  <span
                                    className={`text-xs font-medium ${
                                      isNear ? 'text-[#D97706]' : 'text-[#059669]'
                                    }`}
                                  >
                                    {isNear
                                      ? isAm
                                        ? 'በ30 ቀን ውስጥ የሚያበቃ'
                                        : 'Near-Expiry (30d)'
                                      : isAm
                                      ? 'ጤናማ ስቶክ'
                                      : 'Healthy Stock'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5">{batch.location}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 text-xs font-mono tabular-nums pl-9 sm:pl-0">
                              <span className="text-slate-600">{batch.expiryLabel}</span>
                              <span className="font-semibold text-slate-900">
                                {batch.qtyPacks} {isAm ? 'ሳጥን' : 'packs'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Interactive Tooltip Inspection Panel */}
                    {(() => {
                      const activeBatch =
                        FEFO_SHELF_BATCHES.find((b) => b.id === selectedBatchId) ||
                        FEFO_SHELF_BATCHES[0];
                      return (
                        <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-start gap-2.5 text-xs text-slate-700">
                          <Info className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                          <div>
                            <span className="font-mono font-semibold text-slate-900">
                              {activeBatch.batchNumber}
                            </span>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span>{isAm ? activeBatch.tooltipAm : activeBatch.tooltipEn}</span>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
                      <span>{isAm ? 'የባች ቁጥጥር በራስ-ሰር ይሰራል' : 'Automatic dispense queue prevents shelf spoilage'}</span>
                      <button
                        type="button"
                        onClick={() => setActiveStep(2)}
                        className="font-semibold text-[#059669] hover:text-emerald-800 cursor-pointer whitespace-nowrap"
                      >
                        {isAm ? 'ቀጣይ፡ የPOS መሸጫ ሙከራ →' : 'Next: Test Counter POS →'}
                      </button>
                    </div>
                  </motion.div>
                )}

                {activeStep === 2 && (
                  <motion.div
                    key="pipeline-step-3"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING}
                    className="space-y-4 flex-1 flex flex-col justify-between"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                      <div>
                        <p className="text-xs text-slate-500">
                          {isAm ? 'ደረጃ 03 · ፈጣን POS እና የባለቤት ትርፍ' : 'Stage 03 · Interactive Counter Checkout'}
                        </p>
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          {isAm ? 'የመሸጫ ቅርጫት እና ቀጥታ ትርፍ' : 'Counter Cart & Live Owner Profit Sync'}
                        </h3>
                      </div>

                      {/* Payment Toggle */}
                      <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setPayMethod('CASH')}
                          className={`relative px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                            payMethod === 'CASH' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {payMethod === 'CASH' && (
                            <motion.span
                              layoutId="pos-demo-pay"
                              transition={SPRING}
                              className="absolute inset-0 bg-slate-100 rounded-md"
                            />
                          )}
                          <Banknote className="w-3.5 h-3.5 relative z-10" />
                          <span className="relative z-10">{isAm ? 'ጥሬ ገንዘብ' : 'Cash'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayMethod('TELEBIRR')}
                          className={`relative px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                            payMethod === 'TELEBIRR' ? 'text-emerald-800' : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {payMethod === 'TELEBIRR' && (
                            <motion.span
                              layoutId="pos-demo-pay"
                              transition={SPRING}
                              className="absolute inset-0 bg-emerald-50 border border-emerald-200 rounded-md"
                            />
                          )}
                          <Smartphone className="w-3.5 h-3.5 relative z-10" />
                          <span className="relative z-10">Telebirr / CBE</span>
                        </button>
                      </div>
                    </div>

                    {/* Interactive Cart Rows */}
                    <div className="space-y-2.5">
                      {posItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {item.batch} · {item.unitPrice} ETB / pack
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                              <button
                                type="button"
                                aria-label={`Decrease ${item.name} quantity`}
                                onClick={() => adjustPosQty(item.id, -1)}
                                className="p-2 text-slate-600 hover:text-slate-950 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono text-xs font-bold text-slate-900 tabular-nums">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase ${item.name} quantity`}
                                onClick={() => adjustPosQty(item.id, 1)}
                                className="p-2 text-slate-600 hover:text-slate-950 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums min-w-[80px] text-right">
                              {(item.qty * item.unitPrice).toLocaleString()} ETB
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Live Counter vs Owner Net Profit Output */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-white border border-slate-200">
                        <p className="text-xs text-slate-500">
                          {isAm ? 'የደንበኛ ሂሳብ' : 'Customer Checkout Total'} ({payMethod === 'TELEBIRR' ? 'Telebirr / CBE' : 'Cash'})
                        </p>
                        <div className="flex items-baseline justify-between mt-1">
                          <span className="font-mono text-xl font-bold text-slate-950 tabular-nums">
                            {cartRevenue.toLocaleString()} ETB
                          </span>
                          <button
                            type="button"
                            onClick={handleRecordDemoCheckout}
                            disabled={cartRevenue <= 0}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#059669] hover:bg-emerald-700 disabled:opacity-50 rounded-lg cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>
                              {saleConfirmedFlash
                                ? isAm
                                  ? 'ተመዝግቧል'
                                  : 'Posted!'
                                : isAm
                                ? 'ሽያጭ መዝግብ'
                                : 'Complete Sale'}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                        <p className="text-xs text-emerald-800">
                          {isAm ? 'የባለቤት የቀጥታ የተጣራ ትርፍ' : 'Owner Live Net Profit'} · #{recordedSalesCount}
                        </p>
                        <div className="flex items-baseline justify-between mt-1">
                          <span className="font-mono text-xl font-bold text-[#059669] tabular-nums">
                            {liveOwnerProfit.toLocaleString()} ETB
                          </span>
                          <span className="font-mono text-xs font-semibold text-emerald-800 tabular-nums">
                            +{cartProfit.toLocaleString()} ETB
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
                      <span>{isAm ? '+ / - በመጫን የትርፍ ለውጡን ይመልከቱ' : 'Click + / - above to see live owner profit update'}</span>
                      <button
                        type="button"
                        onClick={() => setActiveStep(0)}
                        className="font-semibold text-slate-700 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        {isAm ? 'ወደ ደረጃ 01 ተመለስ' : 'Replay from Stage 01'}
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
