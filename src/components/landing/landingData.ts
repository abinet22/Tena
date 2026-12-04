import { SubscriptionPlan } from '../../types/pharmacy';

export interface InvoiceLinePreview {
  id: string;
  medicine: string;
  batch: string;
  expiry: string;
  qty: string;
  unitCost: number;
}

export const SAMPLE_INVOICE_LINES: InvoiceLinePreview[] = [
  {
    id: 'inv-1',
    medicine: 'Amoxicillin 500mg Caps',
    batch: 'AMX-26-409',
    expiry: '2028-04-30',
    qty: '40 Boxes',
    unitCost: 145,
  },
  {
    id: 'inv-2',
    medicine: 'Omeprazole 20mg DR',
    batch: 'OMP-26-112',
    expiry: '2027-09-15',
    qty: '25 Boxes',
    unitCost: 128,
  },
  {
    id: 'inv-3',
    medicine: 'Paracetamol 500mg Tabs',
    batch: 'PCM-26-884',
    expiry: '2028-11-30',
    qty: '60 Boxes',
    unitCost: 42,
  },
  {
    id: 'inv-4',
    medicine: 'Metformin 850mg Tabs',
    batch: 'MET-26-305',
    expiry: '2027-07-20',
    qty: '30 Boxes',
    unitCost: 96,
  },
];

export interface FefoBatchSample {
  id: string;
  rank: number;
  batchNumber: string;
  expiryLabel: string;
  daysLeft: number;
  qtyPacks: number;
  location: string;
  status: 'NEAR_EXPIRY' | 'HEALTHY';
  tooltipEn: string;
  tooltipAm: string;
}

export const FEFO_SHELF_BATCHES: FefoBatchSample[] = [
  {
    id: 'fefo-1',
    rank: 1,
    batchNumber: 'AMX-25-118',
    expiryLabel: '28 days · 2027-01-01',
    daysLeft: 28,
    qtyPacks: 18,
    location: 'Bole Main Counter · Shelf A2',
    status: 'NEAR_EXPIRY',
    tooltipEn: 'Near-Expiry (under 30 days): Automatically locked to #1 at POS so cashiers dispense this batch before newer stock expires.',
    tooltipAm: 'ሊያልቅ የተቃረበ (ከ30 ቀን በታች)፦ አዲሱ ስቶክ ከመሸጡ በፊት ይህ ባች በPOS ቅድሚያ እንዲሸጥ ተደርጓል።',
  },
  {
    id: 'fefo-2',
    rank: 2,
    batchNumber: 'AMX-26-290',
    expiryLabel: '214 days · 2027-07-06',
    daysLeft: 214,
    qtyPacks: 64,
    location: 'Bole Main Counter · Shelf A2',
    status: 'HEALTHY',
    tooltipEn: 'Healthy Stock (7+ months left): Held in queue #2 until batch AMX-25-118 clears completely.',
    tooltipAm: 'ጤናማ ስቶክ (ከ7 ወር በላይ)፦ የመጀመሪያው ባች እስኪያልቅ ድረስ በተራ #2 ላይ ተይዟል።',
  },
  {
    id: 'fefo-3',
    rank: 3,
    batchNumber: 'AMX-26-409',
    expiryLabel: '512 days · 2028-04-30',
    daysLeft: 512,
    qtyPacks: 120,
    location: 'Bole Quarantine Store',
    status: 'HEALTHY',
    tooltipEn: 'Fresh Wholesale Arrival: Stored in reserve warehouse for automated branch replenishment.',
    tooltipAm: 'አዲስ የገባ ስቶክ፦ ለቅርንጫፍ መሙያ በዋናው መጋዘን ውስጥ ተቀምጧል።',
  },
];

export interface ExplorerBatchGuardItem {
  id: string;
  medicine: string;
  batchNumber: string;
  expiryDate: string;
  daysDelta: number;
  packsRemaining: number;
  branch: string;
  status: 'HEALTHY' | 'EXPIRING_SOON' | 'EXPIRED_BLOCKED';
}

