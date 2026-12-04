import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Building2, Check, ArrowRight } from 'lucide-react';
import { PRICING_TIERS } from './landingData';
import { SubscriptionPlan, User } from '../../types/pharmacy';

interface Act4PricingCalculatorProps {
  language: 'en' | 'am';
  currentUser: User | null;
  onEnterApp: () => void;
  onOpenRegister: (plan?: SubscriptionPlan) => void;
}

const SPRING = { type: 'spring' as const, stiffness: 120, damping: 22 };

export const Act4PricingCalculator: React.FC<Act4PricingCalculatorProps> = ({
  language,
  currentUser,
  onEnterApp,
  onOpenRegister,
}) => {
  const isAm = language === 'am';
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [branches, setBranches] = useState<number>(2);

  const recommendedTierId =
    branches <= 1 ? 'starter' : branches <= 5 ? 'growth' : 'enterprise';

  return (
    <section
      id="pricing"
      className="py-16 sm:py-20 bg-white border-b border-slate-200 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#059669] mb-2">
              {isAm ? 'ተለዋዋጭ የዋጋ ስሌት በETB' : 'Interactive Pricing & Branch Calculator'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight text-balance">
              {isAm
                ? 'በቅርንጫፎችዎ ብዛት ልክ ግልፅ ወርሃዊ ዋጋ ይምረጡ።'
                : 'Transparent plans in Ethiopian Birr that scale with your branches.'}
            </h2>
          </div>

          {/* Monthly vs Annual (Save 20%) Spring Toggle */}
          <div
            role="tablist"
            aria-label="Billing frequency"
            className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={billingCycle === 'MONTHLY'}
              onClick={() => setBillingCycle('MONTHLY')}
              className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                billingCycle === 'MONTHLY' ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {billingCycle === 'MONTHLY' && (
                <motion.span
                  layoutId="pricing-cycle-pill"
                  transition={SPRING}
                  className="absolute inset-0 bg-white border border-slate-200 rounded-md"
                />
              )}
              <span className="relative z-10">{isAm ? 'ወርሃዊ' : 'Monthly'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billingCycle === 'ANNUAL'}
              onClick={() => setBillingCycle('ANNUAL')}
              className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                billingCycle === 'ANNUAL' ? 'text-[#059669]' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {billingCycle === 'ANNUAL' && (
                <motion.span
                  layoutId="pricing-cycle-pill"
                  transition={SPRING}
                  className="absolute inset-0 bg-white border border-emerald-200 rounded-md"
                />
              )}
              <span className="relative z-10">
                {isAm ? 'ዓመታዊ (20% ቅናሽ)' : 'Annual (Save 20%)'}
              </span>
            </button>
          </div>
        </div>

        {/* Interactive Branch Count Slider */}
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-5 sm:p-6 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#059669] flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <label
                  htmlFor="branch-count-slider"
                  className="font-display text-sm font-semibold text-slate-950 block"
                >
                  {isAm ? 'የፋርማሲ ቅርንጫፎች ብዛት' : 'Number of Pharmacy Branches'}
                </label>
                <p className="text-xs text-slate-500">
                  {isAm
                    ? 'በቅርንጫፍ ብዛት ተስማሚውን ፕላን እና ወርሃዊ ክፍያ በቀጥታ ያስሉ'
                    : 'Slide from 1 to 10 locations to see dynamic ETB pricing and best-fit tier.'}
                </p>
              </div>
            </div>

            <div className="flex items-baseline gap-2 self-start sm:self-auto bg-white px-4 py-2 rounded-xl border border-slate-200">
              <span className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
                {branches}
              </span>
              <span className="text-xs font-medium text-slate-600">
                {branches === 1
                  ? isAm
                    ? 'ቅርንጫፍ'
                    : 'Branch'
                  : isAm
                  ? 'ቅርንጫፎች'
                  : 'Branches'}
              </span>
            </div>
          </div>

          <input
            id="branch-count-slider"
            type="range"
            min={1}
            max={10}
            step={1}
            value={branches}
            onChange={(e) => setBranches(Number(e.target.value))}
            className="w-full accent-[#059669] cursor-pointer"
          />

          <div className="flex items-center justify-between mt-2 text-xs font-mono text-slate-500 tabular-nums">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setBranches(num)}
                className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                  branches === num
                    ? 'font-bold text-[#059669] bg-emerald-50'
                    : 'hover:text-slate-900'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PRICING_TIERS.map((tier) => {
            const extraBranches = Math.max(0, branches - tier.includedBranches);
            const rawMonthly = tier.baseMonthlyEtb + extraBranches * tier.perExtraBranchEtb;
            const effectiveMonthly =
              billingCycle === 'ANNUAL' ? Math.round(rawMonthly * 0.8) : rawMonthly;
            const annualSavings = Math.round(rawMonthly * 12 * 0.2);

            const isBestFit = tier.id === recommendedTierId;
            const isMostPopular = tier.id === 'growth';

            return (
              <motion.div
                key={tier.id}
                layout
                transition={SPRING}
                className={`rounded-2xl p-6 flex flex-col justify-between border transition-colors ${
                  isBestFit
                    ? 'border-[#059669] bg-[#F8FAFC] ring-1 ring-[#059669]/20'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-slate-950">
                      {isAm ? tier.nameAm : tier.name}
                    </h3>
                    <span className="text-xs font-semibold text-[#059669] whitespace-nowrap">
                      {isBestFit
                        ? isAm
                          ? `ለ${branches} ቅርንጫፍ ተመራጭ`
                          : `Best Fit · ${branches} ${branches === 1 ? 'Branch' : 'Branches'}`
                        : isMostPopular
                        ? isAm
                          ? tier.badgeAm
                          : tier.badge
                        : null}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {isAm ? tier.descriptionAm : tier.description}
                  </p>

                  <div className="mt-5 pb-5 border-b border-slate-200">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-bold text-slate-950 tabular-nums">
                        {effectiveMonthly.toLocaleString()}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        ETB / {isAm ? 'ወር' : 'month'}
                      </span>
                    </div>

                    <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-1.5">
                      {extraBranches === 0
                        ? isAm
                          ? `እስከ ${tier.includedBranches} ቅርንጫፎችን ያካትታል`
                          : `Includes up to ${tier.includedBranches} ${tier.includedBranches === 1 ? 'branch' : 'branches'}`
                        : isAm
                        ? `መሰረታዊ + ${extraBranches} ተጨማሪ ቅርንጫፍ`
                        : `Base + ${extraBranches} additional ${extraBranches === 1 ? 'branch' : 'branches'}`}
                      {billingCycle === 'ANNUAL' && (
                        <span className="text-[#059669] font-semibold">
                          {' '}
                          · Save {annualSavings.toLocaleString()} ETB/yr
                        </span>
                      )}
                    </p>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                    {(isAm ? tier.featuresAm : tier.features).map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => (currentUser ? onEnterApp() : onOpenRegister(tier.planId))}
                  className={`mt-7 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    isBestFit
                      ? 'bg-[#059669] hover:bg-emerald-700 text-white'
                      : 'bg-white hover:bg-slate-50 text-slate-900 border border-slate-300'
                  }`}
                >
                  <span>
                    {currentUser
                      ? isAm
                        ? 'ወደ ዳሽቦርድ ግባ'
                        : 'Open Workspace'
                      : isAm
                      ? 'በዚህ ፕላን ይጀምሩ'
                      : `Choose ${tier.name}`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
