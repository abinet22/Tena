import { Location, Role, RoleCode, User } from '../types/pharmacy';

export type NavTabId =
  | 'OVERVIEW'
  | 'REPORTS'
  | 'POS'
  | 'INVENTORY_TRANSFERS'
  | 'PURCHASING'
  | 'CUSTOMERS'
  | 'PRODUCTS'
  | 'MASTERS'
  | 'LOCATIONS'
  | 'STAFF'
  | 'ROLES'
  | 'AUDIT_LOGS'
  | 'SAAS_ADMIN'
  | 'TESTS'
  | 'ARCHITECTURE';

/**
 * Resolve a user's RoleCode reliably across legacy global roles ('r-inv'),
 * tenant-scoped roles ('r-t-abyssinia-inv'), and platform admin users.
 */
export function resolveUserRoleCode(user: User | null | undefined, roles: Role[] = []): RoleCode {
  if (!user) return 'CASHIER_PHARMACIST';
  if (user.isPlatformAdmin) return 'ADMIN';

  const matchedRole = roles.find((r) => r.id === user.roleId);
  if (matchedRole) return matchedRole.code;

  const rid = (user.roleId || '').toLowerCase();
  if (rid === 'r-inv' || rid.endsWith('-inv') || rid.includes('inventory')) {
    return 'INVENTORY_MANAGER';
  }
  if (rid === 'r-sales' || rid.endsWith('-sales') || rid.includes('sales')) {
    return 'SALES_MANAGER';
  }
  if (rid === 'r-cashier' || rid.endsWith('-cashier') || rid.includes('cashier') || rid.includes('pharmacist')) {
    return 'CASHIER_PHARMACIST';
  }
  if (rid === 'r-admin' || rid.endsWith('-admin') || rid.includes('admin') || rid.includes('owner')) {
    return 'ADMIN';
  }

  return 'CASHIER_PHARMACIST';
}

export function getRoleDisplayLabel(roleCode: RoleCode, isPlatformAdmin?: boolean): string {
  if (isPlatformAdmin) return 'Platform Admin';
  switch (roleCode) {
    case 'ADMIN':
      return 'Pharmacy Admin';
    case 'INVENTORY_MANAGER':
      return 'Inventory Manager';
    case 'SALES_MANAGER':
      return 'Sales Manager';
    case 'CASHIER_PHARMACIST':
      return 'Pharmacist / Cashier';
    default:
      return roleCode;
  }
}

export function canAccessTab(
  tabId: NavTabId,
  roleCode: RoleCode,
  isPlatformAdmin: boolean = false
): boolean {
  if (isPlatformAdmin) return true;

  switch (tabId) {
    case 'SAAS_ADMIN':
    case 'TESTS':
    case 'ARCHITECTURE':
      return false;
    case 'STAFF':
    case 'ROLES':
      return roleCode === 'ADMIN';
    case 'OVERVIEW':
      return true;
    case 'REPORTS':
      return roleCode === 'ADMIN' || roleCode === 'INVENTORY_MANAGER' || roleCode === 'SALES_MANAGER';
    case 'POS':
      return roleCode === 'ADMIN' || roleCode === 'SALES_MANAGER' || roleCode === 'CASHIER_PHARMACIST';
    case 'INVENTORY_TRANSFERS':
      return true;
    case 'PURCHASING':
      return roleCode === 'ADMIN' || roleCode === 'INVENTORY_MANAGER';
    case 'CUSTOMERS':
      return roleCode === 'ADMIN' || roleCode === 'SALES_MANAGER' || roleCode === 'CASHIER_PHARMACIST';
    case 'PRODUCTS':
      return roleCode === 'ADMIN' || roleCode === 'INVENTORY_MANAGER' || roleCode === 'SALES_MANAGER';
    case 'MASTERS':
    case 'LOCATIONS':
    case 'AUDIT_LOGS':
      return roleCode === 'ADMIN' || roleCode === 'INVENTORY_MANAGER';
    default:
      return false;
  }
}