export const EXPLORER_GUARD_BATCHES: ExplorerBatchGuardItem[] = [
  {
    id: 'gb-1',
    medicine: 'Ciprofloxacin 500mg Tabs',
    batchNumber: 'CIP-24-008',
    expiryDate: '2026-11-16',
    daysDelta: -18,
    packsRemaining: 9,
    branch: 'Bole Main Branch',
    status: 'EXPIRED_BLOCKED',
  },
  {
    id: 'gb-2',
    medicine: 'Amoxicillin 500mg Caps',
    batchNumber: 'AMX-25-118',
    expiryDate: '2026-12-26',
    daysDelta: 22,
    packsRemaining: 18,
    branch: 'Bole Main Branch',
    status: 'EXPIRING_SOON',
  },
  {
    id: 'gb-3',
    medicine: 'Azithromycin 500mg Tabs',
    batchNumber: 'AZM-26-512',
    expiryDate: '2027-09-18',
    daysDelta: 288,
    packsRemaining: 45,
    branch: 'Megenagna Branch',
    status: 'HEALTHY',
  },
  {
    id: 'gb-4',
    medicine: 'Insulin Glargine Pen',
    batchNumber: 'INS-24-091',
    expiryDate: '2026-11-29',
    daysDelta: -5,
    packsRemaining: 4,
    branch: 'Bole Main Branch',
    status: 'EXPIRED_BLOCKED',
  },
  {
    id: 'gb-5',
    medicine: 'Omeprazole 20mg DR',
    batchNumber: 'OMP-26-112',
    expiryDate: '2026-12-29',
    daysDelta: 25,
    packsRemaining: 24,
    branch: 'Megenagna Branch',
    status: 'EXPIRING_SOON',
  },
];

export interface PricingTierConfig {
  id: string;
  planId: SubscriptionPlan;
  name: string;
  nameAm: string;
  badge?: string;
  badgeAm?: string;
  description: string;
  descriptionAm: string;
  baseMonthlyEtb: number;
  perExtraBranchEtb: number;
  includedBranches: number;
  maxBranchesRecommended: number;
  features: string[];
  featuresAm: string[];
}

export const PRICING_TIERS: PricingTierConfig[] = [
  {
    id: 'starter',
    planId: 'STARTER',
    name: 'Starter',
    nameAm: 'መጀመሪያ (Starter)',
    description: 'Single-counter pharmacy control with batch and expiry safety.',
    descriptionAm: 'ለአንድ ፋርማሲ የPOS ሽያጭ፣ የባች እና የማብቂያ ቀን ቁጥጥር።',
    baseMonthlyEtb: 2500,
    perExtraBranchEtb: 1400,
    includedBranches: 1,
    maxBranchesRecommended: 1,
    features: [
      'Core POS with barcode & search checkout',
      'Batch number & FEFO expiry tracking',
      'Basic daily sales & stock value reports',
      '1 pharmacy branch + 1 store room',
    ],
    featuresAm: [
      'ፈጣን የPOS መሸጫ እና ባርኮድ ፍለጋ',
      'የባች ቁጥር እና FEFO የማብቂያ ቀን መከታተያ',
      'ዕለታዊ የሽያጭ እና የስቶክ ሪፖርቶች',
      '1 የፋርማሲ ቅርንጫፍ እና 1 መጋዘን',
    ],
  },
  {
    id: 'growth',
    planId: 'PROFESSIONAL',
    name: 'Growth',
    nameAm: 'ግሮውዝ (Growth)',
    badge: 'Most Popular',
    badgeAm: 'ተመራጭ',
    description: 'AI invoice intake, FEFO blocking, staff roles, and mobile money.',
    descriptionAm: 'በAI የደረሰኝ ቅበላ፣ FEFO እገዳ፣ የሰራተኛ ሚና እና ቴሌብር/ሲቢኢ ማስታረቂያ።',
    baseMonthlyEtb: 4900,
    perExtraBranchEtb: 1200,
    includedBranches: 2,
    maxBranchesRecommended: 5,
    features: [
      'AI wholesaler invoice PDF & image extraction',
      'Automatic expired-batch POS checkout blocking',
      'Role-based staff permissions & audit trail',
      'Telebirr & CBE Birr payment reconciliation',
    ],
    featuresAm: [
      'የአቅራቢ ደረሰኝ ምስል/PDF በAI ወደ ስቶክ ማስገባት',
      'ጊዜ ያለፈበት ባች በPOS እንዳይሸጥ ራስ-ሰር እገዳ',
      'የሰራተኞች የፈቃድ ቁጥጥር እና ኦዲት መዝገብ',
      'የቴሌብር እና ሲቢኢ ብር ክፍያ ማስታረቂያ',
    ],
  },
  {
    id: 'enterprise',
    planId: 'ENTERPRISE',
    name: 'Enterprise',
    nameAm: 'ኢንተርፕራይዝ (Enterprise)',
    description: 'Hospital pharmacies and multi-branch retail chains at full scale.',
    descriptionAm: 'ለሆስፒታል ፋርማሲዎች እና ሰፊ የፋርማሲ ሰንሰለቶች የተዘጋጀ።',
    baseMonthlyEtb: 9500,
    perExtraBranchEtb: 900,
    includedBranches: 6,
    maxBranchesRecommended: 10,
    features: [
      'Unlimited pharmacy branches & store rooms',
      'Centralized warehouse-to-branch transfers',
      'Custom EFDA compliance & financial audit exports',
      'Dedicated 24/7 Ethiopian team onboarding',
    ],
    featuresAm: [
      'ያልተገደቡ የፋርማሲ ቅርንጫፎች እና መጋዘኖች',
      'ከማዕከላዊ መጋዘን ወደ ቅርንጫፎች የእቃ ዝውውር',
      'የEFDA ፍተሻ እና የፋይናንስ ሪፖርት ኤክስፖርት',
      'ልዩ 24/7 የባለሙያ ድጋፍ እና ስልጠና',
    ],
  },
];

