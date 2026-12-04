import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  ArrowRight,
  Globe,
  Smartphone,
  Monitor,
  Phone,
  Mail,
  MessageCircle,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { PHARMACY_FAQS } from './landingData';
import { SubscriptionPlan, User } from '../../types/pharmacy';

interface Act5FaqFooterProps {
  language: 'en' | 'am';
  currentUser: User | null;
  onEnterApp: () => void;
  onOpenLogin: () => void;
  onStartFreeTrial: (plan?: SubscriptionPlan) => void;
  onToggleLanguage: () => void;
  onOpenSaasAdmin: () => void;
}

const SPRING = { type: 'spring' as const, stiffness: 120, damping: 22 };

export const Act5FaqFooter: React.FC<Act5FaqFooterProps> = ({
  language,
  currentUser,
  onEnterApp,
  onOpenLogin,
  onStartFreeTrial,
  onToggleLanguage,
  onOpenSaasAdmin,
}) => {
  const isAm = language === 'am';
  const [openFaqId, setOpenFaqId] = useState<string>(PHARMACY_FAQS[0].id);
  const [playNoticeOpen, setPlayNoticeOpen] = useState<boolean>(false);

  return (
    <>
      {/* Act 5: Pharmacy FAQ Accordion */}
      <section id="faq" className="py-16 sm:py-20 bg-[#F8FAFC] border-b border-slate-200 scroll-mt-16">
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <p className="text-xs font-medium text-[#059669] mb-2">
              {isAm ? 'ተደጋግመው የሚጠየቁ ጥያቄዎች' : 'Frequently Asked Questions'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              {isAm
                ? 'ስለ ሲስተሙ፣ ኢንተርኔት እና ክፍያ ግልፅ መልሶች።'
                : 'Practical answers for pharmacy owners in Ethiopia.'}
            </h2>
          </div>

          <div className="space-y-3">
            {PHARMACY_FAQS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/70 transition-colors"
                  >
                    <span className="font-display text-sm sm:text-base font-semibold text-slate-950">
                      {isAm ? item.qAm : item.q}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={SPRING}
                      className="text-slate-500 shrink-0"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={SPRING}
                        className="overflow-hidden"
                      >
                        <div className="px-5 pb-4 pt-1 text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                          {isAm ? item.aAm : item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* High-Contrast Conversion Card + Footer */}
      <footer className="bg-white pt-14 pb-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#0F172A] text-white rounded-2xl p-7 sm:p-10 mb-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-medium text-emerald-400">
                  {isAm ? 'ዛሬውኑ ይጀምሩ · የ30 ቀን ነፃ ሙከራ' : 'Ready for Live Pharmacy Control'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                  {isAm
                    ? 'ፋርማሲዎን በደቂቃዎች ውስጥ ከወረቀት ወደ ዲጂታል ቁጥጥር ያሸጋግሩ።'
                    : 'Launch TenaPharm on your counter today — browser or Android tablet.'}
                </h2>
                <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                  {isAm
                    ? 'የመድሃኒት ስቶክዎን በኤክሴል ያስገቡ ወይም የአቅራቢ ደረሰኝ በAI ቃኝተው በአንድ ቀን ውስጥ ስራ ይጀምሩ።'
                    : 'Import your Excel inventory or scan your next wholesaler delivery note with AI OCR and start selling with FEFO safety in under 15 minutes.'}
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      currentUser ? onEnterApp() : onStartFreeTrial('PROFESSIONAL')
                    }
                    className="flex-1 px-5 py-3 text-sm font-semibold text-white bg-[#059669] hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <span>
                      {currentUser
                        ? isAm
                          ? 'ዳሽቦርድ ክፈት'
                          : 'Open Workspace'
                        : isAm
                        ? 'ነፃ ሙከራ ይጀምሩ'
                        : 'Start Free Trial'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => (currentUser ? onEnterApp() : onOpenLogin())}
                    className="flex-1 px-5 py-3 text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Monitor className="w-4 h-4 text-emerald-400" />
                    <span>{isAm ? 'በብራውዘር ክፈት' : 'Launch in Web Browser'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPlayNoticeOpen((v) => !v)}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-slate-200 bg-slate-900/70 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  <span>{isAm ? 'Google Play አንድሮይድ መተግበሪያ' : 'Get on Google Play (Android POS)'}</span>
                </button>

                {playNoticeOpen && (
                  <div className="p-3 rounded-lg bg-slate-800/90 border border-emerald-500/40 text-xs text-slate-200 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      {isAm
                        ? 'የTenaPharm አንድሮይድ መተግበሪያ በቀጥታ ከድር ጣቢያችን PWA መጫን ይችላሉ — "Launch in Web Browser" ይጫኑ።'
                        : 'Android tablet & phone POS syncs directly via PWA install from your pharmacy workspace — click Launch in Web Browser to sign in and install.'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Direct Support Links */}
            <div className="mt-8 pt-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
              <span className="font-medium text-slate-400">
                {isAm ? 'የኢትዮጵያ ድጋፍ እና ሽያጭ ቡድን:' : 'Addis Ababa Onboarding & Support:'}
              </span>
              <div className="flex flex-wrap items-center gap-5">
                <a
                  href="tel:+251116678890"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors font-mono tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>+251 11 667 8890</span>
                </a>
                <a
                  href="https://wa.me/251911223344"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href="https://t.me/tenapharm_et"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Telegram</span>
                </a>
                <a
                  href="mailto:support@tenapharm.et"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-emerald-400" />
                  <span>support@tenapharm.et</span>
                </a>
              </div>
            </div>
          </div>

          {/* Quiet Footer Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-slate-200 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span className="font-display font-semibold text-slate-900">TenaPharm</span>
              <span aria-hidden="true">·</span>
              <span>
                {isAm
                  ? 'የኢትዮጵያ ፋርማሲ አስተዳደር ሲስተም'
                  : 'Cloud & Mobile Pharmacy Management for Ethiopia'}
              </span>
            </div>

            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={onToggleLanguage}
                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-950 font-medium cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{language === 'en' ? 'አማርኛ (AM)' : 'English (EN)'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenSaasAdmin}
                className="text-slate-500 hover:text-slate-900 font-medium cursor-pointer"
              >
                {isAm ? 'የፕላትፎርም አስተዳደር' : 'Platform Admin'}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
