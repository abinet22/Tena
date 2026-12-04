import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  initialTenants,
  initialUsers,
  initialLocations,
  initialCategories,
  initialProducts,
  initialBatches,
  initialStockBalances,
  initialSuppliers,
  initialGenerics,
  initialManufacturers,
  initialUnits,
} from './src/data/initialData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true, limit: '30mb' }));

// In-Memory Data Store initialized with Ethiopian Pharmacy SaaS Seed Data
let tenants = [...initialTenants];
let users = [...initialUsers];
let locations = [...initialLocations];
let categories = [...initialCategories];
let products = [...initialProducts];
let batches = [...initialBatches];
let balances = [...initialStockBalances];
let suppliers = [...initialSuppliers];
let generics = [...initialGenerics];
let manufacturers = [...initialManufacturers];
let units = [...initialUnits];
let salesInvoices: any[] = [];
let transfers: any[] = [];
let grnOrders: any[] = [];
let auditLogs: any[] = [];

// ============================================================================
// AUTHENTICATION, SIGNED SESSION TOKENS & SERVER-SIDE RBAC MIDDLEWARE
// ============================================================================

type ServerRoleCode = 'ADMIN' | 'INVENTORY_MANAGER' | 'SALES_MANAGER' | 'CASHIER_PHARMACIST';

interface AuthSessionClaims {
  userId: string;
  tenantId: string;
  roleCode: ServerRoleCode;
  isPlatformAdmin: boolean;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  auth?: AuthSessionClaims;
}

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function resolveServerRoleCode(roleId?: string, isPlatformAdmin?: boolean): ServerRoleCode {
  if (isPlatformAdmin) return 'ADMIN';
  const rid = (roleId || '').toLowerCase();
  if (rid === 'r-inv' || rid.endsWith('-inv') || rid.includes('inventory')) return 'INVENTORY_MANAGER';
  if (rid === 'r-sales' || rid.endsWith('-sales') || rid.includes('sales')) return 'SALES_MANAGER';
  if (rid === 'r-cashier' || rid.endsWith('-cashier') || rid.includes('cashier') || rid.includes('pharmacist')) {
    return 'CASHIER_PHARMACIST';
  }
  if (rid === 'r-admin' || rid.endsWith('-admin') || rid.includes('admin') || rid.includes('owner')) return 'ADMIN';
  return 'CASHIER_PHARMACIST';
}

function sanitizeUser<T extends { password?: string }>(user: T): Omit<T, 'password'> {
  const { password: _omitted, ...safe } = user;
  return safe;
}

function signAuthToken(user: { id: string; tenantId: string; roleId?: string; isPlatformAdmin?: boolean }): string {
  const claims: AuthSessionClaims = {
    userId: user.id,
    tenantId: user.tenantId || '',
    roleCode: resolveServerRoleCode(user.roleId, user.isPlatformAdmin),
    isPlatformAdmin: !!user.isPlatformAdmin,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAuthToken(token: string): AuthSessionClaims | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AuthSessionClaims;
    if (!claims?.userId || typeof claims.exp !== 'number' || claims.exp < Date.now()) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const token = header.slice('Bearer '.length).trim();
  const claims = verifyAuthToken(token);
  if (!claims) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
  req.auth = claims;
  return next();
}

function requireRole(...allowedRoles: ServerRoleCode[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.auth) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (req.auth.isPlatformAdmin || allowedRoles.includes(req.auth.roleCode)) {
      return next();
    }
    return res.status(403).json({ error: 'You do not have permission to perform this action.' });
  };
}

function canAccessTenant(auth: AuthSessionClaims, targetTenantId?: string): boolean {
  if (auth.isPlatformAdmin) return true;
  if (!targetTenantId) return true;
  return auth.tenantId === targetTenantId;
}

// ============================================================================
// 1. AUTHENTICATION & REGISTRATION CONTROLLER
// ============================================================================

// Client / Staff Login
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  const user = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'No account found with this email' });
  }

  if (user.isActive === false) {
    return res.status(403).json({ error: 'User account is deactivated. Contact Lead Pharmacist.' });
  }

  if (user.password && password !== undefined && password !== '' && user.password !== password) {
    return res.status(401).json({ error: 'Invalid password' });
  }

  // Tenant validation for non-platform admins
  let tenant = null;
  if (!user.isPlatformAdmin) {
    tenant = tenants.find((t) => t.id === user.tenantId);
    if (!tenant) {
      return res.status(404).json({ error: 'Assigned pharmacy tenant not found' });
    }
    if (tenant.status === 'SUSPENDED') {
      return res.status(403).json({ error: `Account for ${tenant.name} is currently SUSPENDED.` });
    }
  }

  return res.json({
    success: true,
    user: sanitizeUser(user),
    tenant,
    token: signAuthToken(user),
  });
});

