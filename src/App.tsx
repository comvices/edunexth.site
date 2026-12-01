import React, { useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarRange,
  Check,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  KeyRound,
  Landmark,
  LayoutGrid,
  LogIn,
  Monitor,
  QrCode,
  RefreshCw,
  School,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  UserCheck,
  Vote,
  Wallet,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import {
  AnnualLifecycleGraphic,
  CatalogBackgroundGraphic,
  HeroBackgroundGraphic,
  LicensingBackgroundGraphic,
  PaymentChannelVector,
  getProductAppIcon,
} from './components/EduGraphics';
import { Navbar } from './components/Navbar';
import { OmnichannelCheckoutModal } from './components/OmnichannelCheckoutModal';
import { OrderHistoryModal } from './components/OrderHistoryModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductMedia } from './components/ProductMedia';
import { RenewalModal } from './components/RenewalModal';
import {
  HERO_IMAGE_URL,
  PAYMENT_CHANNELS_OVERVIEW,
  SUBSCRIPTION_PLANS,
  WEB_APP_PRODUCTS,
} from './data/apps';
import { auth, googleAuthProvider } from './lib/firebase';
import {
  saveOrderAndLicensesToFirestore,
  subscribePublicProducts,
  subscribeUserOrdersAndLicenses,
  upsertUserProfile,
} from './services/firestoreStore';
import {
  ActiveLicense,
  AppCategory,
  CartItem,
  OrderRecord,
  SubscriptionPlan,
  WebAppProduct,
} from './types';
import { formatTHB } from './utils/promptpay';

const CATEGORIES: AppCategory[] = [
  'ทั้งหมด',
  'งานทะเบียนและเช็คชื่อ',
  'จัดตารางและบริหารสอน',
  'กิจกรรมและเลือกตั้ง',
  'วัดผลและเอกสาร',
];

const ORDERS_STORAGE_KEY = 'edunext_orders_v2';
const CART_STORAGE_KEY = 'edunext_cart_v2';
const LICENSES_STORAGE_KEY = 'edunext_licenses_v2';

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    hash === '#admin' ||
    params.get('admin') === '1' ||
    params.get('page') === 'admin'
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [viewMode, setViewMode] = useState<'storefront' | 'admin'>(() =>
    isAdminLocation() ? 'admin' : 'storefront'
  );
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [googleAuthError, setGoogleAuthError] = useState<{
    code: string;
    message: string;
  } | null>(null);
  const [firestoreProducts, setFirestoreProducts] = useState<WebAppProduct[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<AppCategory>('ทั้งหมด');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewPlanId, setPreviewPlanId] = useState<SubscriptionPlan['id']>('teacher');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    try {
      const saved = localStorage.getItem(ORDERS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as OrderRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [activeLicenses, setActiveLicenses] = useState<ActiveLicense[]>(() => {
    try {
      const saved = localStorage.getItem(LICENSES_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ActiveLicense[]) : [];
    } catch {
      return [];
    }
  });

  const [couponCode, setCouponCode] = useState('');
  const [includeVat, setIncludeVat] = useState(false);

  const [activeProduct, setActiveProduct] = useState<WebAppProduct | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isRenewalOpen, setIsRenewalOpen] = useState(false);
  const [renewalTargetProduct, setRenewalTargetProduct] = useState<WebAppProduct | null>(null);
  const [renewalTargetKey, setRenewalTargetKey] = useState<string>('');
  const [heroImgError, setHeroImgError] = useState(false);
  const [addedToast, setAddedToast] = useState<string | null>(null);

  // Firebase Auth & Firestore real-time subscription
  useEffect(() => {
    let unsubFirestore: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (unsubFirestore) {
        unsubFirestore();
        unsubFirestore = null;
      }

      if (currentUser) {
        setGoogleAuthError(null);
        try {
          await upsertUserProfile(currentUser);
        } catch (err) {
          console.error('Failed to sync user profile:', err);
        }
        unsubFirestore = subscribeUserOrdersAndLicenses(
          currentUser.uid,
          (remoteOrders) => setOrders(remoteOrders),
          (remoteLicenses) => setActiveLicenses(remoteLicenses),
          (errMsg) => console.error('Firestore sync error:', errMsg)
        );
      }
    });

    const unsubProducts = subscribePublicProducts(
      (remoteProducts) => setFirestoreProducts(remoteProducts),
      (errMsg) => console.error('Products sync error:', errMsg)
    );

    const handlePopState = () => {
      setViewMode(isAdminLocation() ? 'admin' : 'storefront');
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      unsubAuth();
      unsubProducts();
      window.removeEventListener('popstate', handlePopState);
      if (unsubFirestore) unsubFirestore();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [orders, user]);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LICENSES_STORAGE_KEY, JSON.stringify(activeLicenses));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [activeLicenses, user]);

  const navigateViewMode = (mode: 'storefront' | 'admin') => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      const nextUrl = mode === 'admin' ? '/admin' : '/';
      if (window.location.pathname !== nextUrl) {
        window.history.pushState({ viewMode: mode }, '', nextUrl);
      }
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      showToast('เข้าสู่ระบบด้วย Google สำเร็จ');
    } catch (err: unknown) {
      console.error('Google sign-in failed:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : 'unknown';

      let message = 'ไม่สามารถเข้าสู่ระบบ Google ได้ กรุณาลองใหม่อีกครั้ง';
      if (code === 'auth/unauthorized-domain') {
        message = `โดเมน "${window.location.hostname}" ยังไม่ได้รับอนุญาตใน Firebase Authentication (auth/unauthorized-domain)`;
      } else if (code === 'auth/popup-blocked') {
        message = 'เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ Google กรุณาอนุญาต Pop-up สำหรับโดเมนนี้แล้วลองใหม่';
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        message = 'หน้าต่างเข้าสู่ระบบ Google ถูกปิดก่อนเสร็จสิ้น กรุณากดลองใหม่อีกครั้ง';
      } else if (code === 'auth/operation-not-allowed') {
        message = 'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase Authentication';
      }

      setGoogleAuthError({ code, message });
      showToast(message);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOut(auth);
      setGoogleAuthError(null);
      setOrders([]);
      setActiveLicenses([]);
      showToast('ออกจากระบบเรียบร้อยแล้ว');
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  };

  const catalogProducts = useMemo(() => {
    if (firestoreProducts.length === 0) return WEB_APP_PRODUCTS;
    const defaultOrder = new Map<string, number>(
      WEB_APP_PRODUCTS.map((p, i) => [p.id, i])
    );
    return [...firestoreProducts].sort((a, b) => {
      const idxA = defaultOrder.has(a.id) ? (defaultOrder.get(a.id) as number) : 999;
      const idxB = defaultOrder.has(b.id) ? (defaultOrder.get(b.id) as number) : 999;
      return idxA - idxB;
    });
  }, [firestoreProducts]);

  const activePreviewPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === previewPlanId) || SUBSCRIPTION_PLANS[0];

  const filteredProducts = useMemo(() => {
    return catalogProducts.filter((product) => {
      const matchesCategory =
        selectedCategory === 'ทั้งหมด' || product.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.tagline.toLowerCase().includes(q) ||
        product.techStack.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [catalogProducts, selectedCategory, searchQuery]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const showToast = (msg: string) => {
    setAddedToast(msg);
    window.setTimeout(() => setAddedToast(null), 2800);
  };

  const handleAddToCart = (product: WebAppProduct, plan: SubscriptionPlan) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.plan.id === plan.id &&
          item.purchaseType === 'new'
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1 };
        return updated;
      }
      return [...prev, { product, plan, quantity: 1, purchaseType: 'new' }];
    });

    showToast(`เพิ่ม ${product.name} (${plan.name}) ลงตะกร้าแล้ว`);
  };

  const handleBuyNow = (product: WebAppProduct, plan: SubscriptionPlan) => {
    setCart((prev) => {
      const exists = prev.some(
        (item) =>
          item.product.id === product.id &&
          item.plan.id === plan.id &&
          item.purchaseType === 'new'
      );
      if (exists) return prev;
      return [...prev, { product, plan, quantity: 1, purchaseType: 'new' }];
    });
    setActiveProduct(null);
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const handleProceedRenewal = (
    product: WebAppProduct,
    plan: SubscriptionPlan,
    licenseKey: string,
    currentExpiresAt: string,
    goCheckoutImmediately: boolean
  ) => {
    setCart((prev) => {
      const exists = prev.some(
        (item) =>
          item.product.id === product.id &&
          item.plan.id === plan.id &&
          item.purchaseType === 'renewal' &&
          item.targetLicenseKey === licenseKey
      );
      if (exists) return prev;
      return [
        ...prev,
        {
          product,
          plan,
          quantity: 1,
          purchaseType: 'renewal',
          targetLicenseKey: licenseKey,
          currentExpiresAt,
        },
      ];
    });
    setIsRenewalOpen(false);
    if (goCheckoutImmediately) {
      setIsCartOpen(false);
      setIsCheckoutOpen(true);
    } else {
      showToast(`เพิ่มรายการต่ออายุ ${product.name} (${licenseKey}) ลงตะกร้าแล้ว`);
    }
  };

  const handleUpdateQuantity = (
    productId: string,
    planId: string,
    purchaseType: 'new' | 'renewal',
    targetKey: string | undefined,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (
            item.product.id === productId &&
            item.plan.id === planId &&
            item.purchaseType === purchaseType &&
            item.targetLicenseKey === targetKey
          ) {
            return { ...item, quantity: item.quantity + delta };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (
    productId: string,
    planId: string,
    purchaseType: 'new' | 'renewal',
    targetKey: string | undefined
  ) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            item.plan.id === planId &&
            item.purchaseType === purchaseType &&
            item.targetLicenseKey === targetKey
          )
      )
    );
  };

  const handleOrderComplete = async (order: OrderRecord) => {
    if (user) {
      await saveOrderAndLicensesToFirestore(user, order);
    } else {
      setOrders((prev) => [order, ...prev]);

      setActiveLicenses((prev) => {
        const updated = [...prev];
        order.items.forEach((sub) => {
          sub.licenseKeys.forEach((key) => {
            const existingIdx = updated.findIndex((l) => l.licenseKey === key);
            if (existingIdx >= 0) {
              updated[existingIdx] = {
                ...updated[existingIdx],
                planId: sub.planId,
                planName: sub.planName,
                expiresAt: sub.expiresAt,
                lastOrderNumber: order.orderNumber,
              };
            } else {
              updated.unshift({
                licenseKey: key,
                productId: sub.productId,
                productName: sub.productName,
                planId: sub.planId,
                planName: sub.planName,
                ownerEmail: order.customerEmail,
                activatedAt: order.createdAt,
                expiresAt: sub.expiresAt,
                lastOrderNumber: order.orderNumber,
              });
            }
          });
        });
        return updated;
      });
    }

    setCart([]);
    setCouponCode('');
  };

  const openRenewalModal = (product?: WebAppProduct, licenseKey?: string) => {
    setRenewalTargetProduct(product || null);
    setRenewalTargetKey(licenseKey || '');
    setIsRenewalOpen(true);
  };

  const getChannelIcon = (id: string) => {
    switch (id) {
      case 'promptpay':
        return QrCode;
      case 'card':
        return CreditCard;
      case 'mobile_banking':
        return Smartphone;
      case 'ewallet':
        return Wallet;
      default:
        return Landmark;
    }
  };

  const handleAdminSignOut = async () => {
    if (adminToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      } catch {
        // ignore network errors on logout
      }
    }
    setAdminToken(null);
    setAdminUsername(null);
  };

  if (viewMode === 'admin') {
    return (
      <AdminDashboard
        user={user}
        adminToken={adminToken}
        adminUsername={adminUsername}
        googleAuthError={googleAuthError}
        firestoreProducts={firestoreProducts}
        onAdminAuthSuccess={(token, username) => {
          setAdminToken(token);
          setAdminUsername(username);
        }}
        onAdminSignOut={handleAdminSignOut}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onClearGoogleAuthError={() => setGoogleAuthError(null)}
        onBackToStore={() => navigateViewMode('storefront')}
      />
    );
  }

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        cartCount={cartCount}
        licenseCount={activeLicenses.length}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenRenewal={() => openRenewalModal()}
        onOpenOrders={() => setIsOrdersOpen(true)}
        onOpenAdmin={() => navigateViewMode('admin')}
      />

      {/* Mobile Secondary Quick Nav Strip */}
      <div className="md:hidden border-b border-slate-200 bg-white px-4 py-2 flex items-center gap-5 overflow-x-auto text-xs font-medium text-slate-600">
        <a href="#catalog" className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:text-slate-900">
          <LayoutGrid className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>เว็บแอปทั้งหมด</span>
        </a>
        <button
          type="button"
          onClick={() => openRenewalModal()}
          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:text-slate-900 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>ต่ออายุสิทธิ์</span>
        </button>
        <a href="#payments" className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:text-slate-900">
          <CreditCard className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>ช่องทางชำระเงิน</span>
        </a>
        <button
          type="button"
          onClick={() => setIsOrdersOpen(true)}
          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:text-slate-900 cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>คลัง License ({activeLicenses.length})</span>
        </button>
        <button
          type="button"
          onClick={() => navigateViewMode('admin')}
          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:text-slate-900 cursor-pointer"
        >
          <LogIn className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>เข้าสู่ระบบ</span>
        </button>
      </div>

      {/* Subtle Cart Feedback Toast */}
      {addedToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-900 text-white text-xs sm:text-sm shadow-lg"
        >
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{addedToast}</span>
          {cartCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setAddedToast(null);
                setIsCartOpen(true);
              }}
              className="font-semibold text-[#93C5FD] hover:underline whitespace-nowrap cursor-pointer"
            >
              ดูตะกร้า
            </button>
          )}
        </div>
      )}

      <main className="flex-1">
        {/* SECTION 1: Storefront Hero */}
        <section className="relative overflow-hidden bg-white border-b border-slate-200">
          <HeroBackgroundGraphic />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="space-y-3">
                  <p className="text-xs sm:text-sm font-medium text-slate-500">
                    edunext.site · เว็บแอปพลิเคชันสำหรับครูและสถานศึกษา (ระบบสมาชิกรายปี)
                  </p>
                  <h1
                    className="font-display font-bold text-slate-900 tracking-tight leading-[1.15]"
                    style={{
                      fontSize: 'clamp(2.1rem, 3.5vw, 3.2rem)',
                      textWrap: 'balance',
                    }}
                  >
                    เว็บแอปคุณภาพเพื่อโรงเรียนและครู ใช้งานรายปี พร้อมต่ออายุได้ทันที
                  </h1>
                  <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                    ครบทั้งสมุดเช็คชื่อ MYbOOK เว็บแอปจัดตารางสอน เว็บแอปเลือกตั้งสภานักเรียน
                    และระบบบริหารงานวิชาการ จ่ายรายปีราคาประหยัด ต่ออายุต่อเนื่องไม่เสียข้อมูลเดิม
                    รองรับการชำระเงินทุกช่องทาง
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <a
                    href="#catalog"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>เลือกดูเว็บแอปทั้งหมด</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => openRenewalModal()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-[#2563EB]" />
                    <span>ต่ออายุการใช้งานรายปี</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  {!heroImgError ? (
                    <>
                      <img
                        src={HERO_IMAGE_URL}
                        alt="หน้าจอเว็บแอปพลิเคชันการศึกษา edunext.site"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgError(true)}
                        className="w-full h-full object-cover object-center"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent flex items-end p-5"
                      >
                        <div className="w-full flex flex-wrap items-center justify-between gap-3 text-white text-xs">
                          <div className="flex flex-wrap items-center gap-4">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <BookOpenCheck className="w-4 h-4 text-[#93C5FD]" />
                              <span>MYbOOK เช็คชื่อ</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <CalendarRange className="w-4 h-4 text-[#93C5FD]" />
                              <span>จัดตารางสอน</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <Vote className="w-4 h-4 text-[#93C5FD]" />
                              <span>เลือกตั้งสภานักเรียน</span>
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-200">
                            Cloud Annual Suite
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-slate-200">
                      <Monitor className="w-10 h-10 text-slate-500 mb-3" />
                      <p className="text-sm font-semibold text-slate-800">
                        edunext.site Annual Web Apps
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        MYbOOK · ตารางสอน · เลือกตั้งสภานักเรียน
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-width 4-column Capability Strip */}
            <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-[#2563EB] shrink-0">
                  <CalendarCheck2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    ฿1,290/ปี
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    เริ่มต้นใช้งานรายปี ไม่มีค่าติดตั้งแรกเข้า
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-[#2563EB] shrink-0">
                  <RefreshCw className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">365 วัน</p>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    ทุกแอปต่ออายุรายปีและเก็บข้อมูลต่อเนื่อง
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-[#2563EB] shrink-0">
                  <QrCode className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">5 ช่องทาง</p>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    PromptPay QR · บัตร · แอปธนาคาร · วอลเล็ท
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-[#2563EB] shrink-0">
                  <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">VAT 7%</p>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    ออกใบเสนอราคาและใบกำกับภาษีเบิกพัสดุได้
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Featured Web Apps Catalog */}
        <section id="catalog" className="relative overflow-hidden py-14 lg:py-20">
          <CatalogBackgroundGraphic />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  เว็บแอปพลิเคชันรายปีทั้งหมดบน edunext.site
                </h2>
                <p className="text-sm sm:text-base text-slate-600 mt-2">
                  เลือกเปิดใช้งานสิทธิ์ใหม่หรือต่ออายุการใช้งานรายปีได้ทั้งระดับครูและระดับโรงเรียน
                </p>
              </div>

              {/* Annual Plan Preview Switch */}
              <div className="flex items-center gap-2 self-start lg:self-auto">
                <span className="text-xs text-slate-500 whitespace-nowrap">แสดงราคาแพ็กเกจ:</span>
                <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl">
                  {SUBSCRIPTION_PLANS.map((plan) => {
                    const PlanIcon =
                      plan.id === 'teacher'
                        ? UserCheck
                        : plan.id === 'school'
                        ? School
                        : CalendarCheck2;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setPreviewPlanId(plan.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          previewPlanId === plan.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <PlanIcon className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                        <span>
                          {plan.id === 'teacher'
                            ? 'ครู / กลุ่มสาระ (1 ปี)'
                            : plan.id === 'school'
                            ? 'ทั้งโรงเรียน (1 ปี)'
                            : 'เหมา 2 ปี (-15%)'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Category Filter & Search Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
              <div className="flex items-center gap-1.5 p-1 bg-slate-200/60 rounded-xl overflow-x-auto">
                {CATEGORIES.map((category) => {
                  const CatIcon =
                    category === 'ทั้งหมด'
                      ? LayoutGrid
                      : category === 'งานทะเบียนและเช็คชื่อ'
                      ? ClipboardCheck
                      : category === 'จัดตารางและบริหารสอน'
                      ? CalendarRange
                      : category === 'กิจกรรมและเลือกตั้ง'
                      ? Vote
                      : Award;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedCategory === category
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <CatIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{category}</span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-72 shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหา MYbOOK, ตารางสอน, เลือกตั้ง..."
                  aria-label="ค้นหาเว็บแอป"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            {/* Uniform 3-Column Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
                <p className="text-base font-semibold text-slate-900">
                  ไม่พบเว็บแอปที่ตรงกับการค้นหา
                </p>
                <p className="text-sm text-slate-500">
                  ลองเปลี่ยนหมวดหมู่หรือล้างคำค้นหาเพื่อดูรายการทั้งหมด
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('ทั้งหมด');
                    setSearchQuery('');
                  }}
                  className="mt-2 inline-flex items-center px-4 py-2 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  แสดงเว็บแอปทั้งหมด
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {filteredProducts.map((product) => {
                  const displayPrice =
                    Math.round((product.baseAnnualPrice * activePreviewPlan.priceMultiplier) / 100) *
                    100;
                  const AppIcon = getProductAppIcon(product);

                  return (
                    <article
                      key={product.id}
                      className="group bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveProduct(product)}
                        className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB]"
                      >
                        <ProductMedia product={product} />
                      </button>

                      <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="truncate">
                              {product.category} · {product.techStack}
                            </span>
                            {product.badgeText && (
                              <span className="text-xs font-medium text-[#2563EB] shrink-0">
                                {product.badgeText}
                              </span>
                            )}
                          </div>

                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-lg bg-[#2563EB]/8 border border-[#2563EB]/15 flex items-center justify-center text-[#2563EB] shrink-0 mt-0.5">
                              <AppIcon className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <h3 className="text-lg font-semibold text-slate-900 leading-snug">
                              <button
                                type="button"
                                onClick={() => setActiveProduct(product)}
                                className="text-left hover:text-[#2563EB] transition-colors cursor-pointer"
                              >
                                {product.name}
                              </button>
                            </h3>
                          </div>

                          <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                            {product.tagline}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                          <div>
                            <span className="block text-[11px] text-slate-500">
                              {activePreviewPlan.name}
                            </span>
                            <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                              {formatTHB(displayPrice)}
                              <span className="text-xs font-normal text-slate-500 ml-1">
                                {activePreviewPlan.billingLabel}
                              </span>
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openRenewalModal(product)}
                              title="ต่ออายุการใช้งานรายปี"
                              className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                              <span>ต่ออายุ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddToCart(product, activePreviewPlan)}
                              aria-label={`สมัครใช้งาน ${product.name}`}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>สมัคร</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 3: Annual Subscription & Renewal + Omnichannel Payment Architecture */}
        <section id="licensing" className="relative overflow-hidden bg-white border-t border-slate-200 py-14 lg:py-20">
          <LicensingBackgroundGraphic />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            {/* Annual Plans + Renewal Explanation */}
            <div className="space-y-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-2xl">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                    แพ็กเกจรายปีและระบบต่ออายุการใช้งานต่อเนื่อง
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 mt-2">
                    ทุกเว็บแอปบน edunext.site คิดค่าบริการแบบรายปีเพื่อดูแลเซิร์ฟเวอร์ สำรองข้อมูลรายวัน
                    และอัปเดตระบบให้พร้อมใช้งานตลอดปีการศึกษา
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openRenewalModal()}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl border border-[#2563EB] text-[#1D4ED8] bg-[#2563EB]/5 hover:bg-[#2563EB]/10 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap self-start lg:self-auto"
                >
                  <CalendarClock className="w-4 h-4" />
                  <span>กรอก License Key เพื่อต่ออายุทันที</span>
                </button>
              </div>

              {/* 3-Step Annual Subscription & Renewal Flow Graphic */}
              <AnnualLifecycleGraphic />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {SUBSCRIPTION_PLANS.map((plan, idx) => {
                  const TierIcon =
                    plan.id === 'teacher'
                      ? UserCheck
                      : plan.id === 'school'
                      ? Building2
                      : ShieldCheck;
                  return (
                    <div
                      key={plan.id}
                      className={`rounded-2xl p-6 border flex flex-col justify-between ${
                        plan.id === 'school'
                          ? 'border-[#2563EB] bg-slate-50/60'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-slate-500">
                              0{idx + 1}. รอบบิล {plan.durationMonths} เดือน
                            </p>
                            <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#2563EB] shrink-0">
                            <TierIcon className="w-5 h-5" aria-hidden="true" />
                          </div>
                        </div>
                        <p className="text-sm text-slate-600">{plan.shortDesc}</p>

                        <ul className="space-y-2.5 pt-2 border-t border-slate-200/80">
                          {plan.deliverables.map((item) => (
                            <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                              <Check className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-6 mt-6 border-t border-slate-200/80 flex items-center justify-between">
                        <span className="text-xs text-slate-500">
                          รอบต่ออายุ: {plan.durationMonths} เดือน
                        </span>
                        <a
                          href="#catalog"
                          onClick={() => setPreviewPlanId(plan.id)}
                          className="text-xs font-semibold text-[#2563EB] hover:underline"
                        >
                          ดูราคาแอปในแพ็กเกจนี้
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Omnichannel Payment Showcase */}
            <div id="payments" className="pt-12 border-t border-slate-200 space-y-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-2xl">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                    ระบบชำระเงินที่รองรับทุกช่องทางทั้งเปิดใหม่และต่ออายุ
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 mt-2">
                    ชำระค่าบริการรายปีได้ทันทีผ่าน PromptPay QR บัตรเครดิต Mobile Banking
                    E-Wallet หรือโอนบัญชีเพื่อออกใบกำกับภาษีเบิกจ่ายโรงเรียน
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (cart.length > 0) {
                      setIsCheckoutOpen(true);
                    } else {
                      handleBuyNow(catalogProducts[0], SUBSCRIPTION_PLANS[0]);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap self-start lg:self-auto"
                >
                  <span>
                    {cart.length > 0
                      ? `ชำระเงินในตะกร้า (${cartCount})`
                      : 'ทดลองชำระค่าบริการ MYbOOK รายปี'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {PAYMENT_CHANNELS_OVERVIEW.map((ch) => {
                  const Icon = getChannelIcon(ch.id);
                  return (
                    <div
                      key={ch.id}
                      className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#2563EB] shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                          <PaymentChannelVector channelId={ch.id} />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{ch.title}</h3>
                          <p className="text-xs font-medium text-slate-500 mt-0.5">{ch.subtitle}</p>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{ch.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION 4: Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <a href="#top" className="font-display text-base font-bold text-slate-900">
              edunext.site
            </a>
            <p className="text-xs text-slate-500">
              © {new Date().getFullYear()} edunext.site · เว็บแอปพลิเคชันรายปีสำหรับการศึกษาไทย
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <a href="#catalog" className="hover:text-slate-900">
              เว็บแอปทั้งหมด
            </a>
            <button
              type="button"
              onClick={() => openRenewalModal()}
              className="hover:text-slate-900 cursor-pointer"
            >
              ต่ออายุการใช้งาน
            </button>
            <button
              type="button"
              onClick={() => setIsOrdersOpen(true)}
              className="hover:text-slate-900 cursor-pointer"
            >
              คลัง License ({activeLicenses.length})
            </button>
            <button
              type="button"
              onClick={() => navigateViewMode('admin')}
              className="hover:text-slate-900 cursor-pointer"
            >
              เข้าสู่ระบบ
            </button>
            <a href="mailto:support@edunext.site" className="hover:text-slate-900 font-mono">
              support@edunext.site
            </a>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onOpenRenewalForProduct={(product) => openRenewalModal(product)}
      />

      <RenewalModal
        isOpen={isRenewalOpen}
        products={catalogProducts}
        activeLicenses={activeLicenses}
        preselectedProduct={renewalTargetProduct}
        preselectedLicenseKey={renewalTargetKey}
        onClose={() => setIsRenewalOpen(false)}
        onProceedRenewal={handleProceedRenewal}
      />

      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        couponCode={couponCode}
        includeVat={includeVat}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onApplyCoupon={setCouponCode}
        onToggleVat={setIncludeVat}
        onCheckout={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
        }}
      />

      <OmnichannelCheckoutModal
        isOpen={isCheckoutOpen}
        user={user}
        items={cart}
        couponCode={couponCode}
        includeVat={includeVat}
        onSignIn={handleGoogleSignIn}
        onToggleVat={setIncludeVat}
        onClose={() => setIsCheckoutOpen(false)}
        onOrderComplete={handleOrderComplete}
      />

      <OrderHistoryModal
        isOpen={isOrdersOpen}
        user={user}
        orders={orders}
        activeLicenses={activeLicenses}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onClose={() => setIsOrdersOpen(false)}
        onRenewLicense={(lic) => {
          const prod = catalogProducts.find((p) => p.id === lic.productId);
          setIsOrdersOpen(false);
          openRenewalModal(prod, lic.licenseKey);
        }}
      />
    </div>
  );
}
