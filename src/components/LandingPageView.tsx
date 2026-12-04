import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Tenant, User, SubscriptionPlan } from '../types/pharmacy';
import { Act1HeroSandbox } from './landing/Act1HeroSandbox';
import { Act2Pipeline } from './landing/Act2Pipeline';
import { Act3FunctionsExplorer } from './landing/Act3FunctionsExplorer';
import { Act4PricingCalculator } from './landing/Act4PricingCalculator';
import { Act5FaqFooter } from './landing/Act5FaqFooter';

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

const SPRING = { type: 'spring' as const, stiffness: 120, damping: 22 };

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
  const isAm = language === 'am';

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Sticky Minimalist 3-Zone Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#E2E8F0]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Left Zone: Geometric Cross/Capsule Brand Mark + TenaPharm */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('top');
            }}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="8" fill="#059669" />
              {/* Capsule / clinical cross geometry */}
              <rect x="11.5" y="6.5" width="5" height="15" rx="2.5" fill="#FFFFFF" />
              <rect x="6.5" y="11.5" width="15" height="5" rx="2.5" fill="#FFFFFF" />
              <circle cx="14" cy="14" r="1.4" fill="#059669" />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
              Tena<span className="text-[#059669]">Pharm</span>
            </span>
          </a>

          {/* Center Zone: Single-line Smooth-Scroll Links */}
          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#how-it-works"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('how-it-works');
              }}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              {isAm ? 'አሰራር' : 'How It Works'}
            </a>
            <a
              href="#functions"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('functions');
              }}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              {isAm ? 'ተግባራት' : 'Functions'}
            </a>
            <a
              href="#pricing"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('pricing');
              }}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              {isAm ? 'ዋጋ' : 'Pricing'}
            </a>
            <a
              href="#faq"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('faq');
              }}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              {isAm ? 'ጥያቄዎች' : 'FAQ'}
            </a>
          </nav>

          {/* Right Zone: EN / AM Language Switcher Pill + Start Free Trial CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center p-0.5 bg-slate-100 border border-[#E2E8F0] rounded-full"
            >
              <button
                type="button"
                onClick={() => {
                  if (language !== 'en') onToggleLanguage();
                }}
                className={`relative px-2.5 py-1 text-xs font-semibold rounded-full cursor-pointer whitespace-nowrap transition-colors ${
                  language === 'en' ? 'text-[#0F172A]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {language === 'en' && (
                  <motion.span
                    layoutId="header-lang-pill"
                    transition={SPRING}
                    className="absolute inset-0 bg-white rounded-full shadow-2xs"
                  />
                )}
                <span className="relative z-10">EN</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (language !== 'am') onToggleLanguage();
                }}
                className={`relative px-2.5 py-1 text-xs font-semibold rounded-full cursor-pointer whitespace-nowrap transition-colors ${
                  language === 'am' ? 'text-[#0F172A]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {language === 'am' && (
                  <motion.span
                    layoutId="header-lang-pill"
                    transition={SPRING}
                    className="absolute inset-0 bg-white rounded-full shadow-2xs"
                  />
                )}
                <span className="relative z-10">AM</span>
              </button>
            </div>

            {currentUser ? (
              <button
                type="button"
                onClick={onEnterApp}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
              >
                <span>{isAm ? 'ወደ ዳሽቦርድ' : 'Open Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenRegister('PROFESSIONAL')}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAm ? 'ነፃ ሙከራ ጀምር' : 'Start Free Trial'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Interactive 5-Act Single-Page Architecture */}
      <main id="top" className="flex-1">
        <Act1HeroSandbox
          language={language}
          currentUser={currentUser}
          currentTenant={currentTenant}
          onStartFreeTrial={onOpenRegister}
          onOpenLogin={onOpenLogin}
          onEnterApp={onEnterApp}
          onLogout={onLogout}
          onTestDemo={() => scrollToSection('how-it-works')}
        />

        <Act2Pipeline language={language} />

        <Act3FunctionsExplorer language={language} />

        <Act4PricingCalculator
          language={language}
          currentUser={currentUser}
          onEnterApp={onEnterApp}
          onOpenRegister={onOpenRegister}
        />

        <Act5FaqFooter
          language={language}
          currentUser={currentUser}
          onEnterApp={onEnterApp}
          onOpenLogin={onOpenLogin}
          onStartFreeTrial={onOpenRegister}
          onToggleLanguage={onToggleLanguage}
          onOpenSaasAdmin={onOpenSaasAdmin}
        />
      </main>
    </div>
  );
};
