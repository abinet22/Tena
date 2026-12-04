import React, { useState } from 'react';
import { ArrowRight, Globe, LogOut, ShieldCheck } from 'lucide-react';
import { Tenant, User, SubscriptionPlan } from '../types/pharmacy';

interface LandingPageViewProps {
  onEnterApp: () => void;
  onOpenLogin: () => void;
  onOpenRegister: (plan?: SubscriptionPlan) => void;
  onOpenSaasAdmin: () => void;
  onLogout?: () => void;
  currentUser: User | null;
  currentTenant: Tenant;
  language: 'en' | 'am';
  onToggleLanguage: () => void;
}

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  onEnterApp,
  onOpenLogin,
  onOpenRegister,
  onOpenSaasAdmin,
  onLogout,
  currentUser,
  currentTenant,
  language,
  onToggleLanguage,
}) => {
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const isAm = language === 'am';

  const capabilities = [
    {
      num: '01',
      title: isAm ? 'FEFO መሸጫና የባች ቁጥጥር' : 'FEFO Dispensing & Point of Sale',
      body: isAm
        ? 'ቀድመው የሚያበቁ መድሃኒቶችን በራስ-ሰር ቅድሚያ በመስጠት ሽያጭን ያፋጥናል፤ የቴሌብር፣ ሲቢኢ ብር እና የብድር ሽያጭ ይመዘግባል።'
        : 'Automatically prioritizes earliest-expiring batches at the counter with Telebirr, CBE Birr, cash, and credit checkout.',
    },
    {
      num: '02',
      title: isAm ? 'መጋዘንና ቅርንጫፍ ስቶክ' : 'Store & Multi-Branch Inventory',
      body: isAm
        ? 'የመጋዘን (Store) እና የመሸጫ (Dispensary) ስቶክን ለይቶ ይከታተላል፤ በቅርንጫፎች መካከል የእቃ ዝውውርን ያቀላጥፋል።'
        : 'Separates bulk warehouse storage from retail dispensing counters with tracked inter-branch stock transfers.',
    },
    {
      num: '03',
      title: isAm ? 'የደረሰኝ OCR ስካን' : 'Invoice & Receipt Table OCR',
      body: isAm
        ? 'የአቅራቢዎችን ደረሰኝ ምስል ወይም PDF በመጫን የመድሃኒት ስም፣ ባች፣ ማብቂያ ቀን እና ብዛት በቀጥታ ወደ ስቶክ ያስገባል።'
        : 'Upload supplier invoice images or PDFs to extract trade names, batch numbers, expiry dates, and quantities directly into stock.',
    },
    {
      num: '04',
      title: isAm ? 'EFDA ሪፖርቶችና የቀን መቁጠሪያ' : 'EFDA Compliance & Dual Calendar',
      body: isAm
        ? 'የኢትዮጵያ (EC) እና የፈረንጅ (GC) ቀናትን በአንድነት ይጠቀማል፤ የEFDA የፍተሻ PDF ሪፖርቶችን በአንድ ክሊክ ያዘጋጃል።'
        : 'Displays Ethiopian (EC) and Gregorian (GC) dates across receipts, batch expiry tracking, and one-click EFDA inspection PDFs.',
    },
  ];

  const roleViews = [
    {
      role: isAm ? 'ዋና አስተዳዳሪ' : 'Administrator',
      scope: isAm
        ? 'የሰራተኞች አስተዳደር፣ ፈቃዶች፣ የቅርንጫፍ ሪፖርቶች እና ሙሉ የኦዲት መዝገብ።'
        : 'Staff accounts, role permissions, branch reports, and full compliance audit trail.',
    },
    {
      role: isAm ? 'የስቶክ አስተዳዳሪ' : 'Inventory Manager',
      scope: isAm
        ? 'የመጋዘን ስቶክ፣ ግዢ (GRN)፣ OCR ደረሰኝ ቅበላ፣ አቅራቢዎች እና የዝውውር ቁጥጥር።'
        : 'Store stock register, purchasing & GRN intake, OCR receipt scanning, and stock transfers.',
    },
    {
      role: isAm ? 'የሽያጭ አስተዳዳሪ' : 'Sales Manager',
      scope: isAm
        ? 'ዕለታዊ ሽያጭ፣ የደንበኞች ብድር፣ የገቢ ሪፖርቶች እና የመሸጫ እቃ ጥያቄ።'
        : 'Daily counter sales, customer credit accounts, revenue reports, and replenishment requests.',
    },
    {
      role: isAm ? 'ፋርማሲስት / ገንዘብ ተቀባይ' : 'Pharmacist & Cashier',
      scope: isAm
        ? 'ፈጣን POS መሸጫ፣ የባች ማብቂያ ቁጥጥር፣ ደረሰኝ እና የመሸጫ ክምችት መከታተያ።'
        : 'Streamlined dispensing POS, FEFO expiry safety, patient receipts, and counter stock checks.',
    },
  ];

  const plans: {
    id: SubscriptionPlan;
    name: string;
    audience: string;
    monthly: number;
    annualMonthly: number;
    details: string[];
    featured?: boolean;
  }[] = [
    {
      id: 'STARTER',
      name: isAm ? 'መጀመሪያ (Starter)' : 'Starter',
      audience: isAm ? 'ለአንድ የማህበረሰብ ፋርማሲ' : 'For single community drugstores',
      monthly: 2500,
      annualMonthly: 2075,
      details: [
        isAm ? '1 የመሸጫ ቦታ እና 1 መጋዘን' : '1 dispensary & 1 store room',
        isAm ? 'FEFO POS እና ደረሰኞች' : 'FEFO POS & Telebirr / CBE billing',
        isAm ? 'EFDA የማብቂያ ቀን ሪፖርት' : 'EFDA expiry reports & audit log',
      ],
    },
    {
      id: 'PROFESSIONAL',
      name: isAm ? 'ፕሮፌሽናል (Professional)' : 'Professional',
      audience: isAm ? 'ለማደግ ላይ ያሉ ባለብዙ ቅርንጫፍ ፋርማሲዎች' : 'For growing multi-branch pharmacies',
      monthly: 4900,
      annualMonthly: 4070,
      featured: true,
      details: [
        isAm ? 'እስከ 3 ቅርንጫፎች እና ማዕከላዊ መጋዘን' : 'Up to 3 branches + central warehouse',
        isAm ? 'የደረሰኝ OCR ስካን እና ባለብዙ እቃ GRN' : 'Receipt OCR table scan & multi-item GRN',
        isAm ? 'የሰራተኛ ሚና እና ቅርንጫፍ ቁጥጥር' : 'Role-based staff & branch access control',
      ],
    },
    {
      id: 'ENTERPRISE',
      name: isAm ? 'ኢንተርፕራይዝ (Enterprise)' : 'Enterprise',
      audience: isAm ? 'ለሆስፒታል ፋርማሲዎች እና ሰንሰለቶች' : 'For hospital pharmacies & retail chains',
      monthly: 9500,
      annualMonthly: 7885,
      details: [
        isAm ? 'ያልተገደቡ ቅርንጫፎች እና መጋዘኖች' : 'Unlimited branches & storage warehouses',
        isAm ? 'የተጠቃለለ የፋይናንስ እና ስቶክ ሪፖርት' : 'Consolidated financial & stock exports',
        isAm ? 'ቅድሚያ የቴክኒክ ድጋፍ' : 'Dedicated onboarding & priority support',
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Tena<span className="text-emerald-700">Pharm</span>
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#operations" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {isAm ? 'አሰራር' : 'Operations'}
            </a>
            <a href="#roles" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {isAm ? 'ሚናዎች' : 'Role Workspaces'}
            </a>
            <a href="#pricing" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {isAm ? 'ዋጋ' : 'Pricing'}
            </a>
          </nav>

          {/* Zone 3: Session-aware primary action */}
          <div className="flex items-center gap-4 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={onEnterApp}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <span>{isAm ? 'ወደ ዳሽቦርድ' : 'Open Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="text-sm font-semibold text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAm ? 'ግባ' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRegister('PROFESSIONAL')}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAm ? 'ፋርማሲ መዝግብ' : 'Register'}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top" className="flex-1">
        <section className="border-b border-slate-200/80 bg-slate-50/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="text-xs font-medium text-slate-500 flex items-center gap-2">
                  <span>{isAm ? 'የኢትዮጵያ ፋርማሲ አስተዳደር' : 'Ethiopian Pharmacy Management'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{isAm ? 'EFDA እና FEFO ዝግጁ' : 'EFDA & FEFO Ready'}</span>
                </div>

                <h1
                  className="font-display font-bold text-slate-950 tracking-tight leading-[1.12] text-balance"
                  style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.25rem)' }}
                >
                  {isAm
                    ? 'ግልፅ እና ቀላል የፋርማሲ አስተዳደር ሲስተም።'
                    : 'Calm, accurate pharmacy operations in one workspace.'}
                </h1>

                <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                  {isAm
                    ? 'መድሃኒቶችን በFEFO ቅደም ተከተል ይሽጡ፣ የመጋዘንና የቅርንጫፍ ስቶክን ይቆጣጠሩ፣ እንዲሁም የEFDA ሪፖርቶችን ያለ ውስብስብነት ያዘጋጁ።'
                    : 'Dispense with automatic FEFO batch selection, manage store and branch inventory, scan supplier invoices with OCR, and produce EFDA compliance reports without clutter.'}
                </p>

                {/* Primary Session-Aware Actions */}
                {currentUser ? (
                  <div className="pt-2 space-y-4">
                    <div className="p-4 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {isAm ? 'ንቁ ክፍለ ጊዜ (Signed in)' : 'Active session'}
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
                          className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <span>{isAm ? 'ዳሽቦርድ ክፈት' : 'Continue to Workspace'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        {onLogout && (
                          <button
                            type="button"
                            onClick={onLogout}
                            className="px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 bg-white rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                            title={isAm ? 'ውጣ' : 'Sign out'}
                          >
                            <LogOut className="w-4 h-4" />
                            <span>{isAm ? 'ውጣ' : 'Sign Out'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <span>{isAm ? 'ወደ መለያዎ ይግቡ' : 'Sign In to Pharmacy'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenRegister('PROFESSIONAL')}
                      className="px-6 py-3 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap"
                    >
                      <span>{isAm ? 'አዲስ ፋርማሲ ይመዝግቡ' : 'Register New Pharmacy'}</span>
                    </button>
                  </div>
                )}

                <div className="pt-4 border-t border-slate-200/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>{isAm ? 'ቴሌብር እና ሲቢኢ ብር' : 'Telebirr & CBE Birr'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{isAm ? 'የኢትዮጵያ እና ፈረንጅ ቀን (EC/GC)' : 'Dual EC / GC Calendar'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{isAm ? 'ባለብዙ ቅርንጫፍ' : 'Multi-Branch Ready'}</span>
                </div>
              </div>

              {/* Hero Editorial Visual */}
              <div className="lg:col-span-6">
                <div className="w-full h-full min-h-[280px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-slate-200/90 bg-slate-100">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/hero_modern_pharmacy_1796310195465.jpg"
                      alt="Modern organized pharmacy interior and dispensing counter"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-slate-100">
                      <ShieldCheck className="w-10 h-10 text-emerald-700 mb-3" />
                      <p className="font-display font-semibold text-slate-900">TenaPharm Clinical Workspace</p>
                      <p className="text-xs text-slate-500 mt-1">FEFO Dispensing · Multi-Branch Store · EFDA Compliance</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Operations (Editorial Numbered List) */}
        <section id="operations" className="py-16 sm:py-20 border-b border-slate-200/80 bg-white scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl mb-12">
              <p className="text-xs font-medium text-emerald-700 mb-2">
                {isAm ? 'ዋና የስራ ሂደቶች' : 'Core Operations'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight text-balance">
                {isAm ? 'ለዕለታዊ የፋርማሲ ስራ የሚያስፈልጉ ብቻ።' : 'Built around daily pharmacy workflows.'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
              {capabilities.map((item) => (
                <div key={item.num} className="pt-5 border-t border-slate-200">
                  <div className="flex items-baseline gap-3 mb-2">
                    <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                      {item.num}.
                    </span>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed pl-7">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Role-Specific Workspaces */}
        <section id="roles" className="py-16 sm:py-20 border-b border-slate-200/80 bg-slate-50/70 scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl mb-10">
              <p className="text-xs font-medium text-emerald-700 mb-2">
                {isAm ? 'በሚና የተለየ አሰራር' : 'Role-Focused Access'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight text-balance">
                {isAm ? 'እያንዳንዱ ሰራተኛ የሚመለከተውን ብቻ ያያል።' : 'Every role sees only the tools it needs.'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {roleViews.map((rv) => (
                <div
                  key={rv.role}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 mb-2">
                      {rv.role}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {rv.scope}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="py-16 sm:py-20 bg-white scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-xs font-medium text-emerald-700 mb-2">
                  {isAm ? 'የደንበኝነት ዋጋ' : 'Pricing'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                  {isAm ? 'ግልፅ ወርሃዊ ክፍያ በኢትዮጵያ ብር።' : 'Simple plans in Ethiopian Birr.'}
                </h2>
              </div>

              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
                <button
                  type="button"
                  onClick={() => setBillingCycle('MONTHLY')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    billingCycle === 'MONTHLY'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isAm ? 'ወርሃዊ' : 'Monthly'}
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('ANNUAL')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    billingCycle === 'ANNUAL'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isAm ? 'ዓመታዊ (17% ቅናሽ)' : 'Annual (Save 17%)'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {plans.map((plan) => {
                const price = billingCycle === 'MONTHLY' ? plan.monthly : plan.annualMonthly;
                return (
                  <div
                    key={plan.id}
                    className={`rounded-xl p-6 flex flex-col justify-between border ${
                      plan.featured
                        ? 'border-emerald-600 bg-slate-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          {plan.name}
                        </h3>
                        {plan.featured && (
                          <span className="text-xs font-medium text-emerald-700">
                            {isAm ? 'ተመራጭ' : 'Recommended'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{plan.audience}</p>

                      <div className="mt-5 pb-5 border-b border-slate-200 flex items-baseline gap-1.5">
                        <span className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
                          {price.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-500">
                          ETB / {isAm ? 'ወር' : 'month'}
                        </span>
                      </div>

                      <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                        {plan.details.map((line) => (
                          <li key={line} className="flex items-start gap-2">
                            <span className="text-emerald-700 font-semibold mt-0.5" aria-hidden="true">–</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => (currentUser ? onEnterApp() : onOpenRegister(plan.id))}
                      className={`mt-7 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        plan.featured
                          ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                          : 'bg-white hover:bg-slate-50 text-slate-900 border border-slate-300'
                      }`}
                    >
                      {currentUser
                        ? isAm
                          ? 'ወደ ዳሽቦርድ ግባ'
                          : 'Open Workspace'
                        : isAm
                        ? 'ይህን ፕላን ይምረጡ'
                        : 'Register with Plan'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-slate-800">TenaPharm</span>
            <span aria-hidden="true">·</span>
            <span>{isAm ? 'የኢትዮጵያ ፋርማሲ አስተዳደር ሲስተም' : 'Pharmacy Management System'}</span>
          </div>

          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'አማርኛ' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSaasAdmin}
              className="text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
            >
              {isAm ? 'የፕላትፎርም አስተዳደር' : 'Platform Admin'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
