import React, { useState, useMemo } from 'react';
import { Search, FileDown, FileSpreadsheet, Eye, X } from 'lucide-react';
import {
  AuditLog, AuditCategory, Tenant, Location, RoleCode, User as PharmacyUser
} from '../types/pharmacy';
import { formatDualDate } from '../utils/ethiopianCalendar';
import { exportAuditLogsToExcel, exportAuditReportToPdf } from '../utils/auditLogger';

interface AuditLogViewProps {
  auditLogs: AuditLog[];
  setAuditLogs: React.Dispatch<React.SetStateAction<AuditLog[]>>;
  currentTenant: Tenant;
  currentLocation: Location;
  locations: Location[];
  currentRole: RoleCode;
  currentUser?: PharmacyUser | null;
  language: 'en' | 'am';
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({
  auditLogs,
  currentTenant,
  currentLocation,
  locations,
  currentRole,
  currentUser,
  language,
}) => {
  const isAm = language === 'am';
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<AuditCategory | 'ALL'>('ALL');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const accessibleLocIds = useMemo(() => new Set(locations.map((l) => l.id)), [locations]);

  const scopedLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (!currentUser?.isPlatformAdmin && log.tenantId !== currentTenant.id) return false;
      if (!currentUser?.isPlatformAdmin && currentRole !== 'ADMIN' && log.locationId) {
        return accessibleLocIds.has(log.locationId);
      }
      return true;
    });
  }, [auditLogs, currentUser?.isPlatformAdmin, currentTenant.id, currentRole, accessibleLocIds]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedLogs.filter((log) => {
      if (selectedCategory !== 'ALL' && log.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.entity.toLowerCase().includes(q) ||
        (log.entityName || '').toLowerCase().includes(q) ||
        (log.userName || '').toLowerCase().includes(q) ||
        (log.reason || '').toLowerCase().includes(q)
      );
    });
  }, [scopedLogs, searchTerm, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const paginatedLogs = filteredLogs.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {isAm ? 'ኦዲት ሎግ' : 'Audit Log'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            EFDA-compliant record of inventory movements, pricing updates, and account activity.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportAuditLogsToExcel(filteredLogs, currentTenant.name)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-slate-500" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportAuditReportToPdf({
                logs: filteredLogs,
                tenant: currentTenant,
                location: currentLocation,
                auditorName: currentUser?.fullName || 'Pharmacy Manager',
                filterSummary: selectedCategory === 'ALL' ? 'All Categories' : selectedCategory,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search action, user, medicine, or batch..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-600"
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value as any);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 bg-white focus:outline-hidden focus:border-emerald-600"
        >
          <option value="ALL">All Categories ({scopedLogs.length})</option>
          <option value="STOCK_ENGINE">Stock Movements</option>
          <option value="POS_SALES">POS Sales</option>
          <option value="CONTROLLED_DRUGS">Controlled Drugs</option>
          <option value="PRICE_MASTER">Catalog & Pricing</option>
          <option value="USER_SECURITY">User & Security</option>
          <option value="COMPLIANCE">Compliance & Exports</option>
        </select>
      </div>

      {/* Audit Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-5">Timestamp</th>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Details</th>
                <th className="py-3 px-5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {paginatedLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {formatDualDate(new Date(log.createdAt), language)}
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-xs font-medium text-slate-900">{log.userName}</p>
                    <p className="text-[11px] text-slate-400">{log.userRole}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-xs text-slate-800">{log.action}</span>
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-xs font-medium text-slate-800 truncate max-w-md">
                      {log.entityName || log.entity}
                    </p>
                    {log.reason && (
                      <p className="text-xs text-slate-500 truncate max-w-md">{log.reason}</p>
                    )}
                  </td>
                  <td className="py-3 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                      aria-label="Inspect log"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {paginatedLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    No audit records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} · {filteredLogs.length} records
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Audit Entry Detail</h2>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Action</span>
                  <span className="font-mono font-semibold text-slate-900">{selectedLog.action}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Performed By</span>
                  <span className="font-medium text-slate-900">{selectedLog.userName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Entity</span>
                  <span className="font-medium text-slate-900">{selectedLog.entityName || selectedLog.entity}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Date</span>
                  <span className="text-slate-900">{new Date(selectedLog.createdAt).toLocaleString()}</span>
                </div>
              </div>
              {selectedLog.reason && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-500 block mb-1">Summary</span>
                  <p className="text-sm text-slate-700">{selectedLog.reason}</p>
                </div>
              )}
              {(selectedLog.oldValues || selectedLog.newValues) && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-500 block mb-1">Recorded Values</span>
                  <pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 overflow-x-auto">
                    {JSON.stringify(
                      { old: selectedLog.oldValues, new: selectedLog.newValues },
                      null,
                      2
                    )}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