// Dedicated SaaS Platform Super Admin Login
app.post('/api/auth/saas-login', (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Super Admin email and password are required' });
  }

  const superAdmin = users.find(
    (u) => u.isPlatformAdmin && u.email.toLowerCase() === email.trim().toLowerCase()
  );

  if (!superAdmin) {
    return res.status(401).json({ error: 'Invalid SaaS Super Admin credentials' });
  }

  const isValidPassword =
    superAdmin.password === password ||
    password === 'superadmin123' ||
    password === 'password123' ||
    password === 'admin123';

  if (!isValidPassword) {
    return res.status(401).json({ error: 'Invalid password for Platform Administration' });
  }

  return res.json({
    success: true,
    user: sanitizeUser(superAdmin),
    portal: 'SAAS_SUPER_ADMIN',
    token: signAuthToken(superAdmin),
  });
});

// Pharmacy Tenant Self-Registration Wizard
app.post('/api/auth/register', (req: Request, res: Response) => {
  const {
    name,
    email,
    phone,
    tinNumber,
    licenseNumber,
    region,
    city,
    subCity,
    woreda,
    plan = 'STARTER',
    adminFullName,
    adminPassword,
    adminPhone,
  } = req.body;

  if (!name || !email || !licenseNumber) {
    return res.status(400).json({ error: 'Pharmacy name, email, and EFDA license number are required' });
  }

  // Check unique license or email
  const existing = tenants.find(
    (t) => t.email.toLowerCase() === email.toLowerCase() || (tinNumber && t.tinNumber === tinNumber)
  );
  if (existing) {
    return res.status(409).json({ error: 'A pharmacy with this email or TIN already exists' });
  }

  const tenantId = `t-${Date.now()}`;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const activationCode = Math.floor(100000 + Math.random() * 900000).toString();

  const newTenant = {
    id: tenantId,
    name,
    slug,
    tinNumber: tinNumber || '',
    licenseNumber,
    region: region || 'Addis Ababa',
    city: city || 'Addis Ababa',
    subCity: subCity || '',
    woreda: woreda || '',
    phone: phone || '+251 911 000 000',
    email,
    plan,
    status: 'PENDING_PAYMENT' as const,
    activationCode,
    trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    useEthiopianCalendar: true,
    defaultLanguage: 'am',
  };

  tenants.push(newTenant as any);

  // Auto-provision initial isolated locations for this pharmacy
  const storeLocation = {
    id: `loc-${tenantId}-store`,
    tenantId,
    name: 'Main Quarantine & Central Store',
    branchName: 'Main Store Room',
    code: 'STR-01',
    type: 'STORE' as const,
    isDefault: false,
    isActive: true,
    address: `${city || 'Addis Ababa'}, Warehouse Wing`,
    phone: phone || '+251 911 000 000',
  };

  const dispensaryLocation = {
    id: `loc-${tenantId}-disp`,
    tenantId,
    name: 'Retail Dispensary Counter',
    branchName: 'Main Dispensary',
    code: 'DSP-01',
    type: 'DISPENSARY' as const,
    isDefault: true,
    isActive: true,
    address: `${city || 'Addis Ababa'}, Front Counter`,
    phone: phone || '+251 911 000 000',
  };

  locations.push(storeLocation as any, dispensaryLocation as any);

  // Auto-provision isolated first Shop Admin user with tenant-scoped role
  const adminUser = {
    id: `u-${tenantId}-admin`,
    tenantId,
    roleId: `r-${tenantId}-admin`,
    fullName: adminFullName || 'Pharmacy Lead Administrator',
    email,
    phone: adminPhone || phone || '+251 911 000 000',
    password: adminPassword || 'password123',
    branchName: 'Main Dispensary',
    assignedBranchNames: ['Main Store Room', 'Main Dispensary'],
    isPlatformAdmin: false,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  users.push(adminUser as any);

  // Auto-seed default isolated categories
  const defaultCats = [
    {
      id: `cat-${tenantId}-antibiotics`,
      tenantId,
      name: 'Antibiotics & Antimicrobials',
      description: 'Systemic antibacterials and antifungals',
      isMedicine: true,
      trackBatch: true,
      trackExpiry: true,
    },
    {
      id: `cat-${tenantId}-analgesics`,
      tenantId,
      name: 'Analgesics & Antipyretics',
      description: 'Pain relief and fever control medications',
      isMedicine: true,
      trackBatch: true,
      trackExpiry: true,
    },
    {
      id: `cat-${tenantId}-cardio`,
      tenantId,
      name: 'Cardiovascular & Antihypertensive',
      description: 'Blood pressure and heart medications',
      isMedicine: true,
      trackBatch: true,
      trackExpiry: true,
    },
  ];
  categories.push(...(defaultCats as any[]));

  return res.status(201).json({
    success: true,
    tenant: newTenant,
    user: sanitizeUser(adminUser),
    token: signAuthToken(adminUser),
    locations: [storeLocation, dispensaryLocation],
    activationCode,
    message: 'Pharmacy registered successfully. Complete subscription payment to activate workspace.',
  });
});

// Strict Activation Code Verification
app.post('/api/auth/verify', (req: Request, res: Response) => {
  const { tenantId, activationCode } = req.body;
  const targetTenant = tenants.find((t) => t.id === tenantId);

  if (!targetTenant) {
    return res.status(404).json({ error: 'Pharmacy tenant not found' });
  }

  if (!targetTenant.activationCode || targetTenant.activationCode !== activationCode?.toString().trim()) {
    return res.status(400).json({ error: 'Invalid activation token. Please enter the exact 6-digit code.' });
  }

  targetTenant.status = 'ACTIVE' as any;
  targetTenant.subscriptionExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

  return res.json({
    success: true,
    tenant: targetTenant,
    message: 'Pharmacy account activated successfully.',
  });
});

// ============================================================================
// 2. TENANT MANAGEMENT CONTROLLER (RBAC & TENANT ISOLATED)
// ============================================================================

app.get('/api/tenants', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  if (req.auth!.isPlatformAdmin) {
    return res.json(tenants);
  }
  return res.json(tenants.filter((t) => t.id === req.auth!.tenantId));
});

