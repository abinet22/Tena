import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  FileSpreadsheet, Download, Upload, Plus, Trash2, Edit3,
  CheckCircle2, Layers, Factory, Truck, Ruler,
  Sparkles, Tag, Search, ChevronLeft, ChevronRight, X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  Category, Generic, Manufacturer, Product, Supplier, Unit, Tenant
} from '../types/pharmacy';
import { EFDA_MASTER_TENANT_ID } from '../data/efdaCatalog';
import {
  syncCreateCategory,
  syncUpdateCategory,
  syncDeleteCategory,
  syncCreateGeneric,
  syncUpdateGeneric,
  syncDeleteGeneric,
  syncCreateProduct,
  syncUpdateProduct,
  syncDeleteProduct,
  syncCreateUnit,
  syncDeleteUnit,
  syncCreateManufacturer,
} from '../utils/masterDataApi';
import { UnitSelect } from './UnitSelect';

interface MasterDataViewProps {
  categories: Category[];
  setCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  generics: Generic[];
  setGenerics: React.Dispatch<React.SetStateAction<Generic[]>>;
  manufacturers: Manufacturer[];
  setManufacturers: React.Dispatch<React.SetStateAction<Manufacturer[]>>;
  suppliers: Supplier[];
  setSuppliers: React.Dispatch<React.SetStateAction<Supplier[]>>;
  units: Unit[];
  setUnits: React.Dispatch<React.SetStateAction<Unit[]>>;
  products?: Product[];
  setProducts?: React.Dispatch<React.SetStateAction<Product[]>>;
  currentTenantId: string;
  currentTenant?: Tenant;
  tenants?: Tenant[];
  onSelectTenant?: (tenant: Tenant) => void;
  isPlatformAdmin?: boolean;
  language: 'en' | 'am';
}

type MasterTab = 'CATEGORIES' | 'GENERICS' | 'BRANDS' | 'MANUFACTURERS' | 'SUPPLIERS' | 'UNITS';

interface DryRunModalData {
  tab: MasterTab;
  tabLabel: string;
  totalRows: number;
  newCount: number;
  updateCount: number;
  applyImport: () => void;
}

