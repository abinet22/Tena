import React, { useState, useMemo } from 'react';
import {
  FileText, Plus, Truck, Warehouse, CheckCircle2,
  Calendar, ShieldAlert, AlertCircle, DollarSign, Clock, Search,
  ArrowRight, CreditCard, ChevronDown, ChevronUp, History, Smartphone,
  QrCode, Building2, ExternalLink, Printer, ScanLine, Layers, Trash2
} from 'lucide-react';
import {
  PurchaseOrder, GRN, GRNItem, Supplier, Product, Batch, Generic, Manufacturer,
  StockBalance, StockMovement, Location, Category, RoleCode, AuditLog,
  SupplierInvoice, SupplierPayment, SupplierInvoiceStatus, Unit, User
} from '../types/pharmacy';
import { EFDA_MASTER_TENANT_ID, efdaDefaultUnits } from '../data/efdaCatalog';
import { syncCreateProduct } from '../utils/masterDataApi';
import { UnitSelect } from './UnitSelect';
import { validateBatchRequirements, sanitizePriceForRole } from '../utils/stockEngine';
import { applyStoreMedicineBatchUpsert } from '../utils/storeInventoryEngine';
import { StoreReceiptIntakeModal } from './StoreReceiptIntakeModal';
import { formatDualDate } from '../utils/ethiopianCalendar';
import { DualDate } from './DualDate';
import { createAuditLog } from '../utils/auditLogger';

interface PurchasingViewProps {
  purchaseOrders: PurchaseOrder[];
  setPurchaseOrders: React.Dispatch<React.SetStateAction<PurchaseOrder[]>>;
  grns: GRN[];
  setGrns: React.Dispatch<React.SetStateAction<GRN[]>>;
  suppliers: Supplier[];
  setSuppliers: React.Dispatch<React.SetStateAction<Supplier[]>>;
  products: Product[];
  setProducts?: React.Dispatch<React.SetStateAction<Product[]>>;
  generics?: Generic[];
  setGenerics?: React.Dispatch<React.SetStateAction<Generic[]>>;
  categories: Category[];
  setCategories?: React.Dispatch<React.SetStateAction<Category[]>>;
  batches: Batch[];
  setBatches: React.Dispatch<React.SetStateAction<Batch[]>>;
  stockBalances: StockBalance[];
  setStockBalances: React.Dispatch<React.SetStateAction<StockBalance[]>>;
  locations: Location[];
  currentLocation?: Location;
  currentTenantId: string;
  currentRole: RoleCode;
  currentUser?: User | null;
  language: 'en' | 'am';
  supplierInvoices?: SupplierInvoice[];
  setSupplierInvoices?: React.Dispatch<React.SetStateAction<SupplierInvoice[]>>;
  stockMovements?: StockMovement[];
  setStockMovements?: React.Dispatch<React.SetStateAction<StockMovement[]>>;
  units?: Unit[];
  setUnits?: React.Dispatch<React.SetStateAction<Unit[]>>;
  manufacturers?: Manufacturer[];
  onAddAuditLog?: (entry: AuditLog) => void;
}

const normText = (s?: string) => (s || '').trim().replace(/\s+/g, ' ').toLowerCase();