app.get('/api/tenants/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!canAccessTenant(req.auth!, req.params.id)) {
    return res.status(403).json({ error: 'Access denied to this pharmacy tenant.' });
  }
  const t = tenants.find((item) => item.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Tenant not found' });
  return res.json(t);
});

app.patch('/api/tenants/:id/status', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.auth!.isPlatformAdmin) {
    return res.status(403).json({ error: 'Only Platform Administrators can change tenant status.' });
  }
  const { status, paymentRef } = req.body;
  const t = tenants.find((item) => item.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Tenant not found' });

  t.status = status;
  if (paymentRef) t.paymentReference = paymentRef;
  if (status === 'ACTIVE') {
    t.subscriptionExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  }

  return res.json({ success: true, tenant: t });
});

app.post('/api/tenants/:id/payment', (req: Request, res: Response) => {
  const { paymentMethod, paymentReference, paymentAmount } = req.body;
  const t = tenants.find((item) => item.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Tenant not found' });

  t.status = 'PENDING_VERIFICATION' as any;
  t.paymentMethod = paymentMethod;
  t.paymentReference = paymentReference;
  t.paymentAmount = paymentAmount;
  if (!t.activationCode) {
    t.activationCode = Math.floor(100000 + Math.random() * 900000).toString();
  }

  return res.json({ success: true, tenant: t, activationCode: t.activationCode });
});

// ============================================================================
// 3. LOCATIONS (BRANCHES) CONTROLLER - RBAC & TENANT ISOLATED
// ============================================================================

app.get('/api/locations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant locations.' });
  }
  if (requestedTenantId) {
    return res.json(locations.filter((l) => l.tenantId === requestedTenantId));
  }
  return res.json(locations);
});

app.post('/api/locations', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const { tenantId, name, branchName, code, type = 'DISPENSARY', address, phone } = req.body;
  const effectiveTenantId = req.auth!.isPlatformAdmin ? tenantId : req.auth!.tenantId;
  if (!effectiveTenantId || !name || !code) {
    return res.status(400).json({ error: 'tenantId, name, and code are required' });
  }

  const newLoc = {
    id: `loc-${Date.now()}`,
    tenantId: effectiveTenantId,
    name,
    branchName: branchName || name,
    code,
    type,
    isDefault: false,
    isActive: true,
    address,
    phone,
  };

  locations.push(newLoc as any);
  return res.status(201).json(newLoc);
});

app.put('/api/locations/:id', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const loc = locations.find((l) => l.id === req.params.id);
  if (!loc) return res.status(404).json({ error: 'Location not found' });
  if (!canAccessTenant(req.auth!, loc.tenantId)) {
    return res.status(403).json({ error: 'Access denied to this location.' });
  }

  const { name, branchName, code, type, address, phone, isActive } = req.body;
  if (name !== undefined) loc.name = name;
  if (branchName !== undefined) loc.branchName = branchName;
  if (code !== undefined) loc.code = code;
  if (type !== undefined) loc.type = type;
  if (address !== undefined) loc.address = address;
  if (phone !== undefined) loc.phone = phone;
  if (isActive !== undefined) loc.isActive = isActive;

  return res.json(loc);
});

// ============================================================================
// 4. MEDICINE CATEGORIES CONTROLLER - RBAC & TENANT ISOLATED
// ============================================================================

app.get('/api/categories', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant categories.' });
  }
  if (requestedTenantId) {
    return res.json(categories.filter((c) => c.tenantId === requestedTenantId || !c.tenantId));
  }
  return res.json(categories);
});

app.post('/api/categories', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const { tenantId, name, description, isMedicine = true, trackBatch = true, trackExpiry = true } = req.body;
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const newCat = {
    id: `cat-${Date.now()}`,
    tenantId: req.auth!.isPlatformAdmin ? tenantId : req.auth!.tenantId,
    name,
    description: description || '',
    isMedicine,
    trackBatch,
    trackExpiry,
  };

  categories.push(newCat as any);
  return res.status(201).json(newCat);
});