export function getRoleDefaultTab(roleCode: RoleCode, isPlatformAdmin: boolean = false): NavTabId {
  if (isPlatformAdmin) return 'SAAS_ADMIN';
  switch (roleCode) {
    case 'ADMIN':
    case 'INVENTORY_MANAGER':
    case 'SALES_MANAGER':
    case 'CASHIER_PHARMACIST':
      return 'OVERVIEW';
    default:
      return 'OVERVIEW';
  }
}

export function getRequiredRoleLabelForTab(tabId: NavTabId): string {
  switch (tabId) {
    case 'SAAS_ADMIN':
    case 'TESTS':
    case 'ARCHITECTURE':
      return 'Platform Administrator';
    case 'STAFF':
    case 'ROLES':
      return 'Pharmacy Administrator';
    case 'PURCHASING':
    case 'MASTERS':
    case 'LOCATIONS':
    case 'AUDIT_LOGS':
      return 'Inventory Manager or Pharmacy Administrator';
    case 'POS':
    case 'CUSTOMERS':
      return 'Sales Manager, Pharmacist / Cashier, or Pharmacy Administrator';
    case 'REPORTS':
    case 'PRODUCTS':
      return 'Manager or Pharmacy Administrator';
    default:
      return 'Authorized Staff';
  }
}

export function getUserAssignedBranches(user: User | null | undefined): string[] {
  if (!user) return [];
  const branches = new Set<string>();
  if (Array.isArray(user.assignedBranchNames)) {
    user.assignedBranchNames.forEach((b) => {
      if (b && b.trim()) branches.add(b.trim());
    });
  }
  if (user.branchName && user.branchName.trim()) {
    branches.add(user.branchName.trim());
  }
  return Array.from(branches);
}

export function isUserAssignedToBranch(
  user: User | null | undefined,
  roleCode: RoleCode,
  branchName?: string
): boolean {
  if (!branchName) return true;
  if (!user || user.isPlatformAdmin || roleCode === 'ADMIN') return true;
  const assigned = getUserAssignedBranches(user);
  if (assigned.length === 0) return true;
  const target = branchName.trim().toLowerCase();
  return assigned.some((b) => b.toLowerCase() === target);
}

export function getAccessibleLocationsForUser(
  locations: Location[],
  tenantId: string,
  user: User | null | undefined,
  roleCode: RoleCode
): Location[] {
  const tenantLocations = locations.filter((l) => l.tenantId === tenantId);
  if (!user || user.isPlatformAdmin || roleCode === 'ADMIN') {
    return tenantLocations;
  }

  const assignedBranches = getUserAssignedBranches(user);
  if (assignedBranches.length === 0) {
    return tenantLocations;
  }

  const assignedSet = new Set(assignedBranches.map((b) => b.toLowerCase()));
  const matched = tenantLocations.filter((loc) => {
    const locBranch = (loc.branchName || '').trim().toLowerCase();
    const locName = (loc.name || '').trim().toLowerCase();
    return (locBranch && assignedSet.has(locBranch)) || assignedSet.has(locName);
  });

  return matched.length > 0 ? matched : tenantLocations;
}

export function resolveInitialLocationForUser(
  locations: Location[],
  tenantId: string,
  user: User | null | undefined,
  roleCode: RoleCode
): Location | null {
  const accessible = getAccessibleLocationsForUser(locations, tenantId, user, roleCode);
  if (accessible.length === 0) return null;

  const active = accessible.filter((l) => l.isActive !== false);
  const pool = active.length > 0 ? active : accessible;

  if (roleCode === 'INVENTORY_MANAGER') {
    return pool.find((l) => l.type === 'STORE') || pool[0];
  }

  if (roleCode === 'SALES_MANAGER' || roleCode === 'CASHIER_PHARMACIST') {
    return (
      pool.find((l) => l.type === 'DISPENSARY' && l.isDefault) ||
      pool.find((l) => l.type === 'DISPENSARY') ||
      pool[0]
    );
  }

  return pool.find((l) => l.isDefault) || pool[0];
}