const norm = (s?: string) => (s || '').trim().replace(/\s+/g, ' ').toLowerCase();

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  categories,
  setCategories,
  generics,
  setGenerics,
  manufacturers,
  setManufacturers,
  suppliers,
  setSuppliers,
  units,
  setUnits,
  products = [],
  setProducts,
  currentTenantId,
  currentTenant,
  tenants = [],
  isPlatformAdmin = false,
  language,
}) => {
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<MasterTab>('CATEGORIES');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedTenantScope, setSelectedTenantScope] = useState<string>('CURRENT');

  const activeScopeTenantId =
    isPlatformAdmin && selectedTenantScope !== 'CURRENT' && selectedTenantScope !== 'ALL'
      ? selectedTenantScope
      : currentTenantId;

  // Deduplicated visible master lists (tenant-owned + EFDA defaults)
  const displayedCategories = useMemo(() => {
    if (isPlatformAdmin && selectedTenantScope === 'ALL') return categories;
    const map = new Map<string, Category>();
    [
      ...categories.filter((c) => c.tenantId === EFDA_MASTER_TENANT_ID || !c.tenantId),
      ...categories.filter((c) => c.tenantId === activeScopeTenantId),
    ].forEach((c) => {
      const k = norm(c.name);
      if (!k) return;
      if (!map.has(k) || c.tenantId === activeScopeTenantId) map.set(k, c);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [categories, selectedTenantScope, activeScopeTenantId, isPlatformAdmin]);

  const displayedGenerics = useMemo(() => {
    if (isPlatformAdmin && selectedTenantScope === 'ALL') return generics;
    const map = new Map<string, Generic>();
    [
      ...generics.filter((g) => g.tenantId === EFDA_MASTER_TENANT_ID || !g.tenantId),
      ...generics.filter((g) => g.tenantId === activeScopeTenantId),
    ].forEach((g) => {
      const k = norm(g.name);
      if (!k) return;
      if (!map.has(k) || g.tenantId === activeScopeTenantId) map.set(k, g);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [generics, selectedTenantScope, activeScopeTenantId, isPlatformAdmin]);

  const displayedProducts = useMemo(() => {
    if (isPlatformAdmin && selectedTenantScope === 'ALL') return products;
    const map = new Map<string, Product>();
    [
      ...products.filter((p) => p.tenantId === EFDA_MASTER_TENANT_ID || !p.tenantId),
      ...products.filter((p) => p.tenantId === activeScopeTenantId),
    ].forEach((p) => {
      const k = norm(p.brandName);
      if (!k) return;
      if (!map.has(k) || p.tenantId === activeScopeTenantId) map.set(k, p);
    });
    return Array.from(map.values()).sort((a, b) => a.brandName.localeCompare(b.brandName));
  }, [products, selectedTenantScope, activeScopeTenantId, isPlatformAdmin]);

  const displayedManufacturers = useMemo(() => {
    if (isPlatformAdmin && selectedTenantScope === 'ALL') return manufacturers;
    const map = new Map<string, Manufacturer>();
    [
      ...manufacturers.filter((m) => m.tenantId === EFDA_MASTER_TENANT_ID || !m.tenantId || m.tenantId === 't-abyssinia'),
      ...manufacturers.filter((m) => m.tenantId === activeScopeTenantId),
    ].forEach((m) => {
      const k = norm(m.name);
      if (!k) return;
      if (!map.has(k) || m.tenantId === activeScopeTenantId) map.set(k, m);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [manufacturers, selectedTenantScope, activeScopeTenantId, isPlatformAdmin]);

  const displayedUnits = useMemo(() => {
    const map = new Map<string, Unit>();
    units.forEach((u) => {
      const k = norm(u.name);
      if (!k) return;
      if (!map.has(k) || u.tenantId === currentTenantId) map.set(k, u);
    });
    return Array.from(map.values());
  }, [units, currentTenantId]);

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const genericById = useMemo(() => new Map(generics.map((g) => [g.id, g])), [generics]);
  const mfrById = useMemo(() => new Map(manufacturers.map((m) => [m.id, m])), [manufacturers]);

  const resolveCategoryName = (catId?: string): string => {
    if (!catId) return '—';
    return categoryById.get(catId)?.name || '—';
  };

  // Match category by ID or equivalent name (e.g. cat-antibiotics <-> efda-cat-antibiotics)
  const categoriesMatch = (catIdA?: string, catIdB?: string): boolean => {
    if (!catIdA || !catIdB) return false;
    if (catIdA === catIdB) return true;
    const a = categoryById.get(catIdA);
    const b = categoryById.get(catIdB);
    return !!(a && b && norm(a.name) === norm(b.name));
  };

  // ----------------------------------------------------
  // Category Form State
  // ----------------------------------------------------
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catIsMedicine, setCatIsMedicine] = useState(true);
  const [catTrackBatch, setCatTrackBatch] = useState(true);
  const [catTrackExpiry, setCatTrackExpiry] = useState(true);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');
  const [editCatIsMedicine, setEditCatIsMedicine] = useState(true);
  const [editCatTrackBatch, setEditCatTrackBatch] = useState(true);
  const [editCatTrackExpiry, setEditCatTrackExpiry] = useState(true);

  // ----------------------------------------------------
  // Generic Form & Filter State (Category-linked)
  // ----------------------------------------------------
  const [genName, setGenName] = useState('');
  const [genCategoryId, setGenCategoryId] = useState('');
  const [genClass, setGenClass] = useState('');
  const [genPreg, setGenPreg] = useState<'A' | 'B' | 'C' | 'D' | 'X'>('B');
  const [editingGeneric, setEditingGeneric] = useState<Generic | null>(null);
  const [genSearch, setGenSearch] = useState('');
  const [genFilterCategory, setGenFilterCategory] = useState('ALL');
  const [genPage, setGenPage] = useState(1);

  useEffect(() => {
    if (!genCategoryId && displayedCategories.length > 0) {
      const firstMed = displayedCategories.find((c) => c.isMedicine) || displayedCategories[0];
      if (firstMed) setGenCategoryId(firstMed.id);
    }
  }, [displayedCategories, genCategoryId]);

  useEffect(() => {
    setGenPage(1);
  }, [genSearch, genFilterCategory]);

  const filteredGenerics = useMemo(() => {
    const q = norm(genSearch);
    return displayedGenerics.filter((g) => {
      if (genFilterCategory !== 'ALL' && !categoriesMatch(g.categoryId, genFilterCategory)) {
        return false;
      }
      if (!q) return true;
      const catNameStr = resolveCategoryName(g.categoryId).toLowerCase();
      return (
        g.name.toLowerCase().includes(q) ||
        (g.therapeuticClass || '').toLowerCase().includes(q) ||
        catNameStr.includes(q)
      );
    });
  }, [displayedGenerics, genFilterCategory, genSearch, categoryById]);

  const GEN_PAGE_SIZE = 20;
  const genTotalPages = Math.max(1, Math.ceil(filteredGenerics.length / GEN_PAGE_SIZE));
  const paginatedGenerics = useMemo(() => {
    const start = (genPage - 1) * GEN_PAGE_SIZE;
    return filteredGenerics.slice(start, start + GEN_PAGE_SIZE);
  }, [filteredGenerics, genPage]);

  // ----------------------------------------------------
  // Brand / Trade Name Form & Filter State
  // ----------------------------------------------------
  const [brandCategoryId, setBrandCategoryId] = useState('');
  const [brandGenericId, setBrandGenericId] = useState('');
  const [brandNameInput, setBrandNameInput] = useState('');
  const [brandMfrId, setBrandMfrId] = useState('');
  const [brandUnit, setBrandUnit] = useState('Tablet');
  const [brandStrength, setBrandStrength] = useState('');
  const [brandPrice, setBrandPrice] = useState<string>('');
  const [editingBrand, setEditingBrand] = useState<Product | null>(null);
  const [brandSearch, setBrandSearch] = useState('');
  const [brandFilterCategory, setBrandFilterCategory] = useState('ALL');
  const [brandTypeFilter, setBrandTypeFilter] = useState<'ALL' | 'MEDICINE' | 'GENERAL'>('ALL');
  const [brandPage, setBrandPage] = useState(1);

  const selectedBrandCat = useMemo(
    () => (brandCategoryId ? categoryById.get(brandCategoryId) : undefined),
    [brandCategoryId, categoryById]
  );
  const isBrandMedicine = selectedBrandCat ? selectedBrandCat.isMedicine : true;

  const genericsForBrandForm = useMemo(() => {
    if (!brandCategoryId) return displayedGenerics;
    const matches = displayedGenerics.filter((g) => categoriesMatch(g.categoryId, brandCategoryId));
    return matches.length > 0 ? matches : displayedGenerics;
  }, [displayedGenerics, brandCategoryId]);

  useEffect(() => {
    setBrandPage(1);
  }, [brandSearch, brandFilterCategory, brandTypeFilter]);

  const filteredBrands = useMemo(() => {
    const q = norm(brandSearch);
    return displayedProducts.filter((p) => {
      if (brandTypeFilter !== 'ALL' && p.productType !== brandTypeFilter) return false;
      if (brandFilterCategory !== 'ALL' && !categoriesMatch(p.categoryId, brandFilterCategory)) return false;
      if (!q) return true;
      const gName = p.genericId ? genericById.get(p.genericId)?.name || '' : '';
      const cName = resolveCategoryName(p.categoryId);
      const mName = p.manufacturerId ? mfrById.get(p.manufacturerId)?.name || '' : '';
      return (
        p.brandName.toLowerCase().includes(q) ||
        gName.toLowerCase().includes(q) ||
        cName.toLowerCase().includes(q) ||
        mName.toLowerCase().includes(q) ||
        (p.strength || '').toLowerCase().includes(q)
      );
    });
  }, [displayedProducts, brandTypeFilter, brandFilterCategory, brandSearch, genericById, categoryById, mfrById]);

  const BRAND_PAGE_SIZE = 20;
  const brandTotalPages = Math.max(1, Math.ceil(filteredBrands.length / BRAND_PAGE_SIZE));
  const paginatedBrands = useMemo(() => {
    const start = (brandPage - 1) * BRAND_PAGE_SIZE;
    return filteredBrands.slice(start, start + BRAND_PAGE_SIZE);
  }, [filteredBrands, brandPage]);

  // ----------------------------------------------------
  // Manufacturer, Supplier & Unit Form State
  // ----------------------------------------------------
  const [mfrName, setMfrName] = useState('');
  const [mfrCountry, setMfrCountry] = useState('Ethiopia');
  const [mfrContact, setMfrContact] = useState('');

  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('+251 ');
  const [supTin, setSupTin] = useState('');

  const [unitName, setUnitName] = useState('');
  const [unitAbbr, setUnitAbbr] = useState('');
  const [unitIsBase, setUnitIsBase] = useState(true);

  const [dryRunData, setDryRunData] = useState<DryRunModalData | null>(null);

  // ----------------------------------------------------
  // Excel Export Handler
  // ----------------------------------------------------
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    if (activeTab === 'CATEGORIES') {
      const data = displayedCategories.map((c) => ({
        Name: c.name,
        Description: c.description || '',
        Is_Medicine: c.isMedicine ? 'YES' : 'NO',
        Track_Batch: c.trackBatch ? 'YES' : 'NO',
        Track_Expiry: c.trackExpiry ? 'YES' : 'NO',
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Categories');
      XLSX.writeFile(wb, `TenaPharm_Categories_${Date.now()}.xlsx`);
    } else if (activeTab === 'GENERICS') {
      const data = displayedGenerics.map((g) => ({
        Generic_Name: g.name,
        Category: resolveCategoryName(g.categoryId),
        Therapeutic_Class: g.therapeuticClass || '',
        Pregnancy_Category: g.pregnancyCategory || 'B',
        Description: g.description || '',
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Generics');
      XLSX.writeFile(wb, `TenaPharm_Generics_${Date.now()}.xlsx`);
    } else if (activeTab === 'BRANDS') {
      const data = displayedProducts.map((p) => ({
        Brand_Trade_Name: p.brandName,
        Product_Type: p.productType,
        Category: resolveCategoryName(p.categoryId),
        Generic_Name: p.genericId ? genericById.get(p.genericId)?.name || '' : '',
        Manufacturer: p.manufacturerId ? mfrById.get(p.manufacturerId)?.name || '' : '',
        Unit: p.baseUnit,
        Strength: p.strength || p.variantSize || '',
        Selling_Price_ETB: p.standardSellingPrice || 0,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Trade_Names');
      XLSX.writeFile(wb, `TenaPharm_Trade_Names_${Date.now()}.xlsx`);
    } else if (activeTab === 'MANUFACTURERS') {
      const data = displayedManufacturers.map((m) => ({
        Name: m.name,
        Country: m.country,
        Address: m.address || '',
        Contact: m.contact || '',
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Manufacturers');
      XLSX.writeFile(wb, `TenaPharm_Manufacturers_${Date.now()}.xlsx`);
    } else if (activeTab === 'SUPPLIERS') {
      const data = suppliers.map((s) => ({
        Name: s.name,
        TIN_Number: s.tinNumber || '',
        Phone: s.phone,
        Email: s.email || '',
        Balance_Due: s.balanceDue,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Suppliers');
      XLSX.writeFile(wb, `TenaPharm_Suppliers_${Date.now()}.xlsx`);
    } else {
      const data = displayedUnits.map((u) => ({
        Name: u.name,
        Abbreviation: u.abbreviation,
        Is_Base_Unit: u.isBase ? 'YES' : 'NO',
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Units');
      XLSX.writeFile(wb, `TenaPharm_Units_${Date.now()}.xlsx`);
    }
  };

  // ----------------------------------------------------
  // Excel Import Handler with Dry-Run Preview
  // ----------------------------------------------------
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws) as any[];

        if (!data || data.length === 0) {
          setImportStatus(isAm ? 'በፋይሉ ውስጥ ምንም መረጃ አልተገኘም።' : 'No rows found in Excel sheet.');
          return;
        }

        if (activeTab === 'CATEGORIES') {
          let newCount = 0;
          let updateCount = 0;
          const updated = [...categories];
          data.forEach((row, idx) => {
            const rowName = String(row.Name || row['Category Name'] || '').trim();
            if (!rowName) return;
            const existingIdx = updated.findIndex((c) => norm(c.name) === norm(rowName));
            const catItem: Category = {
              id: existingIdx >= 0 ? updated[existingIdx].id : `cat-imp-${Date.now()}-${idx}`,
              tenantId: currentTenantId,
              name: rowName,
              description: row.Description || '',
              isMedicine: String(row.Is_Medicine || 'YES').toUpperCase() === 'YES',
              trackBatch: String(row.Track_Batch || 'YES').toUpperCase() === 'YES',
              trackExpiry: String(row.Track_Expiry || 'YES').toUpperCase() === 'YES',
            };
            if (existingIdx >= 0) {
              updated[existingIdx] = catItem;
              updateCount++;
            } else {
              updated.push(catItem);
              newCount++;
            }
          });
          setDryRunData({
            tab: 'CATEGORIES',
            tabLabel: isAm ? 'ምድቦች' : 'Categories',
            totalRows: data.length,
            newCount,
            updateCount,
            applyImport: () => {
              setCategories(updated);
              setImportStatus(`Upserted categories: ${newCount} created, ${updateCount} updated.`);
              setDryRunData(null);
            },
          });
        } else if (activeTab === 'GENERICS') {
          let newCount = 0;
          let updateCount = 0;
          const updated = [...generics];
          data.forEach((row, idx) => {
            const rowName = String(row.Generic_Name || row['Generic Name'] || row.Name || '').trim();
            if (!rowName) return;
            const catNameCol = String(row.Category || row['Category Name'] || '').trim();
            const matchedCat = catNameCol
              ? displayedCategories.find((c) => norm(c.name) === norm(catNameCol))
              : undefined;
            const existingIdx = updated.findIndex((g) => norm(g.name) === norm(rowName));
            const genItem: Generic = {
              id: existingIdx >= 0 ? updated[existingIdx].id : `gen-imp-${Date.now()}-${idx}`,
              tenantId: currentTenantId,
              categoryId: matchedCat?.id || (existingIdx >= 0 ? updated[existingIdx].categoryId : undefined),
              name: rowName,
              therapeuticClass: row.Therapeutic_Class || row['Therapeutic Class'] || '',
              pregnancyCategory: (row.Pregnancy_Category || 'B') as any,
              description: row.Description || '',
            };
            if (existingIdx >= 0) {
              updated[existingIdx] = genItem;
              updateCount++;
            } else {
              updated.push(genItem);
              newCount++;
            }
          });
          setDryRunData({
            tab: 'GENERICS',
            tabLabel: isAm ? 'ጄኔሪክ ስሞች' : 'INN Generics',
            totalRows: data.length,
            newCount,
            updateCount,
            applyImport: () => {
              setGenerics(updated);
              setImportStatus(`Upserted generics: ${newCount} created, ${updateCount} updated.`);
              setDryRunData(null);
            },
          });
        } else if (activeTab === 'BRANDS' && setProducts) {
          let newCount = 0;
          let updateCount = 0;
          const updated = [...products];
          data.forEach((row, idx) => {
            const rowBrand = String(row.Brand_Trade_Name || row['Trade Name'] || row.Brand || row.Name || '').trim();
            if (!rowBrand) return;
            const catStr = String(row.Category || '').trim();
            const genStr = String(row.Generic_Name || row.Generic || '').trim();
            const mfrStr = String(row.Manufacturer || '').trim();
            const unitStr = String(row.Unit || 'Tablet').trim();
            const matchedCat = displayedCategories.find((c) => norm(c.name) === norm(catStr)) || displayedCategories[0];
            const matchedGen = genStr ? displayedGenerics.find((g) => norm(g.name) === norm(genStr)) : undefined;
            const matchedMfr = mfrStr ? displayedManufacturers.find((m) => norm(m.name) === norm(mfrStr)) : undefined;
            const pType = String(row.Product_Type || '').toUpperCase() === 'GENERAL'
              ? 'GENERAL'
              : matchedCat && !matchedCat.isMedicine
              ? 'GENERAL'
              : 'MEDICINE';

            const existingIdx = updated.findIndex(
              (p) => p.tenantId === currentTenantId && norm(p.brandName) === norm(rowBrand)
            );
            const item: Product = {
              id: existingIdx >= 0 ? updated[existingIdx].id : `prod-imp-${Date.now()}-${idx}`,
              tenantId: currentTenantId,
              productType: pType,
              categoryId: matchedCat?.id || 'cat-antibiotics',
              brandName: rowBrand,
              genericId: pType === 'MEDICINE' ? matchedGen?.id : undefined,
              manufacturerId: matchedMfr?.id,
              strength: String(row.Strength || '').trim() || undefined,
              baseUnit: unitStr || (pType === 'GENERAL' ? 'Pcs' : 'Tablet'),
              standardSellingPrice: Number(row.Selling_Price_ETB) || undefined,
              reorderLevel: 50,
              reorderQuantity: 200,
              isActive: true,
            };
            if (existingIdx >= 0) {
              updated[existingIdx] = { ...updated[existingIdx], ...item };
              updateCount++;
            } else {
              updated.unshift(item);
              newCount++;
            }
          });
          setDryRunData({
            tab: 'BRANDS',
            tabLabel: isAm ? 'ብራንድ / ንግድ ስሞች' : 'Brand / Trade Names',
            totalRows: data.length,
            newCount,
            updateCount,
            applyImport: () => {
              setProducts(updated);
              setImportStatus(`Upserted trade names: ${newCount} created, ${updateCount} updated.`);
              setDryRunData(null);
            },
          });
        } else if (activeTab === 'UNITS') {
          let newCount = 0;
          let updateCount = 0;
          const updated = [...units];
          data.forEach((row, idx) => {
            const rowName = String(row.Name || row.Unit_Name || '').trim();
            if (!rowName) return;
            const existingIdx = updated.findIndex((u) => norm(u.name) === norm(rowName));
            const unitItem: Unit = {
              id: existingIdx >= 0 ? updated[existingIdx].id : `unit-imp-${Date.now()}-${idx}`,
              tenantId: currentTenantId,
              name: rowName,
              abbreviation: String(row.Abbreviation || rowName.slice(0, 4).toLowerCase()).trim(),
              isBase: String(row.Is_Base_Unit || 'YES').toUpperCase() === 'YES',
            };
            if (existingIdx >= 0) {
              updated[existingIdx] = unitItem;
              updateCount++;
            } else {
              updated.push(unitItem);
              newCount++;
            }
          });
          setDryRunData({
            tab: 'UNITS',
            tabLabel: isAm ? 'የመለኪያ አሃዶች' : 'Measurement Units',
            totalRows: data.length,
            newCount,
            updateCount,
            applyImport: () => {
              setUnits(updated);
              setImportStatus(`Upserted units: ${newCount} created, ${updateCount} updated.`);
              setDryRunData(null);
            },
          });
        } else if (activeTab === 'MANUFACTURERS') {
          let newCount = 0;
          let updateCount = 0;
          const updated = [...manufacturers];
          data.forEach((row, idx) => {
            const rowName = String(row.Name || row.Manufacturer_Name || '').trim();
            if (!rowName) return;
            const existingIdx = updated.findIndex((m) => norm(m.name) === norm(rowName));
            const item: Manufacturer = {
              id: existingIdx >= 0 ? updated[existingIdx].id : `mfr-imp-${Date.now()}-${idx}`,
              tenantId: currentTenantId,
              name: rowName,
              country: String(row.Country || 'Ethiopia'),
              address: String(row.Address || ''),
              contact: String(row.Contact || ''),
            };
            if (existingIdx >= 0) {
              updated[existingIdx] = item;
              updateCount++;
            } else {
              updated.push(item);
              newCount++;
            }
          });
          setDryRunData({
            tab: 'MANUFACTURERS',
            tabLabel: isAm ? 'አምራቾች' : 'Manufacturers',
            totalRows: data.length,
            newCount,
            updateCount,
            applyImport: () => {
              setManufacturers(updated);
              setImportStatus(`Upserted manufacturers: ${newCount} created, ${updateCount} updated.`);
              setDryRunData(null);
            },
          });
        } else {
          let newCount = 0;
          let updateCount = 0;
          const updated = [...suppliers];
          data.forEach((row, idx) => {
            const rowName = String(row.Name || row.Supplier_Name || '').trim();
            if (!rowName) return;
            const existingIdx = updated.findIndex((s) => norm(s.name) === norm(rowName));
            const item: Supplier = {
              id: existingIdx >= 0 ? updated[existingIdx].id : `sup-imp-${Date.now()}-${idx}`,
              tenantId: currentTenantId,
              name: rowName,
              tinNumber: String(row.TIN_Number || '').trim() || undefined,
              phone: String(row.Phone || '+251 911 000 000'),
              email: String(row.Email || ''),
              balanceDue: Number(row.Balance_Due) || 0,
            };
            if (existingIdx >= 0) {
              updated[existingIdx] = item;
              updateCount++;
            } else {
              updated.push(item);
              newCount++;
            }
          });
          setDryRunData({
            tab: 'SUPPLIERS',
            tabLabel: isAm ? 'አቅራቢዎች' : 'Suppliers',
            totalRows: data.length,
            newCount,
            updateCount,
            applyImport: () => {
              setSuppliers(updated);
              setImportStatus(`Upserted suppliers: ${newCount} created, ${updateCount} updated.`);
              setDryRunData(null);
            },
          });
        }
      } catch (err: any) {
        setImportStatus(`Error importing Excel: ${err.message}`);
      }
    };
    reader.readAsBinaryString(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ----------------------------------------------------
  // CRUD Handlers (Categories, Generics, Brand/Trade Names, Manufacturers, Suppliers, Units)
  // ----------------------------------------------------
  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const newCat: Category = {
      id: `cat-${Date.now()}`,
      tenantId: currentTenantId,
      name: catName.trim(),
      description: catDesc.trim(),
      isMedicine: catIsMedicine,
      trackBatch: catTrackBatch,
      trackExpiry: catTrackExpiry,
    };
    setCategories((prev) => [newCat, ...prev]);
    syncCreateCategory(newCat);
    setCatName('');
    setCatDesc('');
    setImportStatus(`Category "${newCat.name}" saved.`);
  };

  const handleSaveEditCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editCatName.trim()) return;
    const updated: Category = {
      ...editingCategory,
      name: editCatName.trim(),
      description: editCatDesc.trim(),
      isMedicine: editCatIsMedicine,
      trackBatch: editCatTrackBatch,
      trackExpiry: editCatTrackExpiry,
    };
    setCategories((prev) => prev.map((c) => (c.id === editingCategory.id ? updated : c)));
    syncUpdateCategory(updated);
    setEditingCategory(null);
  };

  const handleDeleteCategory = (catId: string, nameStr: string) => {
    if (!confirm(`Delete category "${nameStr}"?`)) return;
    setCategories((prev) => prev.filter((c) => c.id !== catId));
    syncDeleteCategory(catId);
  };

  const handleSaveGeneric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!genName.trim() || !genCategoryId) return;

    if (editingGeneric) {
      const updated: Generic = {
        ...editingGeneric,
        categoryId: genCategoryId,
        name: genName.trim(),
        therapeuticClass: genClass.trim() || undefined,
        pregnancyCategory: genPreg,
      };
      setGenerics((prev) => prev.map((g) => (g.id === editingGeneric.id ? updated : g)));
      syncUpdateGeneric(updated);
      setEditingGeneric(null);
      setImportStatus(`Updated generic "${updated.name}".`);
    } else {
      const newGen: Generic = {
        id: `gen-${Date.now()}`,
        tenantId: currentTenantId,
        categoryId: genCategoryId,
        name: genName.trim(),
        therapeuticClass: genClass.trim() || undefined,
        pregnancyCategory: genPreg,
      };
      setGenerics((prev) => [newGen, ...prev]);
      syncCreateGeneric(newGen);
      setImportStatus(`Saved generic "${newGen.name}" under ${resolveCategoryName(genCategoryId)}.`);
    }

    setGenName('');
    setGenClass('');
  };

  const handleStartEditGeneric = (g: Generic) => {
    setEditingGeneric(g);
    setGenName(g.name);
    setGenCategoryId(g.categoryId || displayedCategories[0]?.id || '');
    setGenClass(g.therapeuticClass || '');
    setGenPreg(g.pregnancyCategory || 'B');
  };

  const handleDeleteGeneric = (id: string, nameStr: string) => {
    if (!confirm(`Delete generic "${nameStr}"?`)) return;
    setGenerics((prev) => prev.filter((g) => g.id !== id));
    syncDeleteGeneric(id);
  };

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!setProducts || !brandNameInput.trim()) return;

    const chosenGen = brandGenericId ? genericById.get(brandGenericId) : undefined;
    const resolvedCategoryId =
      brandCategoryId ||
      chosenGen?.categoryId ||
      displayedCategories.find((c) => c.isMedicine)?.id ||
      displayedCategories[0]?.id ||
      'cat-antibiotics';
    const resolvedCat = categoryById.get(resolvedCategoryId);
    const pType = resolvedCat && !resolvedCat.isMedicine ? 'GENERAL' : 'MEDICINE';

    if (editingBrand) {
      const updated: Product = {
        ...editingBrand,
        productType: pType,
        categoryId: resolvedCategoryId,
        brandName: brandNameInput.trim(),
        genericId: pType === 'MEDICINE' ? brandGenericId || undefined : undefined,
        manufacturerId: brandMfrId || undefined,
        baseUnit: brandUnit || (pType === 'GENERAL' ? 'Pcs' : 'Tablet'),
        strength: brandStrength.trim() || undefined,
        standardSellingPrice: brandPrice !== '' ? Number(brandPrice) : editingBrand.standardSellingPrice,
      };
      setProducts((prev) => prev.map((p) => (p.id === editingBrand.id ? updated : p)));
      syncUpdateProduct(updated);
      setEditingBrand(null);
      setImportStatus(`Updated trade name "${updated.brandName}".`);
    } else {
      const newProd: Product = {
        id: `prod-${Date.now()}`,
        tenantId: currentTenantId,
        productType: pType,
        categoryId: resolvedCategoryId,
        brandName: brandNameInput.trim(),
        genericId: pType === 'MEDICINE' ? brandGenericId || undefined : undefined,
        manufacturerId: brandMfrId || undefined,
        dosageForm: brandUnit || (pType === 'GENERAL' ? 'Item' : 'Tablet'),
        strength: brandStrength.trim() || undefined,
        baseUnit: brandUnit || (pType === 'GENERAL' ? 'Pcs' : 'Tablet'),
        standardSellingPrice: brandPrice !== '' ? Number(brandPrice) : undefined,
        prescriptionRequired: pType === 'MEDICINE',
        isControlled: false,
        isVatExempt: pType === 'MEDICINE',
        reorderLevel: pType === 'MEDICINE' ? 50 : 15,
        reorderQuantity: pType === 'MEDICINE' ? 200 : 50,
        isActive: true,
      };
      setProducts((prev) => [newProd, ...prev]);
      syncCreateProduct(newProd);
      setImportStatus(`Saved trade name "${newProd.brandName}" (${newProd.baseUnit}).`);
    }

    setBrandNameInput('');
    setBrandStrength('');
    setBrandPrice('');
  };

  const handleStartEditBrand = (p: Product) => {
    setEditingBrand(p);
    setBrandCategoryId(p.categoryId || '');
    setBrandGenericId(p.genericId || '');
    setBrandNameInput(p.brandName);
    setBrandMfrId(p.manufacturerId || '');
    setBrandUnit(p.baseUnit || 'Tablet');
    setBrandStrength(p.strength || p.variantSize || '');
    setBrandPrice(p.standardSellingPrice ? String(p.standardSellingPrice) : '');
  };

  const handleDeleteBrand = (id: string, nameStr: string) => {
    if (!setProducts) return;
    if (!confirm(`Delete trade name "${nameStr}"?`)) return;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    syncDeleteProduct(id);
  };

  const handleAddManufacturer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfrName.trim()) return;
    const item: Manufacturer = {
      id: `mfr-${Date.now()}`,
      tenantId: currentTenantId,
      name: mfrName.trim(),
      country: mfrCountry.trim() || 'Ethiopia',
      contact: mfrContact.trim() || undefined,
    };
    setManufacturers((prev) => [item, ...prev]);
    syncCreateManufacturer(item);
    setMfrName('');
    setMfrContact('');
    setImportStatus(`Manufacturer "${item.name}" saved.`);
  };

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    const item: Supplier = {
      id: `sup-${Date.now()}`,
      tenantId: currentTenantId,
      name: supName.trim(),
      tinNumber: supTin.trim() || undefined,
      phone: supPhone.trim() || '+251 911 000 000',
      balanceDue: 0,
    };
    setSuppliers((prev) => [item, ...prev]);
    setSupName('');
    setSupTin('');
    setImportStatus(`Supplier "${item.name}" saved.`);
  };

  const handleAddUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitName.trim()) return;
    const clean = unitName.trim();
    if (displayedUnits.some((u) => norm(u.name) === norm(clean))) {
      setImportStatus(`Unit "${clean}" already exists.`);
      return;
    }
    const item: Unit = {
      id: `unit-${Date.now()}`,
      tenantId: currentTenantId,
      name: clean,
      abbreviation: unitAbbr.trim() || clean.slice(0, 4).toLowerCase(),
      isBase: unitIsBase,
    };
    setUnits((prev) => [...prev, item]);
    syncCreateUnit(item);
    setUnitName('');
    setUnitAbbr('');
    setImportStatus(`Measurement unit "${item.name}" added.`);
  };

  const handleDeleteUnit = (id: string, nameStr: string) => {
    if (!confirm(`Delete measurement unit "${nameStr}"?`)) return;
    setUnits((prev) => prev.filter((u) => u.id !== id));
    syncDeleteUnit(id);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {isAm ? 'መሰረታዊ ዳታ' : 'Master Data'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAm
              ? 'ምድቦች፣ ጄኔሪክ ስሞች፣ የንግድ ስሞች (Brands)፣ አምራቾች፣ አቅራቢዎች እና የመለኪያ አሃዶች።'
              : 'Configure categories, category-linked INN generics, registered trade names, manufacturers, suppliers, and units.'}
          </p>
        </div>

        {isPlatformAdmin && (
          <select
            value={selectedTenantScope}
            onChange={(e) => setSelectedTenantScope(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-hidden focus:border-emerald-600"
          >
            <option value="CURRENT">Current Pharmacy ({currentTenant?.name || currentTenantId})</option>
            <option value="ALL">All Pharmacies</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.city})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Sub-tabs & Excel Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs flex-wrap w-full xl:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('CATEGORIES')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              activeTab === 'CATEGORIES' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isAm ? 'ምድቦች' : 'Categories'} ({displayedCategories.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('GENERICS')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              activeTab === 'GENERICS' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isAm ? 'ጄኔሪክ ስሞች' : 'INN Generics'} ({displayedGenerics.length})</span>
          </button>

          {setProducts && (
            <button
              type="button"
              onClick={() => setActiveTab('BRANDS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                activeTab === 'BRANDS' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Tag className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isAm ? 'ብራንድ / ንግድ ስሞች' : 'Brand / Trade Names'} ({displayedProducts.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('MANUFACTURERS')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              activeTab === 'MANUFACTURERS' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Factory className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isAm ? 'አምራቾች' : 'Manufacturers'} ({displayedManufacturers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('SUPPLIERS')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              activeTab === 'SUPPLIERS' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Truck className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isAm ? 'አቅራቢዎች' : 'Suppliers'} ({suppliers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('UNITS')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              activeTab === 'UNITS' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Ruler className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isAm ? 'መለኪያ አሃዶች' : 'Units'} ({displayedUnits.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".xlsx, .xls, .csv"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isAm ? 'ኤክሴል አስገባ' : 'Import Excel'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAm ? 'ኤክሴል አውርድ' : 'Export Excel'}</span>
          </button>
        </div>
      </div>

      {/* Status Notice */}
      {importStatus && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-3 rounded-xl text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{importStatus}</span>
          </div>
          <button type="button" onClick={() => setImportStatus(null)} className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Dry-run modal */}
      {dryRunData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900">Excel Import Preview</h3>
              </div>
              <button type="button" onClick={() => setDryRunData(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="text-slate-700">
                <strong className="text-slate-900">{dryRunData.tabLabel}</strong> — {dryRunData.totalRows} rows detected.
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-center">
                  <span className="text-[11px] text-emerald-800 font-semibold block">New Records</span>
                  <span className="text-2xl font-bold text-emerald-900 mt-1 block">+{dryRunData.newCount}</span>
                </div>
                <div className="bg-sky-50 border border-sky-200 p-3 rounded-xl text-center">
                  <span className="text-[11px] text-sky-800 font-semibold block">Updates</span>
                  <span className="text-2xl font-bold text-sky-900 mt-1 block">{dryRunData.updateCount}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setDryRunData(null)} className="px-3 py-1.5 text-slate-600 font-semibold cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={dryRunData.applyImport}
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold cursor-pointer"
                >
                  Confirm Import
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 1. CATEGORIES TAB */}
      {/* ==================================================== */}
      {activeTab === 'CATEGORIES' && (
        <div className="space-y-4">
          <form onSubmit={handleAddCategory} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <h2 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isAm ? 'አዲስ ምድብ ጨምር' : 'Add Category'}</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs items-end">
              <div className="md:col-span-2">
                <label className="font-semibold text-slate-700 mb-1 block">Category Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ophthalmic Drops, Surgical Supplies"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
              <label className="flex items-center gap-2 py-2 cursor-pointer">
                <input type="checkbox" checked={catIsMedicine} onChange={(e) => setCatIsMedicine(e.target.checked)} className="w-4 h-4 text-emerald-600 rounded" />
                <span className="font-medium text-slate-800">Is Medicine</span>
              </label>
              <label className="flex items-center gap-2 py-2 cursor-pointer">
                <input type="checkbox" checked={catTrackBatch} onChange={(e) => setCatTrackBatch(e.target.checked)} className="w-4 h-4 text-emerald-600 rounded" />
                <span className="font-medium text-slate-800">Track Batch</span>
              </label>
              <label className="flex items-center gap-2 py-2 cursor-pointer">
                <input type="checkbox" checked={catTrackExpiry} onChange={(e) => setCatTrackExpiry(e.target.checked)} className="w-4 h-4 text-emerald-600 rounded" />
                <span className="font-medium text-slate-800">Track Expiry</span>
              </label>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button type="submit" className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold text-xs cursor-pointer">
                Save Category
              </button>
            </div>
          </form>

          {editingCategory && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3">
              <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900">Edit Category</h3>
                  <button type="button" onClick={() => setEditingCategory(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <form onSubmit={handleSaveEditCategory} className="p-5 space-y-4 text-xs">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Category Name *</label>
                    <input type="text" required value={editCatName} onChange={(e) => setEditCatName(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Description</label>
                    <input type="text" value={editCatDesc} onChange={(e) => setEditCatDesc(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
                  </div>
                  <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={editCatIsMedicine} onChange={(e) => setEditCatIsMedicine(e.target.checked)} className="w-4 h-4 text-emerald-600 rounded" />
                      <span>Medicine</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={editCatTrackBatch} onChange={(e) => setEditCatTrackBatch(e.target.checked)} className="w-4 h-4 text-emerald-600 rounded" />
                      <span>Batch</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={editCatTrackExpiry} onChange={(e) => setEditCatTrackExpiry(e.target.checked)} className="w-4 h-4 text-emerald-600 rounded" />
                      <span>Expiry</span>
                    </label>
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button type="button" onClick={() => setEditingCategory(null)} className="px-3 py-1.5 text-slate-600 font-semibold cursor-pointer">Cancel</button>
                    <button type="submit" className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold cursor-pointer">Save</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
                  <tr>
                    <th className="px-4 py-3">Category Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Batch Tracking</th>
                    <th className="px-4 py-3">Expiry Tracking</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedCategories.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                      <td className="px-4 py-3 text-slate-700">{c.isMedicine ? 'Medicine' : 'Non-Medicine'}</td>
                      <td className="px-4 py-3 text-slate-700">{c.trackBatch ? 'Required' : 'Optional'}</td>
                      <td className="px-4 py-3 text-slate-700">{c.trackExpiry ? 'Mandatory' : 'Exempt'}</td>
                      <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{c.description || '—'}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategory(c);
                              setEditCatName(c.name);
                              setEditCatDesc(c.description || '');
                              setEditCatIsMedicine(c.isMedicine);
                              setEditCatTrackBatch(c.trackBatch);
                              setEditCatTrackExpiry(c.trackExpiry);
                            }}
                            className="p-1 text-slate-500 hover:text-emerald-700 rounded cursor-pointer"
                            title="Edit category"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(c.id, c.name)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            title="Delete category"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 2. INN GENERICS TAB (WITH CATEGORY SELECTION) */}
      {/* ==================================================== */}
      {activeTab === 'GENERICS' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveGeneric} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                <span>{editingGeneric ? `Edit INN Generic: ${editingGeneric.name}` : 'Add INN Generic'}</span>
              </h2>
              {editingGeneric && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingGeneric(null);
                    setGenName('');
                    setGenClass('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs items-end">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Category *</label>
                <select
                  required
                  value={genCategoryId}
                  onChange={(e) => setGenCategoryId(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-900"
                >
                  <option value="">Select category...</option>
                  {displayedCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.isMedicine ? '(Medicine)' : '(Non-Medicine)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">INN Generic Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ceftriaxone Sodium"
                  value={genName}
                  onChange={(e) => setGenName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Therapeutic Class</label>
                <input
                  type="text"
                  placeholder="e.g. Cephalosporin Antibiotic"
                  value={genClass}
                  onChange={(e) => setGenClass(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Pregnancy Category</label>
                <select
                  value={genPreg}
                  onChange={(e) => setGenPreg(e.target.value as any)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="A">Category A</option>
                  <option value="B">Category B</option>
                  <option value="C">Category C</option>
                  <option value="D">Category D</option>
                  <option value="X">Category X</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button type="submit" className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold text-xs cursor-pointer">
                {editingGeneric ? 'Update Generic' : 'Save Generic'}
              </button>
            </div>
          </form>

          {/* Filter Bar */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search generic name, therapeutic class, or category..."
                value={genSearch}
                onChange={(e) => setGenSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
            <select
              value={genFilterCategory}
              onChange={(e) => setGenFilterCategory(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-700"
            >
              <option value="ALL">All Categories</option>
              {displayedCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
                  <tr>
                    <th className="px-4 py-3">INN Generic Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Therapeutic Class</th>
                    <th className="px-4 py-3 text-center">Pregnancy</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedGenerics.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{g.name}</td>
                      <td className="px-4 py-3 text-slate-700">{resolveCategoryName(g.categoryId)}</td>
                      <td className="px-4 py-3 text-slate-600">{g.therapeuticClass || 'Standard'}</td>
                      <td className="px-4 py-3 text-center font-medium text-slate-700">Cat {g.pregnancyCategory || 'B'}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button type="button" onClick={() => handleStartEditGeneric(g)} className="p-1 text-slate-500 hover:text-emerald-700 rounded cursor-pointer" title="Edit generic">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleDeleteGeneric(g.id, g.name)} className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer" title="Delete generic">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredGenerics.length > GEN_PAGE_SIZE && (
              <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {genPage} of {genTotalPages} ({filteredGenerics.length} generics)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={genPage <= 1}
                    onClick={() => setGenPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={genPage >= genTotalPages}
                    onClick={() => setGenPage((p) => Math.min(genTotalPages, p + 1))}
                    className="p-1 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 3. BRAND / TRADE NAMES TAB */}
      {/* ==================================================== */}
      {activeTab === 'BRANDS' && setProducts && (
        <div className="space-y-4">
          <form onSubmit={handleSaveBrand} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                <span>{editingBrand ? `Edit Trade Name: ${editingBrand.brandName}` : 'Add Brand / Trade Name'}</span>
              </h2>
              {editingBrand && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBrand(null);
                    setBrandNameInput('');
                    setBrandStrength('');
                    setBrandPrice('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs items-end">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Category *</label>
                <select
                  required
                  value={brandCategoryId}
                  onChange={(e) => {
                    const newCatId = e.target.value;
                    setBrandCategoryId(newCatId);
                    const catObj = categoryById.get(newCatId);
                    if (catObj && !catObj.isMedicine) {
                      setBrandGenericId('');
                      if (brandUnit === 'Tablet' || brandUnit === 'Capsule') setBrandUnit('Pcs');
                    } else if (brandGenericId) {
                      const curGen = genericById.get(brandGenericId);
                      if (curGen?.categoryId && !categoriesMatch(curGen.categoryId, newCatId)) {
                        setBrandGenericId('');
                      }
                    }
                  }}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-900"
                >
                  <option value="">Select category...</option>
                  {displayedCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.isMedicine ? '(Medicine)' : '(Non-Medicine)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">
                  INN Generic Name {isBrandMedicine ? '*' : '(Not required)'}
                </label>
                <select
                  required={isBrandMedicine}
                  disabled={!isBrandMedicine}
                  value={brandGenericId}
                  onChange={(e) => {
                    const gId = e.target.value;
                    setBrandGenericId(gId);
                    const gObj = genericById.get(gId);
                    if (gObj?.categoryId && !brandCategoryId) {
                      setBrandCategoryId(gObj.categoryId);
                    }
                  }}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">{isBrandMedicine ? 'Select generic name...' : 'Non-medicine item'}</option>
                  {genericsForBrandForm.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Brand / Trade Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amoxil 500mg Capsule, Surgical Gloves"
                  value={brandNameInput}
                  onChange={(e) => setBrandNameInput(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Manufacturer (Optional)</label>
                <select
                  value={brandMfrId}
                  onChange={(e) => setBrandMfrId(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">-- Optional / None --</option>
                  {displayedManufacturers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.country})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <UnitSelect
                  label="Measure Unit *"
                  required
                  value={brandUnit}
                  onChange={setBrandUnit}
                  units={displayedUnits}
                  setUnits={setUnits}
                  tenantId={currentTenantId}
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Strength / Size (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 500mg, 100ml, Box of 100"
                  value={brandStrength}
                  onChange={(e) => setBrandStrength(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Default Sell Price (ETB)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Optional"
                  value={brandPrice}
                  onChange={(e) => setBrandPrice(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button type="submit" className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold text-xs cursor-pointer">
                {editingBrand ? 'Update Trade Name' : 'Save Brand / Trade Name'}
              </button>
            </div>
          </form>

          {/* Search & Filter Bar */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search trade name, generic, manufacturer, or category..."
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300"
              />
            </div>

            <select
              value={brandFilterCategory}
              onChange={(e) => setBrandFilterCategory(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-700"
            >
              <option value="ALL">All Categories</option>
              {displayedCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
              {(['ALL', 'MEDICINE', 'GENERAL'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBrandTypeFilter(t)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    brandTypeFilter === t ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {t === 'ALL' ? 'All' : t === 'MEDICINE' ? 'Medicines' : 'Non-Medicine'}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
                  <tr>
                    <th className="px-4 py-3">Brand / Trade Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">INN Generic</th>
                    <th className="px-4 py-3">Manufacturer</th>
                    <th className="px-4 py-3">Unit</th>
                    <th className="px-4 py-3 text-right">Default Price</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedBrands.map((p) => {
                    const gen = p.genericId ? genericById.get(p.genericId) : undefined;
                    const mfr = p.manufacturerId ? mfrById.get(p.manufacturerId) : undefined;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{p.brandName}</div>
                          {p.strength && <div className="text-[11px] text-slate-500">{p.strength}</div>}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{resolveCategoryName(p.categoryId)}</td>
                        <td className="px-4 py-3 text-slate-700">
                          {p.productType === 'GENERAL' ? 'Non-Medicine Item' : gen?.name || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{mfr?.name || '—'}</td>
                        <td className="px-4 py-3 font-medium text-slate-800">{p.baseUnit}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-800">
                          {p.standardSellingPrice ? `${p.standardSellingPrice.toFixed(2)} ETB` : '—'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button type="button" onClick={() => handleStartEditBrand(p)} className="p-1 text-slate-500 hover:text-emerald-700 rounded cursor-pointer" title="Edit trade name">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => handleDeleteBrand(p.id, p.brandName)} className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer" title="Delete trade name">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredBrands.length > BRAND_PAGE_SIZE && (
              <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {brandPage} of {brandTotalPages} ({filteredBrands.length} registered trade names)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={brandPage <= 1}
                    onClick={() => setBrandPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={brandPage >= brandTotalPages}
                    onClick={() => setBrandPage((p) => Math.min(brandTotalPages, p + 1))}
                    className="p-1 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 4. MANUFACTURERS TAB */}
      {/* ==================================================== */}
      {activeTab === 'MANUFACTURERS' && (
        <div className="space-y-4">
          <form onSubmit={handleAddManufacturer} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <h2 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>Add Manufacturer</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs items-end">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Manufacturer Name *</label>
                <input type="text" required value={mfrName} onChange={(e) => setMfrName(e.target.value)} placeholder="e.g. Sansheng Pharmaceuticals" className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Country</label>
                <input type="text" value={mfrCountry} onChange={(e) => setMfrCountry(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Contact (Optional)</label>
                <input type="text" value={mfrContact} onChange={(e) => setMfrContact(e.target.value)} placeholder="+251 ..." className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button type="submit" className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold text-xs cursor-pointer">
                Save Manufacturer
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
                  <tr>
                    <th className="px-4 py-3">Manufacturer Name</th>
                    <th className="px-4 py-3">Country</th>
                    <th className="px-4 py-3">Address</th>
                    <th className="px-4 py-3">Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedManufacturers.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{m.name}</td>
                      <td className="px-4 py-3 text-slate-700">{m.country}</td>
                      <td className="px-4 py-3 text-slate-500">{m.address || '—'}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{m.contact || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 5. SUPPLIERS TAB */}
      {/* ==================================================== */}
      {activeTab === 'SUPPLIERS' && (
        <div className="space-y-4">
          <form onSubmit={handleAddSupplier} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <h2 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>Add Supplier</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs items-end">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Supplier Name *</label>
                <input type="text" required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="e.g. Droga Pharma Import PLC" className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Phone *</label>
                <input type="text" required value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">TIN Number (Optional)</label>
                <input type="text" value={supTin} onChange={(e) => setSupTin(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono" />
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button type="submit" className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold text-xs cursor-pointer">
                Save Supplier
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
                  <tr>
                    <th className="px-4 py-3">Supplier Name</th>
                    <th className="px-4 py-3">TIN Number</th>
                    <th className="px-4 py-3">Contact Person</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Outstanding Payables</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{s.name}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{s.tinNumber || '—'}</td>
                      <td className="px-4 py-3 text-slate-700">{s.contactPerson || '—'}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">{s.phone}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                        {s.balanceDue.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 6. MEASUREMENT UNITS TAB */}
      {/* ==================================================== */}
      {activeTab === 'UNITS' && (
        <div className="space-y-4">
          <form onSubmit={handleAddUnit} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <h2 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>Add Measurement Unit (Tablet, Pcs, Strip, Bottle, etc.)</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs items-end">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Unit Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tablet, Pcs, Strip, Vial"
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Abbreviation</label>
                <input
                  type="text"
                  placeholder="e.g. tab, pcs, str"
                  value={unitAbbr}
                  onChange={(e) => setUnitAbbr(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <label className="flex items-center gap-2 py-2 cursor-pointer">
                <input type="checkbox" checked={unitIsBase} onChange={(e) => setUnitIsBase(e.target.checked)} className="w-4 h-4 text-emerald-600 rounded" />
                <span className="font-medium text-slate-800">Base Dispensing Unit</span>
              </label>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button type="submit" className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold text-xs cursor-pointer">
                Save Unit
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-semibold">
                  <tr>
                    <th className="px-4 py-3">Unit Name</th>
                    <th className="px-4 py-3">Abbreviation</th>
                    <th className="px-4 py-3">Classification</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedUnits.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">{u.abbreviation}</td>
                      <td className="px-4 py-3 text-slate-600">{u.isBase ? 'Base Dispensing Unit' : 'Packaging Multiplier'}</td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteUnit(u.id, u.name)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                          title="Delete unit"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