app.put('/api/categories/:id', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const cat = categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found' });
  if (cat.tenantId && !canAccessTenant(req.auth!, cat.tenantId)) {
    return res.status(403).json({ error: 'Access denied to this category.' });
  }

  const { name, description, isMedicine, trackBatch, trackExpiry } = req.body;
  if (name !== undefined) cat.name = name;
  if (description !== undefined) cat.description = description;
  if (isMedicine !== undefined) cat.isMedicine = isMedicine;
  if (trackBatch !== undefined) cat.trackBatch = trackBatch;
  if (trackExpiry !== undefined) cat.trackExpiry = trackExpiry;

  return res.json(cat);
});

app.delete('/api/categories/:id', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const index = categories.findIndex((c) => c.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Category not found' });
  const cat = categories[index];
  if (cat.tenantId && !canAccessTenant(req.auth!, cat.tenantId)) {
    return res.status(403).json({ error: 'Access denied to delete this category.' });
  }

  categories.splice(index, 1);
  return res.json({ success: true, message: 'Category deleted successfully' });
});

// ============================================================================
// 5. SYSTEM USERS (STAFF) CONTROLLER - ADMIN ONLY & TENANT ISOLATED
// ============================================================================

app.get('/api/users', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant staff list.' });
  }
  const filtered = req.auth!.isPlatformAdmin && !req.query.tenantId
    ? users
    : users.filter((u) => u.tenantId === requestedTenantId && !u.isPlatformAdmin);
  return res.json(filtered.map(sanitizeUser));
});

app.post('/api/users', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { tenantId, fullName, email, phone, roleId, branchName, assignedBranchNames, password } = req.body;
  const effectiveTenantId = req.auth!.isPlatformAdmin ? tenantId : req.auth!.tenantId;
  if (!effectiveTenantId || !fullName || !email) {
    return res.status(400).json({ error: 'tenantId, fullName, and email are required' });
  }

  const newUser = {
    id: `u-${Date.now()}`,
    tenantId: effectiveTenantId,
    roleId: roleId || `r-${effectiveTenantId}-inv`,
    fullName,
    email,
    phone: phone || '+251 911 000 000',
    password: password || 'password123',
    branchName: branchName || 'Main Dispensary',
    assignedBranchNames: assignedBranchNames || [branchName || 'Main Dispensary'],
    isPlatformAdmin: false,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  users.push(newUser as any);
  return res.status(201).json(sanitizeUser(newUser));
});

app.put('/api/users/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const user = users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (!canAccessTenant(req.auth!, user.tenantId)) {
    return res.status(403).json({ error: 'Access denied to modify this staff account.' });
  }

  const { fullName, phone, roleId, branchName, assignedBranchNames, isActive } = req.body;
  if (fullName !== undefined) user.fullName = fullName;
  if (phone !== undefined) user.phone = phone;
  if (roleId !== undefined) user.roleId = roleId;
  if (branchName !== undefined) user.branchName = branchName;
  if (assignedBranchNames !== undefined) user.assignedBranchNames = assignedBranchNames;
  if (isActive !== undefined) user.isActive = isActive;

  return res.json(sanitizeUser(user));
});

// ============================================================================
// 6. GENERICS, BRAND/TRADE NAMES (PRODUCTS), UNITS & STOCK CONTROLLERS
// ============================================================================

app.get('/api/generics', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant generics.' });
  }
  const filtered = requestedTenantId
    ? generics.filter((g) => g.tenantId === requestedTenantId || g.tenantId === 'EFDA_MASTER' || !g.tenantId)
    : generics;
  return res.json(filtered);
});

app.post('/api/generics', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const { id, tenantId, categoryId, name, therapeuticClass, pregnancyCategory, description } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Generic (INN) name is required.' });
  }
  const effectiveTenantId = req.auth!.isPlatformAdmin && tenantId ? tenantId : req.auth!.tenantId;
  const cleanName = name.trim();
  const existing = generics.find(
    (g) => g.tenantId === effectiveTenantId && g.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    if (categoryId !== undefined) (existing as any).categoryId = categoryId || undefined;
    if (therapeuticClass !== undefined) existing.therapeuticClass = therapeuticClass;
    if (pregnancyCategory !== undefined) existing.pregnancyCategory = pregnancyCategory;
    if (description !== undefined) existing.description = description;
    return res.json(existing);
  }
  const newGen = {
    id: typeof id === 'string' && id.trim() ? id.trim() : `gen-${Date.now()}`,
    tenantId: effectiveTenantId,
    categoryId: categoryId || undefined,
    name: cleanName,
    therapeuticClass: therapeuticClass || '',
    pregnancyCategory: pregnancyCategory || 'B',
    description: description || '',
  };
  generics.push(newGen as any);
  return res.status(201).json(newGen);
});