export interface FaqEntry {
  id: string;
  q: string;
  qAm: string;
  a: string;
  aAm: string;
}

export const PHARMACY_FAQS: FaqEntry[] = [
  {
    id: 'offline',
    q: 'Does it work if internet drops briefly?',
    qAm: 'ኢንተርኔት ለአጭር ጊዜ ቢቋረጥ ይሰራል?',
    a: 'Yes. Counter checkout, local catalog search, and active shelf stock balances stay cached in your browser and queue receipts safely, syncing automatically with your branch database the moment connectivity returns.',
    aAm: 'አዎ ይሰራል። የመሸጫ (POS)፣ የመድሃኒት ፍለጋ እና የመሸጫ ስቶክ በአካባቢው ስለሚያዝ ኢንተርኔት ሲመለስ መረጃውን በራስ-ሰር ከቅርንጫፉ ጋር ያስተካክላል።',
  },
  {
    id: 'excel',
    q: 'Can I import my existing Excel stock?',
    qAm: 'ቀድሞ በኤክሴል (Excel) ያለኝን ስቶክ ማስገባት እችላለሁ?',
    a: 'Yes. You can download our starter Excel templates or upload your existing sheet into Master Data to bulk-import Categories, INN Generics, Brand/Trade Names, Batch Numbers, Expiry Dates, and Quantities.',
    aAm: 'አዎ። በMaster Data በኩል ያለዎትን የኤክሴል ፋይል በመጫን ምድቦችን፣ ጀነሪክ ስሞችን፣ የንግድ ስሞችን፣ ባች እና ማብቂያ ቀናትን በአንድ ጊዜ ማስገባት ይችላሉ።',
  },
  {
    id: 'ocr',
    q: 'How does AI invoice scanning work?',
    qAm: 'በAI የደረሰኝ ስካን እንዴት ይሰራል?',
    a: 'Snap a photo or upload a PDF of your wholesaler invoice (such as EPSS or private importers). Our OCR extracts trade names, batches, expiries, and unit costs into a verification table where you confirm each registered product before posting to stock.',
    aAm: 'የአቅራቢውን ደረሰኝ ፎቶ ወይም PDF ሲጭኑ የመድሃኒቱን ስም፣ ባች ቁጥር፣ ማብቂያ ቀን እና ዋጋ በሰንጠረዥ ያወጣል። እርስዎ ከተመዘገቡ ስሞች ጋር አረጋግጠው ሲፈቅዱ ወዲያውኑ ወደ ስቶክ ይገባል።',
  },
  {
    id: 'roles',
    q: 'How are staff roles restricted?',
    qAm: 'የሰራተኞች የስራ ሚና እና ፈቃድ እንዴት ይገደባል?',
    a: 'Every account is assigned a strict role (Admin, Inventory Manager, Sales Manager, or Cashier) backed by server-side access checks. Cashiers can process POS sales and view shelf quantities while purchase costs, profit margins, and audit settings remain visible only to owners and authorized managers.',
    aAm: 'እያንዳንዱ ሰራተኛ በሚናው (Admin፣ Inventory Manager፣ Cashier) የተገደበ ፈቃድ ይኖረዋል። ገንዘብ ተቀባዮች የግዢ ዋጋ እና የተጣራ ትርፍ መረጃዎችን ሳያዩ ሽያጭ ብቻ እንዲያከናውኑ ይደረጋል።',
  },
  {
    id: 'payment',
    q: 'How do I pay locally?',
    qAm: 'በሀገር ውስጥ ክፍያ እንዴት መፈጸም እችላለሁ?',
    a: 'Subscriptions are billed in Ethiopian Birr (ETB) and can be settled seamlessly via Telebirr, CBE Birr, Awash/Dashen Bank Transfer, or corporate invoice with instant activation inside your workspace.',
    aAm: 'ክፍያ በኢትዮጵያ ብር (ETB) ሲሆን በቴሌብር (Telebirr)፣ በሲቢኢ ብር (CBE Birr)፣ በባንክ ዝውውር (አዋሽ/ዳሽን) ወይም በደረሰኝ መክፈል ይችላሉ።',
  },
];
