import React from 'react';
import { Check, Minus } from 'lucide-react';
import { Role, RoleCode, ALL_PERMISSIONS } from '../types/pharmacy';

interface RolesPermissionsViewProps {
  roles: Role[];
  activeRole: RoleCode;
  onSelectRole: (code: RoleCode) => void;
  language: 'en' | 'am';
}

const INV_PERMS = new Set([
  'locations:read', 'products:read', 'products:write', 'master_data:manage',
  'stock:read', 'stock:write', 'stock:adjust', 'stock:transfer', 'cost:view', 'reports:inventory',
]);
const SALES_PERMS = new Set([
  'products:read', 'stock:read', 'pos:access', 'cost:view',
  'sales:discount', 'sales:return', 'customers:credit', 'reports:sales',
]);
const CASHIER_PERMS = new Set(['products:read', 'stock:read', 'pos:access']);

export const RolesPermissionsView: React.FC<RolesPermissionsViewProps> = ({
  language,
}) => {
  const isAm = language === 'am';
  const categories = Array.from(new Set(ALL_PERMISSIONS.map((p) => p.category)));

  const Cell = ({ allowed }: { allowed: boolean }) => (
    <td className="py-3 px-4 text-center">
      {allowed ? (
        <Check className="w-4 h-4 text-emerald-700 mx-auto" />
      ) : (
        <Minus className="w-4 h-4 text-slate-300 mx-auto" />
      )}
    </td>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          {isAm ? 'የሚና ፈቃዶች' : 'Roles & Permissions'}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Permissions enforced on both the interface and backend API. Pharmacist / Cashier accounts cannot view wholesale costs.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-5">Permission</th>
                <th className="py-3 px-4 text-center">Admin</th>
                <th className="py-3 px-4 text-center">Inventory Mgr</th>
                <th className="py-3 px-4 text-center">Sales Mgr</th>
                <th className="py-3 px-4 text-center">Pharmacist / Cashier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {categories.map((cat) => (
                <React.Fragment key={cat}>
                  <tr className="bg-slate-50/50">
                    <td colSpan={5} className="py-2 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {cat}
                    </td>
                  </tr>
                  {ALL_PERMISSIONS.filter((p) => p.category === cat).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5">
                        <p className="font-medium text-slate-900">{p.name}</p>
                        <p className="text-xs font-mono text-slate-400">{p.id}</p>
                      </td>
                      <Cell allowed={true} />
                      <Cell allowed={INV_PERMS.has(p.id)} />
                      <Cell allowed={SALES_PERMS.has(p.id)} />
                      <Cell allowed={CASHIER_PERMS.has(p.id)} />
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