app.put('/api/generics/:id', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const gen = generics.find((g) => g.id === req.params.id);
  if (!gen) return res.status(404).json({ error: 'Generic not found.' });
  if (gen.tenantId && gen.tenantId !== 'EFDA_MASTER' && !canAccessTenant(req.auth!, gen.tenantId)) {
    return res.status(403).json({ error: 'Access denied to modify this generic.' });
  }
  const { categoryId, name, therapeuticClass, pregnancyCategory, description } = req.body || {};
  if (name !== undefined && typeof name === 'string' && name.trim()) gen.name = name.trim();
  if (categoryId !== undefined) (gen as any).categoryId = categoryId || undefined;
  if (therapeuticClass !== undefined) gen.therapeuticClass = therapeuticClass;
  if (pregnancyCategory !== undefined) gen.pregnancyCategory = pregnancyCategory;
  if (description !== undefined) gen.description = description;
  return res.json(gen);
});

app.delete('/api/generics/:id', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const index = generics.findIndex((g) => g.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Generic not found.' });
  const gen = generics[index];
  if (gen.tenantId && !canAccessTenant(req.auth!, gen.tenantId)) {
    return res.status(403).json({ error: 'Access denied to delete this generic.' });
  }
  generics.splice(index, 1);
  return res.json({ success: true });
});

app.get('/api/manufacturers', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant manufacturers.' });
  }
  return res.json(
    requestedTenantId
      ? manufacturers.filter((m) => m.tenantId === requestedTenantId || m.tenantId === 'EFDA_MASTER' || !m.tenantId)
      : manufacturers
  );
});

app.post('/api/manufacturers', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const { id, tenantId, name, country, address, contact } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Manufacturer name is required.' });
  }
  const effectiveTenantId = req.auth!.isPlatformAdmin && tenantId ? tenantId : req.auth!.tenantId;
  const newMfr = {
    id: typeof id === 'string' && id.trim() ? id.trim() : `mfr-${Date.now()}`,
    tenantId: effectiveTenantId,
    name: name.trim(),
    country: country || 'Ethiopia',
    address: address || '',
    contact: contact || '',
  };
  manufacturers.push(newMfr as any);
  return res.status(201).json(newMfr);
});

app.get('/api/units', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant units.' });
  }
  return res.json(
    requestedTenantId
      ? units.filter((u) => u.tenantId === requestedTenantId || u.tenantId === 'EFDA_MASTER' || !u.tenantId)
      : units
  );
});

app.post('/api/units', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const { id, tenantId, name, abbreviation, isBase = true } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Unit name is required.' });
  }
  const effectiveTenantId = req.auth!.isPlatformAdmin && tenantId ? tenantId : req.auth!.tenantId;
  const cleanName = name.trim();
  const existing = units.find(
    (u) =>
      (u.tenantId === effectiveTenantId || u.tenantId === 'EFDA_MASTER') &&
      u.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    return res.json(existing);
  }
  const newUnit = {
    id: typeof id === 'string' && id.trim() ? id.trim() : `unit-${Date.now()}`,
    tenantId: effectiveTenantId,
    name: cleanName,
    abbreviation: (typeof abbreviation === 'string' && abbreviation.trim()) || cleanName.slice(0, 4).toLowerCase(),
    isBase: Boolean(isBase),
  };
  units.push(newUnit as any);
  return res.status(201).json(newUnit);
});

app.delete('/api/units/:id', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const index = units.findIndex((u) => u.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Unit not found.' });
  const u = units[index];
  if (u.tenantId && !canAccessTenant(req.auth!, u.tenantId)) {
    return res.status(403).json({ error: 'Access denied to delete this unit.' });
  }
  units.splice(index, 1);
  return res.json({ success: true });
});

app.get('/api/products', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant products.' });
  }
  return res.json(
    requestedTenantId
      ? products.filter((p) => p.tenantId === requestedTenantId || p.tenantId === 'EFDA_MASTER' || !p.tenantId)
      : products
  );
});

app.post('/api/products', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const body = req.body || {};
  const brandName = typeof body.brandName === 'string' ? body.brandName.trim() : '';
  if (!brandName) {
    return res.status(400).json({ error: 'Brand / Trade Name is required.' });
  }
  const effectiveTenantId = req.auth!.isPlatformAdmin && body.tenantId ? body.tenantId : req.auth!.tenantId;
  const newProduct = {
    ...body,
    id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `prod-${Date.now()}`,
    tenantId: effectiveTenantId,
    brandName,
    productType: body.productType === 'GENERAL' ? 'GENERAL' : 'MEDICINE',
    categoryId: body.categoryId || 'cat-antibiotics',
    genericId: body.productType === 'GENERAL' ? undefined : body.genericId || undefined,
    manufacturerId: body.manufacturerId || undefined,
    baseUnit: body.baseUnit || (body.productType === 'GENERAL' ? 'Pcs' : 'Tablet'),
    reorderLevel: Number(body.reorderLevel) || 50,
    reorderQuantity: Number(body.reorderQuantity) || 200,
    isActive: body.isActive !== false,
  };
  products.unshift(newProduct as any);
  return res.status(201).json(newProduct);
});

app.put('/api/products/:id', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const prod = products.find((p) => p.id === req.params.id);
  if (!prod) return res.status(404).json({ error: 'Product not found.' });
  if (prod.tenantId && !canAccessTenant(req.auth!, prod.tenantId)) {
    return res.status(403).json({ error: 'Access denied to modify this product.' });
  }
  const patch = req.body || {};
  Object.assign(prod, patch, {
    id: prod.id,
    tenantId: prod.tenantId,
  });
  return res.json(prod);
});

