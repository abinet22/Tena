import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  X,
} from 'lucide-react';
import { Tenant, User, SubscriptionPlan } from '../types/pharmacy';
import { setAuthToken } from '../utils/authSession';

export type AuthMode = 'LOGIN' | 'REGISTER' | 'PAYMENT' | 'VERIFICATION';

interface AuthViewProps {
  initialMode?: AuthMode;
  initialPlan?: SubscriptionPlan;
  onClose?: () => void;
  tenants: Tenant[];
  users: User[];
  onLoginSuccess: (user: User, tenant?: Tenant) => void;
  onRegisterTenant: (
    newTenantData: Omit<Tenant, 'id'>,
    adminUserData: Omit<User, 'id' | 'tenantId'>
  ) => { tenant: Tenant; user: User };
  onUpdateTenantPayment: (
    tenantId: string,
    paymentMethod: 'TELEBIRR' | 'CBE_BIRR' | 'CHAPA_BANK',
    paymentRef: string,
    amount: number
  ) => void;
  onVerifyTenantAccount: (tenantId: string, activationCode: string) => boolean;
  language: 'en' | 'am';
}

const PLAN_DETAILS: Record<
  SubscriptionPlan,
  { etb: number; name: string; summary: string }
> = {
  STARTER: {
    etb: 2500,
    name: 'Starter',
    summary: '1 dispensary and 1 store room',
  },
  PROFESSIONAL: {
    etb: 4900,
    name: 'Professional',
    summary: 'Up to 3 branches, OCR receipt scan, multi-item GRN',
  },
  ENTERPRISE: {
    etb: 9500,
    name: 'Enterprise',
    summary: 'Unlimited branches, consolidated reports, priority support',
  },
};

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode = 'LOGIN',
  initialPlan = 'PROFESSIONAL',
  onClose,
  tenants,
  users,
  onLoginSuccess,
  onRegisterTenant,
  onUpdateTenantPayment,
  onVerifyTenantAccount,
  language,
}) => {
  const isAm = language === 'am';
  const [authMode, setAuthMode] = useState<AuthMode>(initialMode);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Registration state
  const [regStep, setRegStep] = useState<1 | 2 | 3>(1);
  const [pharmacyName, setPharmacyName] = useState('');
  const [tinNumber, setTinNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [region, setRegion] = useState('Addis Ababa');
  const [subCity, setSubCity] = useState('');
  const [pharmacyPhone, setPharmacyPhone] = useState('+251 9');
  const [pharmacyEmail, setPharmacyEmail] = useState('');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('+251 9');
  const [adminPassword, setAdminPassword] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan>(initialPlan);
  const [regError, setRegError] = useState<string | null>(null);

  // Payment state
  const [paymentTenantId, setPaymentTenantId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'TELEBIRR' | 'CBE_BIRR' | 'CHAPA_BANK'>('TELEBIRR');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentAmount, setPaymentAmount] = useState(PLAN_DETAILS[initialPlan].etb);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Verification state
  const [verifyTenantId, setVerifyTenantId] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [issuedActivationCode, setIssuedActivationCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const activeOnboardingTenant = tenants.find((t) => t.id === (verifyTenantId || paymentTenantId));
  const displayedActivationCode =
    activeOnboardingTenant?.activationCode || issuedActivationCode || '';

  const requestServerToken = async (email: string, password: string) => {
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data?.token) {
          setAuthToken(data.token);
        }
      }
    } catch {
      // Local workspace accounts continue cleanly even if offline
    }
  };

  const authenticateUser = async (emailInput: string, passwordInput: string, skipPasswordCheck = false) => {
    setLoginError(null);
    setLoginLoading(true);
    try {
      const emailQuery = emailInput.trim().toLowerCase();
      const matchedUser = users.find(
        (u) =>
          u.email.trim().toLowerCase() === emailQuery ||
          (emailQuery === 'admin' && u.isPlatformAdmin)
      );

      if (!matchedUser) {
        setLoginError(
          isAm
            ? 'በዚህ ኢሜይል የተመዘገበ መለያ አልተገኘም።'
            : 'No account found for that email address.'
        );
        return;
      }

      if (matchedUser.isActive === false) {
        setLoginError(
          isAm
            ? 'ይህ መለያ ታግዷል። ዋና አስተዳዳሪውን ያነጋግሩ።'
            : 'This account is inactive. Contact your pharmacy administrator.'
        );
        return;
      }

      if (!skipPasswordCheck && matchedUser.password && matchedUser.password !== passwordInput) {
        setLoginError(
          isAm
            ? 'የይለፍ ቃሉ የተሳሳተ ነው።'
            : 'Incorrect password. Please try again.'
        );
        return;
      }

      const tenant = matchedUser.isPlatformAdmin
        ? undefined
        : tenants.find((t) => t.id === matchedUser.tenantId);

      if (!matchedUser.isPlatformAdmin && tenant?.status === 'SUSPENDED') {
        setLoginError(`Account for ${tenant.name} is currently suspended.`);
        return;
      }

      await requestServerToken(matchedUser.email, passwordInput || matchedUser.password || 'password123');
      onLoginSuccess(matchedUser, tenant);
      onClose?.();
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await authenticateUser(loginEmail, loginPassword, false);
  };

  const handleQuickRoleLogin = async (email: string) => {
    setLoginEmail(email);
    setLoginPassword('password123');
    await authenticateUser(email, 'password123', true);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    if (!pharmacyName.trim() || !pharmacyEmail.trim() || !adminFullName.trim() || !adminEmail.trim()) {
      setRegError('Please fill in all required pharmacy and administrator fields.');
      return;
    }

    const slug = pharmacyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const price = PLAN_DETAILS[selectedPlan].etb;
    const activationCode = String(Math.floor(100000 + Math.random() * 900000));

    const newTenantData: Omit<Tenant, 'id'> = {
      name: pharmacyName.trim(),
      slug,
      tinNumber: tinNumber.trim() || `00${Math.floor(10000000 + Math.random() * 90000000)}`,
      licenseNumber: licenseNumber.trim() || `EFDA/LIC/${Math.floor(1000 + Math.random() * 9000)}/2026`,
      region,
      city: region,
      subCity: subCity.trim() || 'Main',
      woreda: '01',
      phone: pharmacyPhone.trim(),
      email: pharmacyEmail.trim(),
      plan: selectedPlan,
      status: 'PENDING_PAYMENT',
      paymentAmount: price,
      activationCode,
      trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      useEthiopianCalendar: true,
      defaultLanguage: language,
      registeredAt: new Date().toISOString(),
    };

    const adminUserData: Omit<User, 'id' | 'tenantId'> = {
      fullName: adminFullName.trim(),
      email: adminEmail.trim(),
      phone: adminPhone.trim(),
      password: adminPassword || 'password123',
      roleId: 'r-admin',
      isPlatformAdmin: false,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    try {
      const result = onRegisterTenant(newTenantData, adminUserData);
      setPaymentTenantId(result.tenant.id);
      setVerifyTenantId(result.tenant.id);
      setPaymentAmount(price);
      setIssuedActivationCode(result.tenant.activationCode || activationCode);
      setAuthMode('PAYMENT');
    } catch (err: any) {
      setRegError(err?.message || 'Could not complete registration.');
    }
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTenantId) return;
    setIsProcessingPayment(true);

    const ref =
      paymentRef.trim() ||
      `${paymentMethod === 'TELEBIRR' ? 'TEL' : paymentMethod === 'CBE_BIRR' ? 'CBE' : 'CHP'}-${Math.floor(
        100000 + Math.random() * 900000
      )}`;

    setTimeout(() => {
      onUpdateTenantPayment(paymentTenantId, paymentMethod, ref, paymentAmount);
      setIsProcessingPayment(false);
      setVerifyTenantId(paymentTenantId);
      setAuthMode('VERIFICATION');
    }, 350);
  };

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    const cleanCode = enteredCode.trim();
    if (!cleanCode) {
      setVerifyError('Enter the 6-digit activation code.');
      return;
    }

    const ok = onVerifyTenantAccount(verifyTenantId, cleanCode);
    if (!ok) {
      setVerifyError('Invalid activation code. Use the 6-digit code shown below.');
      return;
    }

    const activatedTenant = tenants.find((t) => t.id === verifyTenantId);
    const tenantUser = users.find((u) => u.tenantId === verifyTenantId);
    if (tenantUser && activatedTenant) {
      await requestServerToken(tenantUser.email, tenantUser.password || 'password123');
      onLoginSuccess(tenantUser, { ...activatedTenant, status: 'ACTIVE' });
      onClose?.();
    }
  };

  const demoAccounts = [
    {
      role: isAm ? 'ዋና አስተዳዳሪ' : 'Administrator',
      scope: 'All Branches',
      email: 'dawit@abyssiniapharmacy.et',
    },
    {
      role: isAm ? 'የስቶክ አስተዳዳሪ' : 'Inventory Manager',
      scope: 'Store & Purchasing',
      email: 'rahel@abyssiniapharmacy.et',
    },
    {
      role: isAm ? 'የሽያጭ አስተዳዳሪ' : 'Sales Manager',
      scope: 'Sales & Credit',
      email: 'yared@abyssiniapharmacy.et',
    },
    {
      role: isAm ? 'ፋርማሲስት / ገንዘብ ተቀባይ' : 'Pharmacist / Cashier',
      scope: 'Bole Dispensary POS',
      email: 'hiwot@abyssiniapharmacy.et',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-lg border border-slate-200 shadow-xl overflow-hidden my-auto">
        {/* Clean Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="font-display text-base font-bold tracking-tight text-slate-900">
              Tena<span className="text-emerald-700">Pharm</span>
            </span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Mode Switcher Tabs (for Login / Register) */}
        {(authMode === 'LOGIN' || authMode === 'REGISTER') && (
          <div className="px-6 pt-5">
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('LOGIN');
                  setLoginError(null);
                }}
                className={`py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  authMode === 'LOGIN'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isAm ? 'ግባ (Sign In)' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('REGISTER');
                  setRegError(null);
                }}
                className={`py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  authMode === 'REGISTER'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isAm ? 'ፋርማሲ መዝግብ' : 'Register Pharmacy'}
              </button>
            </div>
          </div>
        )}

        <div className="p-6 max-h-[80vh] overflow-y-auto">
          {/* 1. LOGIN */}
          {authMode === 'LOGIN' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {isAm ? 'ወደ ፋርማሲ መለያዎ ይግቡ' : 'Sign in to your account'}
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  {isAm ? 'ኢሜይል እና የይለፍ ቃልዎን ያስገቡ።' : 'Enter your staff email and password.'}
                </p>
              </div>

              {loginError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    {isAm ? 'ኢሜይል' : 'Email'}
                  </label>
                  <input
                    type="text"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@pharmacy.et"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:border-emerald-600 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    {isAm ? 'የይለፍ ቃል' : 'Password'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-300 bg-white focus:border-emerald-600 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold rounded-lg text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {loginLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isAm ? 'በመግባት ላይ...' : 'Signing in...'}</span>
                    </>
                  ) : (
                    <>
                      <span>{isAm ? 'ግባ' : 'Sign In'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Quick Role Access */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <p className="text-xs font-medium text-slate-500">
                  {isAm ? 'ፈጣን የሙከራ መለያዎች (በሚና)' : 'Quick role sign-in (demo accounts)'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {demoAccounts.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loginLoading}
                      onClick={() => handleQuickRoleLogin(acc.email)}
                      className="p-3 rounded-lg border border-slate-200 hover:border-emerald-500 hover:bg-slate-50 text-left transition-colors cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-slate-900">{acc.role}</div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{acc.scope}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. REGISTER */}
          {authMode === 'REGISTER' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {isAm ? 'አዲስ ፋርማሲ ይመዝግቡ' : 'Register pharmacy'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Step {regStep} of 3 ·{' '}
                    {regStep === 1 ? 'Pharmacy details' : regStep === 2 ? 'Administrator' : 'Plan'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <span
                      key={s}
                      className={`h-1.5 w-6 rounded-full ${
                        regStep >= s ? 'bg-emerald-700' : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {regError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{regError}</span>
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                {regStep === 1 && (
                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Pharmacy Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={pharmacyName}
                        onChange={(e) => setPharmacyName(e.target.value)}
                        placeholder="e.g. Bole Central Pharmacy"
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          EFDA License # *
                        </label>
                        <input
                          type="text"
                          required
                          value={licenseNumber}
                          onChange={(e) => setLicenseNumber(e.target.value)}
                          placeholder="EFDA/LIC/2026/0123"
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 font-mono focus:border-emerald-600 focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          TIN Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={tinNumber}
                          onChange={(e) => setTinNumber(e.target.value)}
                          placeholder="0029384756"
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 font-mono focus:border-emerald-600 focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Region / City
                        </label>
                        <select
                          value={region}
                          onChange={(e) => setRegion(e.target.value)}
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:border-emerald-600 focus:outline-hidden"
                        >
                          <option value="Addis Ababa">Addis Ababa</option>
                          <option value="Oromia">Oromia (Adama / Jimma)</option>
                          <option value="Sidama">Sidama (Hawassa)</option>
                          <option value="Amhara">Amhara (Bahir Dar)</option>
                          <option value="Tigray">Tigray (Mekelle)</option>
                          <option value="Dire Dawa">Dire Dawa</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Sub-City / Branch Area
                        </label>
                        <input
                          type="text"
                          value={subCity}
                          onChange={(e) => setSubCity(e.target.value)}
                          placeholder="e.g. Bole"
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Phone *
                        </label>
                        <input
                          type="text"
                          required
                          value={pharmacyPhone}
                          onChange={(e) => setPharmacyPhone(e.target.value)}
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Facility Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={pharmacyEmail}
                          onChange={(e) => setPharmacyEmail(e.target.value)}
                          placeholder="info@pharmacy.et"
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        disabled={!pharmacyName.trim() || !pharmacyEmail.trim()}
                        onClick={() => setRegStep(2)}
                        className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold rounded-lg text-sm flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Continue</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {regStep === 2 && (
                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Administrator Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={adminFullName}
                        onChange={(e) => setAdminFullName(e.target.value)}
                        placeholder="e.g. Dr. Meron Girma"
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Login Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          placeholder="meron@pharmacy.et"
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Mobile Phone *
                        </label>
                        <input
                          type="text"
                          required
                          value={adminPhone}
                          onChange={(e) => setAdminPhone(e.target.value)}
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Password *
                      </label>
                      <input
                        type="password"
                        required
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                      />
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setRegStep(1)}
                        className="text-sm font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        disabled={!adminFullName.trim() || !adminEmail.trim()}
                        onClick={() => setRegStep(3)}
                        className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold rounded-lg text-sm flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Continue</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {regStep === 3 && (
                  <div className="space-y-3.5">
                    <div className="space-y-2.5">
                      {(['STARTER', 'PROFESSIONAL', 'ENTERPRISE'] as SubscriptionPlan[]).map((planKey) => {
                        const info = PLAN_DETAILS[planKey];
                        const active = selectedPlan === planKey;
                        return (
                          <button
                            key={planKey}
                            type="button"
                            onClick={() => setSelectedPlan(planKey)}
                            className={`w-full p-3.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                              active
                                ? 'border-emerald-600 bg-emerald-50/40'
                                : 'border-slate-200 hover:border-slate-300 bg-white'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900">{info.name}</div>
                              <div className="text-xs text-slate-500 mt-0.5">{info.summary}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                                {info.etb.toLocaleString()} ETB
                              </div>
                              <div className="text-xs text-slate-500">/ month</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setRegStep(2)}
                        className="text-sm font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back</span>
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg text-sm flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Continue to Payment</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </div>
          )}

          {/* 3. PAYMENT */}
          {authMode === 'PAYMENT' && (
            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Subscription Payment
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Amount due:{' '}
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {paymentAmount.toLocaleString()} ETB
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['TELEBIRR', 'CBE_BIRR', 'CHAPA_BANK'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      paymentMethod === m
                        ? 'border-emerald-600 bg-emerald-50/50 text-emerald-900'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {m === 'TELEBIRR' ? 'Telebirr' : m === 'CBE_BIRR' ? 'CBE Birr' : 'Bank / Chapa'}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Transaction Reference (optional for trial)
                </label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="e.g. TEL-2026-99412"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 font-mono focus:border-emerald-600 focus:outline-hidden"
                />
              </div>

              <button
                type="submit"
                disabled={isProcessingPayment}
                className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold rounded-lg text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {isProcessingPayment ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Confirming...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm Payment</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* 4. VERIFICATION */}
          {authMode === 'VERIFICATION' && (
            <form onSubmit={handleVerificationSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Activate Account
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Enter the 6-digit activation code sent for {activeOnboardingTenant?.name || 'your pharmacy'}.
                </p>
              </div>

              {verifyError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{verifyError}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Activation Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={enteredCode}
                  onChange={(e) => setEnteredCode(e.target.value)}
                  placeholder="000000"
                  className="w-full px-4 py-3 text-center text-xl tracking-[0.35em] font-mono font-bold rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden tabular-nums"
                />
              </div>

              {displayedActivationCode && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">Issued activation code</div>
                    <div className="font-mono text-base font-bold text-slate-900 tracking-wider tabular-nums">
                      {displayedActivationCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEnteredCode(displayedActivationCode);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 1500);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-white border border-slate-300 hover:border-emerald-500 rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Filled' : 'Use Code'}</span>
                  </button>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Verify &amp; Open Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
