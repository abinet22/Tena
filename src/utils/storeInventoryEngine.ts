import {
  AuditLog,
  Batch,
  Category,
  Generic,
  Product,
  ProductType,
  RoleCode,
  StockBalance,
  StockMovement,
} from '../types/pharmacy';
import { createAuditLog } from './auditLogger';

import { EFDA_MASTER_TENANT_ID } from '../data/efdaCatalog';

export interface StoreIntakeLineInput {
  genericName: string;
  brandName: string;
  strength?: string;
  dosageForm?: string;
  categoryId?: string;
  categoryName?: string;
  matchedProductId?: string;
  productType?: ProductType;
  baseUnit?: string;
  batchNumber: string;
  manufactureDate?: string;
  expiryDate?: string;
  quantity: number;
  costPrice: number;
  sellingPrice: number;
  supplierId?: string;
}

export interface StoreIntakeLineOutcome {
  productId: string;
  productName: string;
  genericName: string;
  batchId: string;
  batchNumber: string;
  quantityAdded: number;
  newBalanceQuantity: number;
  action: 'UPDATED_EXISTING_BATCH' | 'NEW_BATCH_EXISTING_PRODUCT' | 'NEW_PRODUCT_AND_BATCH';
}

export interface StoreIntakeBatchResult {
  categories: Category[];
  generics: Generic[];
  products: Product[];
  batches: Batch[];
  stockBalances: StockBalance[];
  newMovements: StockMovement[];
  auditLogs: AuditLog[];
  outcomes: StoreIntakeLineOutcome[];
  totalCost: number;
}

const normalizeText = (val?: string): string =>
  (val || '').trim().replace(/\s+/g, ' ').toLowerCase();

const normalizeBatchCode = (val?: string): string =>
  (val || '').trim().replace(/\s+/g, '').toUpperCase();

/**
 * Registers or updates Store inventory under the Medicine (Generic Name) -> Brand Name -> Batch hierarchy.
 *
 * Upsert rules:
 * 1. Resolves Category by categoryId / categoryName (or auto-registers if new).
 * 2. Matches Generic by normalized name for MEDICINE items (auto-registers if missing).
 * 3. Matches Product by matchedProductId or normalized Brand Name + Generic within the tenant;
 *    if matched against an EFDA_MASTER catalog template, materializes a tenant-owned Product copy;
 *    otherwise auto-registers a new Product for the tenant.
 * 4. Matches Batch by normalized Batch Number for that Product within the tenant:
 *    - Same Generic + Same Brand + Same Batch Number -> updates existing Batch & increments Store StockBalance qty.
 *    - Different Batch Number (even for same Brand & Generic) -> registers a new Batch & new Store StockBalance.
 */
