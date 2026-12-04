import React, { useState, useMemo, useRef, useEffect } from 'react';
import { buildAuthHeaders } from '../utils/authSession';
import {
  X,
  Upload,
  ScanLine,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Warehouse,
  RefreshCw,
  Layers,
  FileText,
  Pill,
  Package,
  CheckSquare,
  Square,
  Link2,
} from 'lucide-react';
import {
  AuditLog,
  Batch,
  Category,
  Generic,
  Location,
  Manufacturer,
  Product,
  ProductType,
  RoleCode,
  StockBalance,
  StockMovement,
  Supplier,
  Unit,
  User,
} from '../types/pharmacy';
import { EFDA_MASTER_TENANT_ID, efdaDefaultUnits } from '../data/efdaCatalog';
import {
  applyStoreMedicineBatchUpsert,
  StoreIntakeLineInput,
} from '../utils/storeInventoryEngine';
import {
  syncCreateCategory,
  syncCreateGeneric,
  syncCreateProduct,
} from '../utils/masterDataApi';
import { SearchableCreatableSelect, ComboboxOption } from './SearchableCreatableSelect';
import { UnitSelect } from './UnitSelect';

interface StoreReceiptIntakeModalProps {
  isOpen: boolean;
  initialTab?: 'MANUAL' | 'OCR';
  prefillItem?: {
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
    productType?: ProductType;
  } | null;
  onClose: () => void;
  tenantId: string;
  locations: Location[];
  categories: Category[];
  setCategories?: React.Dispatch<React.SetStateAction<Category[]>>;
  generics: Generic[];
  setGenerics: React.Dispatch<React.SetStateAction<Generic[]>>;
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  batches: Batch[];
  setBatches: React.Dispatch<React.SetStateAction<Batch[]>>;
  stockBalances: StockBalance[];
  setStockBalances: React.Dispatch<React.SetStateAction<StockBalance[]>>;
  suppliers?: Supplier[];
  units?: Unit[];
  setUnits?: React.Dispatch<React.SetStateAction<Unit[]>>;
  manufacturers?: Manufacturer[];
  setStockMovements?: React.Dispatch<React.SetStateAction<StockMovement[]>>;
  onAddAuditLog?: (entry: AuditLog) => void;
  currentUser?: User | null;
  currentRole: RoleCode;
  onCompleteNotice?: (msg: string) => void;
}

interface OcrReviewRow extends StoreIntakeLineInput {
  rowId: string;
  approved: boolean;
  confirmed: boolean;
  ocrOriginalBrand: string;
  ocrOriginalGeneric: string;
  rawExpiryText?: string;
  ocrBatchMissing?: boolean;
  ocrExpiryMissing?: boolean;
  matchConfidence?: 'EXACT' | 'FUZZY' | 'UNMATCHED';
  suggestedProductId?: string;
  suggestedBrandName?: string;
}

