import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  LogOut,
  Play,
} from 'lucide-react';
import { SubscriptionPlan, Tenant, User } from '../../types/pharmacy';

interface Act1HeroSandboxProps {
  language: 'en' | 'am';
  currentUser: User | null;
  currentTenant: Tenant;
  onStartFreeTrial: (plan?: SubscriptionPlan) => void;
  onOpenLogin: () => void;
  onEnterApp: () => void;
  onLogout?: () => void;
  onTestDemo: () => void;
}

const SPRING = { type: 'spring' as const, stiffness: 120, damping: 22 };

export const Act1HeroSandbox: React.FC<Act1HeroSandboxProps> = ({
  language,
  currentUser,
  currentTenant,
  onStartFreeTrial,
  onOpenLogin,
  onEnterApp,
  onLogout,
  onTestDemo,
}) => {
  const isAm = language === 'am';
  const [heroMode, setHeroMode] = useState<'WITHOUT' | 'WITH'>('WITH');

  const withoutAlerts = isAm
    ? [
        {
          title: '14 ሳጥን አሞክሲሲሊን ሳይታወቅ ጊዜው አለፈበት',
          detail: 'በመደርደሪያ ጀርባ ተረስቶ የተገኘ · ቦሌ ዋና ቅርንጫፍ',
          metric: '-18,900 ETB',
        },
        {
          title: 'ገንዘብ ተቀባይ የባች ዋጋ ለማጣራት 3 ደቂቃ ጠበቀ',
          detail: 'የደንበኛ ወረፋ በመሸጫ ቁጥር 2 ላይ ተጨናነቀ',
          metric: '3m 12s',
        },
        {
          title: 'በእጅ በተቆጠረ ስቶክ እና በኤክሴል መካከል ልዩነት ተገኘ',
          detail: 'ኦሜፕራዞል 20mg እና ፓራሲታሞል 500mg አልተጣጣሙም',
          metric: '-24 Boxes',
        },
      ]
    : [
        {
          title: '14 boxes of Amoxicillin expired unnoticed',
          detail: 'Found behind newer cartons · Bole Main Branch',
          metric: '-18,900 ETB',
        },
        {
          title: 'Cashier waiting 3 mins to check batch price',
          detail: 'Line stalled at Dispensary Counter 02',
          metric: '3m 12s',
        },
        {
          title: 'Manual stock count mismatch',
          detail: 'Paper tally vs. Excel sheet off by 24 packs',
          metric: '-24 Packs',
        },
      ];

  const withMetrics = isAm
    ? [
        {
          title: 'በFEFO ቅደም ተከተል · 0 የማብቂያ ኪሳራ',
          detail: 'አዲስ ስቶክ ከመሸጡ በፊት ቀድሞ የሚያበቃው በራስ-ሰር ይመረጣል',
          value: '100% FEFO',
        },
        {
          title: '12 ሰከንድ የሞባይል መኒ እና ጥሬ ገንዘብ ሽያጭ',
          detail: 'ቴሌብር፣ ሲቢኢ ብር እና ደረሰኝ በአንድ ስክሪን',
          value: '12s POS',
        },
        {
          title: 'የቅርንጫፎች ቀጥታ ስቶክ ግንኙነት',
          detail: 'ቦሌ ዋና እና መገናኛ ቅርንጫፎች በሰከንድ ተመሳስለዋል',
          value: 'Live Sync',
        },
      ]
    : [
        {
          title: 'FEFO Auto-Sorted · 0 Expired Loss',
          detail: 'Batch AMX-25-118 queued first before new shelf stock',
          value: '100% FEFO',
        },
        {
          title: '12-Second Mobile Money & Cash Checkout',
          detail: 'Telebirr, CBE Birr, and dual-calendar receipt in one screen',
          value: '12s POS',
        },
        {
          title: 'Real-Time Branch Sync',
          detail: 'Bole Main Store synced with Dispensary & Megenagna',
          value: 'Live Sync',
        },
      ];

  return (
    <section className="border-b border-slate-200 bg-[#F8FAFC]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Core Proposition */}
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-emerald-700 tracking-tight flex items-center gap-2">
              <span>{isAm ? 'ለዘመናዊ ፋርማሲዎች የተሰራ' : 'Built for modern pharmacies'}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-500">
                {isAm ? 'ኢትዮጵያ · EFDA እና FEFO ዝግጁ' : 'Ethiopia · EFDA & FEFO Ready'}
              </span>
            </p>

            <h1
              className="font-display font-bold text-slate-950 tracking-tight leading-[1.1] text-balance"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.45rem)' }}
            >
              {isAm
                ? 'በጊዜው ባለፈባቸው መድሃኒቶች እና ዘገምተኛ ሽያጭ ትርፍዎን ማጣት ያቁሙ'
                : 'Stop losing profit to expired stock and slow counters'}
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {isAm
                ? 'ቲናፋርም (TenaPharm) የአቅራቢ ደረሰኞችን በAI በመቃኘት ስቶክን ይመዘግባል፣ በFEFO ቅደም ተከተል ኪሳራን ይከላከላል፣ እንዲሁም ሁሉንም ቅርንጫፎች በቀጥታ ያገናኛል።'
                : 'Replace fragile paper tallies and Excel sheets with live FEFO batch control, 12-second Telebirr checkout, AI wholesaler invoice intake, and instant multi-branch visibility in ETB.'}
            </p>

            {currentUser ? (
              <div className="pt-2 space-y-3">
                <div className="p-4 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      {isAm ? 'ንቁ መለያ' : 'Active pharmacy session'}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {currentUser.fullName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {currentUser.isPlatformAdmin ? 'Platform Super Admin' : currentTenant.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={onEnterApp}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <span>{isAm ? 'ወደ ዳሽቦርድ' : 'Open Dashboard'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    {onLogout && (
                      <button
                        type="button"
                        onClick={onLogout}
                        className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-950 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{isAm ? 'ውጣ' : 'Sign Out'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-1 space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onStartFreeTrial('PROFESSIONAL')}
                    className="px-6 py-3 text-sm font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <span>{isAm ? 'ነፃ ሙከራ ይጀምሩ' : 'Start Free Trial'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTestDemo}
                    className="px-5 py-3 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{isAm ? 'ሲስተሙን እዚህ ይሞክሩ' : 'Test Interactive Demo'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="font-semibold text-slate-700 hover:text-emerald-700 underline underline-offset-4 cursor-pointer"
                  >
                    {isAm ? 'ቀድሞ መለያ አለዎት? ይግቡ' : 'Already registered? Sign In'}
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>{isAm ? 'የ30 ቀን ነፃ ሙከራ' : '30-day pharmacy trial'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{isAm ? 'በETB የሚሰላ' : 'Billed in ETB'}</span>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Interactive Hero Sandbox */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between h-full">
              {/* Header Bar + Spring Mode Switch */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {isAm ? 'የቀጥታ ሁኔታ ማነፃፀሪያ' : 'Bole Main Branch · Operational Sandbox'}
                  </p>
                  <h2 className="font-display text-sm font-semibold text-slate-900 mt-0.5">
                    {heroMode === 'WITHOUT'
                      ? isAm
                        ? 'ያለ ሲስተም (ወረቀት እና ኤክሴል)'
                        : 'Manual Paper & Spreadsheets'
                      : isAm
                      ? 'ከቲናፋርም ጋር (ቀጥታ ቁጥጥር)'
                      : 'TenaPharm Live Pharmacy Control'}
                  </h2>
                </div>

                {/* Spring Shared-Element Toggle */}
                <div
                  role="tablist"
                  aria-label="Compare pharmacy mode"
                  className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 self-start sm:self-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={heroMode === 'WITHOUT'}
                    onClick={() => setHeroMode('WITHOUT')}
                    className={`relative px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      heroMode === 'WITHOUT' ? 'text-rose-700' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {heroMode === 'WITHOUT' && (
                      <motion.span
                        layoutId="hero-mode-pill"
                        transition={SPRING}
                        className="absolute inset-0 bg-white border border-rose-200 rounded-md"
                      />
                    )}
                    <span className="relative z-10">
                      {isAm ? 'ያለ ሲስተም' : 'Without System'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={heroMode === 'WITH'}
                    onClick={() => setHeroMode('WITH')}
                    className={`relative px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      heroMode === 'WITH' ? 'text-emerald-800' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {heroMode === 'WITH' && (
                      <motion.span
                        layoutId="hero-mode-pill"
                        transition={SPRING}
                        className="absolute inset-0 bg-white border border-emerald-200 rounded-md"
                      />
                    )}
                    <span className="relative z-10">
                      {isAm ? 'ከTenaPharm ጋር' : 'With TenaPharm'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Morphing Cards Container */}
              <div className="py-5 flex-1 flex flex-col justify-center">
                <AnimatePresence mode="wait">
                  {heroMode === 'WITHOUT' ? (
                    <motion.div
                      key="without-system"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={SPRING}
                      className="space-y-3"
                    >
                      {withoutAlerts.map((alert, idx) => (
                        <motion.div
                          key={alert.title}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ ...SPRING, delay: idx * 0.05 }}
                          className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-white border border-rose-200 flex items-center justify-center text-rose-600 shrink-0 mt-0.5">
                              {idx === 1 ? (
                                <Clock className="w-4 h-4" />
                              ) : (
                                <AlertTriangle className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 leading-snug">
                                {alert.title}
                              </p>
                              <p className="text-xs text-slate-600 mt-0.5">{alert.detail}</p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-semibold text-rose-700 tabular-nums shrink-0 pt-0.5">
                            {alert.metric}
                          </span>
                        </motion.div>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="with-system"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={SPRING}
                      className="space-y-3"
                    >
                      {withMetrics.map((item, idx) => (
                        <motion.div
                          key={item.title}
                          initial={{ opacity: 0, x: 10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ ...SPRING, delay: idx * 0.05 }}
                          className="p-3.5 rounded-xl border border-emerald-200/90 bg-emerald-50/40 flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-white border border-emerald-200 flex items-center justify-center text-[#059669] shrink-0 mt-0.5">
                              {idx === 0 ? (
                                <ShieldCheck className="w-4 h-4" />
                              ) : idx === 1 ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <RefreshCw className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 leading-snug">
                                {item.title}
                              </p>
                              <p className="text-xs text-slate-600 mt-0.5">{item.detail}</p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#059669] tabular-nums shrink-0 pt-0.5">
                            {item.value}
                          </span>
                        </motion.div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Bottom Summary Strip (Quiet Unboxed Metadata) */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-500">
                  <span>{heroMode === 'WITHOUT' ? (isAm ? 'ወርሃዊ ግምታዊ ኪሳራ' : 'Est. monthly leakage') : (isAm ? 'የዛሬ የተጠበቀ ትርፍ' : 'Protected today')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {heroMode === 'WITHOUT' ? '-42,300 ETB' : '+48,750 ETB'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setHeroMode((m) => (m === 'WITH' ? 'WITHOUT' : 'WITH'))}
                  className="text-xs font-semibold text-[#059669] hover:text-emerald-800 cursor-pointer whitespace-nowrap"
                >
                  {heroMode === 'WITHOUT'
                    ? isAm
                      ? 'TenaPharm መፍትሄን ይመልከቱ →'
                      : 'Switch to TenaPharm →'
                    : isAm
                    ? 'ከወረቀት አሰራር ጋር ያወዳድሩ'
                    : 'Compare with paper'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
