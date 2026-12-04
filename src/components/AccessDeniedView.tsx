import React from 'react';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { RoleCode } from '../types/pharmacy';
import { getRoleDisplayLabel } from '../utils/rbac';

interface AccessDeniedViewProps {
  currentRole: RoleCode;
  requiredRole?: string;
  featureName?: string;
  onGoBack?: () => void;
  language?: 'en' | 'am';
}

export const AccessDeniedView: React.FC<AccessDeniedViewProps> = ({
  currentRole,
  requiredRole = 'Pharmacy Administrator',
  featureName = 'this section',
  onGoBack,
  language = 'en',
}) => {
  return (
    <div className="min-h-[380px] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
          <ShieldAlert className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {language === 'am' ? 'ይህንን ገጽ ለማየት ፈቃድ የለዎትም' : 'Access Restricted'}
          </h2>
          <p className="text-sm text-slate-500 leading-relaxed">
            {language === 'am'
              ? `የአሁን ሚናዎ (${getRoleDisplayLabel(currentRole)}) ይህንን ገጽ ለመክፈት ፈቃድ የለውም።`
              : `Your current role (${getRoleDisplayLabel(currentRole)}) does not have permission to access ${featureName}. Required: ${requiredRole}.`}
          </p>
        </div>

        {onGoBack && (
          <button
            type="button"
            onClick={onGoBack}
            className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{language === 'am' ? 'ወደ ዳሽቦርድ ተመለስ' : 'Back to Dashboard'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