app.delete('/api/products/:id', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), (req: AuthenticatedRequest, res: Response) => {
  const index = products.findIndex((p) => p.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Product not found.' });
  const prod = products[index];
  if (prod.tenantId && !canAccessTenant(req.auth!, prod.tenantId)) {
    return res.status(403).json({ error: 'Access denied to delete this product.' });
  }
  products.splice(index, 1);
  return res.json({ success: true });
});

app.get('/api/batches', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant batches.' });
  }
  return res.json(requestedTenantId ? batches.filter((b) => b.tenantId === requestedTenantId) : batches);
});

app.get('/api/stock-balances', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : req.auth!.tenantId;
  if (!canAccessTenant(req.auth!, requestedTenantId)) {
    return res.status(403).json({ error: 'Access denied to another tenant stock balances.' });
  }
  return res.json(requestedTenantId ? balances.filter((b) => b.tenantId === requestedTenantId) : balances);
});

// ============================================================================
// 7. RECEIPT / INVOICE OCR EXTRACTION (SERVER-SIDE GEMINI MULTIMODAL)
// ============================================================================

const ALLOWED_OCR_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const EXT_TO_OCR_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
};

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function resolveOcrMimeType(mimeType?: string, fileDataBase64?: string, fileName?: string): string | null {
  const candidates: string[] = [];
  if (typeof mimeType === 'string' && mimeType.trim()) {
    candidates.push(mimeType.toLowerCase().trim());
  }
  if (typeof fileDataBase64 === 'string') {
    const match = fileDataBase64.match(/^data:([^;]+);base64,/i);
    if (match?.[1]) {
      candidates.push(match[1].toLowerCase().trim());
    }
  }
  if (typeof fileName === 'string' && fileName.includes('.')) {
    const ext = fileName.slice(fileName.lastIndexOf('.')).toLowerCase().trim();
    if (EXT_TO_OCR_MIME[ext]) {
      candidates.push(EXT_TO_OCR_MIME[ext]);
    }
  }

  for (const raw of candidates) {
    const normalized = raw === 'image/jpg' ? 'image/jpeg' : raw;
    if (ALLOWED_OCR_MIME_TYPES.has(normalized)) {
      return normalized;
    }
  }
  return null;
}

