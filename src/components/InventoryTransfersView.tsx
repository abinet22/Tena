import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowRightLeft, Warehouse, Store, AlertTriangle,
  CheckCircle2, Clock, Plus, Trash2, ShieldAlert,
  Search, Filter, FileText, ArrowDownRight, Tag, Truck,
  Building2, MapPin, Layers, History, ShoppingCart,
  MoreVertical, FileCheck, X, ScanLine, Pill,
  ChevronDown, ChevronRight, ChevronLeft
} from 'lucide-react';
import {
  StockBalance, Product, Batch, Location, TransferOrder,
  StockAdjustment, StockWriteOff, RoleCode, Category, AuditLog, User,
  StockMovement, Generic, Supplier, Unit, Manufacturer
} from '../types/pharmacy';
import { sanitizePriceForRole, formatBaseQuantityInUnits } from '../utils/stockEngine';
import { formatDualDate } from '../utils/ethiopianCalendar';
import { createAuditLog } from '../utils/auditLogger';
import { DualDate } from './DualDate';
import { StoreReceiptIntakeModal } from './StoreReceiptIntakeModal';

interface InventoryTransfersViewProps {
  stockBalances: StockBalance[];
  setStockBalances: React.Dispatch<React.SetStateAction<StockBalance[]>>;
  products: Product[];
  setProducts?: React.Dispatch<React.SetStateAction<Product[]>>;
  batches: Batch[];
  setBatches?: React.Dispatch<React.SetStateAction<Batch[]>>;
  generics?: Generic[];
  setGenerics?: React.Dispatch<React.SetStateAction<Generic[]>>;
  suppliers?: Supplier[];
  units?: Unit[];
  setUnits?: React.Dispatch<React.SetStateAction<Unit[]>>;
  manufacturers?: Manufacturer[];
  locations: Location[];
  accessibleLocations?: Location[];
  currentLocation?: Location;
  categories: Category[];
  setCategories?: React.Dispatch<React.SetStateAction<Category[]>>;
  transfers: TransferOrder[];
  setTransfers: React.Dispatch<React.SetStateAction<TransferOrder[]>>;
  currentTenantId: string;
  currentRole: RoleCode;
  language: 'en' | 'am';
  currentUser?: User | null;
  stockMovements?: StockMovement[];
  setStockMovements?: React.Dispatch<React.SetStateAction<StockMovement[]>>;
  onAddAuditLog?: (entry: AuditLog) => void;
  externalIntakeRequest?: { mode: 'MANUAL' | 'OCR'; nonce: number } | null;
}