const normalize = (s?: string) => (s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const normalizeBatch = (s?: string) => (s || '').trim().replace(/\s+/g, '').toUpperCase();

const tokenize = (s?: string): string[] =>
  normalize(s)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

const CLIENT_MONTH_MAP: Record<string, number> = {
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

const lastDayOfMonthIso = (year: number, month: number): string => {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return '';
  const y = year < 100 ? 2000 + year : year;
  if (y < 1990 || y > 2150) return '';
  const lastDay = new Date(Date.UTC(y, month, 0)).getUTCDate();
  return `${String(y).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
};

const normalizeClientDate = (raw?: string): string => {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  let m = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${m[1]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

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

  m = trimmed.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (m) return lastDayOfMonthIso(Number(m[1]), Number(m[2]));

  m = trimmed.match(/^(\d{1,2})[-/.](\d{2,4})$/);
  if (m) return lastDayOfMonthIso(Number(m[2]), Number(m[1]));

  m = trimmed.match(/^([A-Za-z]{3,9})[\s\-/.]+(\d{2,4})$/);
  if (m) {
    const mo = CLIENT_MONTH_MAP[m[1].toLowerCase()];
    if (mo) return lastDayOfMonthIso(Number(m[2]), mo);
  }

  return '';
};

const inferClientMimeType = (file: File): string => {
  const direct = (file.type || '').toLowerCase().trim();
  if (direct === 'image/jpg') return 'image/jpeg';
  if (direct && direct !== 'application/octet-stream') return direct;
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.gif')) return 'image/gif';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  return 'image/jpeg';
};

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected receipt file.'));
    reader.readAsDataURL(file);
  });

const prepareOcrDocument = async (
  file: File
): Promise<{ dataUrl: string; mimeType: string; isPdf: boolean; previewUrl: string | null }> => {
  const mime = inferClientMimeType(file);
  const isPdf = mime === 'application/pdf';

  if (isPdf) {
    if (file.size > 20 * 1024 * 1024) {
      throw new Error('PDF file exceeds 20 MB limit. Please upload a smaller PDF or scan fewer pages at once.');
    }
    const dataUrl = await readFileAsDataUrl(file);
    return { dataUrl, mimeType: 'application/pdf', isPdf: true, previewUrl: null };
  }

  if (!mime.startsWith('image/')) {
    throw new Error(`Unsupported file "${file.name}". Please upload a PNG, JPG, WebP image or a PDF document.`);
  }

  const rawDataUrl = await readFileAsDataUrl(file);

  // Compress/scale large camera photos or unusual image formats onto a crisp max-2000px JPEG
  // so tables stay razor-sharp while preventing proxy 413 payload errors or timeouts.
  const needsCanvasOptimization =
    file.size > 450 * 1024 ||
    (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp');

  if (!needsCanvasOptimization) {
    return { dataUrl: rawDataUrl, mimeType: mime, isPdf: false, previewUrl: rawDataUrl };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode uploaded image for OCR compression.'));
      el.src = objectUrl;
    });

    const MAX_DIM = 2000;
    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const targetW = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const targetH = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { dataUrl: rawDataUrl, mimeType: mime, isPdf: false, previewUrl: rawDataUrl };
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.88);
    return {
      dataUrl: optimizedDataUrl,
      mimeType: 'image/jpeg',
      isPdf: false,
      previewUrl: optimizedDataUrl,
    };
  } catch {
    return { dataUrl: rawDataUrl, mimeType: mime, isPdf: false, previewUrl: rawDataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

export const StoreReceiptIntakeModal: React.FC<StoreReceiptIntakeModalProps> = ({
  isOpen,
  initialTab = 'MANUAL',
  prefillItem,
  onClose,
  tenantId,
  locations,
  categories,
  setCategories,
  generics,
  setGenerics,
  products,
  setProducts,
  batches,
  setBatches,
  stockBalances,
  setStockBalances,
  suppliers = [],
  units = [],
  setUnits,
  manufacturers = [],
  setStockMovements,
  onAddAuditLog,
  currentUser,
  currentRole,
  onCompleteNotice,
}) => {
  const tenantStores = useMemo(
    () => locations.filter((l) => l.tenantId === tenantId && l.type === 'STORE'),
    [locations, tenantId]
  );
  const fallbackLocs = useMemo(
    () => (tenantStores.length > 0 ? tenantStores : locations.filter((l) => l.tenantId === tenantId)),
    [tenantStores, locations, tenantId]
  );

  // Deduplicated visible catalog (preferring tenant-owned entries over EFDA_MASTER defaults)
  const visibleCategories = useMemo(() => {
    const map = new Map<string, Category>();
    // Load EFDA defaults & legacy shared first, then overwrite with tenant-owned by normalized name
    const sorted = [
      ...categories.filter((c) => c.tenantId === EFDA_MASTER_TENANT_ID || !c.tenantId),
      ...categories.filter((c) => c.tenantId === tenantId),
    ];
    sorted.forEach((c) => {
      const key = normalize(c.name);
      if (!key) return;
      if (!map.has(key) || c.tenantId === tenantId) {
        map.set(key, c);
      }
    });
    return Array.from(map.values());
  }, [categories, tenantId]);

  const visibleGenerics = useMemo(() => {
    const map = new Map<string, Generic>();
    const sorted = [
      ...generics.filter((g) => g.tenantId === EFDA_MASTER_TENANT_ID || !g.tenantId),
      ...generics.filter((g) => g.tenantId === tenantId),
    ];
    sorted.forEach((g) => {
      const key = normalize(g.name);
      if (!key) return;
      if (!map.has(key) || g.tenantId === tenantId) {
        map.set(key, g);
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [generics, tenantId]);

  const visibleProducts = useMemo(() => {
    const map = new Map<string, Product>();
    const sorted = [
      ...products.filter((p) => p.tenantId === EFDA_MASTER_TENANT_ID),
      ...products.filter((p) => p.tenantId === tenantId),
    ];
    sorted.forEach((p) => {
      const key = normalize(p.brandName);
      if (!key) return;
      if (!map.has(key) || p.tenantId === tenantId) {
        map.set(key, p);
      }
    });
    return Array.from(map.values());
  }, [products, tenantId]);

  const genericById = useMemo(() => new Map(generics.map((g) => [g.id, g])), [generics]);
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const effectiveUnits = useMemo(() => {
    const source = units.length > 0 ? units : efdaDefaultUnits;
    const map = new Map<string, Unit>();
    source.forEach((u) => {
      const k = normalize(u.name);
      if (!k) return;
      if (!map.has(k) || u.tenantId === tenantId) map.set(k, u);
    });
    return Array.from(map.values());
  }, [units, tenantId]);

  const visibleManufacturers = useMemo(() => {
    const map = new Map<string, Manufacturer>();
    [
      ...manufacturers.filter((m) => m.tenantId === EFDA_MASTER_TENANT_ID || !m.tenantId || m.tenantId === 't-abyssinia'),
      ...manufacturers.filter((m) => m.tenantId === tenantId),
    ].forEach((m) => {
      const k = normalize(m.name);
      if (!k) return;
      if (!map.has(k) || m.tenantId === tenantId) map.set(k, m);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [manufacturers, tenantId]);

  const categoriesMatch = (catIdA?: string, catIdB?: string): boolean => {
    if (!catIdA || !catIdB) return false;
    if (catIdA === catIdB) return true;
    const a = categoryById.get(catIdA);
    const b = categoryById.get(catIdB);
    return !!(a && b && normalize(a.name) === normalize(b.name));
  };

  const genericsMatch = (genIdA?: string, genIdB?: string): boolean => {
    if (!genIdA || !genIdB) return false;
    if (genIdA === genIdB) return true;
    const a = genericById.get(genIdA);
    const b = genericById.get(genIdB);
    return !!(a && b && normalize(a.name) === normalize(b.name));
  };

  const [mode, setMode] = useState<'MANUAL' | 'OCR'>(initialTab);
  const [targetStoreId, setTargetStoreId] = useState<string>(fallbackLocs[0]?.id || '');
  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [invoiceRef, setInvoiceRef] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Manual form state
  const [productType, setProductType] = useState<ProductType>('MEDICINE');
  const [categoryId, setCategoryId] = useState<string>('');
  const [selectedGenericId, setSelectedGenericId] = useState<string>('');
  const [genericName, setGenericName] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [brandName, setBrandName] = useState('');
  const [strength, setStrength] = useState('500mg');
  const [dosageForm, setDosageForm] = useState('Tablet');
  const [baseUnit, setBaseUnit] = useState('Tablet');
  const [batchNumber, setBatchNumber] = useState('');
  const [manufactureDate, setManufactureDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [quantity, setQuantity] = useState<number>(100);
  const [costPrice, setCostPrice] = useState<number>(4.5);
  const [sellingPrice, setSellingPrice] = useState<number>(7.0);
  const [formError, setFormError] = useState<string | null>(null);

  // Inline creation mini-forms inside Manual tab & OCR row registration modal
  const [inlineNewCategory, setInlineNewCategory] = useState<{
    name: string;
    isMedicine: boolean;
    trackBatch: boolean;
    trackExpiry: boolean;
  } | null>(null);

  const [inlineNewGeneric, setInlineNewGeneric] = useState<{
    name: string;
    categoryId: string;
    therapeuticClass: string;
  } | null>(null);

  const [inlineNewTradeName, setInlineNewTradeName] = useState<{
    targetOcrRowIndex: number | null;
    brandName: string;
    categoryId: string;
    genericId: string;
    manufacturerId: string;
    baseUnit: string;
    strength: string;
    dosageForm: string;
    sellingPrice: number;
  } | null>(null);

  // OCR state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState<string | null>(null);
  const [ocrFileName, setOcrFileName] = useState<string>('');
  const [ocrIsPdf, setOcrIsPdf] = useState(false);
  const [ocrDragActive, setOcrDragActive] = useState(false);
  const [ocrSummary, setOcrSummary] = useState<{
    supplierName: string;
    invoiceNumber: string;
    receiptDate: string;
    rowCount: number;
  } | null>(null);
  const [ocrRows, setOcrRows] = useState<OcrReviewRow[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialTab);
    setTargetStoreId((prev) => (fallbackLocs.some((l) => l.id === prev) ? prev : fallbackLocs[0]?.id || ''));
    setFormError(null);
    setOcrError(null);
    setInlineNewCategory(null);
    setInlineNewGeneric(null);
    setInlineNewTradeName(null);

    const defaultMedCat = visibleCategories.find((c) => c.isMedicine) || visibleCategories[0];
    const defaultGenCat = visibleCategories.find((c) => !c.isMedicine) || visibleCategories[0];

    if (prefillItem) {
      const pType = prefillItem.productType || 'MEDICINE';
      setProductType(pType);
      setGenericName(prefillItem.genericName || '');
      const matchedG = prefillItem.genericName
        ? visibleGenerics.find((g) => normalize(g.name) === normalize(prefillItem.genericName))
        : undefined;
      setSelectedGenericId(matchedG?.id || '');
      setBrandName(prefillItem.brandName || '');
      const matchedP = prefillItem.brandName
        ? visibleProducts.find((p) => normalize(p.brandName) === normalize(prefillItem.brandName))
        : undefined;
      setSelectedProductId(matchedP?.id || '');
      setStrength(prefillItem.strength || '');
      setDosageForm(prefillItem.dosageForm || (pType === 'MEDICINE' ? 'Tablet' : 'Item'));
      setBaseUnit(prefillItem.baseUnit || (pType === 'MEDICINE' ? 'Tablet' : 'Piece'));
      setBatchNumber(prefillItem.batchNumber || '');
      setExpiryDate(prefillItem.expiryDate || '2027-12-31');
      setManufactureDate(prefillItem.manufactureDate || '');
      setCostPrice(prefillItem.costPrice ?? 4.5);
      setSellingPrice(prefillItem.sellingPrice ?? 7.0);
      setCategoryId(prefillItem.categoryId || (pType === 'GENERAL' ? defaultGenCat?.id : defaultMedCat?.id) || '');
      setQuantity(100);
    } else {
      setCategoryId((prev) => prev || defaultMedCat?.id || '');
    }
  }, [isOpen, initialTab, prefillItem, fallbackLocs, visibleCategories, visibleGenerics, visibleProducts]);

  const activeCategory = useMemo(
    () => visibleCategories.find((c) => c.id === categoryId) || categoryById.get(categoryId),
    [visibleCategories, categoryById, categoryId]
  );

  const trackBatchRequired = activeCategory ? activeCategory.trackBatch : true;
  const trackExpiryRequired = activeCategory ? activeCategory.trackExpiry : productType === 'MEDICINE';

  // Combobox Options: Categories
  const categoryOptions: ComboboxOption[] = useMemo(() => {
    return visibleCategories
      .slice()
      .sort((a, b) => {
        // Put categories matching active productType first
        const aMatch = productType === 'MEDICINE' ? a.isMedicine : !a.isMedicine;
        const bMatch = productType === 'MEDICINE' ? b.isMedicine : !b.isMedicine;
        if (aMatch !== bMatch) return aMatch ? -1 : 1;
        return a.name.localeCompare(b.name);
      })
      .map((c) => ({
        id: c.id,
        label: c.name,
        sublabel: `${c.trackBatch ? 'Tracks Batch' : 'No Batch'} • ${c.trackExpiry ? 'Tracks Expiry' : 'No Expiry'}`,
        badge: c.isMedicine ? 'Medicine' : 'Non-Medicine',
        badgeColor: c.isMedicine ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800',
        searchText: c.description || '',
      }));
  }, [visibleCategories, productType]);

  // Category-filtered Generics for Manual tab
  const categoryFilteredGenerics = useMemo(() => {
    if (!categoryId) return visibleGenerics;
    const linked = visibleGenerics.filter((g) => g.categoryId && categoriesMatch(g.categoryId, categoryId));
    return linked.length > 0 ? linked : visibleGenerics;
  }, [visibleGenerics, categoryId, categoryById]);

  const genericCategoryFilterCount = useMemo(() => {
    if (!categoryId) return 0;
    return visibleGenerics.filter((g) => g.categoryId && categoriesMatch(g.categoryId, categoryId)).length;
  }, [visibleGenerics, categoryId, categoryById]);

  // Combobox Options: Generics (INN) filtered by Category
  const genericOptions: ComboboxOption[] = useMemo(() => {
    return categoryFilteredGenerics.map((g) => {
      const cat = g.categoryId ? categoryById.get(g.categoryId) : undefined;
      return {
        id: g.id,
        label: g.name,
        sublabel: `${cat ? `${cat.name} • ` : ''}${g.therapeuticClass || 'EFDA Registered INN'}`,
        badge: g.tenantId === tenantId ? 'Pharmacy' : 'EFDA',
        badgeColor: g.tenantId === tenantId ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800',
        searchText: `${g.therapeuticClass || ''} ${g.description || ''} ${cat?.name || ''}`,
      };
    });
  }, [categoryFilteredGenerics, categoryById, tenantId]);

  // Unfiltered Generics options (for OCR table)
  const allGenericOptions: ComboboxOption[] = useMemo(() => {
    return visibleGenerics.map((g) => {
      const cat = g.categoryId ? categoryById.get(g.categoryId) : undefined;
      return {
        id: g.id,
        label: g.name,
        sublabel: `${cat ? `${cat.name} • ` : ''}${g.therapeuticClass || 'EFDA Registered INN'}`,
        badge: g.tenantId === tenantId ? 'Pharmacy' : 'EFDA',
        badgeColor: g.tenantId === tenantId ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800',
        searchText: `${g.therapeuticClass || ''} ${g.description || ''} ${cat?.name || ''}`,
      };
    });
  }, [visibleGenerics, categoryById, tenantId]);

  const formatProductOption = (p: Product): ComboboxOption => {
    const gen = p.genericId ? genericById.get(p.genericId) : undefined;
    const cat = categoryById.get(p.categoryId);
    const isOwn = p.tenantId === tenantId;
    return {
      id: p.id,
      label: p.brandName,
      sublabel:
        p.productType === 'MEDICINE'
          ? `${gen?.name || 'Medicine'} • ${p.strength || ''} ${p.dosageForm || ''} (${p.baseUnit})`.replace(/\s+/g, ' ').trim()
          : `${cat?.name || 'Non-Medicine'} • ${p.variantSize || p.dosageForm || p.baseUnit}`,
      badge: isOwn ? 'Registered' : p.productType === 'GENERAL' ? 'Non-Med' : 'EFDA Trade',
      badgeColor: isOwn
        ? 'bg-sky-100 text-sky-800'
        : p.productType === 'GENERAL'
        ? 'bg-amber-100 text-amber-800'
        : 'bg-emerald-100 text-emerald-800',
      searchText: `${gen?.name || ''} ${p.strength || ''} ${p.dosageForm || ''} ${cat?.name || ''} ${p.efdaRegistrationNo || ''} ${p.barcode || ''}`,
    };
  };

  // Manual Tab: Cascading filtered Trade Name options (Category + Generic + ProductType)
  const tradeNameOptions: ComboboxOption[] = useMemo(() => {
    const selectedGenNorm = normalize(genericName);
    const filtered = visibleProducts.filter((p) => {
      if (p.productType !== productType) return false;
      if (productType === 'MEDICINE' && (selectedGenericId || selectedGenNorm)) {
        const pGen = p.genericId ? genericById.get(p.genericId) : undefined;
        const matchesGen =
          (selectedGenericId && p.genericId && genericsMatch(p.genericId, selectedGenericId)) ||
          (selectedGenNorm && pGen && normalize(pGen.name) === selectedGenNorm);
        return Boolean(matchesGen);
      }
      if (categoryId) {
        return categoriesMatch(p.categoryId, categoryId);
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      const aOwn = a.tenantId === tenantId;
      const bOwn = b.tenantId === tenantId;
      if (aOwn !== bOwn) return aOwn ? -1 : 1;
      return a.brandName.localeCompare(b.brandName);
    });

    return sorted.map(formatProductOption);
  }, [visibleProducts, genericById, categoryById, categoryId, selectedGenericId, genericName, productType, tenantId]);

  // OCR Tab: All registered Trade Names across Medicines AND Non-Medicine items
  const allRegisteredTradeNameOptions: ComboboxOption[] = useMemo(() => {
    return [...visibleProducts]
      .sort((a, b) => {
        const aOwn = a.tenantId === tenantId;
        const bOwn = b.tenantId === tenantId;
        if (aOwn !== bOwn) return aOwn ? -1 : 1;
        return a.brandName.localeCompare(b.brandName);
      })
      .map(formatProductOption);
  }, [visibleProducts, genericById, categoryById, tenantId]);

  // Helper to predict upsert outcome for a line
  const classifyIntakeMatch = (gName: string, bName: string, bCode: string, pType: ProductType = 'MEDICINE') => {
    const gNorm = normalize(gName);
    const bNorm = normalize(bName);
    const batchNorm = normalizeBatch(bCode);

    if (!bNorm) {
      return { status: 'INCOMPLETE' as const, existingQty: 0, label: 'Select or add Brand / Trade Name' };
    }

    const matchedGen = generics.find((g) => normalize(g.name) === gNorm);
    const matchedProd = products.find((p) => {
      if (p.tenantId !== tenantId) return false;
      if (normalize(p.brandName) !== bNorm) return false;
      if (pType === 'GENERAL' || !gNorm) return true;
      if (matchedGen && p.genericId === matchedGen.id) return true;
      const pGen = generics.find((g) => g.id === p.genericId);
      return pGen ? normalize(pGen.name) === gNorm : false;
    });

    if (!matchedProd) {
      const isEfdaTemplate = visibleProducts.some((p) => normalize(p.brandName) === bNorm);
      return {
        status: 'NEW_PRODUCT_AND_BATCH' as const,
        existingQty: 0,
        label: isEfdaTemplate
          ? 'EFDA Catalog Trade Name -> Register to Pharmacy & Create Batch'
          : 'New Brand / Trade Name -> Register & Create Batch',
      };
    }

    const matchedBatch = batches.find(
      (b) =>
        b.tenantId === tenantId &&
        b.productId === matchedProd.id &&
        batchNorm.length > 0 &&
        normalizeBatch(b.batchNumber) === batchNorm
    );

    if (!matchedBatch) {
      return {
        status: 'NEW_BATCH_EXISTING_PRODUCT' as const,
        existingQty: 0,
        label: 'Existing Trade Name -> Register New Batch',
      };
    }

    const existingBal = stockBalances.find(
      (sb) =>
        sb.locationId === targetStoreId &&
        sb.productId === matchedProd.id &&
        sb.batchId === matchedBatch.id
    );

    return {
      status: 'UPDATED_EXISTING_BATCH' as const,
      existingQty: existingBal?.quantity || 0,
      label: `Same Batch Match -> Increment Store Qty (${existingBal?.quantity || 0} + added)`,
    };
  };

  const manualMatchPreview = useMemo(
    () => classifyIntakeMatch(genericName, brandName, batchNumber, productType),
    [genericName, brandName, batchNumber, productType, targetStoreId, generics, products, batches, stockBalances, visibleProducts]
  );

  // Fuzzy match an OCR line against registered Products (tenant + EFDA catalog)
  const findBestTradeProductForOcr = (
    rawBrand: string,
    rawGeneric: string,
    rawStrength?: string
  ): { product?: Product; confidence: 'EXACT' | 'FUZZY' | 'UNMATCHED' } => {
    const bNorm = normalize(rawBrand);
    const gNorm = normalize(rawGeneric);
    const sNorm = normalize(rawStrength);

    if (bNorm) {
      const exact = visibleProducts.find((p) => normalize(p.brandName) === bNorm);
      if (exact) return { product: exact, confidence: 'EXACT' };
    }

    const bTokens = tokenize(rawBrand);
    const gTokens = tokenize(rawGeneric);
    let bestProd: Product | undefined;
    let bestScore = 0;

    for (const p of visibleProducts) {
      let score = 0;
      const pBrandNorm = normalize(p.brandName);
      const pGen = p.genericId ? genericById.get(p.genericId) : undefined;
      const pGenNorm = normalize(pGen?.name);

      if (bNorm && (pBrandNorm.includes(bNorm) || bNorm.includes(pBrandNorm))) {
        score += 5;
      }
      for (const t of bTokens) {
        if (pBrandNorm.includes(t)) score += 2;
      }
      if (gNorm && pGenNorm && (pGenNorm.includes(gNorm) || gNorm.includes(pGenNorm))) {
        score += 4;
      }
      for (const t of gTokens) {
        if (pGenNorm.includes(t) || pBrandNorm.includes(t)) score += 1.5;
      }
      if (sNorm && p.strength && normalize(p.strength).replace(/\s+/g, '') === sNorm.replace(/\s+/g, '')) {
        score += 2.5;
      }

      if (score > bestScore) {
        bestScore = score;
        bestProd = p;
      }
    }

    if (bestProd && bestScore >= 4) {
      return { product: bestProd, confidence: 'FUZZY' };
    }
    return { confidence: 'UNMATCHED' };
  };

  if (!isOpen) return null;

  // Resolve a category ID that matches EFDA or tenant category
  const resolveCategoryIdForProduct = (prod: Product): string => {
    const rawCat = categoryById.get(prod.categoryId);
    if (!rawCat) return visibleCategories[0]?.id || prod.categoryId;
    const tenantMatch = visibleCategories.find((c) => normalize(c.name) === normalize(rawCat.name));
    return tenantMatch?.id || rawCat.id;
  };

  // Handler when user selects an existing Trade Name in Manual tab
  const handleSelectManualTradeName = (option: ComboboxOption) => {
    const prod = visibleProducts.find((p) => p.id === option.id);
    if (!prod) {
      setSelectedProductId('');
      setBrandName(option.label);
      return;
    }

    setSelectedProductId(prod.id);
    setBrandName(prod.brandName);
    setProductType(prod.productType);
    setCategoryId(resolveCategoryIdForProduct(prod));

    if (prod.productType === 'MEDICINE') {
      const gen = prod.genericId ? genericById.get(prod.genericId) : undefined;
      if (gen) {
        const matchedVisGen = visibleGenerics.find((vg) => normalize(vg.name) === normalize(gen.name));
        setSelectedGenericId(matchedVisGen?.id || gen.id);
        setGenericName(matchedVisGen?.name || gen.name);
      }
    } else {
      setSelectedGenericId('');
      setGenericName('');
    }

    if (prod.strength) setStrength(prod.strength);
    else if (prod.variantSize) setStrength(prod.variantSize);
    if (prod.dosageForm) setDosageForm(prod.dosageForm);
    if (prod.baseUnit) setBaseUnit(prod.baseUnit);
    if (prod.standardSellingPrice && prod.standardSellingPrice > 0) {
      setSellingPrice(prod.standardSellingPrice);
    }
  };

  // Inline create Category save
  const handleSaveInlineCategory = () => {
    if (!inlineNewCategory || !inlineNewCategory.name.trim()) return;
    const cleanName = inlineNewCategory.name.trim();
    const existing = visibleCategories.find((c) => normalize(c.name) === normalize(cleanName));
    if (existing) {
      setCategoryId(existing.id);
      setProductType(existing.isMedicine ? 'MEDICINE' : 'GENERAL');
      setInlineNewCategory(null);
      return;
    }

    const newCat: Category = {
      id: `cat-${Date.now()}`,
      tenantId,
      name: cleanName,
      description: inlineNewCategory.isMedicine ? 'Pharmacy Medicine Category' : 'Pharmacy Non-Medicine Category',
      isMedicine: inlineNewCategory.isMedicine,
      trackBatch: inlineNewCategory.trackBatch,
      trackExpiry: inlineNewCategory.trackExpiry,
    };
    if (setCategories) {
      setCategories((prev) => [...prev, newCat]);
    }
    syncCreateCategory(newCat);
    setCategoryId(newCat.id);
    setProductType(newCat.isMedicine ? 'MEDICINE' : 'GENERAL');
    setInlineNewCategory(null);
  };

  // Inline create Generic save (linked to Category)
  const handleSaveInlineGeneric = () => {
    if (!inlineNewGeneric || !inlineNewGeneric.name.trim()) return;
    const cleanName = inlineNewGeneric.name.trim();
    const targetCatId = inlineNewGeneric.categoryId || categoryId || undefined;
    const existing = visibleGenerics.find((g) => normalize(g.name) === normalize(cleanName));
    if (existing) {
      setSelectedGenericId(existing.id);
      setGenericName(existing.name);
      setInlineNewGeneric(null);
      return;
    }

    const newGen: Generic = {
      id: `gen-${Date.now()}`,
      tenantId,
      name: cleanName,
      categoryId: targetCatId,
      therapeuticClass: inlineNewGeneric.therapeuticClass.trim() || 'Pharmacy Registered INN',
    };
    setGenerics((prev) => [...prev, newGen]);
    syncCreateGeneric(newGen);
    setSelectedGenericId(newGen.id);
    setGenericName(newGen.name);
    setInlineNewGeneric(null);
  };

  // Inline register new Brand / Trade Name Product (works for Manual tab & OCR row registration)
  const handleSaveInlineTradeName = () => {
    if (!inlineNewTradeName || !inlineNewTradeName.brandName.trim()) return;
    const cleanBrand = inlineNewTradeName.brandName.trim().replace(/\s+/g, ' ');
    const chosenCat =
      visibleCategories.find((c) => c.id === inlineNewTradeName.categoryId) ||
      categoryById.get(inlineNewTradeName.categoryId) ||
      visibleCategories[0];
    const resolvedType: ProductType = chosenCat?.isMedicine === false ? 'GENERAL' : 'MEDICINE';
    const chosenGeneric =
      resolvedType === 'MEDICINE' && inlineNewTradeName.genericId
        ? visibleGenerics.find((g) => g.id === inlineNewTradeName.genericId) ||
          genericById.get(inlineNewTradeName.genericId)
        : undefined;

    if (resolvedType === 'MEDICINE' && !chosenGeneric) {
      setFormError('Please select an INN Generic Name when registering a Medicine Trade Name.');
      return;
    }

    const existing = visibleProducts.find((p) => normalize(p.brandName) === normalize(cleanBrand));
    let savedProd: Product;

    if (existing) {
      savedProd = existing;
    } else {
      const resolvedBaseUnit =
        inlineNewTradeName.baseUnit.trim() || (resolvedType === 'MEDICINE' ? 'Tablet' : 'Pcs');
      savedProd = {
        id: `prod-${Date.now()}`,
        tenantId,
        productType: resolvedType,
        categoryId: chosenCat?.id || 'cat-antibiotics',
        brandName: cleanBrand,
        genericId: resolvedType === 'MEDICINE' ? chosenGeneric?.id : undefined,
        manufacturerId: inlineNewTradeName.manufacturerId || undefined,
        dosageForm:
          inlineNewTradeName.dosageForm.trim() ||
          (resolvedType === 'MEDICINE' ? 'Tablet' : 'Item'),
        strength: inlineNewTradeName.strength.trim() || undefined,
        baseUnit: resolvedBaseUnit,
        standardSellingPrice: Number(inlineNewTradeName.sellingPrice) || 0,
        prescriptionRequired: resolvedType === 'MEDICINE',
        isControlled: false,
        isVatExempt: resolvedType === 'MEDICINE',
        reorderLevel: resolvedType === 'MEDICINE' ? 50 : 15,
        reorderQuantity: resolvedType === 'MEDICINE' ? 200 : 50,
        isActive: true,
      };
      setProducts((prev) => [savedProd, ...prev]);
      syncCreateProduct(savedProd);
    }

    if (inlineNewTradeName.targetOcrRowIndex !== null) {
      const rowIdx = inlineNewTradeName.targetOcrRowIndex;
      setOcrRows((prev) =>
        prev.map((r, i) =>
          i === rowIdx
            ? {
                ...r,
                matchedProductId: savedProd.id,
                matchConfidence: 'EXACT',
                confirmed: true,
                approved: true,
                brandName: savedProd.brandName,
                productType: savedProd.productType,
                categoryId: savedProd.categoryId,
                genericName:
                  savedProd.productType === 'MEDICINE'
                    ? chosenGeneric?.name || genericById.get(savedProd.genericId || '')?.name || r.genericName
                    : '',
                baseUnit: savedProd.baseUnit || r.baseUnit,
                strength: savedProd.strength || r.strength,
                dosageForm: savedProd.dosageForm || r.dosageForm,
                sellingPrice:
                  savedProd.standardSellingPrice && savedProd.standardSellingPrice > 0
                    ? savedProd.standardSellingPrice
                    : r.sellingPrice,
              }
            : r
        )
      );
    } else {
      setSelectedProductId(savedProd.id);
      setBrandName(savedProd.brandName);
      setProductType(savedProd.productType);
      setCategoryId(resolveCategoryIdForProduct(savedProd));
      if (savedProd.productType === 'MEDICINE' && chosenGeneric) {
        setSelectedGenericId(chosenGeneric.id);
        setGenericName(chosenGeneric.name);
      } else if (savedProd.productType === 'GENERAL') {
        setSelectedGenericId('');
        setGenericName('');
      }
      if (savedProd.baseUnit) setBaseUnit(savedProd.baseUnit);
      if (savedProd.strength) setStrength(savedProd.strength);
      if (savedProd.dosageForm) setDosageForm(savedProd.dosageForm);
      if (savedProd.standardSellingPrice && savedProd.standardSellingPrice > 0) {
        setSellingPrice(savedProd.standardSellingPrice);
      }
    }
    setFormError(null);
    setInlineNewTradeName(null);
  };

  const commitIntakeLines = (lines: StoreIntakeLineInput[], refPrefix: string) => {
    const storeLoc = fallbackLocs.find((l) => l.id === targetStoreId);
    if (!storeLoc) {
      setFormError('No Store warehouse location found for this pharmacy tenant.');
      return;
    }

    const validLines = lines.filter((l) => l.brandName.trim() && l.quantity > 0);
    if (validLines.length === 0) {
      setFormError('At least one approved item with Trade/Brand Name and Quantity > 0 is required.');
      return;
    }

    const refNo = invoiceRef.trim() || `${refPrefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const result = applyStoreMedicineBatchUpsert({
      tenantId,
      targetStoreLocationId: storeLoc.id,
      targetStoreLocationName: storeLoc.name,
      referenceNumber: refNo,
      supplierId: supplierId || undefined,
      notes: notes || undefined,
      performedByUserId: currentUser?.id,
      performedByUserName: currentUser?.fullName || 'Inventory Manager',
      performedByRole: currentRole,
      items: validLines,
      generics,
      products,
      batches,
      stockBalances,
      categories,
    });

    if (setCategories && result.categories.length !== categories.length) {
      setCategories(result.categories);
    }
    setGenerics(result.generics);
    setProducts(result.products);
    setBatches(result.batches);
    setStockBalances(result.stockBalances);

    if (setStockMovements && result.newMovements.length > 0) {
      setStockMovements((prev) => [...result.newMovements, ...prev]);
    }
    if (onAddAuditLog) {
      result.auditLogs.forEach((log) => onAddAuditLog(log));
    }

    const updatedCount = result.outcomes.filter((o) => o.action === 'UPDATED_EXISTING_BATCH').length;
    const newBatchCount = result.outcomes.filter((o) => o.action !== 'UPDATED_EXISTING_BATCH').length;
    onCompleteNotice?.(
      `Store inventory updated (${refNo}): ${updatedCount} existing batch qty updated, ${newBatchCount} new batch(es) registered.`
    );
    onClose();
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!brandName.trim() || quantity <= 0) {
      setFormError('Trade / Brand Name and Quantity > 0 are required.');
      return;
    }
    if (trackBatchRequired && !batchNumber.trim()) {
      setFormError('Batch / Lot Number is required for this category.');
      return;
    }
    if (productType === 'MEDICINE' && !genericName.trim()) {
      setFormError('Generic Active Ingredient (INN) is required for medicines. Select from the dropdown or add a new Generic.');
      return;
    }

    commitIntakeLines(
      [
        {
          genericName: productType === 'MEDICINE' ? genericName.trim() : '',
          brandName: brandName.trim(),
          matchedProductId: selectedProductId || undefined,
          strength: strength.trim() || undefined,
          dosageForm: dosageForm.trim() || (productType === 'MEDICINE' ? 'Tablet' : 'Item'),
          baseUnit: baseUnit.trim() || (productType === 'MEDICINE' ? 'Tablet' : 'Piece'),
          productType,
          categoryId: categoryId || undefined,
          categoryName: activeCategory?.name,
          batchNumber: batchNumber.trim() || 'STD-LOT',
          manufactureDate: manufactureDate || undefined,
          expiryDate: trackExpiryRequired ? expiryDate || '2027-12-31' : expiryDate || '2099-12-31',
          quantity: Number(quantity),
          costPrice: Number(costPrice) || 0,
          sellingPrice: Number(sellingPrice) || 0,
          supplierId: supplierId || undefined,
        },
      ],
      'STR-REG'
    );
  };

  const processOcrFile = async (file: File) => {
    setOcrError(null);
    setOcrFileName(file.name);
    setOcrSummary(null);
    setOcrLoading(true);

    try {
      const prepared = await prepareOcrDocument(file);
      setOcrIsPdf(prepared.isPdf);
      setOcrPreviewUrl(prepared.previewUrl);

      const resp = await fetch('/api/ocr/receipt', {
        method: 'POST',
        headers: buildAuthHeaders({
          'Content-Type': 'application/json',
          Accept: 'application/json',
        }),
        body: JSON.stringify({
          fileDataBase64: prepared.dataUrl,
          mimeType: prepared.mimeType,
          fileName: file.name,
        }),
      });

      const rawText = await resp.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        if (resp.status === 413) {
          throw new Error('The uploaded file is too large. Please try a smaller image or PDF under 20 MB.');
        }
        if (resp.status === 502 || resp.status === 504) {
          throw new Error('OCR scan timed out while reading the document. Please retry or upload a clearer single page.');
        }
        throw new Error(
          `OCR service returned an unexpected response (HTTP ${resp.status}). Please refresh or try scanning again.`
        );
      }

      if (!resp.ok || !payload?.success) {
        throw new Error(payload?.error || `OCR could not process the uploaded document (HTTP ${resp.status}).`);
      }

      const extracted = payload.data || {};
      if (extracted.invoiceNumber) setInvoiceRef(extracted.invoiceNumber);
      if (extracted.notes) setNotes(extracted.notes);

      if (extracted.supplierName && suppliers.length > 0) {
        const suppNorm = normalize(extracted.supplierName);
        const matchedSupp = suppliers.find(
          (s) => normalize(s.name).includes(suppNorm) || suppNorm.includes(normalize(s.name))
        );
        if (matchedSupp) setSupplierId(matchedSupp.id);
      }

      const extractedItems: OcrReviewRow[] = Array.isArray(extracted.items)
        ? extracted.items.map((it: any, idx: number) => {
            const rawBrand = String(it.brandName || it.genericName || '').trim();
            const rawGeneric = String(it.genericName || '').trim();
            const rawStrength = String(it.strength || '').trim();
            const parsedQty = Math.max(1, Number(it.quantity) || 1);
            const lineTotal = Number(it.lineTotal) || 0;
            const rawCost = Number(it.unitCost) || 0;
            const cost = rawCost > 0 ? rawCost : lineTotal > 0 ? Number((lineTotal / parsedQty).toFixed(2)) : 0;
            const ocrSell = Number(it.unitSellingPrice) || 0;

            const { product: matchedProd, confidence } = findBestTradeProductForOcr(
              rawBrand,
              rawGeneric || rawBrand,
              rawStrength
            );

            const isExactMatch = confidence === 'EXACT' && !!matchedProd;
            const autoMatchedProd = isExactMatch ? matchedProd : undefined;

            const matchedGen = autoMatchedProd?.genericId
              ? genericById.get(autoMatchedProd.genericId)
              : rawGeneric
              ? visibleGenerics.find((g) => normalize(g.name) === normalize(rawGeneric))
              : undefined;

            const ocrProductType: ProductType =
              String(it.productType || '').toUpperCase() === 'GENERAL' ? 'GENERAL' : 'MEDICINE';
            const resolvedProductType: ProductType = autoMatchedProd?.productType || ocrProductType;

            const resolvedSell =
              ocrSell > 0
                ? ocrSell
                : autoMatchedProd?.standardSellingPrice && autoMatchedProd.standardSellingPrice > 0
                ? autoMatchedProd.standardSellingPrice
                : cost > 0
                ? Number((cost * 1.35).toFixed(2))
                : 0;

            const scannedBatch = String(it.batchNumber || '').trim();
            const rawExpiryText = String(it.rawExpiryText || it.expiryDate || '').trim();
            const normalizedExpiry =
              normalizeClientDate(String(it.expiryDate || '')) || normalizeClientDate(rawExpiryText);

            return {
              rowId: `ocr-${Date.now()}-${idx}`,
              approved: true,
              confirmed: false,
              ocrOriginalBrand: rawBrand || 'Unknown Item',
              ocrOriginalGeneric: rawGeneric,
              rawExpiryText,
              ocrBatchMissing: !scannedBatch,
              ocrExpiryMissing: !normalizedExpiry,
              matchedProductId: autoMatchedProd?.id,
              matchConfidence: isExactMatch ? 'EXACT' : confidence,
              suggestedProductId: !isExactMatch && matchedProd ? matchedProd.id : undefined,
              suggestedBrandName: !isExactMatch && matchedProd ? matchedProd.brandName : undefined,
              genericName:
                resolvedProductType === 'GENERAL'
                  ? ''
                  : matchedGen?.name || rawGeneric,
              brandName: autoMatchedProd?.brandName || '',
              strength: autoMatchedProd?.strength || rawStrength,
              dosageForm:
                autoMatchedProd?.dosageForm ||
                String(it.dosageForm || (resolvedProductType === 'GENERAL' ? 'Item' : 'Tablet')).trim(),
              baseUnit:
                autoMatchedProd?.baseUnit ||
                String(it.unit || (resolvedProductType === 'GENERAL' ? 'Pcs' : 'Tablet')).trim(),
              productType: resolvedProductType,
              categoryId: autoMatchedProd
                ? resolveCategoryIdForProduct(autoMatchedProd)
                : visibleCategories.find((c) => (resolvedProductType === 'GENERAL' ? !c.isMedicine : c.isMedicine))?.id,
              batchNumber: scannedBatch,
              manufactureDate: normalizeClientDate(String(it.manufactureDate || '')),
              expiryDate: normalizedExpiry,
              quantity: parsedQty,
              costPrice: cost,
              sellingPrice: resolvedSell,
            };
          })
        : [];

      setOcrSummary({
        supplierName: String(extracted.supplierName || '').trim(),
        invoiceNumber: String(extracted.invoiceNumber || '').trim(),
        receiptDate: String(extracted.receiptDate || '').trim(),
        rowCount: extractedItems.length,
      });

      if (extractedItems.length === 0) {
        setOcrError('OCR scanned the document but found no table line items. Check document clarity or add rows manually below.');
      }
      setOcrRows(extractedItems);
    } catch (err: any) {
      setOcrError(err?.message || 'Receipt OCR scan failed.');
    } finally {
      setOcrLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleOcrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processOcrFile(file);
  };

  const handleOcrDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setOcrDragActive(false);
    if (ocrLoading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processOcrFile(file);
    }
  };

  const updateOcrRow = (index: number, patch: Partial<OcrReviewRow>) => {
    setOcrRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleMapOcrRowToProduct = (index: number, option: ComboboxOption) => {
    const prod = visibleProducts.find((p) => p.id === option.id);
    if (!prod) {
      updateOcrRow(index, {
        matchedProductId: undefined,
        confirmed: false,
        brandName: '',
        matchConfidence: 'UNMATCHED',
      });
      return;
    }

    const gen = prod.genericId ? genericById.get(prod.genericId) : undefined;
    const catId = resolveCategoryIdForProduct(prod);
    setOcrRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        return {
          ...row,
          matchedProductId: prod.id,
          matchConfidence: 'EXACT',
          confirmed: true,
          approved: true,
          brandName: prod.brandName,
          productType: prod.productType,
          categoryId: catId,
          genericName: prod.productType === 'MEDICINE' ? gen?.name || row.genericName : '',
          strength: prod.strength || row.strength,
          dosageForm: prod.dosageForm || row.dosageForm,
          baseUnit: prod.baseUnit || row.baseUnit,
          sellingPrice:
            row.sellingPrice > 0
              ? row.sellingPrice
              : prod.standardSellingPrice || Number((row.costPrice * 1.35).toFixed(2)),
        };
      })
    );
  };

  const includedOcrRows = ocrRows.filter((r) => r.approved && r.quantity > 0);
  const confirmedReadyOcrRows = includedOcrRows.filter((r) => Boolean(r.matchedProductId) && r.confirmed);
  const pendingMappingOrConfirmCount = includedOcrRows.length - confirmedReadyOcrRows.length;
  const allOcrApproved = ocrRows.length > 0 && ocrRows.every((r) => r.approved);
  const allMatchedConfirmed =
    includedOcrRows.some((r) => Boolean(r.matchedProductId)) &&
    includedOcrRows.filter((r) => Boolean(r.matchedProductId)).every((r) => r.confirmed);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-2 sm:p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-5 sm:px-6 py-4 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-slate-900 text-base truncate">
              Store Stock Registration &amp; Receipt OCR
            </h3>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              Select from pre-loaded EFDA generics &amp; trade names, or scan a supplier receipt table.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher & Target Store */}
        <div className="px-4 sm:px-6 pt-3 pb-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('MANUAL')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'MANUAL' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Medicine / Item to Store</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('OCR')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'OCR' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>OCR Scan Receipt &amp; Map Items</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="font-semibold text-slate-600 flex items-center gap-1">
              <Warehouse className="w-3.5 h-3.5 text-amber-600" />
              <span>Target Store:</span>
            </label>
            <select
              value={targetStoreId}
              onChange={(e) => setTargetStoreId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-xs text-slate-800"
            >
              {fallbackLocs.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.branchName ? `[${loc.branchName}] ` : ''}
                  {loc.name} ({loc.type})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {mode === 'MANUAL' ? (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              {/* Item Classification Toggle & Live Match Preview */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 text-[11px] uppercase tracking-wide">Item Type:</span>
                  <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProductType('MEDICINE');
                        const medCat = visibleCategories.find((c) => c.isMedicine);
                        if (medCat) setCategoryId(medCat.id);
                        if (dosageForm === 'Item' || dosageForm === 'Medical Device') setDosageForm('Tablet');
                        if (baseUnit === 'Piece') setBaseUnit('Tablet');
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                        productType === 'MEDICINE' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Pill className="w-3.5 h-3.5" />
                      <span>Medicine (EFDA)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProductType('GENERAL');
                        setSelectedGenericId('');
                        setGenericName('');
                        const genCat = visibleCategories.find((c) => !c.isMedicine);
                        if (genCat) setCategoryId(genCat.id);
                        if (dosageForm === 'Tablet' || dosageForm === 'Capsule') setDosageForm('Pack');
                        if (baseUnit === 'Tablet' || baseUnit === 'Capsule') setBaseUnit('Piece');
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                        productType === 'GENERAL' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>Non-Medicine / General Item</span>
                    </button>
                  </div>
                </div>

                <div
                  className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 font-bold text-[11px] ${
                    manualMatchPreview.status === 'UPDATED_EXISTING_BATCH'
                      ? 'bg-sky-50 border-sky-300 text-sky-900'
                      : manualMatchPreview.status === 'NEW_BATCH_EXISTING_PRODUCT'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : manualMatchPreview.status === 'NEW_PRODUCT_AND_BATCH'
                      ? 'bg-violet-50 border-violet-300 text-violet-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>{manualMatchPreview.label}</span>
                  {manualMatchPreview.status === 'UPDATED_EXISTING_BATCH' && (
                    <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-sky-200">
                      {manualMatchPreview.existingQty} + {quantity || 0} ={' '}
                      {manualMatchPreview.existingQty + (Number(quantity) || 0)}
                    </span>
                  )}
                </div>
              </div>

              {/* Searchable + Creatable Master Selection Row: Category -> Generic -> Brand/Trade Name */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {/* 1. Category Searchable & Creatable */}
                <div className="space-y-2">
                  <SearchableCreatableSelect
                    label="Category (Medicine / Non-Medicine)"
                    required
                    value={categoryId}
                    options={categoryOptions}
                    placeholder="Search or choose category..."
                    searchPlaceholder="Filter categories..."
                    createButtonPrefix="Add new category"
                      onSelect={(opt) => {
                        const cat = visibleCategories.find((c) => c.id === opt.id);
                        setCategoryId(opt.id);
                        if (cat) {
                          const nextType: ProductType = cat.isMedicine ? 'MEDICINE' : 'GENERAL';
                          setProductType(nextType);
                          if (!cat.isMedicine) {
                            setSelectedGenericId('');
                            setGenericName('');
                          } else if (selectedGenericId) {
                            const g = genericById.get(selectedGenericId);
                            const catGenericsExist = visibleGenerics.some(
                              (vg) => vg.categoryId && categoriesMatch(vg.categoryId, opt.id)
                            );
                            if (catGenericsExist && g && !categoriesMatch(g.categoryId, opt.id)) {
                              setSelectedGenericId('');
                              setGenericName('');
                              setSelectedProductId('');
                              setBrandName('');
                            }
                          }
                          if (selectedProductId) {
                            const p = visibleProducts.find((vp) => vp.id === selectedProductId);
                            if (p && !categoriesMatch(p.categoryId, opt.id)) {
                              setSelectedProductId('');
                              setBrandName('');
                            }
                          }
                        }
                      }}
                      onCreateNew={(q) =>
                        setInlineNewCategory({
                          name: q,
                          isMedicine: productType === 'MEDICINE',
                          trackBatch: true,
                          trackExpiry: productType === 'MEDICINE',
                        })
                      }
                      helperText="Filters INN generics & registered trade names."
                    />

                    {inlineNewCategory && (
                      <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl space-y-2">
                        <div className="font-bold text-[11px] text-emerald-950 flex items-center justify-between">
                          <span>Quick Add Category</span>
                          <button
                            type="button"
                            onClick={() => setInlineNewCategory(null)}
                            className="text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                        <input
                          type="text"
                          value={inlineNewCategory.name}
                          onChange={(e) =>
                            setInlineNewCategory({ ...inlineNewCategory, name: e.target.value })
                          }
                          placeholder="Category name..."
                          className="w-full px-2.5 py-1 rounded border border-emerald-300 bg-white text-xs font-semibold"
                        />
                        <div className="flex flex-wrap gap-2 text-[11px]">
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={inlineNewCategory.isMedicine}
                              onChange={(e) =>
                                setInlineNewCategory({ ...inlineNewCategory, isMedicine: e.target.checked })
                              }
                            />
                            <span>Medicine</span>
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={inlineNewCategory.trackBatch}
                              onChange={(e) =>
                                setInlineNewCategory({ ...inlineNewCategory, trackBatch: e.target.checked })
                              }
                            />
                            <span>Track Batch</span>
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={inlineNewCategory.trackExpiry}
                              onChange={(e) =>
                                setInlineNewCategory({ ...inlineNewCategory, trackExpiry: e.target.checked })
                              }
                            />
                            <span>Track Expiry</span>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveInlineCategory}
                          className="w-full py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                        >
                          Save Category
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 2. Generic Name (INN) Searchable & Creatable */}
                  {productType === 'MEDICINE' ? (
                    <div className="space-y-2">
                      <SearchableCreatableSelect
                        label="Generic Name (INN)"
                        required
                        value={selectedGenericId}
                        displayText={genericName}
                        options={genericOptions}
                        placeholder="Search generic in category..."
                        searchPlaceholder="Search INN or drug class..."
                        createButtonPrefix="Add new generic (INN)"
                        onSelect={(opt) => {
                          setSelectedGenericId(opt.id);
                          setGenericName(opt.label);
                          const chosenGen = visibleGenerics.find((g) => g.id === opt.id);
                          if (chosenGen?.categoryId && !categoryId) {
                            setCategoryId(chosenGen.categoryId);
                          }
                          if (selectedProductId) {
                            const curProd = visibleProducts.find((p) => p.id === selectedProductId);
                            const curGen = curProd?.genericId ? genericById.get(curProd.genericId) : undefined;
                            if (!curGen || normalize(curGen.name) !== normalize(opt.label)) {
                              setSelectedProductId('');
                              setBrandName('');
                            }
                          }
                        }}
                        onClear={() => {
                          setSelectedGenericId('');
                          setGenericName('');
                          setSelectedProductId('');
                          setBrandName('');
                        }}
                        onCreateNew={(q) =>
                          setInlineNewGeneric({
                            name: q,
                            categoryId: categoryId || visibleCategories.find((c) => c.isMedicine)?.id || '',
                            therapeuticClass: activeCategory?.name || 'Essential Medicine',
                          })
                        }
                        helperText={
                          genericCategoryFilterCount > 0
                            ? `${genericCategoryFilterCount} generic(s) in ${activeCategory?.name || 'category'}.`
                            : `${visibleGenerics.length} EFDA & registered generics loaded.`
                        }
                      />

                      {inlineNewGeneric && (
                        <div className="p-2.5 bg-sky-50 border border-sky-300 rounded-xl space-y-2">
                          <div className="font-bold text-[11px] text-sky-950 flex items-center justify-between">
                            <span>Register New Generic Name (INN)</span>
                            <button
                              type="button"
                              onClick={() => setInlineNewGeneric(null)}
                              className="text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                          <select
                            value={inlineNewGeneric.categoryId}
                            onChange={(e) =>
                              setInlineNewGeneric({ ...inlineNewGeneric, categoryId: e.target.value })
                            }
                            className="w-full px-2 py-1 rounded border border-sky-300 bg-white text-[11px] font-medium"
                          >
                            <option value="">-- Select Category --</option>
                            {visibleCategories.filter((c) => c.isMedicine).map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={inlineNewGeneric.name}
                            onChange={(e) =>
                              setInlineNewGeneric({ ...inlineNewGeneric, name: e.target.value })
                            }
                            placeholder="Generic INN name..."
                            className="w-full px-2.5 py-1 rounded border border-sky-300 bg-white text-xs font-semibold"
                          />
                          <input
                            type="text"
                            value={inlineNewGeneric.therapeuticClass}
                            onChange={(e) =>
                              setInlineNewGeneric({ ...inlineNewGeneric, therapeuticClass: e.target.value })
                            }
                            placeholder="Therapeutic class (optional)"
                            className="w-full px-2.5 py-1 rounded border border-sky-200 bg-white text-xs"
                          />
                          <button
                            type="button"
                            onClick={handleSaveInlineGeneric}
                            className="w-full py-1 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                          >
                            Save Generic to Category
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/60 flex flex-col justify-center">
                      <span className="font-bold text-amber-900 text-[11px]">Non-Medicine Item Mode</span>
                      <span className="text-[11px] text-amber-800/90 mt-0.5">
                        Generic INN is not required for non-medicine goods (baby formula, diapers, cosmetics, devices).
                      </span>
                    </div>
                  )}

                  {/* 3. Brand / Trade Name Filtered Searchable & Registerable */}
                  <div className="space-y-2">
                    <SearchableCreatableSelect
                      label="Brand / Trade Name"
                      required
                      value={selectedProductId}
                      displayText={brandName}
                      options={tradeNameOptions}
                      placeholder={
                        productType === 'MEDICINE'
                          ? `Select trade name (${tradeNameOptions.length} found)...`
                          : `Select non-medicine item (${tradeNameOptions.length} found)...`
                      }
                      searchPlaceholder="Search filtered trade names..."
                      createButtonPrefix="Add new trade name"
                      onSelect={handleSelectManualTradeName}
                      onClear={() => {
                        setSelectedProductId('');
                        setBrandName('');
                      }}
                      onCreateNew={(q) =>
                        setInlineNewTradeName({
                          targetOcrRowIndex: null,
                          brandName: q,
                          categoryId:
                            categoryId ||
                            visibleCategories.find((c) => (productType === 'MEDICINE' ? c.isMedicine : !c.isMedicine))?.id ||
                            '',
                          genericId: productType === 'MEDICINE' ? selectedGenericId : '',
                          manufacturerId: '',
                          baseUnit: baseUnit || (productType === 'MEDICINE' ? 'Tablet' : 'Pcs'),
                          strength: strength || '',
                          dosageForm: dosageForm || (productType === 'MEDICINE' ? 'Tablet' : 'Item'),
                          sellingPrice: sellingPrice || 0,
                        })
                      }
                      helperText={
                        tradeNameOptions.length > 0
                          ? `Filtered to ${tradeNameOptions.length} matching trade name(s).`
                          : 'No registered trade name in filter — click + Add new trade name.'
                      }
                    />

                    {inlineNewTradeName && inlineNewTradeName.targetOcrRowIndex === null && (
                      <div className="p-2.5 bg-violet-50 border border-violet-300 rounded-xl space-y-2">
                        <div className="font-bold text-[11px] text-violet-950 flex items-center justify-between">
                          <span>Register New Brand / Trade Name</span>
                          <button
                            type="button"
                            onClick={() => setInlineNewTradeName(null)}
                            className="text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                        <input
                          type="text"
                          value={inlineNewTradeName.brandName}
                          onChange={(e) =>
                            setInlineNewTradeName({ ...inlineNewTradeName, brandName: e.target.value })
                          }
                          placeholder="Official Brand / Trade Name..."
                          className="w-full px-2.5 py-1 rounded border border-violet-300 bg-white text-xs font-semibold"
                        />
                        <select
                          value={inlineNewTradeName.genericId}
                          onChange={(e) =>
                            setInlineNewTradeName({ ...inlineNewTradeName, genericId: e.target.value })
                          }
                          disabled={productType === 'GENERAL'}
                          className="w-full px-2 py-1 rounded border border-violet-200 bg-white text-[11px] disabled:opacity-50"
                        >
                          <option value="">-- Generic INN {productType === 'GENERAL' ? '(N/A)' : '*'} --</option>
                          {categoryFilteredGenerics.map((g) => (
                            <option key={g.id} value={g.id}>{g.name}</option>
                          ))}
                        </select>
                        <select
                          value={inlineNewTradeName.manufacturerId}
                          onChange={(e) =>
                            setInlineNewTradeName({ ...inlineNewTradeName, manufacturerId: e.target.value })
                          }
                          className="w-full px-2 py-1 rounded border border-violet-200 bg-white text-[11px]"
                        >
                          <option value="">-- Manufacturer (Optional) --</option>
                          {visibleManufacturers.map((m) => (
                            <option key={m.id} value={m.id}>{m.name} ({m.country})</option>
                          ))}
                        </select>
                        <UnitSelect
                          compact
                          value={inlineNewTradeName.baseUnit}
                          onChange={(u) =>
                            setInlineNewTradeName({ ...inlineNewTradeName, baseUnit: u })
                          }
                          units={effectiveUnits}
                          setUnits={setUnits}
                          tenantId={tenantId}
                        />
                        <button
                          type="button"
                          onClick={handleSaveInlineTradeName}
                          className="w-full py-1 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                        >
                          Save &amp; Select Trade Name
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Specification & Batch Entry */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">
                      {productType === 'MEDICINE' ? 'Strength' : 'Size / Variant'}
                    </label>
                    <input
                      type="text"
                      value={strength}
                      onChange={(e) => setStrength(e.target.value)}
                      placeholder={productType === 'MEDICINE' ? 'e.g. 500mg' : 'e.g. 400g Tin / Size 4'}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">
                      {productType === 'MEDICINE' ? 'Dosage Form' : 'Item Packaging'}
                    </label>
                    <input
                      type="text"
                      value={dosageForm}
                      onChange={(e) => setDosageForm(e.target.value)}
                      placeholder={productType === 'MEDICINE' ? 'Capsule, Tablet, Syrup...' : 'Can, Pack, Device...'}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <UnitSelect
                      label="Measure Unit"
                      required
                      value={baseUnit}
                      onChange={setBaseUnit}
                      units={effectiveUnits}
                      setUnits={setUnits}
                      tenantId={tenantId}
                    />
                  </div>

                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">
                    Batch / Lot Number {trackBatchRequired ? '*' : '(Optional)'}
                  </label>
                  <input
                    type="text"
                    required={trackBatchRequired}
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    placeholder={trackBatchRequired ? 'e.g. AMX-26-098' : 'STD-LOT'}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono font-bold focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">
                    Quantity ({baseUnit || 'Unit'}s) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-emerald-800"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Unit Cost (ETB)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={costPrice}
                    onChange={(e) => setCostPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Unit Sell Price (ETB)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Mfg Date</label>
                  <input
                    type="date"
                    value={manufactureDate}
                    onChange={(e) => setManufactureDate(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">
                    Expiry Date {trackExpiryRequired ? '*' : '(Optional)'}
                  </label>
                  <input
                    type="date"
                    required={trackExpiryRequired}
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Invoice / Reference #</label>
                  <input
                    type="text"
                    value={invoiceRef}
                    onChange={(e) => setInvoiceRef(e.target.value)}
                    placeholder="e.g. INV-EPSS-2026-109"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Receipt verification notes..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-xs cursor-pointer flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {manualMatchPreview.status === 'UPDATED_EXISTING_BATCH'
                      ? 'Update Batch Inventory Qty'
                      : 'Register Item & Batch to Store'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Upload Zone (Supports Drag & Drop + Image & PDF Table Scanning) */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!ocrDragActive) setOcrDragActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOcrDragActive(false);
                }}
                onDrop={handleOcrDrop}
                className={`border-2 border-dashed rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors ${
                  ocrDragActive
                    ? 'border-emerald-600 bg-emerald-100/70'
                    : 'border-emerald-300 bg-emerald-50/40'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-slate-900 text-sm">
                      Upload or Drop Supplier Invoice, GRN, or Receipt Table (Image / PDF)
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Automatically scans invoice tables from PNG, JPG, WebP, or PDF attachments—extracting{' '}
                      <strong className="text-slate-800">Trade Name, Batch Number, Expiry Date, and Quantity</strong>{' '}
                      for one-click Store registration.
                    </p>
                    {ocrFileName && (
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                          <FileText className="w-3 h-3" />
                          {ocrIsPdf ? 'PDF' : 'IMG'} • {ocrFileName}
                        </span>
                        {ocrSummary && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 bg-sky-100 px-2 py-0.5 rounded">
                            {ocrSummary.rowCount} table row{ocrSummary.rowCount === 1 ? '' : 's'} extracted
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,application/pdf"
                    onChange={handleOcrFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={ocrLoading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                  >
                    {ocrLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Scanning Table...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        <span>{ocrRows.length > 0 ? 'Scan Another Document' : 'Upload Image or PDF'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {ocrError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{ocrError}</span>
                </div>
              )}

              {ocrSummary && ocrRows.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[11px]">
                  <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/80">
                    <div className="text-[10px] uppercase text-slate-500 font-semibold">Supplier</div>
                    <div className="font-bold text-slate-800 truncate" title={ocrSummary.supplierName || 'Not printed'}>
                      {ocrSummary.supplierName || '—'}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/80">
                    <div className="text-[10px] uppercase text-slate-500 font-semibold">Invoice / Ref #</div>
                    <div className="font-mono font-bold text-slate-800 truncate">
                      {ocrSummary.invoiceNumber || '—'}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/80">
                    <div className="text-[10px] uppercase text-slate-500 font-semibold">Table Rows &amp; Qty</div>
                    <div className="font-bold text-emerald-700">
                      {ocrRows.length} items • {ocrRows.reduce((s, r) => s + (Number(r.quantity) || 0), 0).toLocaleString()} units
                    </div>
                  </div>
                  <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/80">
                    <div className="text-[10px] uppercase text-slate-500 font-semibold">Batch &amp; Expiry Detected</div>
                    <div className="font-bold text-slate-800">
                      {ocrRows.filter((r) => r.batchNumber.trim()).length}/{ocrRows.length} Batch •{' '}
                      {ocrRows.filter((r) => r.expiryDate).length}/{ocrRows.length} Exp
                    </div>
                  </div>
                </div>
              )}

              {ocrPreviewUrl && (
                <div className="bg-slate-900/5 border border-slate-200 rounded-xl p-2 flex items-center justify-center max-h-40 overflow-hidden">
                  <img
                    src={ocrPreviewUrl}
                    alt="Scanned receipt preview"
                    className="max-h-36 object-contain rounded-lg"
                  />
                </div>
              )}

              {/* Header Metadata for Scanned Receipt */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Extracted Invoice / Receipt #</label>
                  <input
                    type="text"
                    value={invoiceRef}
                    onChange={(e) => setInvoiceRef(e.target.value)}
                    placeholder="Auto-filled from OCR or enter manually"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Receipt Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="OCR receipt verification notes"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              {/* Extracted Editable & Strictly Mappable Table */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <span>Scanned Table Data ({ocrRows.length})</span>
                    </h4>
                    {ocrRows.length > 0 && (
                      <>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          {confirmedReadyOcrRows.length}/{includedOcrRows.length} Confirmed
                        </span>
                        {pendingMappingOrConfirmCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                            {pendingMappingOrConfirmCount} need registered Trade Name &amp; Confirm
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ocrRows.some((r) => r.approved && Boolean(r.matchedProductId)) && (
                      <button
                        type="button"
                        onClick={() =>
                          setOcrRows((prev) =>
                            prev.map((r) =>
                              r.approved && r.matchedProductId
                                ? { ...r, confirmed: !allMatchedConfirmed }
                                : r
                            )
                          )
                        }
                        className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{allMatchedConfirmed ? 'Unconfirm Matched' : 'Confirm All Matched'}</span>
                      </button>
                    )}

                    {ocrRows.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setOcrRows((prev) => prev.map((r) => ({ ...r, approved: !allOcrApproved })))
                        }
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        {allOcrApproved ? <CheckSquare className="w-3.5 h-3.5 text-emerald-600" /> : <Square className="w-3.5 h-3.5" />}
                        <span>{allOcrApproved ? 'Unselect All' : 'Include All Rows'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setOcrRows((prev) => [
                          ...prev,
                          {
                            rowId: `ocr-manual-${Date.now()}`,
                            approved: true,
                            confirmed: false,
                            ocrOriginalBrand: 'Manual Line',
                            ocrOriginalGeneric: '',
                            matchConfidence: 'UNMATCHED',
                            genericName: '',
                            brandName: '',
                            strength: '',
                            dosageForm: 'Tablet',
                            baseUnit: 'Tablet',
                            productType: 'MEDICINE',
                            categoryId: visibleCategories.find((c) => c.isMedicine)?.id,
                            batchNumber: '',
                            expiryDate: '2027-12-31',
                            quantity: 50,
                            costPrice: 5,
                            sellingPrice: 7,
                          },
                        ])
                      }
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Row</span>
                    </button>
                  </div>
                </div>

                {/* Inline Modal/Drawer to Register a Missing Official Trade Name from an OCR Row */}
                {inlineNewTradeName && inlineNewTradeName.targetOcrRowIndex !== null && (
                  <div className="p-3.5 rounded-xl bg-violet-50 border border-violet-300 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-violet-950">
                        Register Official Trade Name for OCR Row #{inlineNewTradeName.targetOcrRowIndex + 1} (Medicine or Non-Medicine)
                      </span>
                      <button
                        type="button"
                        onClick={() => setInlineNewTradeName(null)}
                        className="text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      <div>
                        <label className="font-semibold text-slate-700 mb-1 block text-[11px]">Category *</label>
                        <select
                          value={inlineNewTradeName.categoryId}
                          onChange={(e) => {
                            const newCatId = e.target.value;
                            const cat = visibleCategories.find((c) => c.id === newCatId);
                            setInlineNewTradeName({
                              ...inlineNewTradeName,
                              categoryId: newCatId,
                              genericId: cat?.isMedicine === false ? '' : inlineNewTradeName.genericId,
                              baseUnit: cat?.isMedicine === false ? 'Pcs' : inlineNewTradeName.baseUnit || 'Tablet',
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white text-xs"
                        >
                          {visibleCategories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.isMedicine ? 'Medicine' : 'Non-Medicine'})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 mb-1 block text-[11px]">
                          INN Generic {visibleCategories.find((c) => c.id === inlineNewTradeName.categoryId)?.isMedicine === false ? '(N/A)' : '*'}
                        </label>
                        <select
                          disabled={visibleCategories.find((c) => c.id === inlineNewTradeName.categoryId)?.isMedicine === false}
                          value={inlineNewTradeName.genericId}
                          onChange={(e) =>
                            setInlineNewTradeName({ ...inlineNewTradeName, genericId: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white text-xs disabled:opacity-50"
                        >
                          <option value="">-- Select INN Generic --</option>
                          {visibleGenerics
                            .filter(
                              (g) =>
                                !inlineNewTradeName.categoryId ||
                                !g.categoryId ||
                                categoriesMatch(g.categoryId, inlineNewTradeName.categoryId) ||
                                !visibleGenerics.some((vg) => categoriesMatch(vg.categoryId, inlineNewTradeName.categoryId))
                            )
                            .map((g) => (
                              <option key={g.id} value={g.id}>{g.name}</option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 mb-1 block text-[11px]">Official Brand / Trade Name *</label>
                        <input
                          type="text"
                          value={inlineNewTradeName.brandName}
                          onChange={(e) =>
                            setInlineNewTradeName({ ...inlineNewTradeName, brandName: e.target.value })
                          }
                          placeholder="Enter official registered trade name..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white text-xs font-semibold"
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 mb-1 block text-[11px]">Manufacturer (Optional)</label>
                        <select
                          value={inlineNewTradeName.manufacturerId}
                          onChange={(e) =>
                            setInlineNewTradeName({ ...inlineNewTradeName, manufacturerId: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white text-xs"
                        >
                          <option value="">-- None / Optional --</option>
                          {visibleManufacturers.map((m) => (
                            <option key={m.id} value={m.id}>{m.name} ({m.country})</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <UnitSelect
                          label="Measure Unit"
                          required
                          value={inlineNewTradeName.baseUnit}
                          onChange={(u) => setInlineNewTradeName({ ...inlineNewTradeName, baseUnit: u })}
                          units={effectiveUnits}
                          setUnits={setUnits}
                          tenantId={tenantId}
                        />
                      </div>

                      <div className="flex items-end gap-2">
                        <button
                          type="button"
                          onClick={handleSaveInlineTradeName}
                          className="w-full py-1.5 px-3 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold text-xs cursor-pointer"
                        >
                          Save, Map &amp; Confirm Row
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {ocrRows.length === 0 ? (
                  <div className="p-6 text-center bg-slate-50 border border-slate-200 rounded-xl text-slate-500">
                    Upload an image or PDF invoice attachment above to extract Trade Name, Batch Number, Expiry Date, and Quantity into this table.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-900 text-slate-200 uppercase font-semibold">
                        <tr>
                          <th className="px-2.5 py-2.5 text-center w-10">Incl</th>
                          <th className="px-2.5 py-2.5 min-w-[235px]">Registered Trade Name (Search OCR) *</th>
                          <th className="px-2.5 py-2.5 min-w-[115px]">Confirm *</th>
                          <th className="px-2.5 py-2.5 min-w-[120px]">Batch Number</th>
                          <th className="px-2.5 py-2.5 min-w-[125px]">Expiry Date</th>
                          <th className="px-2.5 py-2.5 w-20">Qty</th>
                          <th className="px-2.5 py-2.5 min-w-[115px]">Unit</th>
                          <th className="px-2.5 py-2.5 min-w-[155px]">Generic / Type</th>
                          <th className="px-2.5 py-2.5 w-20">Cost</th>
                          <th className="px-2.5 py-2.5 w-20">Sell</th>
                          <th className="px-2.5 py-2.5 min-w-[120px]">Store Rule</th>
                          <th className="px-2 py-2.5"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ocrRows.map((row, idx) => {
                          const match = classifyIntakeMatch(
                            row.genericName,
                            row.brandName,
                            row.batchNumber,
                            row.productType || 'MEDICINE'
                          );
                          const batchEmpty = !row.batchNumber.trim();
                          const expiryEmpty = !row.expiryDate;
                          const needsProductSelection = row.approved && !row.matchedProductId;
                          const needsConfirm = row.approved && Boolean(row.matchedProductId) && !row.confirmed;

                          return (
                            <tr
                              key={row.rowId}
                              className={`transition-colors ${
                                !row.approved
                                  ? 'bg-slate-50 opacity-60'
                                  : needsProductSelection
                                  ? 'bg-rose-50/40'
                                  : needsConfirm
                                  ? 'bg-amber-50/40'
                                  : 'bg-white hover:bg-slate-50/70'
                              }`}
                            >
                              <td className="px-2.5 py-2 text-center align-top">
                                <input
                                  type="checkbox"
                                  aria-label={`Include OCR row ${idx + 1}`}
                                  checked={row.approved}
                                  onChange={(e) => updateOcrRow(idx, { approved: e.target.checked })}
                                  className="w-4 h-4 mt-1 accent-emerald-600 cursor-pointer"
                                />
                              </td>

                              <td className="px-2 py-2 align-top">
                                <SearchableCreatableSelect
                                  compact
                                  value={row.matchedProductId}
                                  displayText={row.matchedProductId ? row.brandName : ''}
                                  initialSearchQuery={row.matchedProductId ? '' : row.ocrOriginalBrand}
                                  options={allRegisteredTradeNameOptions}
                                  placeholder={`Search "${row.ocrOriginalBrand}"...`}
                                  searchPlaceholder="Search registered medicines & non-medicines..."
                                  createButtonPrefix="Register new trade name"
                                  onSelect={(opt) => handleMapOcrRowToProduct(idx, opt)}
                                  onClear={() =>
                                    updateOcrRow(idx, {
                                      matchedProductId: undefined,
                                      confirmed: false,
                                      brandName: '',
                                      matchConfidence: 'UNMATCHED',
                                    })
                                  }
                                  onCreateNew={(q) => {
                                    const defaultCat =
                                      row.categoryId ||
                                      visibleCategories.find((c) =>
                                        row.productType === 'GENERAL' ? !c.isMedicine : c.isMedicine
                                      )?.id ||
                                      visibleCategories[0]?.id ||
                                      '';
                                    const guessedGen = row.genericName
                                      ? visibleGenerics.find((g) => normalize(g.name) === normalize(row.genericName))?.id || ''
                                      : '';
                                    setInlineNewTradeName({
                                      targetOcrRowIndex: idx,
                                      brandName: q || row.ocrOriginalBrand || '',
                                      categoryId: defaultCat,
                                      genericId: guessedGen,
                                      manufacturerId: '',
                                      baseUnit: row.baseUnit || (row.productType === 'GENERAL' ? 'Pcs' : 'Tablet'),
                                      strength: row.strength || '',
                                      dosageForm: row.dosageForm || (row.productType === 'GENERAL' ? 'Item' : 'Tablet'),
                                      sellingPrice: row.sellingPrice || 0,
                                    });
                                  }}
                                />
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  <span
                                    className="text-[10px] text-slate-500 truncate max-w-[165px]"
                                    title={`Scanned from receipt: ${row.ocrOriginalBrand}`}
                                  >
                                    OCR: {row.ocrOriginalBrand}
                                  </span>
                                  {row.matchedProductId ? (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                                      <Link2 className="w-2.5 h-2.5" />
                                      {row.matchConfidence === 'EXACT' ? 'Registered' : 'Mapped'}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 text-rose-800">
                                      Select Registered
                                    </span>
                                  )}
                                  {!row.matchedProductId && row.suggestedProductId && row.suggestedBrandName && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleMapOcrRowToProduct(idx, {
                                          id: row.suggestedProductId!,
                                          label: row.suggestedBrandName!,
                                        })
                                      }
                                      className="text-[9px] font-bold text-sky-700 hover:text-sky-900 underline cursor-pointer"
                                      title={`Use suggested match: ${row.suggestedBrandName}`}
                                    >
                                      Use &ldquo;{row.suggestedBrandName}&rdquo;
                                    </button>
                                  )}
                                </div>
                              </td>

                              <td className="px-2 py-2 align-top">
                                {!row.approved ? (
                                  <span className="inline-block px-2 py-1 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
                                    Excluded
                                  </span>
                                ) : !row.matchedProductId ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                                    Pick Trade Name
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => updateOcrRow(idx, { confirmed: !row.confirmed })}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer border transition-colors ${
                                      row.confirmed
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>{row.confirmed ? 'Confirmed' : 'Confirm'}</span>
                                  </button>
                                )}
                              </td>

                              <td className="px-2 py-2 align-top">
                                <input
                                  type="text"
                                  value={row.batchNumber}
                                  onChange={(e) =>
                                    updateOcrRow(idx, {
                                      batchNumber: e.target.value,
                                      ocrBatchMissing: !e.target.value.trim(),
                                    })
                                  }
                                  placeholder="Batch / Lot #"
                                  className={`w-full px-2 py-1 rounded border font-mono font-bold ${
                                    batchEmpty
                                      ? 'border-amber-400 bg-amber-50/70 text-amber-900 placeholder:text-amber-600/80'
                                      : 'border-slate-300 text-slate-900'
                                  }`}
                                />
                                {batchEmpty && (
                                  <div className="text-[9px] text-amber-700 font-medium mt-0.5">
                                    Not printed (auto STD-LOT)
                                  </div>
                                )}
                              </td>

                              <td className="px-2 py-2 align-top">
                                <input
                                  type="date"
                                  value={row.expiryDate || ''}
                                  onChange={(e) =>
                                    updateOcrRow(idx, {
                                      expiryDate: e.target.value,
                                      ocrExpiryMissing: !e.target.value,
                                    })
                                  }
                                  className={`w-full px-2 py-1 rounded border font-medium ${
                                    expiryEmpty
                                      ? 'border-amber-400 bg-amber-50/70 text-amber-900'
                                      : 'border-slate-300 text-slate-900'
                                  }`}
                                />
                                {row.rawExpiryText && row.rawExpiryText !== row.expiryDate && (
                                  <div className="text-[9px] text-slate-500 mt-0.5 font-mono">
                                    Scanned: {row.rawExpiryText}
                                  </div>
                                )}
                              </td>

                              <td className="px-2 py-2 align-top">
                                <input
                                  type="number"
                                  min="1"
                                  value={row.quantity}
                                  onChange={(e) =>
                                    updateOcrRow(idx, { quantity: Math.max(1, parseInt(e.target.value) || 0) })
                                  }
                                  className="w-16 px-2 py-1 rounded border border-emerald-300 bg-emerald-50/40 font-bold text-emerald-900"
                                />
                              </td>

                              <td className="px-2 py-2 align-top">
                                <UnitSelect
                                  compact
                                  value={row.baseUnit || ''}
                                  onChange={(u) => updateOcrRow(idx, { baseUnit: u })}
                                  units={effectiveUnits}
                                  setUnits={setUnits}
                                  tenantId={tenantId}
                                />
                              </td>

                              <td className="px-2 py-2 align-top">
                                {row.productType === 'GENERAL' ? (
                                  <span className="inline-block px-2 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                    Non-Medicine Item
                                  </span>
                                ) : (
                                  <SearchableCreatableSelect
                                    compact
                                    displayText={row.genericName}
                                    options={allGenericOptions}
                                    placeholder="Select Generic (INN)..."
                                    searchPlaceholder="Search INN..."
                                    createButtonPrefix="Add generic"
                                    onSelect={(opt) => updateOcrRow(idx, { genericName: opt.label })}
                                    onCreateNew={(q) => updateOcrRow(idx, { genericName: q })}
                                  />
                                )}
                              </td>

                              <td className="px-2 py-2 align-top">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={row.costPrice}
                                  onChange={(e) =>
                                    updateOcrRow(idx, { costPrice: parseFloat(e.target.value) || 0 })
                                  }
                                  className="w-16 px-2 py-1 rounded border border-slate-300"
                                />
                              </td>

                              <td className="px-2 py-2 align-top">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={row.sellingPrice}
                                  onChange={(e) =>
                                    updateOcrRow(idx, { sellingPrice: parseFloat(e.target.value) || 0 })
                                  }
                                  className="w-16 px-2 py-1 rounded border border-slate-300 font-bold"
                                />
                              </td>

                              <td className="px-2 py-2 align-top">
                                {!row.approved ? (
                                  <span className="inline-block px-2 py-0.5 rounded font-bold text-[10px] bg-slate-100 text-slate-500">
                                    Skipped
                                  </span>
                                ) : !row.matchedProductId ? (
                                  <span className="inline-block px-2 py-0.5 rounded font-bold text-[10px] bg-rose-100 text-rose-700">
                                    Unmapped
                                  </span>
                                ) : (
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                                      match.status === 'UPDATED_EXISTING_BATCH'
                                        ? 'bg-sky-100 text-sky-800'
                                        : match.status === 'NEW_BATCH_EXISTING_PRODUCT'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-violet-100 text-violet-800'
                                    }`}
                                  >
                                    {match.status === 'UPDATED_EXISTING_BATCH'
                                      ? `+${row.quantity} to Batch (${match.existingQty})`
                                      : match.status === 'NEW_BATCH_EXISTING_PRODUCT'
                                      ? 'New Batch'
                                      : 'Register & Add'}
                                  </span>
                                )}
                              </td>

                              <td className="px-2 py-2 text-center align-top">
                                <button
                                  type="button"
                                  onClick={() => setOcrRows((prev) => prev.filter((_, i) => i !== idx))}
                                  className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                                  aria-label="Remove line"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-2 pt-3 border-t border-slate-200">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-700 block">
                    Confirmed OCR Intake Total:{' '}
                    {confirmedReadyOcrRows
                      .reduce((acc, r) => acc + (Number(r.quantity) || 0) * (Number(r.costPrice) || 0), 0)
                      .toLocaleString('en-US', { minimumFractionDigits: 2 })}{' '}
                    ETB ({confirmedReadyOcrRows.length} confirmed item{confirmedReadyOcrRows.length === 1 ? '' : 's'})
                  </span>
                  {pendingMappingOrConfirmCount > 0 && (
                    <span className="text-[11px] font-semibold text-amber-700 block">
                      Select a registered Trade Name and click Confirm on all {pendingMappingOrConfirmCount} remaining included row(s) before adding.
                    </span>
                  )}
                </div>
                <div className="flex flex-col-reverse sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      confirmedReadyOcrRows.length === 0 ||
                      pendingMappingOrConfirmCount > 0 ||
                      ocrLoading
                    }
                    onClick={() => {
                      if (pendingMappingOrConfirmCount > 0) {
                        setFormError(
                          'Every included OCR row must be mapped to a registered Trade Name and confirmed before adding to inventory.'
                        );
                        return;
                      }
                      commitIntakeLines(
                        confirmedReadyOcrRows.map((r) => ({
                          ...r,
                          batchNumber: r.batchNumber.trim() || 'STD-LOT',
                          expiryDate:
                            r.expiryDate || (r.productType === 'GENERAL' ? '2099-12-31' : '2027-12-31'),
                        })),
                        'OCR-INV'
                      );
                    }}
                    className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold shadow-xs cursor-pointer flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm &amp; Update Store Inventory ({confirmedReadyOcrRows.length})</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