export function applyStoreMedicineBatchUpsert(params: {
  tenantId: string;
  targetStoreLocationId: string;
  targetStoreLocationName: string;
  referenceNumber: string;
  supplierId?: string;
  notes?: string;
  performedByUserId?: string;
  performedByUserName?: string;
  performedByRole?: RoleCode;
  items: StoreIntakeLineInput[];
  generics: Generic[];
  products: Product[];
  batches: Batch[];
  stockBalances: StockBalance[];
  categories: Category[];
}): StoreIntakeBatchResult {
  const {
    tenantId,
    targetStoreLocationId,
    targetStoreLocationName,
    referenceNumber,
    supplierId,
    notes,
    performedByUserId,
    performedByUserName,
    performedByRole,
    items,
  } = params;

  const nextCategories = [...params.categories];
  const nextGenerics = [...params.generics];
  const nextProducts = [...params.products];
  const nextBatches = [...params.batches];
  const nextBalances = [...params.stockBalances];
  const newMovements: StockMovement[] = [];
  const auditLogs: AuditLog[] = [];
  const outcomes: StoreIntakeLineOutcome[] = [];

  const nowIso = new Date().toISOString();
  const baseStamp = Date.now();
  let totalCost = 0;

  const defaultMedicineCategory =
    nextCategories.find((c) => c.tenantId === tenantId && c.isMedicine) ||
    nextCategories.find((c) => c.isMedicine) ||
    nextCategories[0];

  const defaultGeneralCategory =
    nextCategories.find((c) => c.tenantId === tenantId && !c.isMedicine) ||
    nextCategories.find((c) => !c.isMedicine) ||
    nextCategories[0];

  items.forEach((rawItem, idx) => {
    const cleanBrand = (rawItem.brandName || '').trim().replace(/\s+/g, ' ');
    const cleanGeneric = (rawItem.genericName || '').trim().replace(/\s+/g, ' ');
    const prodType: ProductType = rawItem.productType || 'MEDICINE';
    const qty = Number(rawItem.quantity) || 0;
    const costPrice = Number(rawItem.costPrice) || 0;
    const sellingPrice = Number(rawItem.sellingPrice) || Number((costPrice * 1.35).toFixed(2)) || 0;

    if (!cleanBrand || qty <= 0) return;

    totalCost += qty * costPrice;

    // 0. Resolve or Create Category
    let resolvedCategory =
      (rawItem.categoryId && nextCategories.find((c) => c.id === rawItem.categoryId)) ||
      (rawItem.categoryName &&
        nextCategories.find(
          (c) =>
            (c.tenantId === tenantId || c.tenantId === EFDA_MASTER_TENANT_ID || !c.tenantId) &&
            normalizeText(c.name) === normalizeText(rawItem.categoryName)
        ));

    if (!resolvedCategory && rawItem.categoryName?.trim()) {
      resolvedCategory = {
        id: `cat-${baseStamp}-${idx}`,
        tenantId,
        name: rawItem.categoryName.trim(),
        description: prodType === 'MEDICINE' ? 'Registered Medicine Category' : 'General Pharmacy Item Category',
        isMedicine: prodType === 'MEDICINE',
        trackBatch: true,
        trackExpiry: prodType === 'MEDICINE',
      };
      nextCategories.push(resolvedCategory);
    }

    if (!resolvedCategory) {
      resolvedCategory = prodType === 'GENERAL' ? defaultGeneralCategory : defaultMedicineCategory;
    }

    const effectiveTrackBatch = resolvedCategory?.trackBatch ?? true;
    const effectiveTrackExpiry = resolvedCategory?.trackExpiry ?? (prodType === 'MEDICINE');
    const cleanBatch =
      (rawItem.batchNumber || '').trim() ||
      (effectiveTrackBatch ? `LOT-${baseStamp.toString().slice(-4)}` : 'STD-LOT');
    const resolvedExpiry =
      (rawItem.expiryDate || '').trim() ||
      (effectiveTrackExpiry ? '2027-12-31' : '2099-12-31');

    // 1. Resolve or Create Generic Name (required for MEDICINE, optional for GENERAL)
    let resolvedGeneric: Generic | undefined;
    if (cleanGeneric && (prodType === 'MEDICINE' || resolvedCategory?.isMedicine)) {
      resolvedGeneric =
        nextGenerics.find(
          (g) => g.tenantId === tenantId && normalizeText(g.name) === normalizeText(cleanGeneric)
        ) ||
        nextGenerics.find(
          (g) =>
            (g.tenantId === EFDA_MASTER_TENANT_ID || !g.tenantId) &&
            normalizeText(g.name) === normalizeText(cleanGeneric)
        ) ||
        nextGenerics.find((g) => normalizeText(g.name) === normalizeText(cleanGeneric));

      if (!resolvedGeneric) {
        resolvedGeneric = {
          id: `gen-${baseStamp}-${idx}`,
          tenantId,
          name: cleanGeneric,
          therapeuticClass: 'Registered Formulary Generic',
        };
        nextGenerics.push(resolvedGeneric);
      }
    }

    // 2. Resolve or Materialize/Create Product (Brand Name under Generic Name for this Tenant)
    let productWasCreated = false;
    let resolvedProduct: Product | undefined;

    if (rawItem.matchedProductId) {
      resolvedProduct = nextProducts.find(
        (p) => p.id === rawItem.matchedProductId && p.tenantId === tenantId
      );
    }

    if (!resolvedProduct) {
      resolvedProduct = nextProducts.find((p) => {
        if (p.tenantId !== tenantId) return false;
        if (normalizeText(p.brandName) !== normalizeText(cleanBrand)) return false;

        if (resolvedGeneric) {
          if (p.genericId === resolvedGeneric.id) return true;
          const pGen = nextGenerics.find((g) => g.id === p.genericId);
          return pGen ? normalizeText(pGen.name) === normalizeText(resolvedGeneric.name) : false;
        }
        return !p.genericId || prodType === 'GENERAL';
      });
    }

    if (!resolvedProduct) {
      // Check if user picked an EFDA_MASTER template or matching global product to materialize for this tenant
      const catalogTemplate =
        (rawItem.matchedProductId && nextProducts.find((p) => p.id === rawItem.matchedProductId)) ||
        nextProducts.find(
          (p) =>
            p.tenantId === EFDA_MASTER_TENANT_ID &&
            normalizeText(p.brandName) === normalizeText(cleanBrand)
        );

      productWasCreated = true;
      if (catalogTemplate) {
        resolvedProduct = {
          ...catalogTemplate,
          id: `prod-${baseStamp}-${idx}`,
          tenantId,
          productType: prodType,
          categoryId: resolvedCategory?.id || catalogTemplate.categoryId,
          brandName: cleanBrand,
          genericId: prodType === 'MEDICINE' ? resolvedGeneric?.id || catalogTemplate.genericId : undefined,
          dosageForm: rawItem.dosageForm?.trim() || catalogTemplate.dosageForm,
          strength: rawItem.strength?.trim() || catalogTemplate.strength,
          baseUnit: rawItem.baseUnit?.trim() || catalogTemplate.baseUnit,
          standardSellingPrice: sellingPrice > 0 ? sellingPrice : catalogTemplate.standardSellingPrice,
          isActive: true,
        };
      } else {
        resolvedProduct = {
          id: `prod-${baseStamp}-${idx}`,
          tenantId,
          productType: prodType,
          categoryId: resolvedCategory?.id || 'cat-antibiotics',
          brandName: cleanBrand,
          genericId: prodType === 'MEDICINE' ? resolvedGeneric?.id : undefined,
          dosageForm: rawItem.dosageForm?.trim() || (prodType === 'MEDICINE' ? 'Tablet' : 'Item'),
          strength: rawItem.strength?.trim() || undefined,
          baseUnit: rawItem.baseUnit?.trim() || (prodType === 'MEDICINE' ? 'Tablet' : 'Piece'),
          standardSellingPrice: sellingPrice,
          prescriptionRequired: prodType === 'MEDICINE',
          isControlled: false,
          isVatExempt: prodType === 'MEDICINE',
          reorderLevel: prodType === 'MEDICINE' ? 50 : 15,
          reorderQuantity: prodType === 'MEDICINE' ? 200 : 50,
          isActive: true,
        };
      }
      nextProducts.unshift(resolvedProduct);
    }

    // 3. Resolve or Create Batch (Same Product [Brand+Generic] + Same Batch Number)
    const targetBatchNorm = normalizeBatchCode(cleanBatch);
    const existingBatchIdx = nextBatches.findIndex(
      (b) =>
        b.tenantId === tenantId &&
        b.productId === resolvedProduct!.id &&
        normalizeBatchCode(b.batchNumber) === targetBatchNorm
    );

    let resolvedBatch: Batch;
    let outcomeAction: StoreIntakeLineOutcome['action'];

    if (existingBatchIdx >= 0) {
      const existing = nextBatches[existingBatchIdx];
      resolvedBatch = {
        ...existing,
        costPrice: costPrice > 0 ? costPrice : existing.costPrice,
        sellingPrice: sellingPrice > 0 ? sellingPrice : existing.sellingPrice,
        expiryDate: rawItem.expiryDate || existing.expiryDate,
        manufactureDate: rawItem.manufactureDate || existing.manufactureDate,
        supplierId: rawItem.supplierId || supplierId || existing.supplierId,
      };
      nextBatches[existingBatchIdx] = resolvedBatch;
      outcomeAction = 'UPDATED_EXISTING_BATCH';
    } else {
      resolvedBatch = {
        id: `b-${baseStamp}-${idx}`,
        tenantId,
        productId: resolvedProduct.id,
        supplierId: rawItem.supplierId || supplierId,
        batchNumber: cleanBatch,
        manufactureDate: rawItem.manufactureDate || undefined,
        expiryDate: resolvedExpiry,
        costPrice,
        sellingPrice,
        grnReference: referenceNumber,
      };
      nextBatches.unshift(resolvedBatch);
      outcomeAction = productWasCreated ? 'NEW_PRODUCT_AND_BATCH' : 'NEW_BATCH_EXISTING_PRODUCT';
    }

    // 4. Update or Create StockBalance at target Store location
    const existingBalIdx = nextBalances.findIndex(
      (sb) =>
        sb.locationId === targetStoreLocationId &&
        sb.productId === resolvedProduct!.id &&
        sb.batchId === resolvedBatch.id
    );

    let newBalanceQuantity = qty;
    if (existingBalIdx >= 0) {
      newBalanceQuantity = nextBalances[existingBalIdx].quantity + qty;
      nextBalances[existingBalIdx] = {
        ...nextBalances[existingBalIdx],
        quantity: newBalanceQuantity,
        updatedAt: nowIso,
      };
    } else {
      nextBalances.unshift({
        id: `sb-${baseStamp}-${idx}`,
        tenantId,
        locationId: targetStoreLocationId,
        productId: resolvedProduct.id,
        batchId: resolvedBatch.id,
        quantity: qty,
        reserved: 0,
        updatedAt: nowIso,
      });
    }

    // 5. Append StockMovement & AuditLog
    newMovements.push({
      id: `sm-${baseStamp}-${idx}`,
      tenantId,
      movementType: 'GRN_INTAKE',
      referenceNumber,
      destinationLocationId: targetStoreLocationId,
      productId: resolvedProduct.id,
      batchId: resolvedBatch.id,
      quantity: qty,
      unitCost: costPrice,
      unitPrice: sellingPrice,
      notes:
        notes ||
        (outcomeAction === 'UPDATED_EXISTING_BATCH'
          ? `Incremented existing batch ${cleanBatch} quantity (+${qty}) in ${targetStoreLocationName}`
          : `Registered new batch ${cleanBatch} (+${qty}) in ${targetStoreLocationName}`),
      performedByUserId: performedByUserId || 'u-2',
      createdAt: nowIso,
    });

    auditLogs.push(
      createAuditLog({
        tenantId,
        userName: performedByUserName || 'Inventory Manager',
        userRole: (performedByRole || 'INVENTORY_MANAGER').replace('_', ' '),
        action: outcomeAction === 'UPDATED_EXISTING_BATCH' ? 'STORE_BATCH_QTY_UPDATED' : 'GRN_RECEIPT',
        entity: 'Batch',
        entityId: resolvedBatch.id,
        entityName: `${resolvedProduct.brandName}${resolvedGeneric ? ` (${resolvedGeneric.name})` : ''} [Batch: ${resolvedBatch.batchNumber}]`,
        batchNumber: resolvedBatch.batchNumber,
        category: 'STOCK_ENGINE',
        severity: 'INFO',
        locationId: targetStoreLocationId,
        locationName: targetStoreLocationName,
        efdaComplianceCode: 'EFDA-IMPORT-TRACE-11',
        reason:
          outcomeAction === 'UPDATED_EXISTING_BATCH'
            ? `Matched existing Generic + Brand + Batch (${resolvedBatch.batchNumber}); updated Store quantity by +${qty} to ${newBalanceQuantity}.`
            : `Registered ${productWasCreated ? 'new medicine & ' : ''}new batch ${resolvedBatch.batchNumber} (+${qty} units) into ${targetStoreLocationName}.`,
        newValues: {
          referenceNumber,
          genericName: resolvedGeneric?.name || 'N/A',
          brandName: resolvedProduct.brandName,
          batchNumber: resolvedBatch.batchNumber,
          quantityAdded: qty,
          resultingStoreBalance: newBalanceQuantity,
          action: outcomeAction,
        },
      })
    );

    outcomes.push({
      productId: resolvedProduct.id,
      productName: resolvedProduct.brandName,
      genericName: resolvedGeneric?.name || 'Unclassified',
      batchId: resolvedBatch.id,
      batchNumber: resolvedBatch.batchNumber,
      quantityAdded: qty,
      newBalanceQuantity,
      action: outcomeAction,
    });
  });

  return {
    categories: nextCategories,
    generics: nextGenerics,
    products: nextProducts,
    batches: nextBatches,
    stockBalances: nextBalances,
    newMovements,
    auditLogs,
    outcomes,
    totalCost,
  };
}