export const PurchasingView: React.FC<PurchasingViewProps> = ({
  purchaseOrders,
  setPurchaseOrders,
  grns,
  setGrns,
  suppliers,
  setSuppliers,
  products,
  setProducts,
  generics = [],
  setGenerics,
  categories,
  setCategories,
  batches,
  setBatches,
  stockBalances,
  setStockBalances,
  locations,
  currentLocation,
  currentTenantId,
  currentRole,
  currentUser,
  language,
  supplierInvoices = [],
  setSupplierInvoices,
  stockMovements = [],
  setStockMovements,
  units = [],
  setUnits,
  manufacturers = [],
  onAddAuditLog,
}) => {
  const tenantSuppliers = suppliers.filter((s) => s.tenantId === currentTenantId);
  const effectiveSuppliers = tenantSuppliers.length > 0 ? tenantSuppliers : suppliers;

  const visibleCategories = useMemo(() => {
    const map = new Map<string, Category>();
    [
      ...categories.filter((c) => c.tenantId === EFDA_MASTER_TENANT_ID || !c.tenantId),
      ...categories.filter((c) => c.tenantId === currentTenantId),
    ].forEach((c) => {
      const k = normText(c.name);
      if (!k) return;
      if (!map.has(k) || c.tenantId === currentTenantId) map.set(k, c);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [categories, currentTenantId]);

  const visibleGenerics = useMemo(() => {
    const map = new Map<string, Generic>();
    [
      ...generics.filter((g) => g.tenantId === EFDA_MASTER_TENANT_ID || !g.tenantId),
      ...generics.filter((g) => g.tenantId === currentTenantId),
    ].forEach((g) => {
      const k = normText(g.name);
      if (!k) return;
      if (!map.has(k) || g.tenantId === currentTenantId) map.set(k, g);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [generics, currentTenantId]);

  const tenantProducts = useMemo(() => {
    const map = new Map<string, Product>();
    [
      ...products.filter((p) => p.tenantId === EFDA_MASTER_TENANT_ID || !p.tenantId),
      ...products.filter((p) => p.tenantId === currentTenantId),
    ].forEach((p) => {
      const k = normText(p.brandName);
      if (!k) return;
      if (!map.has(k) || p.tenantId === currentTenantId) map.set(k, p);
    });
    return Array.from(map.values()).sort((a, b) => a.brandName.localeCompare(b.brandName));
  }, [products, currentTenantId]);

  const visibleManufacturers = useMemo(() => {
    const map = new Map<string, Manufacturer>();
    [
      ...manufacturers.filter((m) => m.tenantId === EFDA_MASTER_TENANT_ID || !m.tenantId || m.tenantId === 't-abyssinia'),
      ...manufacturers.filter((m) => m.tenantId === currentTenantId),
    ].forEach((m) => {
      const k = normText(m.name);
      if (!k) return;
      if (!map.has(k) || m.tenantId === currentTenantId) map.set(k, m);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [manufacturers, currentTenantId]);

  const effectiveUnits = useMemo(() => {
    const source = units.length > 0 ? units : efdaDefaultUnits;
    const map = new Map<string, Unit>();
    source.forEach((u) => {
      const k = normText(u.name);
      if (!k) return;
      if (!map.has(k) || u.tenantId === currentTenantId) map.set(k, u);
    });
    return Array.from(map.values());
  }, [units, currentTenantId]);

  const catMatches = (catIdA?: string, catIdB?: string): boolean => {
    if (!catIdA || !catIdB) return false;
    if (catIdA === catIdB) return true;
    const a = categories.find((c) => c.id === catIdA);
    const b = categories.find((c) => c.id === catIdB);
    return !!(a && b && normText(a.name) === normText(b.name));
  };

  const genMatches = (genIdA?: string, genIdB?: string): boolean => {
    if (!genIdA || !genIdB) return false;
    if (genIdA === genIdB) return true;
    const a = generics.find((g) => g.id === genIdA);
    const b = generics.find((g) => g.id === genIdB);
    return !!(a && b && normText(a.name) === normText(b.name));
  };

  const tenantGrns = grns.filter((g) => g.tenantId === currentTenantId);
  const tenantPos = purchaseOrders.filter((po) => po.tenantId === currentTenantId);
  const tenantInvoices = supplierInvoices.filter((inv) => inv.tenantId === currentTenantId);

  const [activeTab, setActiveTab] = useState<'GRN' | 'PO' | 'PAYABLES'>('GRN');
  const [showGrnModal, setShowGrnModal] = useState(false);
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [purchasingNotice, setPurchasingNotice] = useState<string | null>(null);
  const [showPoModal, setShowPoModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<SupplierInvoice | null>(null);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [payablesStatusFilter, setPayablesStatusFilter] = useState<'ALL' | 'UNPAID' | 'PARTIALLY_PAID' | 'PAID'>('ALL');
  const [payablesSearchQuery, setPayablesSearchQuery] = useState('');

  // PO -> GRN link state
  const [linkedPoId, setLinkedPoId] = useState<string | null>(null);

  interface GrnDraftItem {
    id: string;
    filterCategoryId: string;
    filterGenericId: string;
    productId: string;
    batchNumber: string;
    manufactureDate: string;
    expiryDate: string;
    quantityReceived: number;
    unitCost: number;
    unitSellingPrice: number;
    showNewBrandForm?: boolean;
    newBrandName?: string;
    newBrandManufacturerId?: string;
    newBrandUnit?: string;
  }

  const createDefaultGrnLine = (override?: Partial<GrnDraftItem>): GrnDraftItem => {
    const defaultProdId = override?.productId || tenantProducts[0]?.id || products[0]?.id || '';
    const defaultProd = products.find((p) => p.id === defaultProdId) || tenantProducts.find((p) => p.id === defaultProdId);
    const estCost = override?.unitCost ?? 4.5;
    return {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      filterCategoryId: override?.filterCategoryId ?? '',
      filterGenericId: override?.filterGenericId ?? '',
      productId: defaultProdId,
      batchNumber: override?.batchNumber ?? '',
      manufactureDate: override?.manufactureDate ?? '2024-06-01',
      expiryDate: override?.expiryDate ?? '2027-06-30',
      quantityReceived: override?.quantityReceived ?? 100,
      unitCost: estCost,
      unitSellingPrice: override?.unitSellingPrice ?? (defaultProd?.standardSellingPrice || Number((estCost * 1.5).toFixed(2))),
      showNewBrandForm: false,
      newBrandName: '',
      newBrandManufacturerId: '',
      newBrandUnit: defaultProd?.baseUnit || 'Tablet',
    };
  };

  // GRN Form State (Multi-item per single supplier invoice)
  const [grnSupplierId, setGrnSupplierId] = useState(effectiveSuppliers[0]?.id || '');
  const [grnInvoiceNumber, setGrnInvoiceNumber] = useState('');
  const [grnItems, setGrnItems] = useState<GrnDraftItem[]>(() => [createDefaultGrnLine()]);
  const [grnNotes, setGrnNotes] = useState('Standard receipt into central quarantine store.');
  const [grnError, setGrnError] = useState<string | null>(null);

  // PO Form State
  const [poSupplierId, setPoSupplierId] = useState(effectiveSuppliers[0]?.id || '');
  const [poNotes, setPoNotes] = useState('');
  const [poExpectedDays, setPoExpectedDays] = useState(14);
  const [poItems, setPoItems] = useState<{ productId: string; qty: number; cost: number }[]>([
    { productId: tenantProducts[0]?.id || products[0]?.id || '', qty: 500, cost: 4.50 },
  ]);

  // Payment Form State
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CASH' | 'CHEQUE'>('CBE_BIRR');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Find store warehouse location for the active branch/tenant (Purchases go to Store)
  const fallbackStoreLocation: Location = {
    id: '',
    tenantId: currentTenantId,
    name: 'Central Quarantine Store',
    code: 'STORE-01',
    type: 'STORE',
    isDefault: false,
    isActive: true,
  };

  const storeLocation: Location =
    (currentLocation?.type === 'STORE' && currentLocation.tenantId === currentTenantId
      ? currentLocation
      : undefined) ||
    (currentLocation?.branchName
      ? locations.find(
          (l) =>
            l.tenantId === currentTenantId &&
            l.type === 'STORE' &&
            l.branchName === currentLocation.branchName
        )
      : undefined) ||
    locations.find((l) => l.tenantId === currentTenantId && l.type === 'STORE') ||
    locations.find((l) => l.tenantId === currentTenantId) ||
    locations.find((l) => l.type === 'STORE') ||
    locations[0] ||
    fallbackStoreLocation;

  const handleOpenNewGrnModal = () => {
    setLinkedPoId(null);
    setGrnSupplierId(effectiveSuppliers[0]?.id || '');
    setGrnInvoiceNumber('');
    setGrnItems([createDefaultGrnLine()]);
    setGrnNotes('Standard receipt into central quarantine store.');
    setGrnError(null);
    setShowGrnModal(true);
  };

  const handleAddGrnLine = () => {
    // Pick next unused product if possible so adding multiple medicines is fast
    const usedIds = new Set(grnItems.map((it) => it.productId));
    const nextProd = tenantProducts.find((p) => !usedIds.has(p.id)) || tenantProducts[0] || products[0];
    setGrnItems((prev) => [...prev, createDefaultGrnLine({ productId: nextProd?.id })]);
  };

  const handleUpdateGrnLine = (lineId: string, patch: Partial<GrnDraftItem>) => {
    setGrnItems((prev) =>
      prev.map((item) => {
        if (item.id !== lineId) return item;
        const updated = { ...item, ...patch };
        if (patch.productId && patch.unitSellingPrice === undefined) {
          const prod = products.find((p) => p.id === patch.productId);
          if (prod?.standardSellingPrice) {
            updated.unitSellingPrice = prod.standardSellingPrice;
          }
        }
        return updated;
      })
    );
  };

  const handleRemoveGrnLine = (lineId: string) => {
    setGrnItems((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== lineId) : prev));
  };

  const handleSaveInlineGrnBrand = (line: GrnDraftItem) => {
    const cleanBrand = (line.newBrandName || '').trim().replace(/\s+/g, ' ');
    if (!cleanBrand) {
      setGrnError('Please enter the new Brand / Trade Name before saving.');
      return;
    }

    const cat =
      visibleCategories.find((c) => c.id === line.filterCategoryId) ||
      visibleCategories.find((c) => c.isMedicine) ||
      visibleCategories[0];
    const resolvedType = cat?.isMedicine === false ? 'GENERAL' : 'MEDICINE';
    const chosenGen =
      resolvedType === 'MEDICINE' && line.filterGenericId
        ? visibleGenerics.find((g) => g.id === line.filterGenericId)
        : undefined;

    if (resolvedType === 'MEDICINE' && !chosenGen) {
      setGrnError('Please select an INN Generic Name in the dropdown before adding a Medicine Trade Name.');
      return;
    }

    const existing = tenantProducts.find((p) => normText(p.brandName) === normText(cleanBrand));
    if (existing) {
      handleUpdateGrnLine(line.id, {
        productId: existing.id,
        showNewBrandForm: false,
        newBrandName: '',
      });
      setGrnError(null);
      return;
    }

    const newProd: Product = {
      id: `prod-${Date.now()}`,
      tenantId: currentTenantId,
      productType: resolvedType,
      categoryId: cat?.id || 'cat-antibiotics',
      brandName: cleanBrand,
      genericId: resolvedType === 'MEDICINE' ? chosenGen?.id : undefined,
      manufacturerId: line.newBrandManufacturerId || undefined,
      dosageForm: resolvedType === 'MEDICINE' ? 'Tablet' : 'Item',
      baseUnit: (line.newBrandUnit || '').trim() || (resolvedType === 'MEDICINE' ? 'Tablet' : 'Pcs'),
      standardSellingPrice: Number(line.unitSellingPrice) || 0,
      prescriptionRequired: resolvedType === 'MEDICINE',
      isControlled: false,
      isVatExempt: resolvedType === 'MEDICINE',
      reorderLevel: resolvedType === 'MEDICINE' ? 50 : 15,
      reorderQuantity: resolvedType === 'MEDICINE' ? 200 : 50,
      isActive: true,
    };

    if (setProducts) {
      setProducts((prev) => [newProd, ...prev]);
    }
    syncCreateProduct(newProd);
    handleUpdateGrnLine(line.id, {
      productId: newProd.id,
      showNewBrandForm: false,
      newBrandName: '',
      newBrandManufacturerId: '',
    });
    setGrnError(null);
  };

  // ------------------------------------------------------------------
  // 1. Convert PO -> GRN Intake (Supports all lines in PO)
  // ------------------------------------------------------------------
  const handleInitiateGrnFromPo = (po: PurchaseOrder) => {
    setLinkedPoId(po.id);
    setGrnSupplierId(po.supplierId);
    setGrnInvoiceNumber(`INV-${po.poNumber.replace('PO-', '')}`);
    setGrnError(null);

    const pendingItems = po.items.filter((it) => it.quantityReceived < it.quantityRequested);
    const itemsToLoad = pendingItems.length > 0 ? pendingItems : po.items;

    const draftLines: GrnDraftItem[] = itemsToLoad.map((it, idx) => {
      const remainingQty = Math.max(1, it.quantityRequested - it.quantityReceived);
      const prod = products.find((p) => p.id === it.productId);
      return createDefaultGrnLine({
        productId: it.productId,
        batchNumber: `EPSS-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900) + idx}`,
        quantityReceived: remainingQty,
        unitCost: it.unitCostEstimated,
        unitSellingPrice: prod?.standardSellingPrice || Number((it.unitCostEstimated * 1.5).toFixed(2)),
      });
    });

    setGrnItems(draftLines.length > 0 ? draftLines : [createDefaultGrnLine()]);
    setGrnNotes(`Received against Purchase Order ${po.poNumber}. Inspected physical seal and cold chain certificate.`);
    setShowGrnModal(true);
  };

  // ------------------------------------------------------------------
  // 2. Create Multi-Item GRN into Store & Auto-Generate Supplier Invoice
  // ------------------------------------------------------------------
  const handleCreateGrn = (e: React.FormEvent) => {
    e.preventDefault();
    setGrnError(null);

    if (!storeLocation.id) {
      setGrnError('No Store warehouse location is configured for this pharmacy.');
      return;
    }

    if (grnItems.length === 0) {
      setGrnError('Please add at least one medicine line item to the GRN.');
      return;
    }

    const resolvedLines: Array<{
      line: GrnDraftItem;
      product: Product;
      category: Category;
    }> = [];

    for (let i = 0; i < grnItems.length; i++) {
      const line = grnItems[i];
      const product = products.find((p) => p.id === line.productId);
      const category = product ? categories.find((c) => c.id === product.categoryId) : undefined;
      if (!product || !category) {
        setGrnError(`Line #${i + 1}: Please select a valid medicine or product.`);
        return;
      }
      if (!line.quantityReceived || Number(line.quantityReceived) <= 0) {
        setGrnError(`Line #${i + 1} (${product.brandName}): Received quantity must be greater than zero.`);
        return;
      }
      const validation = validateBatchRequirements(category, {
        batchNumber: line.batchNumber,
        expiryDate: line.expiryDate,
      });
      if (!validation.isValid) {
        setGrnError(`Line #${i + 1} (${product.brandName}): ${validation.error || 'Validation failed for category rules.'}`);
        return;
      }
      resolvedLines.push({ line, product, category });
    }

    const grnNumber = `GRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const invoiceNum = grnInvoiceNumber.trim() || `INV-${Date.now().toString().slice(-6)}`;
    const nowIso = new Date().toISOString();
    const stamp = Date.now();

    // 1 & 2. Batch-upsert all line items together into Store inventory:
    // Same Generic + Brand + Batch Number -> increment Store qty; different Batch Number -> create new Batch
    const upsertResult = applyStoreMedicineBatchUpsert({
      tenantId: currentTenantId,
      targetStoreLocationId: storeLocation.id,
      targetStoreLocationName: storeLocation.name,
      referenceNumber: grnNumber,
      supplierId: grnSupplierId,
      notes: grnNotes,
      performedByUserId: currentUser?.id,
      performedByUserName: currentUser?.fullName || 'Inventory Manager',
      performedByRole: currentRole,
      items: resolvedLines.map(({ line, product }) => {
        const generic = generics.find((g) => g.id === product.genericId);
        return {
          genericName: generic?.name || product.brandName,
          brandName: product.brandName,
          matchedProductId: product.id,
          strength: product.strength,
          dosageForm: product.dosageForm,
          categoryId: product.categoryId,
          productType: product.productType,
          baseUnit: product.baseUnit,
          batchNumber: line.batchNumber.trim() || 'NO-BATCH',
          manufactureDate: line.manufactureDate || undefined,
          expiryDate: line.expiryDate || '2099-12-31',
          quantity: Number(line.quantityReceived),
          costPrice: Number(line.unitCost),
          sellingPrice: Number(line.unitSellingPrice),
          supplierId: grnSupplierId,
        };
      }),
      generics,
      products,
      batches,
      stockBalances,
      categories,
    });

    if (setGenerics) setGenerics(upsertResult.generics);
    if (setProducts) setProducts(upsertResult.products);
    setBatches(upsertResult.batches);
    setStockBalances(upsertResult.stockBalances);

    const totalCost = upsertResult.totalCost;
    const totalUnits = resolvedLines.reduce((sum, r) => sum + Number(r.line.quantityReceived), 0);

    // 3. Create single GRN document containing all invoice line items
    const grnDocItems: GRNItem[] = resolvedLines.map(({ line, product }, idx) => {
      const outcome = upsertResult.outcomes[idx];
      return {
        id: `grni-${stamp}-${idx}`,
        productId: outcome?.productId || product.id,
        batchNumber: outcome?.batchNumber || line.batchNumber.trim() || 'NO-BATCH',
        manufactureDate: line.manufactureDate,
        expiryDate: line.expiryDate,
        quantityReceived: Number(line.quantityReceived),
        unitCost: Number(line.unitCost),
        unitSellingPrice: Number(line.unitSellingPrice),
      };
    });

    const newGrn: GRN = {
      id: `grn-${stamp}`,
      tenantId: currentTenantId,
      grnNumber,
      poId: linkedPoId || undefined,
      supplierId: grnSupplierId,
      destinationLocationId: storeLocation.id,
      invoiceNumber: invoiceNum,
      receivedDate: nowIso,
      totalCost,
      notes: grnNotes,
      items: grnDocItems,
    };
    setGrns((prev) => [newGrn, ...prev]);

    // 4. Update Linked PO across all received items
    if (linkedPoId) {
      const receivedByProduct = new Map<string, number>();
      grnDocItems.forEach((it) => {
        receivedByProduct.set(it.productId, (receivedByProduct.get(it.productId) || 0) + it.quantityReceived);
      });
      setPurchaseOrders((prev) =>
        prev.map((po) => {
          if (po.id !== linkedPoId) return po;
          const updatedItems = po.items.map((it) => {
            const added = receivedByProduct.get(it.productId) || 0;
            return added > 0
              ? { ...it, quantityReceived: it.quantityReceived + added }
              : it;
          });
          const allReceived = updatedItems.every((it) => it.quantityReceived >= it.quantityRequested);
          return {
            ...po,
            items: updatedItems,
            status: allReceived ? 'COMPLETED' : 'PARTIALLY_RECEIVED',
          };
        })
      );
    }

    // 5. Append StockMovement entries from upsert ledger
    if (setStockMovements && upsertResult.newMovements.length > 0) {
      setStockMovements((prev) => [...upsertResult.newMovements, ...prev]);
    }

    // 6. Automatically generate ONE consolidated Supplier Invoice in Payables ledger
    if (setSupplierInvoices) {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 30); // Net 30 days default
      const newSupplierInvoice: SupplierInvoice = {
        id: `sinv-${stamp}`,
        tenantId: currentTenantId,
        invoiceNumber: invoiceNum,
        supplierId: grnSupplierId,
        grnId: newGrn.id,
        poId: linkedPoId || undefined,
        invoiceDate: nowIso,
        dueDate: dueDate.toISOString(),
        totalAmount: totalCost,
        paidAmount: 0,
        status: 'UNPAID',
        paymentTerms: 'Net 30 Days',
        payments: [],
        notes: `Auto-generated from ${grnNumber} (${grnDocItems.length} medicine line${grnDocItems.length > 1 ? 's' : ''}, ${totalUnits.toLocaleString()} total units).`,
      };
      setSupplierInvoices((prev) => [newSupplierInvoice, ...prev]);
    }

    // 7. Update supplier payable balanceDue
    setSuppliers((prev) =>
      prev.map((s) => (s.id === grnSupplierId ? { ...s, balanceDue: s.balanceDue + totalCost } : s))
    );

    if (onAddAuditLog) {
      const supp = effectiveSuppliers.find((s) => s.id === grnSupplierId);
      const anyUpdatedBatch = upsertResult.outcomes.some((o) => o.action === 'UPDATED_EXISTING_BATCH');
      const summaryLine = upsertResult.outcomes
        .map((o) => `${o.productName} [${o.batchNumber}] (+${o.quantityAdded})`)
        .join(', ');

      onAddAuditLog(
        createAuditLog({
          tenantId: currentTenantId,
          userName: currentUser?.fullName || 'Inventory Manager',
          userRole: currentRole.replace('_', ' '),
          action: anyUpdatedBatch && upsertResult.outcomes.length === 1 ? 'GRN_BATCH_QTY_UPDATED' : 'GRN_RECEIPT',
          entity: 'GRN',
          entityId: grnNumber,
          entityName: `Inbound GRN (${grnDocItems.length} item${grnDocItems.length > 1 ? 's' : ''}): ${summaryLine}`,
          batchNumber: upsertResult.outcomes.map((o) => o.batchNumber).join(', '),
          category: 'STOCK_ENGINE',
          severity: 'INFO',
          locationId: storeLocation.id,
          locationName: storeLocation.name,
          efdaComplianceCode: 'EFDA-IMPORT-TRACE-11',
          reason: `Inbound shipment of ${grnDocItems.length} line item(s) (${totalUnits.toLocaleString()} total units) received from ${supp?.name || 'Supplier'} on Invoice ${invoiceNum}. Total value: ${totalCost.toLocaleString()} ETB into ${storeLocation.name}.`,
          newValues: {
            grnNumber,
            invoiceNumber: invoiceNum,
            supplier: supp?.name,
            lineCount: grnDocItems.length,
            totalUnits,
            totalCost,
            items: upsertResult.outcomes.map((o) => ({
              product: o.productName,
              batchNumber: o.batchNumber,
              quantityAdded: o.quantityAdded,
              resultingStoreQty: o.newBalanceQuantity,
              action: o.action,
            })),
            linkedPoId: linkedPoId || 'Direct GRN',
          },
        })
      );
    }

    const updatedCount = upsertResult.outcomes.filter((o) => o.action === 'UPDATED_EXISTING_BATCH').length;
    const newCount = upsertResult.outcomes.length - updatedCount;
    setPurchasingNotice(
      upsertResult.outcomes.length === 1
        ? upsertResult.outcomes[0].action === 'UPDATED_EXISTING_BATCH'
          ? `${grnNumber}: Matched existing batch ${upsertResult.outcomes[0].batchNumber} for ${upsertResult.outcomes[0].productName} — Store quantity incremented to ${upsertResult.outcomes[0].newBalanceQuantity}.`
          : `${grnNumber}: Registered new batch ${upsertResult.outcomes[0].batchNumber} (+${upsertResult.outcomes[0].quantityAdded}) into ${storeLocation.name}.`
        : `${grnNumber} (Invoice ${invoiceNum}): Submitted ${upsertResult.outcomes.length} medicine items (${totalUnits.toLocaleString()} units, ${totalCost.toLocaleString()} ETB) into ${storeLocation.name}${updatedCount > 0 ? ` — ${updatedCount} existing batch incremented, ${newCount} new batch registered` : ''}.`
    );

    setShowGrnModal(false);
    setLinkedPoId(null);
    setGrnItems([createDefaultGrnLine()]);
    setGrnInvoiceNumber('');
    setGrnError(null);
  };

  // ------------------------------------------------------------------
  // 3. Create Purchase Order (PO)
  // ------------------------------------------------------------------
  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    const poNumber = `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const totalEstimatedCost = poItems.reduce((acc, item) => acc + item.qty * item.cost, 0);

    const newPo: PurchaseOrder = {
      id: `po-${Date.now()}`,
      tenantId: currentTenantId,
      poNumber,
      supplierId: poSupplierId,
      status: 'APPROVED',
      orderDate: new Date().toISOString(),
      expectedDate: new Date(Date.now() + poExpectedDays * 24 * 60 * 60 * 1000).toISOString(),
      totalEstimatedCost,
      notes: poNotes,
      items: poItems.map((item, idx) => ({
        id: `poi-${Date.now()}-${idx}`,
        productId: item.productId,
        quantityRequested: Number(item.qty),
        unitCostEstimated: Number(item.cost),
        quantityReceived: 0,
      })),
    };

    setPurchaseOrders((prev) => [newPo, ...prev]);
    setShowPoModal(false);
    setPoNotes('');
    setPoItems([{ productId: products[0]?.id || '', qty: 500, cost: 4.50 }]);
  };

  // ------------------------------------------------------------------
  // 4. Record Supplier Payment (Payables Settlement)
  // ------------------------------------------------------------------
  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceForPayment || paymentAmount <= 0) return;

    const remainingDue = selectedInvoiceForPayment.totalAmount - selectedInvoiceForPayment.paidAmount;
    const finalPaymentAmount = Math.min(paymentAmount, remainingDue);
    const newPaidAmount = selectedInvoiceForPayment.paidAmount + finalPaymentAmount;
    const isFullyPaid = newPaidAmount >= selectedInvoiceForPayment.totalAmount;
    const newStatus: SupplierInvoiceStatus = isFullyPaid ? 'PAID' : 'PARTIALLY_PAID';

    const newPaymentRecord: SupplierPayment = {
      id: `spay-${Date.now()}`,
      paymentDate: new Date().toISOString(),
      amount: finalPaymentAmount,
      paymentMethod,
      referenceNumber: paymentRef || `${paymentMethod}-REF-${Math.floor(100000 + Math.random() * 900000)}`,
      notes: paymentNotes || 'Supplier payment settlement.',
    };

    // 1. Update Supplier Invoice
    if (setSupplierInvoices) {
      setSupplierInvoices((prev) =>
        prev.map((inv) =>
          inv.id === selectedInvoiceForPayment.id
            ? {
                ...inv,
                paidAmount: newPaidAmount,
                status: newStatus,
                payments: [newPaymentRecord, ...inv.payments],
              }
            : inv
        )
      );
    }

    // 2. Decrement Supplier balanceDue
    setSuppliers((prev) =>
      prev.map((s) =>
        s.id === selectedInvoiceForPayment.supplierId
          ? { ...s, balanceDue: Math.max(0, s.balanceDue - finalPaymentAmount) }
          : s
      )
    );

    if (onAddAuditLog) {
      const supp = effectiveSuppliers.find((s) => s.id === selectedInvoiceForPayment.supplierId);
      onAddAuditLog(
        createAuditLog({
          tenantId: currentTenantId,
          userName: currentUser?.fullName || 'Pharmacy Admin',
          userRole: currentRole.replace('_', ' '),
          action: 'SUPPLIER_PAYMENT_RECORDED',
          entity: 'SupplierInvoice',
          entityId: selectedInvoiceForPayment.invoiceNumber,
          entityName: `Settlement: ${supp?.name || 'Supplier'} (${finalPaymentAmount.toLocaleString()} ETB via ${paymentMethod})`,
          category: 'FINANCIAL',
          severity: 'INFO',
          efdaComplianceCode: 'EFDA-PAYABLE-AUDIT-08',
          reason: `Settled payment against supplier invoice ${selectedInvoiceForPayment.invoiceNumber}. Ref: ${newPaymentRecord.referenceNumber}. Remaining balance: ${(selectedInvoiceForPayment.totalAmount - newPaidAmount).toLocaleString()} ETB.`,
          newValues: {
            invoiceNumber: selectedInvoiceForPayment.invoiceNumber,
            paidAmount: finalPaymentAmount,
            totalPaid: newPaidAmount,
            method: paymentMethod,
            reference: newPaymentRecord.referenceNumber,
            newStatus,
          },
        })
      );
    }

    setShowPaymentModal(false);
    setSelectedInvoiceForPayment(null);
    setPaymentRef('');
    setPaymentNotes('');
  };

  // Calculations (Tenant-scoped)
  const totalPayables = effectiveSuppliers.reduce((acc, s) => acc + s.balanceDue, 0);
  const unpaidInvoicesCount = tenantInvoices.filter((i) => i.status === 'UNPAID').length;
  const partiallyPaidCount = tenantInvoices.filter((i) => i.status === 'PARTIALLY_PAID').length;
  const fullyPaidCount = tenantInvoices.filter((i) => i.status === 'PAID').length;

  const filteredInvoices = tenantInvoices.filter((inv) => {
    if (payablesStatusFilter !== 'ALL' && inv.status !== payablesStatusFilter) return false;
    if (payablesSearchQuery.trim()) {
      const q = payablesSearchQuery.toLowerCase();
      const supp = effectiveSuppliers.find((s) => s.id === inv.supplierId);
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (supp && supp.name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const grnTotalIntakeValue = grnItems.reduce(
    (sum, item) => sum + (Number(item.quantityReceived) || 0) * (Number(item.unitCost) || 0),
    0
  );
  const grnTotalUnits = grnItems.reduce(
    (sum, item) => sum + (Number(item.quantityReceived) || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {language === 'am' ? 'ግዢ እና አቅራቢዎች' : 'Purchasing & Payables'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Purchase orders, multi-item Goods Received Notes (GRN), OCR receipt intake, and supplier invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPoModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <FileText className="w-4 h-4 text-slate-500" />
            <span>Create PO</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOcrModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <ScanLine className="w-4 h-4 text-emerald-700" />
            <span>Scan Receipt (OCR)</span>
          </button>

          <button
            type="button"
            onClick={handleOpenNewGrnModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Receive GRN</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">GRN Receipts</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {tenantGrns.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">Received into store</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Purchase Orders</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {tenantPos.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">Active &amp; completed</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Receiving Warehouse</p>
          <p className="mt-2 text-base font-bold text-slate-900 truncate">{storeLocation.name}</p>
          <p className="mt-1 text-xs text-slate-400 font-mono">{storeLocation.code}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Outstanding Payables</p>
          <p className="mt-2 font-display text-2xl font-bold text-rose-700 tabular-nums">
            {sanitizePriceForRole(totalPayables, currentRole)}
          </p>
          <p className="mt-1 text-xs text-slate-400">{unpaidInvoicesCount} unpaid invoices</p>
        </div>
      </div>

      {purchasingNotice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{purchasingNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setPurchasingNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 bg-white p-1.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
        <button
          onClick={() => setActiveTab('GRN')}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg font-bold transition-all cursor-pointer ${
            activeTab === 'GRN'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Warehouse className="w-3.5 h-3.5" />
          <span>Goods Received Notes ({tenantGrns.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('PO')}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg font-bold transition-all cursor-pointer ${
            activeTab === 'PO'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Purchase Orders ({tenantPos.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('PAYABLES')}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg font-bold transition-all cursor-pointer ${
            activeTab === 'PAYABLES'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5" />
          <span>Supplier Invoices & Payables ({tenantInvoices.length})</span>
        </button>
      </div>

      {/* GRN Tab Content */}
      {activeTab === 'GRN' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Warehouse className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Inbound Goods Received Notes (Central Store Intake)</span>
            </h3>
            <span className="text-xs text-slate-500 font-medium">
              Physical inventory is segregated directly into bulk quarantine warehouse
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
              <tr>
                <th className="px-4 py-3">GRN Number</th>
                <th className="px-4 py-3">Supplier & Invoice</th>
                <th className="px-4 py-3">Received Date</th>
                <th className="px-4 py-3">Store Location</th>
                <th className="px-4 py-3">Items, Batches & Expiry</th>
                <th className="px-4 py-3 text-right">Intake Value (ETB)</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenantGrns.map((grn) => {
                const sup = effectiveSuppliers.find((s) => s.id === grn.supplierId);
                const loc = locations.find((l) => l.id === grn.destinationLocationId);
                return (
                  <tr key={grn.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      <div>{grn.grnNumber}</div>
                      {grn.poId && (
                        <div className="text-[10px] text-emerald-700 font-normal">
                          From PO Ref: {tenantPos.find((p) => p.id === grn.poId)?.poNumber || grn.poId}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{sup?.name || 'EPSS'}</div>
                      <div className="text-slate-500 text-[10px] font-mono">Invoice: {grn.invoiceNumber}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDualDate(grn.receivedDate, language)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                        <Warehouse className="w-3 h-3 text-amber-700" />
                        {loc?.name || storeLocation.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {grn.items.map((it, idx) => {
                        const prod = products.find((p) => p.id === it.productId);
                        return (
                          <div key={idx} className="space-y-0.5 text-[11px]">
                            <span className="font-semibold text-slate-800">{prod?.brandName}:</span>{' '}
                            <span>{it.quantityReceived} {prod?.baseUnit}s</span>{' '}
                            <span className="font-mono text-[10px] text-slate-500">
                              [Batch: {it.batchNumber} | Exp: <DualDate value={it.expiryDate} lang={language} format="month-year" />]
                            </span>
                          </div>
                        );
                      })}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {sanitizePriceForRole(grn.totalCost, currentRole)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Stored in Warehouse
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* PO Tab Content with 1-Click PO -> GRN intake */}
      {activeTab === 'PO' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Purchase Orders (PO) & Receiving Action</span>
            </h3>
            <span className="text-xs text-slate-500 font-medium">
              Click &quot;Receive into Store (GRN)&quot; on any approved PO to trigger physical intake into warehouse
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
              <tr>
                <th className="px-4 py-3">PO Number</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Order Date</th>
                <th className="px-4 py-3">Expected Date</th>
                <th className="px-4 py-3">Requested Lines & Progress</th>
                <th className="px-4 py-3 text-right">Est. Cost (ETB)</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenantPos.map((po) => {
                const sup = effectiveSuppliers.find((s) => s.id === po.supplierId);
                const isCompleted = po.status === 'COMPLETED';
                return (
                  <tr key={po.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">{po.poNumber}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{sup?.name}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDualDate(po.orderDate, language)}</td>
                    <td className="px-4 py-3 text-slate-600">{po.expectedDate ? formatDualDate(po.expectedDate, language) : '—'}</td>
                    <td className="px-4 py-3">
                      {po.items.map((it, idx) => {
                        const prod = products.find((p) => p.id === it.productId);
                        return (
                          <div key={idx} className="text-[11px] flex items-center gap-1.5">
                            <span className="font-medium text-slate-800">{prod?.brandName}:</span>
                            <span className="text-slate-600">
                              {it.quantityReceived} / {it.quantityRequested} {prod?.baseUnit}s
                            </span>
                            {it.quantityReceived >= it.quantityRequested && (
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            )}
                          </div>
                        );
                      })}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {sanitizePriceForRole(po.totalEstimatedCost, currentRole)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        po.status === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : po.status === 'PARTIALLY_RECEIVED'
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-blue-100 text-blue-800 border-blue-200'
                      }`}>
                        {po.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {!isCompleted ? (
                        <button
                          onClick={() => handleInitiateGrnFromPo(po)}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs flex items-center gap-1 transition-colors shadow-2xs cursor-pointer mx-auto"
                          title="Generate GRN and receive shipments into Store Warehouse"
                        >
                          <Warehouse className="w-3 h-3" />
                          <span>Receive (GRN)</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-medium">Fully Received</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* PAYABLES TAB: Full Supplier Invoices Ledger & Payments Settlement */}
      {activeTab === 'PAYABLES' && (
        <div className="space-y-4">
          {/* Payables Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-slate-500 font-medium block">Total Outstanding Balance</span>
              <span className="text-xl font-extrabold text-rose-700 mt-1 block">
                {totalPayables.toLocaleString()} ETB
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Across {suppliers.length} active wholesale suppliers</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-slate-500 font-medium block">Unpaid Invoices</span>
              <span className="text-xl font-extrabold text-amber-700 mt-1 block">
                {unpaidInvoicesCount} Invoices
              </span>
              <span className="text-[10px] text-amber-600 font-semibold block mt-0.5">Awaiting settlement</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-slate-500 font-medium block">Partially Paid</span>
              <span className="text-xl font-extrabold text-blue-700 mt-1 block">
                {partiallyPaidCount} Invoices
              </span>
              <span className="text-[10px] text-blue-600 font-semibold block mt-0.5">Installments active</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-slate-500 font-medium block">Settled Invoices</span>
              <span className="text-xl font-extrabold text-emerald-700 mt-1 block">
                {fullyPaidCount} Invoices
              </span>
              <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">Zero balance remaining</span>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="relative w-full sm:flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search invoice number or supplier name..."
                value={payablesSearchQuery}
                onChange={(e) => setPayablesSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg max-w-full">
              <button
                onClick={() => setPayablesStatusFilter('ALL')}
                className={`px-3 py-1 rounded-md font-semibold ${payablesStatusFilter === 'ALL' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-600'}`}
              >
                All Invoices ({tenantInvoices.length})
              </button>
              <button
                onClick={() => setPayablesStatusFilter('UNPAID')}
                className={`px-3 py-1 rounded-md font-semibold ${payablesStatusFilter === 'UNPAID' ? 'bg-rose-100 text-rose-900 shadow-xs font-bold' : 'text-slate-600'}`}
              >
                Unpaid ({unpaidInvoicesCount})
              </button>
              <button
                onClick={() => setPayablesStatusFilter('PARTIALLY_PAID')}
                className={`px-3 py-1 rounded-md font-semibold ${payablesStatusFilter === 'PARTIALLY_PAID' ? 'bg-blue-100 text-blue-900 shadow-xs font-bold' : 'text-slate-600'}`}
              >
                Partial ({partiallyPaidCount})
              </button>
              <button
                onClick={() => setPayablesStatusFilter('PAID')}
                className={`px-3 py-1 rounded-md font-semibold ${payablesStatusFilter === 'PAID' ? 'bg-emerald-100 text-emerald-900 shadow-xs font-bold' : 'text-slate-600'}`}
              >
                Paid ({fullyPaidCount})
              </button>
            </div>
          </div>

          {/* Supplier Invoices Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
                <tr>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Invoice Date</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Total Amount (ETB)</th>
                  <th className="px-4 py-3 text-right">Paid Amount (ETB)</th>
                  <th className="px-4 py-3 text-right">Remaining Due (ETB)</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Payment Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => {
                  const sup = suppliers.find((s) => s.id === inv.supplierId);
                  const remainingDue = inv.totalAmount - inv.paidAmount;
                  const isExpanded = expandedInvoiceId === inv.id;

                  return (
                    <React.Fragment key={inv.id}>
                      <tr className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          <div>{inv.invoiceNumber}</div>
                          {inv.grnId && (
                            <div className="text-[10px] text-slate-500 font-normal">
                              GRN: {grns.find((g) => g.id === inv.grnId)?.grnNumber || inv.grnId}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800">{sup?.name || 'EPSS Supplier'}</div>
                          <div className="text-[10px] text-slate-500">TIN: {sup?.tinNumber || '—'}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{formatDualDate(inv.invoiceDate, language)}</td>
                        <td className="px-4 py-3">
                          <span className={`font-semibold ${remainingDue > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
                            {formatDualDate(inv.dueDate, language)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {inv.totalAmount.toLocaleString()} ETB
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                          {inv.paidAmount.toLocaleString()} ETB
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-rose-700">
                          {remainingDue.toLocaleString()} ETB
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            inv.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : inv.status === 'PARTIALLY_PAID'
                              ? 'bg-blue-100 text-blue-800 border-blue-300'
                              : 'bg-rose-100 text-rose-800 border-rose-300'
                          }`}>
                            {inv.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {remainingDue > 0 && (
                              <button
                                onClick={() => {
                                  setSelectedInvoiceForPayment(inv);
                                  setPaymentAmount(remainingDue);
                                  setShowPaymentModal(true);
                                }}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-xs shadow-2xs transition-colors cursor-pointer"
                              >
                                Record Payment
                              </button>
                            )}

                            {inv.payments && inv.payments.length > 0 && (
                              <button
                                onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                                className="p-1 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100 transition-colors"
                                title="View payment installments history"
                              >
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Payment History Accordion */}
                      {isExpanded && inv.payments && inv.payments.length > 0 && (
                        <tr className="bg-slate-50/70 border-b border-slate-200">
                          <td colSpan={9} className="px-6 py-3">
                            <div className="space-y-1.5">
                              <span className="font-bold text-slate-700 text-[11px] flex items-center gap-1.5">
                                <History className="w-3.5 h-3.5 text-emerald-600" />
                                Payment Installments History ({inv.payments.length} Payments):
                              </span>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                                {inv.payments.map((p) => (
                                  <div key={p.id} className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                                    <div>
                                      <div className="font-bold text-slate-900">{p.amount.toLocaleString()} ETB via {p.paymentMethod}</div>
                                      <div className="text-[10px] text-slate-500">Ref: {p.referenceNumber} • {formatDualDate(p.paymentDate, language)}</div>
                                      {p.notes && <div className="text-[10px] text-slate-600 mt-0.5">{p.notes}</div>}
                                    </div>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                      Cleared
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Record Supplier Payment */}
      {showPaymentModal && selectedInvoiceForPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2.5 sm:p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <CreditCard className="w-5 h-5 text-emerald-400 shrink-0" />
                <h3 className="font-bold text-sm truncate">Record Supplier Payment Settlement</h3>
              </div>
              <button onClick={() => setShowPaymentModal(false)} className="text-slate-400 hover:text-white cursor-pointer p-1 shrink-0">✕</button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-slate-500 block text-[11px]">Invoice Reference:</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">{selectedInvoiceForPayment.invoiceNumber}</span>
                </div>
                <div className="text-left sm:text-right">
                  <span className="text-slate-500 block text-[11px]">Remaining Due:</span>
                  <span className="font-bold text-rose-700 text-sm">
                    {(selectedInvoiceForPayment.totalAmount - selectedInvoiceForPayment.paidAmount).toLocaleString()} ETB
                  </span>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Payment Amount (ETB) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  max={selectedInvoiceForPayment.totalAmount - selectedInvoiceForPayment.paidAmount}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-slate-900 text-sm"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Payment Channel / Method *</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CBE_BIRR')}
                    className={`p-2.5 rounded-xl border flex items-center gap-2 font-bold transition-all cursor-pointer ${
                      paymentMethod === 'CBE_BIRR'
                        ? 'bg-purple-50 border-purple-500 text-purple-900 shadow-2xs'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <QrCode className="w-4 h-4 text-purple-600" />
                    <span>CBE Birr / CBE Online</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('TELEBIRR')}
                    className={`p-2.5 rounded-xl border flex items-center gap-2 font-bold transition-all cursor-pointer ${
                      paymentMethod === 'TELEBIRR'
                        ? 'bg-blue-50 border-blue-500 text-blue-900 shadow-2xs'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="w-4 h-4 text-blue-600" />
                    <span>Telebirr</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('BANK_TRANSFER')}
                    className={`p-2.5 rounded-xl border flex items-center gap-2 font-bold transition-all cursor-pointer ${
                      paymentMethod === 'BANK_TRANSFER'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-2xs'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Building2 className="w-4 h-4 text-emerald-600" />
                    <span>Bank Transfer (Awash/Dashen)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CASH')}
                    className={`p-2.5 rounded-xl border flex items-center gap-2 font-bold transition-all cursor-pointer ${
                      paymentMethod === 'CASH'
                        ? 'bg-amber-50 border-amber-500 text-amber-900 shadow-2xs'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <DollarSign className="w-4 h-4 text-amber-600" />
                    <span>Cash / Cheque</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">
                  Transaction Reference / Voucher Number *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CBE-TXN-998231 or TEL-2026-981"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Settlement Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Cleared via online commercial bank portal"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="w-full sm:w-auto px-4 py-2 text-slate-600 hover:text-slate-800 cursor-pointer font-semibold rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm Payment of {paymentAmount.toLocaleString()} ETB</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Multi-Item GRN Receipt into Store */}
      {showGrnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2.5 sm:p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Warehouse className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-bold text-sm truncate">Goods Received Note (GRN) — Multi-Item Store Intake</h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    Add multiple medicines and batches under one supplier invoice and submit all at once
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGrnModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer p-1 shrink-0"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateGrn} className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              {grnError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 p-3 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{grnError}</span>
                </div>
              )}

              {/* Inbound target notice */}
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">Intake Destination:</span>
                  <span className="font-bold text-amber-950 flex items-center gap-1 mt-0.5">
                    <Warehouse className="w-4 h-4 text-amber-700" />
                    {storeLocation.name} ({storeLocation.code})
                  </span>
                </div>
                {linkedPoId && (
                  <span className="text-[11px] font-bold bg-amber-200/70 text-amber-900 px-2.5 py-1 rounded-lg border border-amber-300">
                    Linked to PO: {purchaseOrders.find((p) => p.id === linkedPoId)?.poNumber}
                  </span>
                )}
              </div>

              {/* Invoice Header Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Supplier *</label>
                  <select
                    value={grnSupplierId}
                    onChange={(e) => setGrnSupplierId(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {effectiveSuppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Supplier Invoice Ref *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. INV-EPSS-88912"
                    value={grnInvoiceNumber}
                    onChange={(e) => setGrnInvoiceNumber(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono font-semibold"
                  />
                </div>
              </div>

              {/* Multi-Item Medicine Lines Section */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-emerald-600" />
                      <span>Invoice Medicine Lines ({grnItems.length})</span>
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Each line posts to Store under Generic → Brand → Batch and combines onto one Supplier Invoice.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddGrnLine}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Another Medicine</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {grnItems.map((line, idx) => {
                    const selectedCatObj = line.filterCategoryId
                      ? visibleCategories.find((c) => c.id === line.filterCategoryId)
                      : undefined;
                    const isNonMedFilter = selectedCatObj?.isMedicine === false;

                    const filteredGenericsForLine = line.filterCategoryId
                      ? (() => {
                          const linked = visibleGenerics.filter(
                            (g) => g.categoryId && catMatches(g.categoryId, line.filterCategoryId)
                          );
                          return linked.length > 0 ? linked : visibleGenerics;
                        })()
                      : visibleGenerics;

                    const filteredProductsForLine = tenantProducts.filter((p) => {
                      if (line.filterCategoryId && !catMatches(p.categoryId, line.filterCategoryId)) {
                        return false;
                      }
                      if (!isNonMedFilter && line.filterGenericId) {
                        return p.genericId ? genMatches(p.genericId, line.filterGenericId) : false;
                      }
                      return true;
                    });

                    const lineProduct =
                      products.find((p) => p.id === line.productId) ||
                      tenantProducts.find((p) => p.id === line.productId);
                    const lineCategory = lineProduct
                      ? categories.find((c) => c.id === lineProduct.categoryId) ||
                        visibleCategories.find((c) => catMatches(c.id, lineProduct.categoryId))
                      : undefined;
                    const normBatch = line.batchNumber.trim().replace(/\s+/g, '').toUpperCase();
                    const matchedBatch =
                      lineProduct && normBatch
                        ? batches.find(
                            (b) =>
                              b.tenantId === currentTenantId &&
                              b.productId === lineProduct.id &&
                              b.batchNumber.trim().replace(/\s+/g, '').toUpperCase() === normBatch
                          )
                        : undefined;
                    const matchedStoreQty = matchedBatch
                      ? stockBalances.find(
                          (sb) =>
                            sb.locationId === storeLocation.id &&
                            sb.productId === lineProduct?.id &&
                            sb.batchId === matchedBatch.id
                        )?.quantity || 0
                      : 0;
                    const lineTotal = (Number(line.quantityReceived) || 0) * (Number(line.unitCost) || 0);

                    return (
                      <div
                        key={line.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-3 relative"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-bold text-[10px]">
                              Item #{idx + 1}
                            </span>
                            {lineProduct && (
                              <span className="font-semibold text-slate-700 text-[11px]">
                                {lineProduct.brandName} ({lineProduct.baseUnit})
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[11px] font-bold text-slate-700">
                              Line Subtotal: <span className="text-emerald-700">{lineTotal.toFixed(2)} ETB</span>
                            </span>
                            {grnItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveGrnLine(line.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-rose-600 hover:bg-rose-50 font-semibold text-[11px] cursor-pointer"
                                title="Remove this medicine line"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Cascading Category -> INN Generic -> Brand / Trade Name */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                          <div>
                            <label className="font-semibold text-slate-700 mb-1 block">Filter by Category</label>
                            <select
                              value={line.filterCategoryId}
                              onChange={(e) => {
                                const nextCatId = e.target.value;
                                const nextCatObj = visibleCategories.find((c) => c.id === nextCatId);
                                const nextGenericId =
                                  nextCatObj?.isMedicine === false ? '' : line.filterGenericId;
                                const matchingProds = tenantProducts.filter((p) => {
                                  if (nextCatId && !catMatches(p.categoryId, nextCatId)) return false;
                                  if (nextCatObj?.isMedicine !== false && nextGenericId) {
                                    return p.genericId ? genMatches(p.genericId, nextGenericId) : false;
                                  }
                                  return true;
                                });
                                handleUpdateGrnLine(line.id, {
                                  filterCategoryId: nextCatId,
                                  filterGenericId: nextGenericId,
                                  productId: matchingProds[0]?.id || '',
                                  newBrandUnit: nextCatObj?.isMedicine === false ? 'Pcs' : 'Tablet',
                                });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                            >
                              <option value="">All Categories (Medicine &amp; Non-Medicine)</option>
                              {visibleCategories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} ({c.isMedicine ? 'Medicine' : 'Non-Med'})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="font-semibold text-slate-700 mb-1 block">Filter by INN Generic</label>
                            <select
                              disabled={isNonMedFilter}
                              value={line.filterGenericId}
                              onChange={(e) => {
                                const nextGenId = e.target.value;
                                const matchingProds = tenantProducts.filter((p) => {
                                  if (line.filterCategoryId && !catMatches(p.categoryId, line.filterCategoryId)) {
                                    return false;
                                  }
                                  if (nextGenId) {
                                    return p.genericId ? genMatches(p.genericId, nextGenId) : false;
                                  }
                                  return true;
                                });
                                handleUpdateGrnLine(line.id, {
                                  filterGenericId: nextGenId,
                                  productId: matchingProds[0]?.id || '',
                                });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium disabled:bg-slate-100 disabled:text-slate-400"
                            >
                              <option value="">
                                {isNonMedFilter ? 'N/A (Non-Medicine Category)' : 'All INN Generics'}
                              </option>
                              {!isNonMedFilter &&
                                filteredGenericsForLine.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.name}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="font-semibold text-slate-700">Brand / Trade Name *</label>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateGrnLine(line.id, {
                                    showNewBrandForm: !line.showNewBrandForm,
                                    newBrandUnit: line.newBrandUnit || (isNonMedFilter ? 'Pcs' : 'Tablet'),
                                  })
                                }
                                className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                              >
                                {line.showNewBrandForm ? 'Close' : '+ New Trade Name'}
                              </button>
                            </div>
                            <select
                              required
                              value={line.productId}
                              onChange={(e) => handleUpdateGrnLine(line.id, { productId: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 text-xs"
                            >
                              <option value="">
                                {filteredProductsForLine.length === 0
                                  ? '-- No registered trade name (click + New Trade Name) --'
                                  : `-- Select Trade Name (${filteredProductsForLine.length}) --`}
                              </option>
                              {filteredProductsForLine.map((p) => {
                                const g = generics.find((gen) => gen.id === p.genericId);
                                return (
                                  <option key={p.id} value={p.id}>
                                    {p.brandName}{g ? ` (${g.name})` : ''} — {p.baseUnit}
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        </div>

                        {line.showNewBrandForm && (
                          <div className="p-3 rounded-xl bg-violet-50 border border-violet-300 space-y-2">
                            <div className="font-bold text-[11px] text-violet-950 flex items-center justify-between">
                              <span>Quick Register New Trade Name into Catalog</span>
                              <button
                                type="button"
                                onClick={() => handleUpdateGrnLine(line.id, { showNewBrandForm: false })}
                                className="text-slate-500 hover:text-slate-800 cursor-pointer"
                              >
                                ✕
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={line.newBrandName || ''}
                                onChange={(e) =>
                                  handleUpdateGrnLine(line.id, { newBrandName: e.target.value })
                                }
                                placeholder="Brand / Trade Name *"
                                className="px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white text-xs font-semibold"
                              />
                              <select
                                value={line.newBrandManufacturerId || ''}
                                onChange={(e) =>
                                  handleUpdateGrnLine(line.id, { newBrandManufacturerId: e.target.value })
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-violet-200 bg-white text-xs"
                              >
                                <option value="">-- Manufacturer (Optional) --</option>
                                {visibleManufacturers.map((m) => (
                                  <option key={m.id} value={m.id}>{m.name}</option>
                                ))}
                              </select>
                              <div className="flex items-center gap-1.5">
                                <div className="flex-1">
                                  <UnitSelect
                                    compact
                                    value={line.newBrandUnit || 'Tablet'}
                                    onChange={(u) => handleUpdateGrnLine(line.id, { newBrandUnit: u })}
                                    units={effectiveUnits}
                                    setUnits={setUnits}
                                    tenantId={currentTenantId}
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlineGrnBrand(line)}
                                  className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {lineProduct && normBatch && (
                          <div
                            className={`px-2.5 py-2 rounded-lg border flex items-center gap-1.5 text-[11px] font-semibold ${
                              matchedBatch
                                ? 'bg-sky-50 border-sky-200 text-sky-900'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            }`}
                          >
                            <Layers className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {matchedBatch
                                ? `Same batch (${matchedBatch.batchNumber}) matched — Store qty updates from ${matchedStoreQty} to ${matchedStoreQty + (Number(line.quantityReceived) || 0)}.`
                                : `New Batch (${line.batchNumber.trim()}) — will register a distinct batch under ${lineProduct.brandName}.`}
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="font-semibold text-slate-700 mb-1 block">Batch Number *</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. EPSS-2024-LOT9"
                              value={line.batchNumber}
                              onChange={(e) => handleUpdateGrnLine(line.id, { batchNumber: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 mb-1 block">Manufacture Date</label>
                            <input
                              type="date"
                              value={line.manufactureDate}
                              onChange={(e) => handleUpdateGrnLine(line.id, { manufactureDate: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 mb-1 block">
                              Expiry Date {lineCategory?.trackExpiry ? '*' : '(Optional)'}
                            </label>
                            <input
                              type="date"
                              required={lineCategory?.trackExpiry}
                              value={line.expiryDate}
                              onChange={(e) => handleUpdateGrnLine(line.id, { expiryDate: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-900"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="font-semibold text-slate-700 mb-1 block">
                              Received Qty ({lineProduct?.baseUnit || 'Unit'}s) *
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              value={line.quantityReceived}
                              onChange={(e) =>
                                handleUpdateGrnLine(line.id, { quantityReceived: parseInt(e.target.value, 10) || 0 })
                              }
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 mb-1 block">Unit Cost Price (ETB) *</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              value={line.unitCost}
                              onChange={(e) =>
                                handleUpdateGrnLine(line.id, { unitCost: parseFloat(e.target.value) || 0 })
                              }
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 mb-1 block">Unit Selling Price (ETB) *</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              value={line.unitSellingPrice}
                              onChange={(e) =>
                                handleUpdateGrnLine(line.id, { unitSellingPrice: parseFloat(e.target.value) || 0 })
                              }
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-emerald-800"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleAddGrnLine}
                  className="w-full py-2 rounded-xl border border-dashed border-emerald-400 text-emerald-700 hover:bg-emerald-50 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Another Medicine Line to This Invoice</span>
                </button>
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Receipt Notes / Quality Checks</label>
                <input
                  type="text"
                  value={grnNotes}
                  onChange={(e) => setGrnNotes(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 pt-3 border-t border-slate-200">
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900 text-sm">
                    Total Invoice Value: {grnTotalIntakeValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {grnItems.length} Medicine Line{grnItems.length > 1 ? 's' : ''} • {grnTotalUnits.toLocaleString()} Total Units
                  </div>
                </div>
                <div className="flex flex-col-reverse sm:flex-row gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setShowGrnModal(false)}
                    className="w-full sm:w-auto px-3 py-2 text-slate-600 hover:text-slate-800 cursor-pointer rounded-lg hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Submit {grnItems.length > 1 ? `All ${grnItems.length} Items` : 'GRN'} to Store
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Purchase Order */}
      {showPoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2.5 sm:p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-sm flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">Create Purchase Order (PO)</span>
              </h3>
              <button onClick={() => setShowPoModal(false)} className="text-slate-400 hover:text-white cursor-pointer p-1 shrink-0">✕</button>
            </div>

            <form onSubmit={handleCreatePo} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Supplier *</label>
                  <select
                    value={poSupplierId}
                    onChange={(e) => setPoSupplierId(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {effectiveSuppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Expected Delivery Within</label>
                  <select
                    value={poExpectedDays}
                    onChange={(e) => setPoExpectedDays(parseInt(e.target.value) || 14)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value={7}>7 Days (Express Replenishment)</option>
                    <option value={14}>14 Days (Standard Two Weeks)</option>
                    <option value={30}>30 Days (Monthly Restock)</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1 gap-2 flex-wrap">
                  <label className="font-semibold text-slate-700">Order Line Items</label>
                  <button
                    type="button"
                    onClick={() =>
                      setPoItems((prev) => [...prev, { productId: tenantProducts[0]?.id || products[0]?.id || '', qty: 100, cost: 5.0 }])
                    }
                    className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item Line</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {poItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 items-center">
                      <div className="col-span-2 sm:col-span-6">
                        <select
                          value={item.productId}
                          onChange={(e) => {
                            const newProdId = e.target.value;
                            setPoItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, productId: newProdId } : it))
                            );
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                        >
                          {tenantProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.brandName} ({p.baseUnit})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-1 sm:col-span-3">
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={item.qty}
                          onChange={(e) => {
                            const q = parseInt(e.target.value) || 0;
                            setPoItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, qty: q } : it))
                            );
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-3">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Cost ETB"
                          value={item.cost}
                          onChange={(e) => {
                            const c = parseFloat(e.target.value) || 0;
                            setPoItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, cost: c } : it))
                            );
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-300 text-xs font-bold"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Order Notes & Specifications</label>
                <textarea
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  placeholder="e.g. Delivery directly to Bole Central Store quarantine depot..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 h-16"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 pt-3 border-t border-slate-200">
                <span className="font-bold text-slate-900">
                  Est. Total: {poItems.reduce((acc, it) => acc + it.qty * it.cost, 0).toLocaleString()} ETB
                </span>
                <div className="flex flex-col-reverse sm:flex-row gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setShowPoModal(false)}
                    className="w-full sm:w-auto px-3 py-2 text-slate-600 hover:text-slate-800 cursor-pointer rounded-lg hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-xs cursor-pointer"
                  >
                    Generate PO
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {showOcrModal && setGenerics && setProducts && (
        <StoreReceiptIntakeModal
          isOpen={showOcrModal}
          initialTab="OCR"
          onClose={() => setShowOcrModal(false)}
          tenantId={currentTenantId}
          locations={locations}
          categories={categories}
          setCategories={setCategories}
          generics={generics}
          setGenerics={setGenerics}
          products={products}
          setProducts={setProducts}
          batches={batches}
          setBatches={setBatches}
          stockBalances={stockBalances}
          setStockBalances={setStockBalances}
          suppliers={effectiveSuppliers}
          units={effectiveUnits}
          setUnits={setUnits}
          manufacturers={visibleManufacturers}
          setStockMovements={setStockMovements}
          onAddAuditLog={onAddAuditLog}
          currentUser={currentUser}
          currentRole={currentRole}
          onCompleteNotice={(msg) => setPurchasingNotice(msg)}
        />
      )}
    </div>
  );
};