export const InventoryTransfersView: React.FC<InventoryTransfersViewProps> = ({
  stockBalances,
  setStockBalances,
  products,
  setProducts,
  batches,
  setBatches,
  generics = [],
  setGenerics,
  suppliers = [],
  units = [],
  setUnits,
  manufacturers = [],
  locations,
  accessibleLocations,
  currentLocation,
  categories,
  setCategories,
  transfers,
  setTransfers,
  currentTenantId,
  currentRole,
  language,
  currentUser,
  stockMovements = [],
  setStockMovements,
  onAddAuditLog,
  externalIntakeRequest,
}) => {
  const [activeTab, setActiveTab] = useState<'BALANCES' | 'TRANSFERS' | 'MOVEMENTS' | 'WRITEOFFS'>('BALANCES');
  const [viewMode, setViewMode] = useState<'GROUPED' | 'FLAT'>('GROUPED');
  const [selectedLocFilter, setSelectedLocFilter] = useState<string>('ALL');
  const [inventoryKindFilter, setInventoryKindFilter] = useState<'ALL' | 'STORE' | 'DISPENSARY'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyExpiring, setOnlyExpiring] = useState(false);
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [expandedGenerics, setExpandedGenerics] = useState<Record<string, boolean>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedLocFilter, inventoryKindFilter, onlyExpiring, onlyLowStock, viewMode, pageSize, currentTenantId]);

  // Store Medicine & OCR Receipt Intake Modal State
  const [showIntakeModal, setShowIntakeModal] = useState(false);
  const [intakeInitialTab, setIntakeInitialTab] = useState<'MANUAL' | 'OCR'>('MANUAL');
  const [intakePrefill, setIntakePrefill] = useState<{
    genericName?: string;
    brandName?: string;
    strength?: string;
    dosageForm?: string;
    baseUnit?: string;
    batchNumber?: string;
    expiryDate?: string;
    manufactureDate?: string;
    costPrice?: number;
    sellingPrice?: number;
    categoryId?: string;
  } | null>(null);
  const [intakeNotice, setIntakeNotice] = useState<string | null>(null);

  const canRegisterStoreStock =
    currentRole === 'ADMIN' || currentRole === 'INVENTORY_MANAGER' || !!currentUser?.isPlatformAdmin;

  useEffect(() => {
    if (!externalIntakeRequest || !canRegisterStoreStock) return;
    setActiveTab('BALANCES');
    setIntakePrefill(null);
    setIntakeInitialTab(externalIntakeRequest.mode);
    setShowIntakeModal(true);
  }, [externalIntakeRequest?.nonce, externalIntakeRequest?.mode, canRegisterStoreStock]);

  // Tenant-scoped locations vs user's assigned branch locations
  const allTenantLocations = useMemo(() => {
    return locations.filter((l) => l.tenantId === currentTenantId);
  }, [locations, currentTenantId]);

  const tenantLocations = useMemo(() => {
    if (accessibleLocations && accessibleLocations.length > 0) {
      return accessibleLocations.filter((l) => l.tenantId === currentTenantId);
    }
    return allTenantLocations;
  }, [accessibleLocations, allTenantLocations, currentTenantId]);

  const defaultStoreLoc =
    allTenantLocations.find((l) => l.type === 'STORE' && (!currentLocation?.branchName || l.branchName === currentLocation.branchName)) ||
    allTenantLocations.find((l) => l.type === 'STORE') ||
    tenantLocations[0];
  const defaultDispLoc =
    (currentLocation?.type === 'DISPENSARY' ? currentLocation : undefined) ||
    tenantLocations.find((l) => l.type === 'DISPENSARY') ||
    tenantLocations[0];

  // Transfer Modal State - Dynamic Multi-Branch & Inter-Branch
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [sourceLocationId, setSourceLocationId] = useState<string>(defaultStoreLoc?.id || '');
  const [destLocationId, setDestLocationId] = useState<string>(defaultDispLoc?.id || '');
  const [transferBatchId, setTransferBatchId] = useState('');
  const [transferQty, setTransferQty] = useState<number>(50);
  const [transferNotes, setTransferNotes] = useState('');
  const [driverName, setDriverName] = useState('Tesfaye Alemu (Logistics)');
  const [vehiclePlate, setVehiclePlate] = useState('AA-3-98214');
  const [transferError, setTransferError] = useState<string | null>(null);

  // Write-Off Modal State
  const [showWriteOffModal, setShowWriteOffModal] = useState(false);
  const [writeOffBalanceId, setWriteOffBalanceId] = useState('');
  const [writeOffReason, setWriteOffReason] = useState<'EXPIRED' | 'DAMAGED' | 'RECALLED_EFDA'>('EXPIRED');
  const [writeOffQty, setWriteOffQty] = useState<number>(10);
  const [writeOffCertRef, setWriteOffCertRef] = useState('EFDA-DISP-2026-09');
  const [overflowMenuBalanceId, setOverflowMenuBalanceId] = useState<string | null>(null);

  const now = useMemo(() => new Date(), []);
  const nowTime = now.getTime();

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);
  const genericMap = useMemo(() => new Map(generics.map((g) => [g.id, g])), [generics]);
  const tenantLocMap = useMemo(() => new Map(tenantLocations.map((l) => [l.id, l])), [tenantLocations]);

  // Helper for batch expiry status
  const getExpiryStatus = (expiryDateStr: string) => {
    const expDate = new Date(expiryDateStr);
    const diffDays = Math.floor((expDate.getTime() - nowTime) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { label: 'EXPIRED', color: 'bg-rose-100 text-rose-800 border-rose-300 font-bold' };
    if (diffDays <= 30) return { label: `< ${diffDays}d Expiry`, color: 'bg-amber-100 text-amber-800 border-amber-300 font-bold' };
    if (diffDays <= 90) return { label: `< 90d Expiry`, color: 'bg-yellow-100 text-yellow-800 border-yellow-300' };
    return { label: 'Normal', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  };

  // Filtered Stock Balances with Two Inventory Types (Store vs Dispensary)
  const filteredBalances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stockBalances.filter((bal) => {
      if (bal.quantity <= 0) return false;
      const loc = tenantLocMap.get(bal.locationId);
      if (!loc) return false;

      if (selectedLocFilter !== 'ALL' && bal.locationId !== selectedLocFilter) return false;
      if (inventoryKindFilter !== 'ALL' && loc.type !== inventoryKindFilter) return false;

      const prod = productMap.get(bal.productId);
      const batch = batchMap.get(bal.batchId);
      if (!prod || !batch) return false;

      if (q) {
        const generic = prod.genericId ? genericMap.get(prod.genericId) : undefined;
        const matchesName = prod.brandName.toLowerCase().includes(q);
        const matchesGeneric = generic ? generic.name.toLowerCase().includes(q) : false;
        const matchesBatch = batch.batchNumber.toLowerCase().includes(q);
        const matchesClass = generic?.therapeuticClass ? generic.therapeuticClass.toLowerCase().includes(q) : false;
        const matchesStrength = prod.strength ? prod.strength.toLowerCase().includes(q) : false;
        if (!matchesName && !matchesGeneric && !matchesBatch && !matchesClass && !matchesStrength) return false;
      }

      if (onlyExpiring) {
        const expDate = new Date(batch.expiryDate);
        const diffDays = (expDate.getTime() - nowTime) / (1000 * 60 * 60 * 24);
        if (diffDays > 90) return false;
      }

      if (onlyLowStock && bal.quantity >= prod.reorderLevel) {
        return false;
      }

      return true;
    });
  }, [stockBalances, tenantLocMap, selectedLocFilter, inventoryKindFilter, productMap, batchMap, genericMap, searchQuery, onlyExpiring, onlyLowStock, nowTime]);

  // Tenant & branch scoped transfers & stock movements
  const visibleLocIdSet = useMemo(() => new Set(tenantLocations.map((l) => l.id)), [tenantLocations]);

  const tenantTransfers = useMemo(
    () =>
      transfers.filter(
        (t) =>
          t.tenantId === currentTenantId &&
          (currentRole === 'ADMIN' ||
            !!currentUser?.isPlatformAdmin ||
            visibleLocIdSet.has(t.sourceLocationId) ||
            visibleLocIdSet.has(t.destinationLocationId))
      ),
    [transfers, currentTenantId, currentRole, currentUser?.isPlatformAdmin, visibleLocIdSet]
  );

  const tenantMovements = useMemo(
    () =>
      stockMovements.filter(
        (m) =>
          m.tenantId === currentTenantId &&
          (currentRole === 'ADMIN' ||
            !!currentUser?.isPlatformAdmin ||
            (m.sourceLocationId && visibleLocIdSet.has(m.sourceLocationId)) ||
            (m.destinationLocationId && visibleLocIdSet.has(m.destinationLocationId)))
      ),
    [stockMovements, currentTenantId, currentRole, currentUser?.isPlatformAdmin, visibleLocIdSet]
  );

  // Selected source & destination locations (allow replenishing from Central Store into assigned branch dispensary)
  const activeSourceLoc = allTenantLocations.find((l) => l.id === sourceLocationId) || defaultStoreLoc;
  const activeDestLoc = tenantLocations.find((l) => l.id === destLocationId) || allTenantLocations.find((l) => l.id === destLocationId) || defaultDispLoc;

  const isInterBranch = activeSourceLoc && activeDestLoc && (activeSourceLoc.branchName !== activeDestLoc.branchName);

  // Available batches in chosen Source Location (Expired batches strictly excluded from selection)
  const availableSourceBatches = useMemo(() => {
    if (!activeSourceLoc) return [];
    return stockBalances
      .filter((b) => b.locationId === activeSourceLoc.id && b.quantity > 0)
      .map((b) => {
        const prod = products.find((p) => p.id === b.productId);
        const batch = batches.find((bat) => bat.id === b.batchId);
        return { balance: b, product: prod, batch };
      })
      .filter((item) => {
        if (!item.product || !item.batch) return false;
        return new Date(item.batch.expiryDate).getTime() >= now.getTime();
      });
  }, [stockBalances, activeSourceLoc, products, batches, now]);

  // Sorted Balances: Expired rows sort to the top, then <= 30d, then ascending expiry
  const sortedBalances = useMemo(() => {
    return [...filteredBalances].sort((a, b) => {
      const batchA = batchMap.get(a.batchId);
      const batchB = batchMap.get(b.batchId);
      if (!batchA || !batchB) return 0;
      const timeA = new Date(batchA.expiryDate).getTime();
      const timeB = new Date(batchB.expiryDate).getTime();
      const isExpA = timeA < nowTime;
      const isExpB = timeB < nowTime;
      if (isExpA && !isExpB) return -1;
      if (!isExpA && isExpB) return 1;
      return timeA - timeB;
    });
  }, [filteredBalances, batchMap, nowTime]);

  // Hierarchical Grouping: Medicine (Generic Name) -> Brand Name -> Batches
  const groupedInventory = useMemo(() => {
    interface BrandGroup {
      product: Product;
      totalQty: number;
      rows: Array<{ balance: StockBalance; batch: Batch; location: Location }>;
    }
    interface GenericGroup {
      genericKey: string;
      genericName: string;
      therapeuticClass?: string;
      totalQty: number;
      brands: BrandGroup[];
    }

    const genMap = new Map<string, { group: GenericGroup; brandMap: Map<string, BrandGroup> }>();

    sortedBalances.forEach((bal) => {
      const prod = productMap.get(bal.productId);
      const batch = batchMap.get(bal.batchId);
      const loc = tenantLocMap.get(bal.locationId);
      if (!prod || !batch || !loc) return;

      const gen = prod.genericId ? genericMap.get(prod.genericId) : undefined;
      const gKey = gen ? gen.id : `unclassified-${prod.productType}`;
      const gName = gen
        ? gen.name
        : prod.productType === 'GENERAL'
        ? 'General Pharmacy Merchandise'
        : 'Unclassified Medicine';

      if (!genMap.has(gKey)) {
        genMap.set(gKey, {
          group: {
            genericKey: gKey,
            genericName: gName,
            therapeuticClass: gen?.therapeuticClass,
            totalQty: 0,
            brands: [],
          },
          brandMap: new Map<string, BrandGroup>(),
        });
      }

      const gEntry = genMap.get(gKey)!;
      gEntry.group.totalQty += bal.quantity;

      if (!gEntry.brandMap.has(prod.id)) {
        const brandGroup: BrandGroup = {
          product: prod,
          totalQty: 0,
          rows: [],
        };
        gEntry.brandMap.set(prod.id, brandGroup);
        gEntry.group.brands.push(brandGroup);
      }

      const bEntry = gEntry.brandMap.get(prod.id)!;
      bEntry.totalQty += bal.quantity;
      bEntry.rows.push({ balance: bal, batch, location: loc });
    });

    return Array.from(genMap.values())
      .map((item) => item.group)
      .sort((a, b) => a.genericName.localeCompare(b.genericName));
  }, [sortedBalances, productMap, batchMap, tenantLocMap, genericMap]);

  // Pagination calculations for 500+ medicines scalability
  const activeTotalCount = viewMode === 'GROUPED' ? groupedInventory.length : sortedBalances.length;
  const totalPages = Math.max(1, Math.ceil(activeTotalCount / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIdx = (safePage - 1) * pageSize;
  const pageEndIdx = Math.min(pageStartIdx + pageSize, activeTotalCount);

  const paginatedGroupedInventory = useMemo(
    () => groupedInventory.slice(pageStartIdx, pageEndIdx),
    [groupedInventory, pageStartIdx, pageEndIdx]
  );

  const paginatedFlatBalances = useMemo(
    () => sortedBalances.slice(pageStartIdx, pageEndIdx),
    [sortedBalances, pageStartIdx, pageEndIdx]
  );

  const toggleGenericRow = (genericKey: string) => {
    setExpandedGenerics((prev) => ({
      ...prev,
      [genericKey]: !prev[genericKey],
    }));
  };

  const handleExpandPageGenerics = () => {
    setExpandedGenerics((prev) => {
      const next = { ...prev };
      paginatedGroupedInventory.forEach((g) => {
        next[g.genericKey] = true;
      });
      return next;
    });
  };

  const handleCollapseAllGenerics = () => {
    setExpandedGenerics({});
  };

  // Dispensary Shortages Prompt: Items in Dispensary where quantity is below reorder level
  const dispensaryShortages = useMemo(() => {
    return stockBalances
      .filter((b) => {
        const loc = tenantLocations.find((l) => l.id === b.locationId);
        if (!loc || loc.type !== 'DISPENSARY') return false;
        const prod = products.find((p) => p.id === b.productId);
        if (!prod) return false;
        return b.quantity < (prod.reorderLevel || 50);
      })
      .map((b) => {
        const prod = products.find((p) => p.id === b.productId)!;
        const batch = batches.find((bat) => bat.id === b.batchId);
        const loc = tenantLocations.find((l) => l.id === b.locationId)!;
        // Find store batches with available stock for this product
        const storeBalances = stockBalances.filter((sb) => {
          const sLoc = tenantLocations.find((l) => l.id === sb.locationId);
          return sLoc?.type === 'STORE' && sb.productId === prod.id && sb.quantity > 0;
        });
        const totalStoreStock = storeBalances.reduce((sum, sb) => sum + sb.quantity, 0);
        return {
          balance: b,
          product: prod,
          batch,
          location: loc,
          storeStock: totalStoreStock,
          storeBalances,
        };
      });
  }, [stockBalances, tenantLocations, products, batches]);

  // Execute Transfer (Intra-Branch or Inter-Branch)
  const handleExecuteTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSourceLoc || !activeDestLoc) {
      setTransferError('Please select both source and destination locations.');
      return;
    }

    if (activeSourceLoc.id === activeDestLoc.id) {
      setTransferError('Source and destination cannot be identical. Choose a different destination.');
      return;
    }

    const sourceBalance = stockBalances.find(
      (b) => b.locationId === activeSourceLoc.id && b.batchId === transferBatchId
    );

    if (!sourceBalance || sourceBalance.quantity < transferQty) {
      setTransferError(`Insufficient stock in ${activeSourceLoc.name}. Available: ${sourceBalance?.quantity || 0}`);
      return;
    }

    const targetBatch = batches.find((b) => b.id === transferBatchId)!;
    const transferNumber = `TRF-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const transferKind = isInterBranch ? 'INTER_BRANCH' : 'INTERNAL_STORE_DISPENSARY';

    // 1. Atomically deduct from Source and increment Destination
    setStockBalances((prev) => {
      // Deduct from source
      let updated = prev.map((b) =>
        b.id === sourceBalance.id ? { ...b, quantity: b.quantity - transferQty } : b
      );

      // Add to destination
      const existingDestBalance = updated.find(
        (b) => b.locationId === activeDestLoc.id && b.batchId === transferBatchId
      );

      if (existingDestBalance) {
        updated = updated.map((b) =>
          b.id === existingDestBalance.id ? { ...b, quantity: b.quantity + transferQty } : b
        );
      } else {
        updated.push({
          id: `sb-${Date.now()}`,
          tenantId: currentTenantId,
          locationId: activeDestLoc.id,
          productId: targetBatch.productId,
          batchId: targetBatch.id,
          quantity: transferQty,
          reserved: 0,
          updatedAt: new Date().toISOString(),
        });
      }

      return updated;
    });

    // 2. Append Transfer Document with inter-branch logistics metadata
    const newTransfer: TransferOrder = {
      id: `trf-${Date.now()}`,
      tenantId: currentTenantId,
      transferNumber,
      transferType: transferKind,
      sourceLocationId: activeSourceLoc.id,
      destinationLocationId: activeDestLoc.id,
      status: 'RECEIVED',
      requestedBy: currentUser?.fullName || 'Rahel Tadesse (Inventory Mgr)',
      approvedBy: 'Dr. Lead Pharmacist (Shop Admin)',
      driverName: isInterBranch ? driverName : undefined,
      vehiclePlate: isInterBranch ? vehiclePlate : undefined,
      createdAt: now.toISOString(),
      receivedAt: now.toISOString(),
      notes: transferNotes || (isInterBranch ? `Inter-branch stock rebalance between ${activeSourceLoc.branchName} and ${activeDestLoc.branchName}` : 'Routine internal shelf replenishment'),
      items: [
        {
          id: `trfi-${Date.now()}`,
          productId: targetBatch.productId,
          batchId: targetBatch.id,
          quantity: transferQty,
        },
      ],
    };

    setTransfers((prev) => [newTransfer, ...prev]);

    if (setStockMovements) {
      const movement: StockMovement = {
        id: `sm-${Date.now()}`,
        tenantId: currentTenantId,
        movementType: isInterBranch ? 'INTER_BRANCH_TRANSFER' : 'STORE_TO_DISPENSARY_TRANSFER',
        referenceNumber: transferNumber,
        sourceLocationId: activeSourceLoc.id,
        destinationLocationId: activeDestLoc.id,
        productId: targetBatch.productId,
        batchId: targetBatch.id,
        quantity: transferQty,
        unitCost: Number(targetBatch.costPrice || 0),
        unitPrice: Number(targetBatch.sellingPrice || 0),
        notes: transferNotes || `${transferKind}: Dispatched ${transferQty} units from ${activeSourceLoc.name} to ${activeDestLoc.name}`,
        performedByUserId: currentUser?.id || 'u-2',
        createdAt: now.toISOString(),
      };
      setStockMovements((prev) => [movement, ...prev]);
    }

    if (onAddAuditLog) {
      const targetProd = products.find((p) => p.id === targetBatch.productId);
      onAddAuditLog(
        createAuditLog({
          tenantId: currentTenantId,
          userName: currentUser?.fullName || 'Rahel Tadesse',
          userRole: currentRole.replace('_', ' '),
          action: isInterBranch ? 'INTER_BRANCH_TRANSFER_DISPATCH' : 'STORE_TRANSFER_APPROVED',
          entity: 'TransferOrder',
          entityId: transferNumber,
          entityName: `${targetProd?.brandName || 'Medicine'} [${targetBatch.batchNumber}] - ${transferQty} Units (${transferKind})`,
          batchNumber: targetBatch.batchNumber,
          category: 'STOCK_ENGINE',
          severity: 'INFO',
          locationId: activeSourceLoc.id,
          locationName: activeSourceLoc.name,
          efdaComplianceCode: isInterBranch ? 'EFDA-BRANCH-TRANSIT-08' : 'EFDA-INTERNAL-CHAIN-05',
          reason: transferNotes || `${transferKind}: Dispatched ${transferQty} units from ${activeSourceLoc.name} (${activeSourceLoc.branchName}) to ${activeDestLoc.name} (${activeDestLoc.branchName}).`,
          newValues: {
            transferNumber,
            transferType: transferKind,
            sourceLocation: activeSourceLoc.name,
            sourceBranch: activeSourceLoc.branchName,
            destinationLocation: activeDestLoc.name,
            destinationBranch: activeDestLoc.branchName,
            driverName: isInterBranch ? driverName : null,
            vehiclePlate: isInterBranch ? vehiclePlate : null,
            quantity: transferQty,
          },
        })
      );
    }

    setShowTransferModal(false);
    setTransferError(null);
    setTransferNotes('');
  };

  // Execute Expiry Write-Off
  const handleExecuteWriteOff = (e: React.FormEvent) => {
    e.preventDefault();
    const balance = stockBalances.find((b) => b.id === writeOffBalanceId);
    if (!balance || balance.quantity < writeOffQty) return;

    const targetBatch = batches.find((b) => b.id === balance.batchId);
    const targetProduct = products.find((p) => p.id === balance.productId);
    const loc = locations.find((l) => l.id === balance.locationId);

    setStockBalances((prev) =>
      prev.map((b) => (b.id === writeOffBalanceId ? { ...b, quantity: b.quantity - writeOffQty } : b))
    );

    if (setStockMovements && targetProduct && targetBatch) {
      const movement: StockMovement = {
        id: `sm-${Date.now()}`,
        tenantId: currentTenantId,
        movementType: 'STOCK_WRITE_OFF',
        referenceNumber: writeOffCertRef || 'EFDA-WRITE-OFF',
        sourceLocationId: balance.locationId,
        productId: targetProduct.id,
        batchId: targetBatch.id,
        quantity: writeOffQty,
        unitCost: Number(targetBatch.costPrice || 0),
        unitPrice: Number(targetBatch.sellingPrice || 0),
        notes: `Regulatory quarantine write-off. Reason: ${writeOffReason}. Cert Ref: ${writeOffCertRef}`,
        performedByUserId: currentUser?.id || 'u-2',
        createdAt: now.toISOString(),
      };
      setStockMovements((prev) => [movement, ...prev]);
    }

    if (onAddAuditLog) {
      onAddAuditLog(
        createAuditLog({
          tenantId: currentTenantId,
          userName: currentUser?.fullName || 'Inventory Manager',
          userRole: currentRole.replace('_', ' '),
          action: 'QUARANTINE_WRITE_OFF',
          entity: 'StockBalance',
          entityId: balance.id,
          entityName: `${targetProduct?.brandName || 'Medicine'} [Batch: ${targetBatch?.batchNumber || 'N/A'}] - ${writeOffQty} Units`,
          batchNumber: targetBatch?.batchNumber,
          category: 'COMPLIANCE',
          severity: 'CRITICAL',
          locationId: loc?.id,
          locationName: loc?.name,
          efdaComplianceCode: 'EFDA-DIR-981/2023-SEC4',
          reason: `Segregated ${writeOffQty} expired units into secure quarantine bin pending official EFDA disposal manifest.`,
          oldValues: { shelfQuantity: balance.quantity },
          newValues: {
            shelfQuantity: balance.quantity - writeOffQty,
            writtenOff: writeOffQty,
            quarantineStatus: 'QUARANTINED',
          },
        })
      );
    }

    setShowWriteOffModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {language === 'am' ? 'ስቶክ እና መጋዘን' : 'Store & Stock Register'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track store warehouses, dispensary shelves, batch expiry dates, and branch transfers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRegisterStoreStock && setProducts && setBatches && setGenerics && (
            <>
              <button
                type="button"
                onClick={() => {
                  setIntakePrefill(null);
                  setIntakeInitialTab('MANUAL');
                  setShowIntakeModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Add to Store</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIntakePrefill(null);
                  setIntakeInitialTab('OCR');
                  setShowIntakeModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs transition-colors cursor-pointer"
              >
                <ScanLine className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Scan Receipt (OCR)</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setSourceLocationId(defaultStoreLoc?.id || '');
              setDestLocationId(defaultDispLoc?.id || '');
              if (availableSourceBatches.length > 0) {
                setTransferBatchId(availableSourceBatches[0].batch!.id);
              }
              setTransferError(null);
              setShowTransferModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs transition-colors cursor-pointer"
          >
            <ArrowRightLeft className="w-4 h-4 shrink-0" />
            <span>{language === 'am' ? 'ስቶክ ዝውውር' : 'New Transfer'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Store Warehouses</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stockBalances
              .filter((b) => tenantLocations.find((l) => l.id === b.locationId)?.type === 'STORE')
              .reduce((acc, b) => acc + b.quantity, 0)
              .toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-400">Units in bulk storage</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Dispensaries</p>
          <p className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {stockBalances
              .filter((b) => tenantLocations.find((l) => l.id === b.locationId)?.type === 'DISPENSARY')
              .reduce((acc, b) => acc + b.quantity, 0)
              .toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-400">Units ready for POS</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Transfer Orders</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {tenantTransfers.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {tenantTransfers.filter((t) => t.transferType === 'INTER_BRANCH').length} inter-branch
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Active Branches</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {Array.from(new Set(tenantLocations.map((l) => l.branchName || 'Main'))).length}
          </p>
          <p className="mt-1 text-xs text-slate-400">{tenantLocations.length} store &amp; dispensary hubs</p>
        </div>
      </div>

      {intakeNotice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 p-3.5 rounded-xl text-xs flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{intakeNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setIntakeNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-1.5 rounded-xl border border-slate-200 text-xs shadow-2xs max-w-full">
        <div className="flex flex-wrap items-center gap-1">
          <button
            onClick={() => setActiveTab('BALANCES')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg font-bold transition-all cursor-pointer ${
              activeTab === 'BALANCES' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Warehouse className="w-3.5 h-3.5" />
            <span>Store & Batch Register ({filteredBalances.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('TRANSFERS')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold transition-all cursor-pointer ${
              activeTab === 'TRANSFERS' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Transfer Vouchers ({tenantTransfers.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('MOVEMENTS')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold transition-all cursor-pointer ${
              activeTab === 'MOVEMENTS' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Stock Movements Ledger ({tenantMovements.length})</span>
          </button>
        </div>

        {activeTab === 'BALANCES' && (
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('GROUPED')}
              className={`px-2.5 py-1 rounded-md font-bold text-[11px] cursor-pointer ${
                viewMode === 'GROUPED' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600'
              }`}
            >
              Generic &rarr; Brand &rarr; Batch
            </button>
            <button
              type="button"
              onClick={() => setViewMode('FLAT')}
              className={`px-2.5 py-1 rounded-md font-bold text-[11px] cursor-pointer ${
                viewMode === 'FLAT' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600'
              }`}
            >
              Flat Batch Table
            </button>
          </div>
        )}
      </div>

      {/* BALANCES TAB */}
      {activeTab === 'BALANCES' && (
        <div className="space-y-4">
          {/* Dispensary Shortage Alert & Transfer Requisitions Prompt */}
          {dispensaryShortages.length > 0 && (
            <div className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-amber-500 text-slate-950 rounded-lg font-bold">
                    <AlertTriangle className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="font-bold text-amber-950 text-xs">
                      Dispensary Counter Shortage Alert ({dispensaryShortages.length} Product{dispensaryShortages.length === 1 ? '' : 's'} Below Threshold)
                    </h4>
                    <p className="text-[11px] text-amber-800">
                      Dispensary stock is critically below reorder level. Requisition stock transfers from Central Store to prevent counter stock-outs.
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                  Internal Transfer Engine Active
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                {dispensaryShortages.map((item) => {
                  const needed = Math.max(50, (item.product.reorderLevel || 50) - item.balance.quantity);
                  const storeHasStock = item.storeStock > 0;
                  const firstStoreBatch = item.storeBalances[0]?.batchId || item.balance.batchId;

                  return (
                    <div
                      key={item.balance.id}
                      className="bg-white p-3 rounded-xl border border-amber-200/80 shadow-2xs flex flex-col justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">{item.product.brandName}</span>
                          <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-1.5 py-0.5 rounded">
                            Shortage
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Shelf: <strong className="text-rose-700">{item.balance.quantity}</strong> / {item.product.reorderLevel} {item.product.baseUnit}s
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          Store Warehouse: <strong className={storeHasStock ? 'text-emerald-700' : 'text-slate-500'}>
                            {item.storeStock} {item.product.baseUnit}s
                          </strong>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setDestLocationId(item.balance.locationId);
                          setSourceLocationId(defaultStoreLoc?.id || '');
                          setTransferBatchId(firstStoreBatch);
                          setTransferQty(needed);
                          setTransferNotes(`Replenishing shortage: ${item.product.brandName} in ${item.location.name} (${item.balance.quantity} < ${item.product.reorderLevel})`);
                          setShowTransferModal(true);
                        }}
                        disabled={!storeHasStock}
                        className="w-full py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>{storeHasStock ? `Transfer ${needed} from Store` : 'Zero Store Stock'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Filters Bar */}
          <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="relative w-full sm:flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by Generic name (INN), Brand name, or Batch #..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Inventory Kind (Store vs Dispensary) Filter */}
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg max-w-full">
              <button
                onClick={() => setInventoryKindFilter('ALL')}
                className={`px-2.5 py-1 rounded-md font-semibold ${inventoryKindFilter === 'ALL' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'}`}
              >
                All Kinds
              </button>
              <button
                onClick={() => setInventoryKindFilter('STORE')}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 ${inventoryKindFilter === 'STORE' ? 'bg-amber-100 text-amber-900 shadow-xs' : 'text-slate-600'}`}
              >
                <Warehouse className="w-3 h-3 text-amber-700" />
                Store (Stock)
              </button>
              <button
                onClick={() => setInventoryKindFilter('DISPENSARY')}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 ${inventoryKindFilter === 'DISPENSARY' ? 'bg-emerald-100 text-emerald-900 shadow-xs' : 'text-slate-600'}`}
              >
                <Store className="w-3 h-3 text-emerald-700" />
                Dispensary (Dispense)
              </button>
            </div>

            {/* Branch Hub Filter */}
            <select
              aria-label="Filter by location"
              value={selectedLocFilter}
              onChange={(e) => setSelectedLocFilter(e.target.value)}
              className="w-full sm:w-auto max-w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold"
            >
              <option value="ALL">All Branches & Hubs ({tenantLocations.length})</option>
              {tenantLocations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.branchName || 'Main'} — {loc.name} [{loc.type}]
                </option>
              ))}
            </select>

            {/* Quick alert toggles */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setOnlyExpiring(!onlyExpiring)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 ${
                  onlyExpiring ? 'bg-amber-100 border-amber-300 text-amber-900' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                Near Expiry (&le; 90d)
              </button>

              <button
                onClick={() => setOnlyLowStock(!onlyLowStock)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 ${
                  onlyLowStock ? 'bg-rose-100 border-rose-300 text-rose-900' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                Below Reorder Level
              </button>
            </div>
          </div>

          {/* Balances: Paginated Expandable Table (Generic -> Brand -> Batch) OR Flat Table */}
          {viewMode === 'GROUPED' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              {/* Table Top Meta & Pagination Size Bar */}
              <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-800">
                    Generic Medicines Register ({groupedInventory.length.toLocaleString()} Generics • {sortedBalances.length.toLocaleString()} Batch Entries)
                  </span>
                  {activeTotalCount > 0 && (
                    <span className="text-[11px] text-slate-500">
                      Showing {pageStartIdx + 1}–{pageEndIdx} of {activeTotalCount.toLocaleString()}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {paginatedGroupedInventory.length > 0 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleExpandPageGenerics}
                        className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[11px] cursor-pointer"
                      >
                        Expand Page
                      </button>
                      <button
                        type="button"
                        onClick={handleCollapseAllGenerics}
                        className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[11px] cursor-pointer"
                      >
                        Collapse All
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500">Rows:</span>
                    <select
                      aria-label="Rows per page"
                      value={pageSize}
                      onChange={(e) => setPageSize(Number(e.target.value))}
                      className="px-2 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-slate-700"
                    >
                      <option value={15}>15</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] font-semibold">
                    <tr>
                      <th className="px-3 py-3 w-10 text-center">#</th>
                      <th className="px-4 py-3">Generic Medicine (INN)</th>
                      <th className="px-4 py-3">Registered Brands</th>
                      <th className="px-4 py-3 text-center">Batches & Expiry</th>
                      <th className="px-4 py-3">Store vs Dispensary</th>
                      <th className="px-4 py-3 text-right">Total Quantity</th>
                      <th className="px-4 py-3 text-center">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {paginatedGroupedInventory.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                          No medicines or batches matching your current branch or search filters.
                        </td>
                      </tr>
                    ) : (
                      paginatedGroupedInventory.map((genGroup, rowIdx) => {
                        const isExpanded = !!expandedGenerics[genGroup.genericKey];
                        const allRows = genGroup.brands.flatMap((b) => b.rows);
                        const storeUnits = allRows
                          .filter((r) => r.location.type === 'STORE')
                          .reduce((sum, r) => sum + r.balance.quantity, 0);
                        const dispUnits = allRows
                          .filter((r) => r.location.type === 'DISPENSARY')
                          .reduce((sum, r) => sum + r.balance.quantity, 0);

                        const expiredCount = allRows.filter(
                          (r) => new Date(r.batch.expiryDate).getTime() < now.getTime()
                        ).length;
                        const nearExpiryCount = allRows.filter((r) => {
                          const diff =
                            (new Date(r.batch.expiryDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
                          return diff >= 0 && diff <= 30;
                        }).length;

                        const earliestValidBatch = allRows
                          .filter((r) => new Date(r.batch.expiryDate).getTime() >= now.getTime())
                          .sort(
                            (a, b) =>
                              new Date(a.batch.expiryDate).getTime() - new Date(b.batch.expiryDate).getTime()
                          )[0];

                        return (
                          <React.Fragment key={genGroup.genericKey}>
                            {/* Primary Generic Medicine Row */}
                            <tr
                              onClick={() => toggleGenericRow(genGroup.genericKey)}
                              className={`cursor-pointer transition-colors ${
                                isExpanded
                                  ? 'bg-emerald-50/70 hover:bg-emerald-50'
                                  : expiredCount > 0
                                  ? 'bg-rose-50/35 hover:bg-rose-50/60'
                                  : 'hover:bg-slate-50/90'
                              }`}
                            >
                              <td className="px-3 py-3 text-center text-slate-400 font-mono text-[11px]">
                                <div className="flex items-center justify-center gap-1">
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4 text-emerald-700 shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                                  )}
                                  <span>{pageStartIdx + rowIdx + 1}</span>
                                </div>
                              </td>

                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                    <Pill className="w-3.5 h-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 text-xs sm:text-sm">
                                      {genGroup.genericName}
                                    </div>
                                    {genGroup.therapeuticClass && (
                                      <span className="text-[10px] text-slate-500 font-medium block">
                                        {genGroup.therapeuticClass}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-[10px] border border-slate-200">
                                    {genGroup.brands.length} Brand{genGroup.brands.length === 1 ? '' : 's'}
                                  </span>
                                  {genGroup.brands.slice(0, 3).map((b) => (
                                    <span
                                      key={b.product.id}
                                      className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 text-[10px] font-medium truncate max-w-[140px]"
                                    >
                                      {b.product.brandName}
                                    </span>
                                  ))}
                                  {genGroup.brands.length > 3 && (
                                    <span className="text-[10px] text-slate-500 font-semibold">
                                      +{genGroup.brands.length - 3} more
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="px-4 py-3 text-center">
                                <div className="inline-flex flex-col items-center gap-1">
                                  <span className="font-mono font-bold text-slate-800 text-[11px]">
                                    {allRows.length} Batch{allRows.length === 1 ? '' : 'es'}
                                  </span>
                                  {expiredCount > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-extrabold text-[9px]">
                                      {expiredCount} EXPIRED
                                    </span>
                                  )}
                                  {expiredCount === 0 && nearExpiryCount > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 font-bold text-[9px]">
                                      {nearExpiryCount} &le; 30d FEFO
                                    </span>
                                  )}
                                  {expiredCount === 0 && nearExpiryCount === 0 && earliestValidBatch && (
                                    <span className="text-[10px] text-slate-500 font-mono inline-flex items-center gap-1">
                                      <span>Next Exp:</span>
                                      <DualDate value={earliestValidBatch.batch.expiryDate} lang={language} format="month-year" />
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-semibold">
                                    <Warehouse className="w-3 h-3 text-amber-700" />
                                    Store: {storeUnits.toLocaleString()}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold">
                                    <Store className="w-3 h-3 text-emerald-700" />
                                    Disp: {dispUnits.toLocaleString()}
                                  </span>
                                </div>
                              </td>

                              <td className="px-4 py-3 text-right">
                                <span className="font-extrabold text-sm text-slate-900">
                                  {genGroup.totalQty.toLocaleString()}
                                </span>
                                <span className="text-[10px] text-slate-500 block">
                                  {genGroup.brands[0]?.product.baseUnit || 'Unit'}s
                                </span>
                              </td>

                              <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => toggleGenericRow(genGroup.genericKey)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-[11px] border transition-colors cursor-pointer ${
                                    isExpanded
                                      ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                  }`}
                                >
                                  <span>{isExpanded ? 'Hide Brands' : 'View Batches'}</span>
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </td>
                            </tr>

                            {/* Dropdown Detail Sub-Table: Brands & Individual Batches */}
                            {isExpanded && (
                              <tr className="bg-slate-50/90">
                                <td colSpan={7} className="p-3 sm:p-4 border-t border-emerald-200">
                                  <div className="space-y-3">
                                    {genGroup.brands.map((brandGroup) => (
                                      <div
                                        key={brandGroup.product.id}
                                        className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden"
                                      >
                                        <div className="px-3.5 py-2.5 bg-slate-100/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-extrabold text-slate-900 text-xs sm:text-sm">
                                              {brandGroup.product.brandName}
                                            </span>
                                            {(brandGroup.product.dosageForm || brandGroup.product.strength) && (
                                              <span className="text-[11px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                                                {[brandGroup.product.dosageForm, brandGroup.product.strength]
                                                  .filter(Boolean)
                                                  .join(' • ')}
                                              </span>
                                            )}
                                            <span className="text-[11px] font-semibold text-emerald-700">
                                              {brandGroup.rows.length} Batch{brandGroup.rows.length === 1 ? '' : 'es'} •{' '}
                                              {brandGroup.totalQty.toLocaleString()} {brandGroup.product.baseUnit}s
                                            </span>
                                          </div>

                                          {canRegisterStoreStock && setProducts && setBatches && setGenerics && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setIntakePrefill({
                                                  genericName: genGroup.genericName,
                                                  brandName: brandGroup.product.brandName,
                                                  strength: brandGroup.product.strength,
                                                  dosageForm: brandGroup.product.dosageForm,
                                                  baseUnit: brandGroup.product.baseUnit,
                                                  sellingPrice: brandGroup.product.standardSellingPrice,
                                                  categoryId: brandGroup.product.categoryId,
                                                });
                                                setIntakeInitialTab('MANUAL');
                                                setShowIntakeModal(true);
                                              }}
                                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                                            >
                                              <Plus className="w-3 h-3" />
                                              <span>Add New Batch</span>
                                            </button>
                                          )}
                                        </div>

                                        <div className="overflow-x-auto">
                                          <table className="w-full text-left text-xs">
                                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-semibold">
                                              <tr>
                                                <th className="px-3 py-2">Batch #</th>
                                                <th className="px-3 py-2">Mfg / Expiry Date</th>
                                                <th className="px-3 py-2">Branch & Warehouse / Dispensary</th>
                                                <th className="px-3 py-2 text-right">Balance</th>
                                                <th className="px-3 py-2 text-right">Pack Breakdown</th>
                                                <th className="px-3 py-2 text-right">Cost / Sell Price</th>
                                                <th className="px-3 py-2 text-center">Actions</th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                              {brandGroup.rows.map(({ balance: bal, batch, location: loc }) => {
                                                const expDate = new Date(batch.expiryDate);
                                                const diffDays = Math.floor((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                                                const isExpired = diffDays < 0;
                                                const isNear30 = !isExpired && diffDays <= 30;
                                                const isLow = bal.quantity < brandGroup.product.reorderLevel;

                                                return (
                                                  <tr
                                                    key={bal.id}
                                                    className={
                                                      isExpired
                                                        ? 'bg-rose-50/80'
                                                        : isNear30
                                                        ? 'bg-amber-50/60'
                                                        : 'hover:bg-slate-50/70'
                                                    }
                                                  >
                                                    <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                                                      {batch.batchNumber}
                                                    </td>
                                                    <td className="px-3 py-2.5">
                                                      {batch.manufactureDate && (
                                                        <div className="text-[10px] text-slate-400">
                                                          Mfg: <DualDate value={batch.manufactureDate} lang={language} />
                                                        </div>
                                                      )}
                                                      <div className="text-[11px] text-slate-700 font-medium">
                                                        Exp: <DualDate value={batch.expiryDate} lang={language} />
                                                      </div>
                                                      {isExpired && (
                                                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-rose-600 text-white">
                                                          EXPIRED
                                                        </span>
                                                      )}
                                                      {isNear30 && (
                                                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-200 text-amber-950">
                                                          &le; {diffDays}d FEFO
                                                        </span>
                                                      )}
                                                    </td>
                                                    <td className="px-3 py-2.5">
                                                      <span
                                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                                          loc.type === 'STORE'
                                                            ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                                            : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                                                        }`}
                                                      >
                                                        {loc.type === 'STORE' ? <Warehouse className="w-3 h-3" /> : <Store className="w-3 h-3" />}
                                                        {loc.branchName ? `${loc.branchName} · ` : ''}{loc.name}
                                                      </span>
                                                    </td>
                                                    <td className={`px-3 py-2.5 text-right font-bold ${isLow ? 'text-rose-700' : 'text-slate-900'}`}>
                                                      {bal.quantity.toLocaleString()} {brandGroup.product.baseUnit}s
                                                    </td>
                                                    <td className="px-3 py-2.5 text-right font-mono text-[11px] text-slate-600">
                                                      {formatBaseQuantityInUnits(brandGroup.product, bal.quantity)}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-right">
                                                      <div className="font-bold text-slate-900">
                                                        {Number(batch.sellingPrice).toFixed(2)} ETB
                                                      </div>
                                                      <div className="text-[10px] text-slate-500">
                                                        Cost: {sanitizePriceForRole(batch.costPrice, currentRole)}
                                                      </div>
                                                    </td>
                                                    <td className="px-3 py-2.5 text-center">
                                                      <div className="flex flex-wrap items-center justify-center gap-1">
                                                        {canRegisterStoreStock && setProducts && setBatches && setGenerics && (
                                                          <button
                                                            type="button"
                                                            onClick={() => {
                                                              setIntakePrefill({
                                                                genericName: genGroup.genericName,
                                                                brandName: brandGroup.product.brandName,
                                                                strength: brandGroup.product.strength,
                                                                dosageForm: brandGroup.product.dosageForm,
                                                                baseUnit: brandGroup.product.baseUnit,
                                                                batchNumber: batch.batchNumber,
                                                                expiryDate: batch.expiryDate,
                                                                manufactureDate: batch.manufactureDate,
                                                                costPrice: batch.costPrice,
                                                                sellingPrice: batch.sellingPrice,
                                                                categoryId: brandGroup.product.categoryId,
                                                              });
                                                              setIntakeInitialTab('MANUAL');
                                                              setShowIntakeModal(true);
                                                            }}
                                                            className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-md font-bold text-[10px] cursor-pointer"
                                                            title="Add stock quantity to this exact Generic + Brand + Batch"
                                                          >
                                                            + Add Qty
                                                          </button>
                                                        )}

                                                        {loc.type === 'DISPENSARY' && bal.quantity < (brandGroup.product.reorderLevel || 50) && (
                                                          <button
                                                            type="button"
                                                            onClick={() => {
                                                              const matchingStoreBal = stockBalances.find((sb) => {
                                                                const sLoc = tenantLocations.find((l) => l.id === sb.locationId);
                                                                return sLoc?.type === 'STORE' && sb.productId === brandGroup.product.id && sb.quantity > 0;
                                                              });
                                                              setDestLocationId(bal.locationId);
                                                              setSourceLocationId(matchingStoreBal?.locationId || defaultStoreLoc?.id || '');
                                                              setTransferBatchId(matchingStoreBal?.batchId || bal.batchId);
                                                              const needed = Math.max(50, (brandGroup.product.reorderLevel || 50) - bal.quantity);
                                                              setTransferQty(needed);
                                                              setTransferNotes(`Replenishing ${brandGroup.product.brandName}`);
                                                              setShowTransferModal(true);
                                                            }}
                                                            className="px-2 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-md font-bold text-[10px] cursor-pointer"
                                                          >
                                                            Replenish
                                                          </button>
                                                        )}

                                                        {canRegisterStoreStock && (
                                                          <button
                                                            type="button"
                                                            onClick={() => {
                                                              setWriteOffBalanceId(bal.id);
                                                              setWriteOffQty(bal.quantity);
                                                              setShowWriteOffModal(true);
                                                            }}
                                                            className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                                                            title="Write-Off / Disposal"
                                                          >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                          </button>
                                                        )}
                                                      </div>
                                                    </td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              {totalPages > 1 && (
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 font-medium">
                    Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> ({activeTotalCount.toLocaleString()} Generic Medicines)
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage(1)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      First
                    </button>
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage(totalPages)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      Last
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Paginated Flat Balances Table */
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800">
                  Flat Batch Ledger ({sortedBalances.length.toLocaleString()} Batch Entries)
                  {activeTotalCount > 0 && (
                    <span className="font-normal text-slate-500 ml-2">
                      Showing {pageStartIdx + 1}–{pageEndIdx}
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500">Rows:</span>
                  <select
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="px-2 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-slate-700"
                  >
                    <option value={15}>15</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
                    <tr>
                      <th className="px-4 py-3">Batch & Expiry Date</th>
                      <th className="px-4 py-3">Medicine (Generic & Brand)</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3 text-right">Physical Balance</th>
                      <th className="px-4 py-3 text-right">Packaging Ratio</th>
                      <th className="px-4 py-3 text-right">Unit Sell Price</th>
                      <th className="px-4 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedFlatBalances.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          No stock balances matching current filters.
                        </td>
                      </tr>
                    ) : (
                      paginatedFlatBalances.map((bal) => {
                        const prod = products.find((p) => p.id === bal.productId);
                        const batch = batches.find((b) => b.id === bal.batchId);
                        const loc = locations.find((l) => l.id === bal.locationId);
                        if (!prod || !batch) return null;
                        const gen = generics.find((g) => g.id === prod.genericId);

                        const expDate = new Date(batch.expiryDate);
                        const diffDays = Math.floor((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                        const isExpired = diffDays < 0;
                        const isNear30 = !isExpired && diffDays <= 30;
                        const isLow = bal.quantity < prod.reorderLevel;

                        const rowBgClass = isExpired
                          ? 'bg-rose-50/90 hover:bg-rose-100/90 border-l-4 border-l-rose-600'
                          : isNear30
                          ? 'bg-amber-50/80 hover:bg-amber-100/80 border-l-4 border-l-amber-500'
                          : 'hover:bg-slate-50/80 border-l-4 border-l-transparent';

                        return (
                          <tr key={bal.id} className={`${rowBgClass} transition-colors`}>
                            <td className="px-4 py-3">
                              <div className="font-mono font-bold text-slate-900 text-xs">{batch.batchNumber}</div>
                              <div className="text-[11px] text-slate-600 mt-0.5">
                                <DualDate value={batch.expiryDate} lang={language} />
                              </div>
                              {isExpired && (
                                <span className="inline-block mt-1 px-2 py-0.5 rounded font-extrabold text-[10px] bg-rose-600 text-white shadow-2xs">
                                  EXPIRED — DO NOT DISPENSE
                                </span>
                              )}
                              {isNear30 && (
                                <span className="inline-block mt-1 px-2 py-0.5 rounded font-bold text-[10px] bg-amber-200 text-amber-950 border border-amber-300">
                                  CRITICAL FEFO (&le; {diffDays} DAYS)
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-3">
                              {gen && (
                                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                                  {gen.name}
                                </div>
                              )}
                              <div className="font-bold text-slate-900">{prod.brandName}</div>
                              <div className="text-[11px] text-slate-500">
                                {prod.strength || prod.packSize || prod.dosageForm}
                              </div>
                            </td>

                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                  loc?.type === 'STORE'
                                    ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                    : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                                }`}
                              >
                                {loc?.type === 'STORE' ? <Warehouse className="w-3 h-3" /> : <Store className="w-3 h-3" />}
                                {loc?.name || 'Location'}
                              </span>
                            </td>

                            <td className="px-4 py-3 text-right">
                              <div className={`font-bold text-sm ${isLow ? 'text-rose-700' : 'text-slate-900'}`}>
                                {bal.quantity.toLocaleString()} {prod.baseUnit}s
                              </div>
                              {isLow && (
                                <span className="text-[10px] font-bold text-rose-600 block">
                                  Reorder Alert ({prod.reorderLevel})
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-3 text-right text-[11px] text-slate-600 font-mono">
                              {formatBaseQuantityInUnits(prod, bal.quantity)}
                            </td>

                            <td className="px-4 py-3 text-right font-bold text-slate-900">
                              {Number(batch.sellingPrice).toFixed(2)} ETB
                            </td>

                            <td className="px-4 py-3 text-center">
                              <div className="flex items-center justify-center gap-1.5 relative">
                                {loc?.type === 'DISPENSARY' && bal.quantity < (prod.reorderLevel || 50) && (
                                  <button
                                    onClick={() => {
                                      const matchingStoreBal = stockBalances.find((sb) => {
                                        const sLoc = tenantLocations.find((l) => l.id === sb.locationId);
                                        return sLoc?.type === 'STORE' && sb.productId === prod.id && sb.quantity > 0;
                                      });
                                      setDestLocationId(bal.locationId);
                                      setSourceLocationId(matchingStoreBal?.locationId || defaultStoreLoc?.id || '');
                                      setTransferBatchId(matchingStoreBal?.batchId || bal.batchId);
                                      const needed = Math.max(50, (prod.reorderLevel || 50) - bal.quantity);
                                      setTransferQty(needed);
                                      setTransferNotes(`Replenishing ${prod.brandName} due to dispensary stock shortage (${bal.quantity} < ${prod.reorderLevel || 50})`);
                                      setShowTransferModal(true);
                                    }}
                                    className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg font-bold text-[11px] shadow-2xs flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Prompt Store to Dispensary stock transfer to fix shortage"
                                  >
                                    <ArrowRightLeft className="w-3 h-3 text-slate-950" />
                                    <span>Replenish</span>
                                  </button>
                                )}

                                {canRegisterStoreStock && (
                                  <div className="relative">
                                    <button
                                      onClick={() => setOverflowMenuBalanceId(overflowMenuBalanceId === bal.id ? null : bal.id)}
                                      className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 border border-transparent hover:border-slate-200 cursor-pointer transition-colors"
                                      title="More batch options"
                                    >
                                      <MoreVertical className="w-4 h-4" />
                                    </button>

                                    {overflowMenuBalanceId === bal.id && (
                                      <div className="absolute right-0 top-7 z-30 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 text-left text-xs animate-in fade-in zoom-in-95">
                                        <button
                                          onClick={() => {
                                            setWriteOffBalanceId(bal.id);
                                            setWriteOffQty(bal.quantity);
                                            setOverflowMenuBalanceId(null);
                                            setShowWriteOffModal(true);
                                          }}
                                          className="w-full px-3 py-2 text-rose-700 hover:bg-rose-50 font-semibold flex items-center gap-2 cursor-pointer transition-colors text-xs"
                                        >
                                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                          <span>Write-Off / Regulatory Disposal</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 font-medium">
                    Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> ({activeTotalCount.toLocaleString()} Batches)
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage(1)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      First
                    </button>
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage(totalPages)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      Last
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TRANSFERS HISTORY TAB */}
      {activeTab === 'TRANSFERS' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
              <tr>
                <th className="px-4 py-3">Transfer Voucher</th>
                <th className="px-4 py-3">Transfer Type</th>
                <th className="px-4 py-3">Origin &rarr; Destination Hub</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Transferred Lines</th>
                <th className="px-4 py-3">Logistics & Authorization</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenantTransfers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No transfer orders posted yet. Click "+ New Stock Transfer" to initiate.
                  </td>
                </tr>
              ) : (
                tenantTransfers.map((trf) => {
                  const sLoc = tenantLocations.find((l) => l.id === trf.sourceLocationId);
                  const dLoc = tenantLocations.find((l) => l.id === trf.destinationLocationId);
                  const isInter = trf.transferType === 'INTER_BRANCH' || (sLoc && dLoc && sLoc.branchName !== dLoc.branchName);

                  return (
                    <tr key={trf.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {trf.transferNumber}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            isInter
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {isInter ? <Truck className="w-3 h-3 text-blue-600" /> : <Store className="w-3 h-3 text-emerald-600" />}
                          {isInter ? 'Inter-Branch Transfer' : 'Internal Shelf Transfer'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-medium text-slate-800">
                          <div>
                            <span className="font-bold text-slate-900">{sLoc?.branchName || 'Origin'}</span>
                            <span className="text-[10px] text-amber-800 block">
                              {sLoc?.name || 'Central Store'} [{sLoc?.type || 'STORE'}]
                            </span>
                          </div>
                          <span className="text-slate-400 font-bold">&rarr;</span>
                          <div>
                            <span className="font-bold text-slate-900">{dLoc?.branchName || 'Destination'}</span>
                            <span className="text-[10px] text-emerald-800 block">
                              {dLoc?.name || 'Retail Dispensary'} [{dLoc?.type || 'DISPENSARY'}]
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDualDate(trf.createdAt, language)}</td>
                      <td className="px-4 py-3">
                        {trf.items.map((it, idx) => {
                          const prod = products.find((p) => p.id === it.productId);
                          const batch = batches.find((b) => b.id === it.batchId);
                          return (
                            <div key={idx} className="text-[11px]">
                              <strong>{prod?.brandName}</strong>: {it.quantity} {prod?.baseUnit}s{' '}
                              <span className="font-mono text-slate-400">({batch?.batchNumber})</span>
                            </div>
                          );
                        })}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="font-semibold text-slate-800">Req: {trf.requestedBy}</div>
                        {trf.driverName && (
                          <div className="text-[10px] text-blue-700 flex items-center gap-1">
                            <Truck className="w-2.5 h-2.5" /> Driver: {trf.driverName} ({trf.vehiclePlate || 'Van'})
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400">Appr: {trf.approvedBy || 'Dr. Lead Pharmacist'}</div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {trf.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* STOCK MOVEMENTS LEDGER TAB */}
      {activeTab === 'MOVEMENTS' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Stock Movements & Traceability Ledger</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Every physical stock transaction (Inbound GRN intake, Store-to-Dispensary replenishment, POS sales, and Write-offs) is cryptographically traceable.
              </p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
              {tenantMovements.length} Total Events
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Movement Type</th>
                <th className="px-4 py-3">Reference #</th>
                <th className="px-4 py-3">Product & Batch</th>
                <th className="px-4 py-3">Origin / Destination</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3">Notes & Compliance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenantMovements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No stock movements recorded yet.
                  </td>
                </tr>
              ) : (
                tenantMovements.map((sm) => {
                  const prod = products.find((p) => p.id === sm.productId);
                  const batch = batches.find((b) => b.id === sm.batchId);
                  const srcLoc = locations.find((l) => l.id === sm.sourceLocationId);
                  const destLoc = locations.find((l) => l.id === sm.destinationLocationId);

                  const isIntake = sm.movementType === 'GRN_INTAKE';
                  const isTransfer = sm.movementType.includes('TRANSFER');
                  const isDispense = sm.movementType === 'POS_DISPENSE';

                  return (
                    <tr key={sm.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatDualDate(sm.createdAt, language)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isIntake
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : isTransfer
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : isDispense
                            ? 'bg-purple-50 text-purple-800 border-purple-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                        }`}>
                          {isIntake ? <Warehouse className="w-3 h-3 text-blue-600" /> : isTransfer ? <ArrowRightLeft className="w-3 h-3 text-emerald-600" /> : isDispense ? <ShoppingCart className="w-3 h-3 text-purple-600" /> : <Trash2 className="w-3 h-3 text-rose-600" />}
                          {sm.movementType.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {sm.referenceNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{prod?.brandName || 'Product'}</div>
                        <div className="text-[10px] font-mono text-slate-500">Batch: {batch?.batchNumber || sm.batchId}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {srcLoc && destLoc ? (
                          <div className="flex items-center gap-1 text-[11px]">
                            <span className="font-medium text-amber-800">{srcLoc.name}</span>
                            <span className="text-slate-400">&rarr;</span>
                            <span className="font-medium text-emerald-800">{destLoc.name}</span>
                          </div>
                        ) : srcLoc ? (
                          <span className="text-[11px] text-amber-800">From: {srcLoc.name}</span>
                        ) : destLoc ? (
                          <span className="text-[11px] text-emerald-800">To: {destLoc.name}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {sm.quantity.toLocaleString()} {prod?.baseUnit || 'units'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-[11px]">
                        {sm.notes || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Modal: Dynamic Internal & Inter-Branch Transfer */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2.5 sm:p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-emerald-800 to-teal-800 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-2 shrink-0">
              <h3 className="font-bold text-sm flex items-center gap-2 min-w-0">
                <ArrowRightLeft className="w-5 h-5 text-emerald-300 shrink-0" />
                <span className="truncate">
                  {isInterBranch
                    ? 'Inter-Branch Stock Transfer (ቅርንጫፍ ወደ ቅርንጫፍ)'
                    : 'Internal Stock Transfer: Store &rarr; Dispensary'}
                </span>
              </h3>
              <button onClick={() => setShowTransferModal(false)} className="text-emerald-200 hover:text-white p-1 shrink-0 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleExecuteTransfer} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              {transferError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 p-3 rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{transferError}</span>
                </div>
              )}

              {/* Source & Destination Location Selectors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">
                    Source Hub (From Location) *
                  </label>
                  <select
                    value={sourceLocationId}
                    onChange={(e) => setSourceLocationId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                  >
                    {(currentRole === 'ADMIN' || !!currentUser?.isPlatformAdmin
                      ? allTenantLocations
                      : allTenantLocations.filter((loc) => loc.type === 'STORE' || visibleLocIdSet.has(loc.id))
                    ).map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.branchName || 'Main'} — {loc.name} [{loc.type === 'STORE' ? 'Stock Store' : 'Dispensary'}]
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">
                    Destination Hub (To Location) *
                  </label>
                  <select
                    value={destLocationId}
                    onChange={(e) => setDestLocationId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                  >
                    {tenantLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.branchName || 'Main'} — {loc.name} [{loc.type === 'STORE' ? 'Stock Store' : 'Dispensary'}]
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Transfer Classification Notification */}
              {isInterBranch ? (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2.5 text-blue-900">
                  <Truck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-xs">
                      Inter-Branch Transit: {activeSourceLoc?.branchName} &rarr; {activeDestLoc?.branchName}
                    </div>
                    <p className="text-[11px] text-blue-700 mt-0.5">
                      Inter-branch transit requires transport log compliance under EFDA logistics regulations.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-2.5 text-emerald-900">
                  <Store className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-xs">
                      Internal Shelf Replenishment within {activeSourceLoc?.branchName}
                    </div>
                    <p className="text-[11px] text-emerald-700 mt-0.5">
                      Transferring inventory between Store (Stock) and Dispensary (Retail counter) in the same facility.
                    </p>
                  </div>
                </div>
              )}

              {/* Batch selection from chosen source location */}
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">
                  Select Stock Available in Source Location ({availableSourceBatches.length} Batches) *
                </label>
                {availableSourceBatches.length === 0 ? (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
                    No active stock batches found in <strong>{activeSourceLoc?.name}</strong>. Please choose another source hub.
                  </div>
                ) : (
                  <select
                    value={transferBatchId || availableSourceBatches[0]?.batch?.id}
                    onChange={(e) => setTransferBatchId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium text-xs"
                  >
                    {availableSourceBatches.map(({ balance, product, batch }) => (
                      <option key={batch!.id} value={batch!.id}>
                        {product!.brandName} — Batch: {batch!.batchNumber} (Available: {balance.quantity} {product!.baseUnit}s • Exp: {formatDualDate(batch!.expiryDate, language)})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Quantity to transfer */}
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">
                  Quantity to Transfer (in Base Units) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={transferQty}
                  onChange={(e) => setTransferQty(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-emerald-800 text-sm"
                />
              </div>

              {/* Inter-Branch Logistics Fields */}
              {isInterBranch && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Driver / Dispatcher Name</label>
                    <input
                      type="text"
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Vehicle Plate Number</label>
                    <input
                      type="text"
                      value={vehiclePlate}
                      onChange={(e) => setVehiclePlate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Transfer Dispatch Notes / Reason</label>
                <input
                  type="text"
                  placeholder="e.g. Replenishing high demand pediatric syrups"
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="w-full sm:w-auto px-3 py-2 text-slate-600 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={availableSourceBatches.length === 0}
                  className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold shadow-xs flex items-center justify-center gap-2"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Execute Transfer & Update Balances</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Expiry Write-Off */}
      {showWriteOffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2.5 sm:p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-rose-900 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-sm flex items-center gap-2 min-w-0">
                <Trash2 className="w-4 h-4 text-rose-300 shrink-0" />
                <span className="truncate">Write-Off Expired / Damaged Stock</span>
              </h3>
              <button onClick={() => setShowWriteOffModal(false)} className="text-rose-200 hover:text-white p-1 shrink-0">✕</button>
            </div>

            <form onSubmit={handleExecuteWriteOff} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Disposal Reason *</label>
                <select
                  value={writeOffReason}
                  onChange={(e) => setWriteOffReason(e.target.value as any)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="EXPIRED">Expired Medicine (EFDA Disposal Protocol)</option>
                  <option value="DAMAGED">Damaged / Broken Glass Container</option>
                  <option value="RECALLED_EFDA">EFDA Batch Recall / Quarantine</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Quantity to Remove</label>
                <input
                  type="number"
                  min="1"
                  value={writeOffQty}
                  onChange={(e) => setWriteOffQty(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-rose-800"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">EFDA Disposal Certificate Ref *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. EFDA-CERT-2026-DISP-01"
                  value={writeOffCertRef}
                  onChange={(e) => setWriteOffCertRef(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-xs"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowWriteOffModal(false)}
                  className="w-full sm:w-auto px-3 py-2 text-slate-600 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
                >
                  Confirm Disposal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Store Medicine/Batch Registration & OCR Receipt Scan Modal */}
      {setProducts && setBatches && setGenerics && (
        <StoreReceiptIntakeModal
          isOpen={showIntakeModal}
          initialTab={intakeInitialTab}
          prefillItem={intakePrefill}
          onClose={() => {
            setShowIntakeModal(false);
            setIntakePrefill(null);
          }}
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
          suppliers={suppliers}
          units={units}
          setUnits={setUnits}
          manufacturers={manufacturers}
          setStockMovements={setStockMovements}
          onAddAuditLog={onAddAuditLog}
          currentUser={currentUser}
          currentRole={currentRole}
          onCompleteNotice={(msg) => setIntakeNotice(msg)}
        />
      )}
    </div>
  );
};