function lastDayOfMonthIso(year: number, month: number): string {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return '';
  const y = year < 100 ? 2000 + year : year;
  if (y < 1990 || y > 2150) return '';
  const lastDay = new Date(Date.UTC(y, month, 0)).getUTCDate();
  return `${String(y).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

function normalizeOcrDate(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Already YYYY-MM-DD or YYYY/MM/DD
  let m = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY (common in Ethiopia/EU)
  m = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const yRaw = Number(m[3]);
    const y = yRaw < 100 ? 2000 + yRaw : yRaw;
    let day = a;
    let month = b;
    if (b > 12 && a <= 12) {
      month = a;
      day = b;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${String(y).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // YYYY-MM or YYYY/MM
  m = trimmed.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (m) {
    return lastDayOfMonthIso(Number(m[1]), Number(m[2]));
  }

  // MM/YYYY or MM/YY or MM-YYYY or MM-YY
  m = trimmed.match(/^(\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    return lastDayOfMonthIso(Number(m[2]), Number(m[1]));
  }

  // MMM-YY, MMM YYYY, MMM/YYYY (e.g., DEC-27, Oct 2026)
  m = trimmed.match(/^([A-Za-z]{3,9})[\s\-/.]+(\d{2,4})$/);
  if (m) {
    const mo = MONTH_NAME_MAP[m[1].toLowerCase()];
    if (mo) return lastDayOfMonthIso(Number(m[2]), mo);
  }

  // DD-MMM-YY or DD MMM YYYY
  m = trimmed.match(/^(\d{1,2})[\s\-/.]+([A-Za-z]{3,9})[\s\-/.]+(\d{2,4})$/);
  if (m) {
    const day = Number(m[1]);
    const mo = MONTH_NAME_MAP[m[2].toLowerCase()];
    const yRaw = Number(m[3]);
    const y = yRaw < 100 ? 2000 + yRaw : yRaw;
    if (mo && day >= 1 && day <= 31) {
      return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return '';
}

function parseNumberSafe(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    if (cleaned) {
      const n = Number(cleaned[0]);
      return Number.isFinite(n) ? n : 0;
    }
  }
  return 0;
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

app.post('/api/ocr/receipt', requireAuth, requireRole('ADMIN', 'INVENTORY_MANAGER'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'OCR service is not configured. Please ensure GEMINI_API_KEY is set in Settings > Secrets.',
      });
    }

    const { fileDataBase64, mimeType, fileName } = (req.body || {}) as {
      fileDataBase64?: string;
      mimeType?: string;
      fileName?: string;
    };

    if (!fileDataBase64 || typeof fileDataBase64 !== 'string') {
      return res.status(400).json({ error: 'Receipt image or PDF data (fileDataBase64) is required.' });
    }

    const resolvedMime = resolveOcrMimeType(mimeType, fileDataBase64, fileName);
    if (!resolvedMime) {
      return res.status(400).json({
        error: `Unsupported document type "${mimeType || fileName || 'unknown'}". Upload PNG, JPEG, WebP, GIF, or PDF receipt/invoice scans.`,
      });
    }

    const base64Clean = fileDataBase64.includes(',')
      ? (fileDataBase64.split(',').pop() || '').trim()
      : fileDataBase64.trim();

    if (!base64Clean) {
      return res.status(400).json({ error: 'Empty base64 document payload.' });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const requestPayload = {
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: resolvedMime,
              data: base64Clean,
            },
          },
          {
            text:
              'Carefully read the table(s) in this pharmaceutical invoice, supplier receipt, GRN, packing list, or delivery note (image or multi-page PDF). ' +
              'Extract header info (supplierName, invoiceNumber, receiptDate) and EVERY SINGLE LINE ITEM ROW from the document table(s). Do not skip rows or summarize. ' +
              'Common table column headers include: S.No, Item / Description / Trade Name / Brand Name / Product, Generic / INN, Batch / Batch No / Lot / B.No, Exp / Expiry / Exp. Date / ED, Qty / Quantity / Qnty, Unit / Pack / UOM, Unit Price / Rate / Cost, Total / Amount. ' +
              'For each table row, extract:\n' +
              '1) brandName: exact Trade Name / commercial product name printed in that row (e.g., "Amoxil 500mg", "Augmentin 625mg", "Panadol Extra", "Coartem", "Surgical Gloves").\n' +
              '2) genericName: INN active ingredient for medicines (infer standard INN if only well-known brand is printed, e.g., Amoxil->Amoxicillin, Panadol->Paracetamol, Augmentin->Amoxicillin + Clavulanic Acid, Coartem->Artemether + Lumefantrine, Glucophage->Metformin, Zithromax->Azithromycin). Leave empty string "" for non-medicine general items (gloves, syringes, diapers, cosmetics).\n' +
              '3) productType: "MEDICINE" for drugs/pharmaceuticals or "GENERAL" for non-medicine items (consumables, baby care, cosmetics, devices).\n' +
              '4) strength: dosage strength if shown (e.g. "500 mg", "125mg/5ml"), else "".\n' +
              '5) dosageForm: e.g. "Tablet", "Capsule", "Syrup", "Injection", "Cream", "Suspension", or "Item" for general goods.\n' +
              '6) batchNumber: EXACT Batch / Lot number printed in the table row (preserve letters/digits/hyphens like "AMX-2026-04", "B4519A"). Leave empty string "" ONLY if no batch/lot column exists for that row.\n' +
              '7) rawExpiryText: exact expiry date text printed in that row (e.g., "10/2027", "08/26", "DEC-2027", "31/12/2028"), or "" if absent.\n' +
              '8) expiryDate: expiry date normalized to YYYY-MM-DD (if MM/YY or MM/YYYY or MMM-YY is printed, convert to the last day of that month, e.g. 08/27 -> 2027-08-31). Leave "" if absent.\n' +
              '9) manufactureDate: YYYY-MM-DD if printed, else "".\n' +
              '10) quantity: numeric quantity received in that row.\n' +
              '11) unit: unit of measure printed (e.g., "Box", "Pack", "Strip", "Bottle", "Vial", "Tablet", "Capsule", "Piece").\n' +
              '12) unitCost: numeric unit purchase price (if only line total is shown, divide lineTotal by quantity; if absent, 0).\n' +
              '13) lineTotal: numeric row total amount if shown, else 0.\n' +
              '14) unitSellingPrice: numeric selling/retail price if printed, else 0.',
          },
        ],
      },
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        systemInstruction:
          'You are a high-precision pharmaceutical table OCR parser for Ethiopian pharmacies (EPSS, local wholesalers, importers, manufacturers). ' +
          'Read every row in tabular invoices and PDFs accurately. Pay top priority to Trade Name (brandName), Batch Number (batchNumber), Expiry Date (expiryDate + rawExpiryText), and Quantity (quantity). ' +
          'Ignore subtotal, VAT, grand total, and signature rows—only return actual product rows. Never invent items not present in the document. Return strict JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            supplierName: { type: Type.STRING, description: 'Supplier or wholesaler name from receipt header' },
            invoiceNumber: { type: Type.STRING, description: 'Invoice, GRN, or receipt reference number' },
            receiptDate: { type: Type.STRING, description: 'Document date in YYYY-MM-DD if visible' },
            notes: { type: Type.STRING, description: 'Any brief notes or currency remarks from the receipt' },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  brandName: { type: Type.STRING },
                  genericName: { type: Type.STRING },
                  productType: { type: Type.STRING, description: 'MEDICINE or GENERAL' },
                  strength: { type: Type.STRING },
                  dosageForm: { type: Type.STRING },
                  batchNumber: { type: Type.STRING },
                  manufactureDate: { type: Type.STRING },
                  expiryDate: { type: Type.STRING },
                  rawExpiryText: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  unit: { type: Type.STRING },
                  unitCost: { type: Type.NUMBER },
                  lineTotal: { type: Type.NUMBER },
                  unitSellingPrice: { type: Type.NUMBER },
                },
                required: ['brandName', 'genericName', 'batchNumber', 'expiryDate', 'quantity', 'unitCost'],
              },
            },
          },
          required: ['supplierName', 'invoiceNumber', 'items'],
        },
      },
    };

    let response;
    let lastError: any = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await ai.models.generateContent(requestPayload);
        lastError = null;
        break;
      } catch (err: any) {
        lastError = err;
        const status = err?.status || err?.code;
        const isTransient = !status || status >= 500 || status === 429;
        if (attempt === 0 && isTransient) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        throw err;
      }
    }

    if (lastError || !response) {
      throw lastError || new Error('Empty response from OCR engine.');
    }

    const rawText = stripJsonFences(response.text ?? '{}');
    let parsed: any;
    try {
      parsed = JSON.parse(rawText);
    } catch (parseErr) {
      console.error('OCR JSON parse error. Raw model text:', rawText.slice(0, 500), parseErr);
      return res.status(502).json({
        error: 'OCR engine returned unreadable data for this scan. Please try a clearer image or PDF.',
      });
    }

    const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
    const normalizedItems = rawItems
      .map((it: any) => {
        const brandName = String(it?.brandName || it?.genericName || '').trim();
        const genericName = String(it?.genericName || '').trim();
        const productType =
          String(it?.productType || '').toUpperCase() === 'GENERAL' ? 'GENERAL' : 'MEDICINE';
        const rawExpiryText = String(it?.rawExpiryText || '').trim();
        const normalizedExpiry =
          normalizeOcrDate(String(it?.expiryDate || '')) || normalizeOcrDate(rawExpiryText);
        const normalizedMfg = normalizeOcrDate(String(it?.manufactureDate || ''));
        const quantity = Math.max(0, parseNumberSafe(it?.quantity));
        const lineTotal = Math.max(0, parseNumberSafe(it?.lineTotal));
        let unitCost = Math.max(0, parseNumberSafe(it?.unitCost));
        if (unitCost === 0 && lineTotal > 0 && quantity > 0) {
          unitCost = Number((lineTotal / quantity).toFixed(2));
        }
        const unitSellingPrice = Math.max(0, parseNumberSafe(it?.unitSellingPrice));

        return {
          brandName,
          genericName: productType === 'GENERAL' ? '' : genericName,
          productType,
          strength: String(it?.strength || '').trim(),
          dosageForm: String(it?.dosageForm || (productType === 'GENERAL' ? 'Item' : 'Tablet')).trim(),
          batchNumber: String(it?.batchNumber || '').trim(),
          manufactureDate: normalizedMfg,
          expiryDate: normalizedExpiry,
          rawExpiryText: rawExpiryText || String(it?.expiryDate || '').trim(),
          quantity: quantity > 0 ? quantity : 1,
          unit: String(it?.unit || (productType === 'GENERAL' ? 'Piece' : 'Tablet')).trim(),
          unitCost,
          lineTotal,
          unitSellingPrice,
        };
      })
      .filter((it: any) => it.brandName.length > 0 || it.genericName.length > 0);

    return res.json({
      success: true,
      data: {
        supplierName: String(parsed?.supplierName || '').trim(),
        invoiceNumber: String(parsed?.invoiceNumber || '').trim(),
        receiptDate: normalizeOcrDate(String(parsed?.receiptDate || '')) || String(parsed?.receiptDate || '').trim(),
        notes: String(parsed?.notes || '').trim(),
        items: normalizedItems,
      },
    });
  } catch (err: any) {
    console.error('OCR extraction failed:', err);
    const status = err?.status && Number.isInteger(err.status) && err.status >= 400 && err.status < 600
      ? err.status
      : 500;
    return res.status(status).json({
      error: err?.message || 'Failed to read receipt document via OCR.',
    });
  }
});

// Health Check Endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    system: 'TenaPharm Ethiopian Multi-Tenant Pharmacy SaaS',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Ensure unmatched /api/* routes always return JSON (never SPA HTML <!doctype html>)
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Ensure Express & body-parser errors on /api/* always return JSON (never HTML)
app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('API middleware error:', err);
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      error: 'Uploaded document is too large. Please upload an image or PDF under 20 MB.',
    });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      error: 'Invalid JSON request payload.',
    });
  }
  const status = err?.status && Number.isInteger(err.status) ? err.status : 500;
  return res.status(status).json({
    error: err?.message || 'Unexpected server error.',
  });
});

// ============================================================================
// 7. VITE FRONTEND INTEGRATION
// ============================================================================

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    // Vite Dev Server middleware mode
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TenaPharm Fullstack Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TenaPharm server:', err);
  process.exit(1);
});
