import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  User,
  linkWithCredential,
  sendEmailVerification,
  signInWithEmailAndPassword,
  updatePassword,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth } from '../lib/firebase';
import { SUBSCRIPTION_PLANS, WEB_APP_PRODUCTS } from '../data/apps';
import {
  OWNER_ADMIN_EMAIL,
  adminCreateLicense,
  adminDeleteLicense,
  adminExtendLicense,
  deleteProductFromFirestore,
  isOwnerAdmin,
  saveProductToFirestore,
  seedDefaultProductsToFirestore,
  subscribeAllAdminData,
  updateOrderStatus,
} from '../services/firestoreStore';
import {
  ActiveLicense,
  AppCategory,
  OrderRecord,
  SubscriptionPlanId,
  UserProfile,
  WebAppProduct,
} from '../types';
import { formatTHB, formatThaiDate, getDaysRemaining } from '../utils/promptpay';

type AdminTab = 'overview' | 'orders' | 'licenses' | 'catalog';

interface AdminDashboardProps {
  user: User | null;
  adminToken: string | null;
  adminUsername: string | null;
  googleAuthError: { code: string; message: string } | null;
  firestoreProducts: WebAppProduct[];
  onAdminAuthSuccess: (token: string, username: string) => void;
  onAdminSignOut: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClearGoogleAuthError: () => void;
  onBackToStore: () => void;
}

const APP_CATEGORIES: Exclude<AppCategory, 'ทั้งหมด'>[] = [
  'งานทะเบียนและเช็คชื่อ',
  'จัดตารางและบริหารสอน',
  'กิจกรรมและเลือกตั้ง',
  'วัดผลและเอกสาร',
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  adminToken,
  adminUsername,
  googleAuthError,
  firestoreProducts,
  onAdminAuthSuccess,
  onAdminSignOut,
  onSignIn,
  onSignOut,
  onClearGoogleAuthError,
  onBackToStore,
}) => {
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [authMode, setAuthMode] = useState<'env' | 'claimed' | 'unclaimed'>('env');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginConfirmPassword, setLoginConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authFormError, setAuthFormError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [providerNotEnabled, setProviderNotEnabled] = useState(false);
  const [needsEmailVerify, setNeedsEmailVerify] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  // Set/Change Firebase Email/Password modal for static domain Username/Password login
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [newOwnerPassword, setNewOwnerPassword] = useState('');
  const [confirmNewOwnerPassword, setConfirmNewOwnerPassword] = useState('');
  const [passwordModalError, setPasswordModalError] = useState<string | null>(null);
  const [passwordModalBusy, setPasswordModalBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [licenses, setLicenses] = useState<ActiveLicense[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderRecord['status']>('all');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<OrderRecord | null>(null);

  const [licenseSearch, setLicenseSearch] = useState('');
  const [licenseFilter, setLicenseFilter] = useState<'all' | 'active' | 'expiring' | 'expired'>('all');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Issue new license form modal
  const [isNewLicenseOpen, setIsNewLicenseOpen] = useState(false);
  const [newLicEmail, setNewLicEmail] = useState('');
  const [newLicProductId, setNewLicProductId] = useState(WEB_APP_PRODUCTS[0].id);
  const [newLicPlanId, setNewLicPlanId] = useState<SubscriptionPlanId>('school');
  const [newLicCustomKey, setNewLicCustomKey] = useState('');

  // Product editor modal
  const [editingProduct, setEditingProduct] = useState<WebAppProduct | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [prodFormId, setProdFormId] = useState('');
  const [prodFormSlug, setProdFormSlug] = useState('');
  const [prodFormName, setProdFormName] = useState('');
  const [prodFormTagline, setProdFormTagline] = useState('');
  const [prodFormCategory, setProdFormCategory] =
    useState<Exclude<AppCategory, 'ทั้งหมด'>>('งานทะเบียนและเช็คชื่อ');
  const [prodFormTechStack, setProdFormTechStack] = useState('Cloud Web App · ต่ออายุรายปี');
  const [prodFormPrice, setProdFormPrice] = useState('1490');
  const [prodFormBadge, setProdFormBadge] = useState('');
  const [prodFormImageUrl, setProdFormImageUrl] = useState('');
  const [prodFormDesc, setProdFormDesc] = useState('');
  const [prodFormHighlights, setProdFormHighlights] = useState('');
  const [prodFormError, setProdFormError] = useState<string | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);

  const firestoreAuthorized = isOwnerAdmin(user);
  const isAuthenticated =
    backendAvailable === true
      ? Boolean(adminToken)
      : backendAvailable === false
      ? firestoreAuthorized
      : false;
  const activeCatalog = firestoreProducts.length > 0 ? firestoreProducts : WEB_APP_PRODUCTS;

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  const onAdminSignOutRef = useRef(onAdminSignOut);
  onAdminSignOutRef.current = onAdminSignOut;
  const initialTokenRef = useRef(adminToken);

  useEffect(() => {
    let active = true;
    const tokenAtMount = initialTokenRef.current;
    setAuthStatusLoading(true);
    fetch('/api/admin/status', {
      headers: tokenAtMount ? { Authorization: `Bearer ${tokenAtMount}` } : undefined,
    })
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('backend_unavailable');
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (
          data &&
          (data.mode === 'env' || data.mode === 'claimed' || data.mode === 'unclaimed')
        ) {
          setBackendAvailable(true);
          setAuthMode(data.mode);
          if (tokenAtMount && data.authenticated === false) {
            onAdminSignOutRef.current();
          }
        } else {
          setBackendAvailable(false);
        }
      })
      .catch(() => {
        if (active) {
          setBackendAvailable(false);
        }
      })
      .finally(() => {
        if (active) setAuthStatusLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !firestoreAuthorized) {
      setOrders([]);
      setLicenses([]);
      setUsers([]);
      return;
    }

    setSyncError(null);
    const unsub = subscribeAllAdminData(
      (allOrders) => setOrders(allOrders),
      (allLicenses) => setLicenses(allLicenses),
      (allUsers) => setUsers(allUsers),
      (errMsg) => setSyncError(errMsg)
    );

    return () => unsub();
  }, [isAuthenticated, firestoreAuthorized]);

  const signInWithFirebaseUsernamePassword = async (usernameInput: string, passwordInput: string) => {
    const trimmed = usernameInput.trim();
    const resolvedEmail =
      trimmed.toLowerCase() === 'admin'
        ? OWNER_ADMIN_EMAIL
        : trimmed.includes('@')
        ? trimmed
        : '';

    if (!resolvedEmail) {
      setAuthFormError('บนโฮสต์แบบสแตติก กรุณาใช้ Username "admin" หรืออีเมลเจ้าของระบบ');
      return;
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, resolvedEmail, passwordInput);
      if (cred.user.email?.toLowerCase() !== OWNER_ADMIN_EMAIL.toLowerCase()) {
        await onSignOut();
        setAuthFormError(`บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ (รองรับเฉพาะ ${OWNER_ADMIN_EMAIL})`);
        return;
      }
      if (!cred.user.emailVerified) {
        setNeedsEmailVerify(true);
        setAuthFormError('บัญชีนี้ยังไม่ได้ยืนยันอีเมล กรุณากดส่งลิงก์ยืนยันอีเมลด้านล่าง');
        return;
      }
      setNeedsEmailVerify(false);
      setProviderNotEnabled(false);
      setLoginPassword('');
      setLoginConfirmPassword('');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setProviderNotEnabled(true);
        setAuthFormError('ยังไม่ได้เปิดใช้งาน Email/Password ใน Firebase Authentication');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        setAuthFormError(
          'Username หรือ Password ไม่ถูกต้อง (หากเพิ่งใช้งานครั้งแรกบนโดเมนสแตติก กรุณายืนยัน Google เจ้าของ 1 ครั้งเพื่อตั้งรหัสผ่าน)'
        );
      } else if (code === 'auth/too-many-requests') {
        setAuthFormError('ลองเข้าสู่ระบบผิดพลาดเกินจำนวนที่กำหนด กรุณารอสักครู่แล้วลองใหม่');
      } else {
        setAuthFormError('ไม่สามารถเข้าสู่ระบบได้ กรุณาตรวจสอบข้อมูลแล้วลองใหม่อีกครั้ง');
      }
    }
  };

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFormError(null);
    setProviderNotEnabled(false);
    setNeedsEmailVerify(false);

    if (!loginUsername.trim() || !loginPassword) {
      setAuthFormError('กรุณากรอก Username และ Password ให้ครบถ้วน');
      return;
    }

    if (backendAvailable !== false && authMode === 'unclaimed') {
      if (loginPassword.length < 6) {
        setAuthFormError('Password ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
        return;
      }
      if (loginPassword !== loginConfirmPassword) {
        setAuthFormError('ยืนยัน Password ไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      if (backendAvailable === false) {
        await signInWithFirebaseUsernamePassword(loginUsername, loginPassword);
        return;
      }

      const endpoint = authMode === 'unclaimed' ? '/api/admin/setup' : '/api/admin/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setBackendAvailable(false);
        await signInWithFirebaseUsernamePassword(loginUsername, loginPassword);
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        setAuthFormError(data.error || 'ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง');
        return;
      }
      setLoginPassword('');
      setLoginConfirmPassword('');
      if (data.mode) setAuthMode(data.mode);
      onAdminAuthSuccess(data.token, data.username);
    } catch {
      setBackendAvailable(false);
      await signInWithFirebaseUsernamePassword(loginUsername, loginPassword);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSaveOwnerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordModalError(null);
    if (!user || !user.email) {
      setPasswordModalError('กรุณาเชื่อมต่อบัญชี Google เจ้าของก่อนตั้งรหัสผ่าน');
      return;
    }
    if (newOwnerPassword.length < 6) {
      setPasswordModalError('Password ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (newOwnerPassword !== confirmNewOwnerPassword) {
      setPasswordModalError('ยืนยัน Password ไม่ตรงกัน');
      return;
    }
    setPasswordModalBusy(true);
    try {
      const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
      if (hasPasswordProvider) {
        await updatePassword(user, newOwnerPassword);
      } else {
        const cred = EmailAuthProvider.credential(user.email, newOwnerPassword);
        await linkWithCredential(user, cred);
      }
      setNewOwnerPassword('');
      setConfirmNewOwnerPassword('');
      setIsPasswordModalOpen(false);
      notify('บันทึกรหัสผ่านสำหรับการเข้าสู่ระบบ (Username: admin) เรียบร้อยแล้ว');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setPasswordModalError(
          'กรุณาเปิดใช้งาน Email/Password ใน Firebase Console → Authentication → Sign-in method ก่อนบันทึก'
        );
      } else if (code === 'auth/requires-recent-login') {
        setPasswordModalError('กรุณาออกจากระบบแล้วเชื่อมต่อ Google ใหม่อีกครั้งก่อนเปลี่ยนรหัสผ่าน');
      } else {
        setPasswordModalError('ไม่สามารถบันทึกรหัสผ่านได้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setPasswordModalBusy(false);
    }
  };

  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : 'edunext.site';
  const firebaseAuthConsoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
  const firebaseProvidersConsoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

  const handleDashboardLogout = async () => {
    if (backendAvailable === false) {
      await onSignOut();
      return;
    }
    await onAdminSignOut();
  };

  const metrics = useMemo(() => {
    const paidOrders = orders.filter((o) => o.status === 'ชำระเงินสำเร็จ');
    const pendingOrders = orders.filter((o) => o.status === 'รอตรวจสอบสลิป');
    const paidRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const pendingRevenue = pendingOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    const activeLicensesList = licenses.filter((l) => getDaysRemaining(l.expiresAt) > 0);
    const expiringSoonList = licenses.filter((l) => {
      const days = getDaysRemaining(l.expiresAt);
      return days > 0 && days <= 30;
    });
    const expiredList = licenses.filter((l) => getDaysRemaining(l.expiresAt) <= 0);

    const revenueByProduct = new Map<string, { name: string; total: number; count: number }>();
    paidOrders.forEach((order) => {
      order.items.forEach((item) => {
        const current = revenueByProduct.get(item.productId) || {
          name: item.productName,
          total: 0,
          count: 0,
        };
        current.total += item.unitPrice * item.quantity;
        current.count += item.quantity;
        revenueByProduct.set(item.productId, current);
      });
    });

    const productRevenueRows = Array.from(revenueByProduct.values()).sort(
      (a, b) => b.total - a.total
    );
    const maxProductRevenue = Math.max(1, ...productRevenueRows.map((r) => r.total));

    return {
      paidCount: paidOrders.length,
      paidRevenue,
      pendingCount: pendingOrders.length,
      pendingRevenue,
      activeLicenseCount: activeLicensesList.length,
      expiringSoonList,
      expiredCount: expiredList.length,
      productRevenueRows,
      maxProductRevenue,
    };
  }, [orders, licenses]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const matchesSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.paymentDetail.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredLicenses = useMemo(() => {
    const q = licenseSearch.trim().toLowerCase();
    return licenses.filter((l) => {
      const days = getDaysRemaining(l.expiresAt);
      const matchesFilter =
        licenseFilter === 'all' ||
        (licenseFilter === 'active' && days > 0) ||
        (licenseFilter === 'expiring' && days > 0 && days <= 30) ||
        (licenseFilter === 'expired' && days <= 0);
      const matchesSearch =
        !q ||
        l.licenseKey.toLowerCase().includes(q) ||
        l.productName.toLowerCase().includes(q) ||
        l.ownerEmail.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [licenses, licenseSearch, licenseFilter]);

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(text);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleOrderStatusChange = async (
    orderNumber: string,
    newStatus: OrderRecord['status']
  ) => {
    setBusyId(orderNumber);
    try {
      await updateOrderStatus(orderNumber, newStatus);
      notify(`อัปเดตสถานะคำสั่งซื้อ ${orderNumber} เป็น "${newStatus}" แล้ว`);
      if (selectedOrderDetail?.orderNumber === orderNumber) {
        setSelectedOrderDetail({ ...selectedOrderDetail, status: newStatus });
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'อัปเดตคำสั่งซื้อไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleExtendLicense = async (lic: ActiveLicense, months: number) => {
    setBusyId(lic.licenseKey);
    try {
      await adminExtendLicense(lic.licenseKey, lic.expiresAt, months);
      notify(`ต่ออายุสิทธิ์ ${lic.licenseKey} เพิ่ม +${months} เดือนเรียบร้อยแล้ว`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ต่ออายุสิทธิ์ไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLicense = async (licenseKey: string) => {
    setBusyId(licenseKey);
    try {
      await adminDeleteLicense(licenseKey);
      setConfirmDeleteKey(null);
      notify(`ลบสิทธิ์ ${licenseKey} ออกจากระบบแล้ว`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ลบสิทธิ์ไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateLicenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLicEmail.trim().includes('@')) {
      setSyncError('กรุณากรอกอีเมลผู้รับสิทธิ์ให้ถูกต้อง');
      return;
    }
    const prod = activeCatalog.find((p) => p.id === newLicProductId) || activeCatalog[0];
    const plan = SUBSCRIPTION_PLANS.find((pl) => pl.id === newLicPlanId) || SUBSCRIPTION_PLANS[0];
    setBusyId('new-license');
    try {
      const createdKey = await adminCreateLicense({
        ownerUid: 'admin-issued',
        ownerEmail: newLicEmail.trim(),
        productId: prod.id,
        productName: prod.name,
        planId: plan.id,
        planName: plan.name,
        durationMonths: plan.durationMonths,
        customKey: newLicCustomKey,
      });
      setIsNewLicenseOpen(false);
      setNewLicEmail('');
      setNewLicCustomKey('');
      notify(`ออกรหัสสิทธิ์ใหม่ ${createdKey} สำเร็จ`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ออกรหัสสิทธิ์ไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedProducts = async () => {
    setBusyId('seed-products');
    try {
      await seedDefaultProductsToFirestore(WEB_APP_PRODUCTS);
      notify('นำเข้าเว็บแอปเริ่มต้น 6 รายการลงฐานข้อมูล Firestore สำเร็จ');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'นำเข้าข้อมูลไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const openProductEditor = (product?: WebAppProduct) => {
    setProdFormError(null);
    if (product) {
      setEditingProduct(product);
      setIsNewProduct(false);
      setProdFormId(product.id);
      setProdFormSlug(product.slug);
      setProdFormName(product.name);
      setProdFormTagline(product.tagline);
      setProdFormCategory(product.category);
      setProdFormTechStack(product.techStack);
      setProdFormPrice(String(product.baseAnnualPrice));
      setProdFormBadge(product.badgeText || '');
      setProdFormImageUrl(product.imageUrl || '');
      setProdFormDesc(product.description);
      setProdFormHighlights(product.highlights.join('\n'));
    } else {
      const dummy: WebAppProduct = {
        id: '',
        slug: '',
        name: '',
        tagline: '',
        category: 'งานทะเบียนและเช็คชื่อ',
        techStack: 'Cloud Web App · ต่ออายุรายปี',
        baseAnnualPrice: 1490,
        description: '',
        highlights: [''],
        specs: [{ label: 'รูปแบบการใช้งาน', value: 'Cloud Web App (ต่ออายุรายปี)' }],
        demoMetrics: {
          title: 'ข้อมูลการใช้งานบนคลาวด์',
          primaryStat: 'พร้อมใช้งานรายปี',
          secondaryStat: 'edunext.site',
          rows: [],
        },
      };
      setEditingProduct(dummy);
      setIsNewProduct(true);
      setProdFormId('');
      setProdFormSlug('');
      setProdFormName('');
      setProdFormTagline('');
      setProdFormCategory('งานทะเบียนและเช็คชื่อ');
      setProdFormTechStack('Cloud Web App · ต่ออายุรายปี');
      setProdFormPrice('1490');
      setProdFormBadge('');
      setProdFormImageUrl('');
      setProdFormDesc('');
      setProdFormHighlights(
        'ใช้งานผ่านเว็บเบราว์เซอร์ได้ทันทีทั้งมือถือและคอมพิวเตอร์\nสำรองข้อมูลรายวันและอัปเดตฟีเจอร์ตลอดปี'
      );
    }
  };

  const handleSaveProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProdFormError(null);
    const cleanedId = prodFormId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanedId || cleanedId.length < 2) {
      setProdFormError('รหัส ID ต้องเป็นภาษาอังกฤษ ตัวเลข หรือขีด (-) อย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (!prodFormName.trim() || !prodFormTagline.trim() || !prodFormDesc.trim()) {
      setProdFormError('กรุณากรอกชื่อแอป คำโปรย และรายละเอียดให้ครบถ้วน');
      return;
    }
    const priceNum = Number(prodFormPrice);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setProdFormError('กรุณากรอกราคารายปีเป็นตัวเลขที่ถูกต้อง');
      return;
    }

    const highlightsList = prodFormHighlights
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const payload: WebAppProduct = {
      id: cleanedId,
      slug: prodFormSlug.trim() || cleanedId,
      name: prodFormName.trim(),
      tagline: prodFormTagline.trim(),
      category: prodFormCategory,
      techStack: prodFormTechStack.trim() || 'Cloud Web App · ต่ออายุรายปี',
      baseAnnualPrice: Math.round(priceNum),
      badgeText: prodFormBadge.trim() || undefined,
      imageUrl: prodFormImageUrl.trim() || undefined,
      customPreviewType: editingProduct?.customPreviewType,
      description: prodFormDesc.trim(),
      highlights:
        highlightsList.length > 0
          ? highlightsList
          : ['ใช้งานบนคลาวด์ได้ทันที พร้อมต่ออายุรายปี'],
      specs:
        editingProduct?.specs && editingProduct.specs.length > 0
          ? editingProduct.specs
          : [{ label: 'รูปแบบการใช้งาน', value: 'Cloud Web App (ต่ออายุรายปี)' }],
      demoMetrics: editingProduct?.demoMetrics || {
        title: prodFormName.trim(),
        primaryStat: 'พร้อมใช้งานบนคลาวด์',
        secondaryStat: 'ระบบรายปี',
        rows: [],
      },
    };

    setBusyId('save-product');
    try {
      await saveProductToFirestore(payload, isNewProduct);
      setEditingProduct(null);
      notify(isNewProduct ? `เพิ่มเว็บแอป "${payload.name}" สำเร็จ` : `บันทึก "${payload.name}" สำเร็จ`);
    } catch (err) {
      setProdFormError(err instanceof Error ? err.message : 'บันทึกข้อมูลเว็บแอปไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setBusyId(productId);
    try {
      await deleteProductFromFirestore(productId);
      setConfirmDeleteProdId(null);
      notify(`ลบเว็บแอป ${productId} ออกจากแค็ตตาล็อกแล้ว`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ลบเว็บแอปไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const NAV_ITEMS: { id: AdminTab; label: string; icon: React.FC<{ className?: string }>; badge?: number }[] = [
    { id: 'overview', label: 'ภาพรวมระบบ', icon: BarChart3 },
    {
      id: 'orders',
      label: 'คำสั่งซื้อและตรวจสลิป',
      icon: Receipt,
      badge: metrics.pendingCount > 0 ? metrics.pendingCount : undefined,
    },
    { id: 'licenses', label: 'สิทธิ์รายปีและต่ออายุ', icon: KeyRound },
    { id: 'catalog', label: 'จัดการเว็บแอป', icon: Layers },
  ];

  // Unified Username & Password Gate (works on both Node server.ts and static domain hosting via Firebase)
  if (!isAuthenticated) {
    const showConfirmField = backendAvailable === true && authMode === 'unclaimed';

    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-display font-bold text-slate-900">edunext.site</span>
            <span className="text-slate-300">/</span>
            <span className="font-medium text-slate-600">เข้าสู่ระบบ</span>
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับหน้าหน้าร้าน</span>
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-7 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[#2563EB] mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h1 className="text-lg font-bold text-slate-900">
                {showConfirmField
                  ? 'ตั้งค่าบัญชีเข้าสู่ระบบหลังบ้านครั้งแรก'
                  : 'เข้าสู่ระบบจัดการ edunext.site'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {showConfirmField
                  ? 'กำหนด Username และ Password สำหรับผู้ดูแลระบบเพื่อใช้งานหลังบ้าน (หรือตั้งค่าผ่าน ADMIN_USERNAME / ADMIN_PASSWORD ใน Secrets)'
                  : 'กรอก Username และ Password ของผู้ดูแลระบบเพื่อจัดการคำสั่งซื้อ ต่ออายุสิทธิ์ และตั้งค่าราคาเว็บแอป'}
              </p>
            </div>

            {authStatusLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                <span>กำลังตรวจสอบสถานะระบบ...</span>
              </div>
            ) : (
              <form onSubmit={handleCredentialSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-login-username"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-login-username"
                      type="text"
                      autoComplete="username"
                      required
                      value={loginUsername}
                      onChange={(e) => {
                        setLoginUsername(e.target.value);
                        setAuthFormError(null);
                      }}
                      placeholder={
                        backendAvailable === false
                          ? `admin หรือ ${OWNER_ADMIN_EMAIL}`
                          : 'กรอก Username ผู้ดูแลระบบ'
                      }
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-login-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={showConfirmField ? 'new-password' : 'current-password'}
                      required
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setAuthFormError(null);
                      }}
                      placeholder={
                        showConfirmField
                          ? 'ตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร'
                          : 'กรอกรหัสผ่าน'
                      }
                      className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {showConfirmField && (
                  <div>
                    <label
                      htmlFor="admin-login-confirm-password"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      ยืนยัน Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="admin-login-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={loginConfirmPassword}
                        onChange={(e) => {
                          setLoginConfirmPassword(e.target.value);
                          setAuthFormError(null);
                        }}
                        placeholder="กรอกรหัสผ่านอีกครั้ง"
                        className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>
                )}

                {authFormError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 space-y-2"
                  >
                    <p>{authFormError}</p>

                    {providerNotEnabled && (
                      <div className="pt-2 border-t border-red-200/80 text-slate-700 space-y-1.5 font-normal">
                        <p className="font-semibold text-slate-900">วิธีเปิดใช้งาน Username/Password บนโฮสต์นี้:</p>
                        <ol className="list-decimal list-inside space-y-1 text-[11px]">
                          <li>เปิด Firebase Console → Authentication → Sign-in method</li>
                          <li>กดเลือก Email/Password แล้วเปิด Enable จากนั้นกด Save</li>
                        </ol>
                        <a
                          href={firebaseProvidersConsoleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                        >
                          <span>เปิดหน้าตั้งค่า Sign-in method</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}

                    {needsEmailVerify && user && (
                      <div className="pt-2 border-t border-red-200/80 space-y-2 font-normal">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await sendEmailVerification(user);
                                setVerificationSent(true);
                              } catch {
                                setAuthFormError('ส่งอีเมลยืนยันไม่สำเร็จ กรุณารอสักครู่แล้วลองใหม่');
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            ส่งลิงก์ยืนยันไปยัง {user.email}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await user.reload();
                              if (auth.currentUser?.emailVerified) {
                                setNeedsEmailVerify(false);
                                setAuthFormError(null);
                              } else {
                                setAuthFormError('ยังไม่พบการกดยืนยันลิงก์ในอีเมล กรุณาตรวจสอบกล่องจดหมายแล้วลองใหม่');
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            ยืนยันแล้ว ตรวจสอบอีกครั้ง
                          </button>
                        </div>
                        {verificationSent && (
                          <p className="text-[11px] text-emerald-700 font-medium">
                            ส่งลิงก์ยืนยันไปยังอีเมลแล้ว กรุณาคลิกลิงก์ในอีเมลแล้วกดปุ่มตรวจสอบอีกครั้ง
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {backendAvailable === false && googleAuthError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-slate-800 space-y-2"
                  >
                    <p className="font-semibold text-amber-900">{googleAuthError.message}</p>
                    {googleAuthError.code === 'auth/unauthorized-domain' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <code className="px-2 py-1 rounded bg-white border border-amber-200 font-mono text-[11px]">
                          {currentHostname}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(currentHostname)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 text-[11px] font-semibold cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedKey === currentHostname ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
                        </button>
                        <a
                          href={firebaseAuthConsoleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                        >
                          <span>เพิ่มใน Firebase</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-1 space-y-2.5">
                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-400 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {authSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    <span>
                      {showConfirmField ? 'บันทึกและเข้าสู่ระบบหลังบ้าน' : 'เข้าสู่ระบบ'}
                    </span>
                  </button>

                  {backendAvailable === false && (
                    <button
                      type="button"
                      onClick={async () => {
                        onClearGoogleAuthError();
                        if (user && !firestoreAuthorized) {
                          await onSignOut();
                        }
                        await onSignIn();
                        if (
                          auth.currentUser?.emailVerified &&
                          auth.currentUser.email?.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()
                        ) {
                          setIsPasswordModalOpen(true);
                        }
                      }}
                      className="w-full py-2 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                    >
                      ตั้งรหัสผ่านครั้งแรกด้วยบัญชี Google เจ้าของ ({OWNER_ADMIN_EMAIL})
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onBackToStore}
                    className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    กลับไปหน้าร้านค้า
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <span className="font-display text-base font-bold text-slate-900 block leading-tight">
              edunext.site
            </span>
            <span className="text-[11px] font-medium text-slate-500">Owner Back-Office</span>
          </div>
        </div>

        <nav aria-label="เมนูระบบหลังบ้าน" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB]/8 text-[#1D4ED8] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-xs font-bold text-amber-700 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs">
            <p className="text-slate-500">ผู้ดูแลระบบ</p>
            <p className="font-semibold text-slate-900 truncate mt-0.5">
              {adminUsername || user?.displayName || OWNER_ADMIN_EMAIL}
            </p>
            {user?.email && (
              <p className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {firestoreAuthorized && (
              <button
                type="button"
                onClick={() => {
                  setPasswordModalError(null);
                  setIsPasswordModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>ตั้ง/เปลี่ยนรหัสผ่าน</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBackToStore}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับหน้าหน้าร้าน</span>
            </button>
            <button
              type="button"
              onClick={handleDashboardLogout}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 text-sm min-w-0">
            <span className="font-display font-bold text-slate-900 lg:hidden">edunext.site</span>
            <span className="text-slate-300 lg:hidden">/</span>
            <span className="text-slate-500 hidden sm:inline">ระบบหลังบ้านเจ้าของ</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <h1 className="font-semibold text-slate-900 truncate">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab === 'licenses' && (
              <button
                type="button"
                onClick={() => setIsNewLicenseOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ออก License Key ใหม่</span>
              </button>
            )}
            {activeTab === 'catalog' && (
              <button
                type="button"
                onClick={() => openProductEditor()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่มเว็บแอปใหม่</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBackToStore}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>หน้าร้าน</span>
            </button>
            <button
              type="button"
              onClick={handleDashboardLogout}
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 cursor-pointer whitespace-nowrap"
              aria-label="ออกจากระบบ"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-3 overflow-x-auto">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
              {item.badge ? ` (${item.badge})` : ''}
            </button>
          ))}
        </div>

        {/* Toast & Sync Error */}
        {toastMsg && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white text-xs sm:text-sm shadow-lg"
          >
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {!firestoreAuthorized && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-900">
                    {user
                      ? `บัญชี Google ปัจจุบัน (${user.email}) ไม่มีสิทธิ์อ่านฐานข้อมูลหลังบ้าน`
                      : 'ยังไม่ได้เชื่อมต่อสิทธิ์ฐานข้อมูลคลาวด์ Firebase สำหรับผู้ดูแลระบบ'}
                  </p>
                  <p className="text-slate-600">
                    กรุณายืนยันการเชื่อมต่อด้วยบัญชีเจ้าของ (<span className="font-mono">{OWNER_ADMIN_EMAIL}</span>) เพื่อโหลดคำสั่งซื้อ สลิป และสิทธิ์ License จริงแบบเรียลไทม์
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    onClearGoogleAuthError();
                    if (user) await onSignOut();
                    await onSignIn();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{user ? 'สลับบัญชี Google เจ้าของ' : 'เชื่อมต่อฐานข้อมูลคลาวด์'}</span>
                </button>
              </div>

              {googleAuthError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-white border border-red-200 text-red-800 space-y-2"
                >
                  <p className="font-semibold">{googleAuthError.message}</p>
                  {googleAuthError.code === 'auth/unauthorized-domain' && (
                    <div className="space-y-2 text-slate-700 pt-1.5 border-t border-slate-100">
                      <p className="font-medium">
                        วิธีแก้เมื่อย้ายขึ้นโดเมนจริง: เพิ่ม <span className="font-mono">{currentHostname}</span> ใน Firebase Authorized domains
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-900">
                          {currentHostname}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(currentHostname)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedKey === currentHostname ? 'คัดลอกแล้ว' : 'คัดลอกโดเมน'}</span>
                        </button>
                        <a
                          href={firebaseAuthConsoleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                        >
                          <span>ตั้งค่าใน Firebase Console</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {syncError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-xs text-red-700"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{syncError}</span>
              </div>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                className="font-semibold hover:underline cursor-pointer"
              >
                ปิด
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 4-column KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
                  <span className="text-xs font-medium text-slate-500">รายได้รวมที่ชำระสำเร็จ</span>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {formatTHB(metrics.paidRevenue)}
                  </p>
                  <p className="text-xs text-emerald-700 font-medium tabular-nums">
                    จาก {metrics.paidCount} คำสั่งซื้อที่อนุมัติแล้ว
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
                  <span className="text-xs font-medium text-slate-500">รอตรวจสอบสลิปโอนเงิน</span>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {metrics.pendingCount} รายการ
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-700 font-medium tabular-nums">
                      ยอดรอตรวจ {formatTHB(metrics.pendingRevenue)}
                    </span>
                    {metrics.pendingCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrderStatusFilter('รอตรวจสอบสลิป');
                          setActiveTab('orders');
                        }}
                        className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        ตรวจเลย
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
                  <span className="text-xs font-medium text-slate-500">สิทธิ์รายปีที่ใช้งานอยู่</span>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {metrics.activeLicenseCount} สิทธิ์
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    ใกล้หมดอายุ (≤30 วัน):{' '}
                    <span className="font-semibold text-amber-700">
                      {metrics.expiringSoonList.length}
                    </span>{' '}
                    · หมดอายุแล้ว {metrics.expiredCount}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
                  <span className="text-xs font-medium text-slate-500">บัญชีผู้ใช้งานในระบบ</span>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {users.length} บัญชี
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    เว็บแอปในแค็ตตาล็อก {activeCatalog.length} แอป
                  </p>
                </div>
              </div>

              {/* Revenue by Web App & Expiring Licenses */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">ยอดจำหน่ายแยกตามเว็บแอป</h2>
                    <span className="text-xs text-slate-500">เฉพาะออเดอร์ที่ชำระสำเร็จ</span>
                  </div>

                  {metrics.productRevenueRows.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      ยังไม่มีข้อมูลยอดขายที่ชำระสำเร็จในฐานข้อมูล
                    </p>
                  ) : (
                    <div className="space-y-3.5">
                      {metrics.productRevenueRows.map((row) => {
                        const pct = Math.max(
                          6,
                          Math.round((row.total / metrics.maxProductRevenue) * 100)
                        );
                        return (
                          <div key={row.name} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-800 truncate pr-3">
                                {row.name}
                              </span>
                              <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                                {formatTHB(row.total)} ({row.count})
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full bg-[#2563EB] rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      สิทธิ์ที่ใกล้หมดอายุภายใน 30 วัน
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('licenses')}
                      className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                    >
                      ดูทั้งหมด
                    </button>
                  </div>

                  {metrics.expiringSoonList.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      ยังไม่มีสิทธิ์รายปีที่ใกล้ครบกำหนดภายใน 30 วัน
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {metrics.expiringSoonList.slice(0, 5).map((lic) => {
                        const days = getDaysRemaining(lic.expiresAt);
                        return (
                          <div
                            key={lic.licenseKey}
                            className="py-3 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {lic.productName}
                              </p>
                              <p className="text-slate-500 truncate mt-0.5">
                                <span className="font-mono text-[#1D4ED8]">{lic.licenseKey}</span> ·{' '}
                                {lic.ownerEmail}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-mono text-amber-700 font-semibold tabular-nums">
                                เหลือ {days} วัน
                              </span>
                              <button
                                type="button"
                                disabled={busyId === lic.licenseKey}
                                onClick={() => handleExtendLicense(lic, 12)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#2563EB] text-slate-800 font-semibold cursor-pointer"
                              >
                                +1 ปี
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Orders Table */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">คำสั่งซื้อล่าสุด</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    จัดการคำสั่งซื้อทั้งหมด
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">ยังไม่มีคำสั่งซื้อในระบบ</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="px-5 py-3 font-semibold">เลขที่คำสั่งซื้อ</th>
                          <th className="px-5 py-3 font-semibold">ลูกค้า / โรงเรียน</th>
                          <th className="px-5 py-3 font-semibold">ช่องทางชำระเงิน</th>
                          <th className="px-5 py-3 font-semibold text-right">ยอดสุทธิ</th>
                          <th className="px-5 py-3 font-semibold">สถานะ</th>
                          <th className="px-5 py-3 font-semibold text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orders.slice(0, 6).map((order) => (
                          <tr key={order.orderNumber} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                              {order.orderNumber}
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="font-medium text-slate-900">{order.customerName}</p>
                              <p className="text-slate-500">{order.customerEmail}</p>
                            </td>
                            <td className="px-5 py-3.5 text-slate-600">{order.paymentChannelLabel}</td>
                            <td className="px-5 py-3.5 font-mono font-semibold text-slate-900 text-right tabular-nums whitespace-nowrap">
                              {formatTHB(order.totalAmount)}
                            </td>
                            <td className="px-5 py-3.5 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  order.status === 'ชำระเงินสำเร็จ'
                                    ? 'text-emerald-700'
                                    : order.status === 'รอตรวจสอบสลิป'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                                }`}
                              >
                                {order.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              {order.status === 'รอตรวจสอบสลิป' ? (
                                <button
                                  type="button"
                                  disabled={busyId === order.orderNumber}
                                  onClick={() =>
                                    handleOrderStatusChange(order.orderNumber, 'ชำระเงินสำเร็จ')
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer"
                                >
                                  อนุมัติสลิป
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrderDetail(order)}
                                  className="text-[#2563EB] font-semibold hover:underline cursor-pointer"
                                >
                                  รายละเอียด
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ORDERS & SLIP VERIFICATION */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
                  {(['all', 'ชำระเงินสำเร็จ', 'รอตรวจสอบสลิป', 'ยกเลิก'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderStatusFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                        orderStatusFilter === st
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st === 'all' ? `ทั้งหมด (${orders.length})` : st}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ค้นหาเลขที่ออเดอร์ ชื่อ อีเมล..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {filteredOrders.length === 0 ? (
                  <p className="p-10 text-center text-xs text-slate-500">
                    ไม่พบคำสั่งซื้อตามเงื่อนไขที่เลือก
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="px-4 py-3 font-semibold">ออเดอร์ / วันที่</th>
                          <th className="px-4 py-3 font-semibold">ผู้ซื้อ / ติดต่อ</th>
                          <th className="px-4 py-3 font-semibold">รายการและสิทธิ์</th>
                          <th className="px-4 py-3 font-semibold">การชำระเงิน</th>
                          <th className="px-4 py-3 font-semibold text-right">ยอดสุทธิ</th>
                          <th className="px-4 py-3 font-semibold">สถานะ</th>
                          <th className="px-4 py-3 font-semibold text-right">ดำเนินการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredOrders.map((order) => (
                          <tr key={order.orderNumber} className="hover:bg-slate-50/70 align-top">
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <p className="font-mono font-semibold text-slate-900">
                                {order.orderNumber}
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                {new Date(order.createdAt).toLocaleString('th-TH', {
                                  dateStyle: 'short',
                                  timeStyle: 'short',
                                })}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 min-w-[160px]">
                              <p className="font-semibold text-slate-900">{order.customerName}</p>
                              <p className="text-slate-500">{order.customerEmail}</p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {order.customerPhone}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 min-w-[190px]">
                              {order.items.map((item, idx) => (
                                <p key={idx} className="text-slate-700">
                                  {item.productName} × {item.quantity}{' '}
                                  <span className="text-slate-400">
                                    ({item.purchaseType === 'renewal' ? 'ต่ออายุ' : 'ใหม่'})
                                  </span>
                                </p>
                              ))}
                              {order.taxInvoice?.enabled && (
                                <p className="inline-flex items-center gap-1 text-[11px] text-[#2563EB] mt-1">
                                  <Building2 className="w-3 h-3" />
                                  <span>ขอใบกำกับภาษี 7%</span>
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3.5 min-w-[160px]">
                              <p className="font-medium text-slate-800">
                                {order.paymentChannelLabel}
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {order.paymentDetail}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 font-mono font-bold text-slate-900 text-right tabular-nums whitespace-nowrap">
                              {formatTHB(order.totalAmount)}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  order.status === 'ชำระเงินสำเร็จ'
                                    ? 'text-emerald-700'
                                    : order.status === 'รอตรวจสอบสลิป'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                                }`}
                              >
                                {order.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                onClick={() => setSelectedOrderDetail(order)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                              >
                                ดูบิล
                              </button>
                              {order.status === 'รอตรวจสอบสลิป' && (
                                <button
                                  type="button"
                                  disabled={busyId === order.orderNumber}
                                  onClick={() =>
                                    handleOrderStatusChange(order.orderNumber, 'ชำระเงินสำเร็จ')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer"
                                >
                                  อนุมัติสลิป
                                </button>
                              )}
                              {order.status !== 'ยกเลิก' && (
                                <button
                                  type="button"
                                  disabled={busyId === order.orderNumber}
                                  onClick={() =>
                                    handleOrderStatusChange(order.orderNumber, 'ยกเลิก')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 font-medium cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: LICENSES & RENEWAL MANAGEMENT */}
          {activeTab === 'licenses' && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: `ทั้งหมด (${licenses.length})` },
                      { id: 'active', label: 'ใช้งานอยู่' },
                      { id: 'expiring', label: 'ใกล้หมดอายุ ≤30 วัน' },
                      { id: 'expired', label: 'หมดอายุแล้ว' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLicenseFilter(f.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                        licenseFilter === f.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={licenseSearch}
                    onChange={(e) => setLicenseSearch(e.target.value)}
                    placeholder="ค้นหา License Key, แอป, อีเมล..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {filteredLicenses.length === 0 ? (
                  <p className="p-10 text-center text-xs text-slate-500">
                    ไม่พบสิทธิ์การใช้งานรายปีในระบบ
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="px-4 py-3 font-semibold">License Key</th>
                          <th className="px-4 py-3 font-semibold">เว็บแอป / แพ็กเกจ</th>
                          <th className="px-4 py-3 font-semibold">ผู้ถือสิทธิ์</th>
                          <th className="px-4 py-3 font-semibold">วันหมดอายุ / คงเหลือ</th>
                          <th className="px-4 py-3 font-semibold text-right">ต่ออายุ / จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredLicenses.map((lic) => {
                          const days = getDaysRemaining(lic.expiresAt);
                          return (
                            <tr key={lic.licenseKey} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(lic.licenseKey)}
                                  className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                                >
                                  <span>{lic.licenseKey}</span>
                                  {copiedKey === lic.licenseKey ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3 text-slate-400" />
                                  )}
                                </button>
                                <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                                  อ้างอิง: {lic.lastOrderNumber}
                                </p>
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="font-semibold text-slate-900">{lic.productName}</p>
                                <p className="text-slate-500">{lic.planName}</p>
                              </td>
                              <td className="px-4 py-3.5 text-slate-600">{lic.ownerEmail}</td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <p className="font-medium text-slate-900 tabular-nums">
                                  {formatThaiDate(lic.expiresAt)}
                                </p>
                                <p
                                  className={`font-semibold tabular-nums mt-0.5 ${
                                    days <= 0
                                      ? 'text-red-700'
                                      : days <= 30
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {days > 0 ? `เหลือ ${days} วัน` : 'หมดอายุแล้ว'}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                                <button
                                  type="button"
                                  disabled={busyId === lic.licenseKey}
                                  onClick={() => handleExtendLicense(lic, 12)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#2563EB] text-slate-800 font-semibold cursor-pointer"
                                >
                                  <RefreshCw className="w-3 h-3 text-[#2563EB]" />
                                  <span>+1 ปี</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === lic.licenseKey}
                                  onClick={() => handleExtendLicense(lic, 24)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#2563EB] text-slate-800 font-semibold cursor-pointer"
                                >
                                  +2 ปี
                                </button>
                                {confirmDeleteKey === lic.licenseKey ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteLicense(lic.licenseKey)}
                                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                                    >
                                      ยืนยันลบ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(null)}
                                      className="px-2 py-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                                    >
                                      ยกเลิก
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(lic.licenseKey)}
                                    aria-label={`ลบสิทธิ์ ${lic.licenseKey}`}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer align-middle"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: WEB APP CATALOG MANAGER */}
          {activeTab === 'catalog' && (
            <div className="space-y-4">
              {firestoreProducts.length === 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      หน้าร้านกำลังใช้รายการเว็บแอปเริ่มต้น (6 แอป)
                    </p>
                    <p className="text-xs text-slate-600">
                      กดนำเข้าข้อมูลเริ่มต้นลงฐานข้อมูลคลาวด์เพื่อให้สามารถแก้ไขราคาและเพิ่มเว็บแอปใหม่ที่ซิงก์กับหน้าร้านทันที
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === 'seed-products'}
                    onClick={handleSeedProducts}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {busyId === 'seed-products' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>นำเข้า 6 เว็บแอปเริ่มต้นลงฐานข้อมูล</span>
                  </button>
                </div>
              )}

              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">ชื่อเว็บแอป / ID</th>
                        <th className="px-4 py-3 font-semibold">หมวดหมู่</th>
                        <th className="px-4 py-3 font-semibold text-right">ราคาตั้งต้นรายปี</th>
                        <th className="px-4 py-3 font-semibold">ป้ายกำกับ</th>
                        <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeCatalog.map((prod) => (
                        <tr key={prod.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-slate-900">{prod.name}</p>
                            <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                              {prod.id} · /{prod.slug}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-slate-600">{prod.category}</td>
                          <td className="px-4 py-3.5 font-mono font-bold text-slate-900 text-right tabular-nums whitespace-nowrap">
                            {formatTHB(prod.baseAnnualPrice)} / ปี
                          </td>
                          <td className="px-4 py-3.5 text-[#2563EB] font-medium">
                            {prod.badgeText || '—'}
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => openProductEditor(prod)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#2563EB] text-slate-800 font-semibold cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>แก้ไข</span>
                            </button>
                            {firestoreProducts.length > 0 && (
                              confirmDeleteProdId === prod.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busyId === prod.id}
                                    onClick={() => handleDeleteProduct(prod.id)}
                                    className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                                  >
                                    ยืนยันลบ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProdId(null)}
                                    className="px-2 py-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                                  >
                                    ยกเลิก
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(prod.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer align-middle"
                                  aria-label={`ลบ ${prod.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal: Order Detail & Tax Invoice */}
      {selectedOrderDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 font-mono">
                  {selectedOrderDetail.orderNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  สถานะ: <strong className="text-slate-900">{selectedOrderDetail.status}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderDetail(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500 block">ผู้สั่งซื้อ</span>
                  <span className="font-semibold text-slate-900">
                    {selectedOrderDetail.customerName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">เบอร์โทร / อีเมล</span>
                  <span className="font-medium text-slate-900 block">
                    {selectedOrderDetail.customerPhone}
                  </span>
                  <span className="text-slate-600">{selectedOrderDetail.customerEmail}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 block">ช่องทางชำระเงิน</span>
                  <span className="font-medium text-slate-900">
                    {selectedOrderDetail.paymentChannelLabel} — {selectedOrderDetail.paymentDetail}
                  </span>
                </div>
              </div>

              {selectedOrderDetail.taxInvoice?.enabled && (
                <div className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <p className="font-semibold text-slate-900">ข้อมูลใบกำกับภาษี (VAT 7%)</p>
                  <p className="text-slate-700">
                    {selectedOrderDetail.taxInvoice.companyName} (
                    {selectedOrderDetail.taxInvoice.branch})
                  </p>
                  <p className="font-mono text-slate-600">
                    เลขผู้เสียภาษี: {selectedOrderDetail.taxInvoice.taxId}
                  </p>
                  <p className="text-slate-500">{selectedOrderDetail.taxInvoice.address}</p>
                </div>
              )}

              <div className="space-y-2">
                <p className="font-semibold text-slate-900">รายการแอปและ License Keys</p>
                {selectedOrderDetail.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-200 space-y-1.5"
                  >
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>
                        {item.productName} ({item.planName}) × {item.quantity}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatTHB(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                    <p className="text-slate-500">
                      หมดอายุ: {formatThaiDate(item.expiresAt)}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.licenseKeys.map((k) => (
                        <code
                          key={k}
                          className="px-2 py-1 rounded bg-slate-100 font-mono text-[11px] text-[#1D4ED8]"
                        >
                          {k}
                        </code>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-slate-900">ยอดชำระสุทธิ</span>
                <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {formatTHB(selectedOrderDetail.totalAmount)}
                </span>
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              {selectedOrderDetail.status === 'รอตรวจสอบสลิป' && (
                <button
                  type="button"
                  onClick={() =>
                    handleOrderStatusChange(selectedOrderDetail.orderNumber, 'ชำระเงินสำเร็จ')
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>อนุมัติสลิปยอดโอน</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedOrderDetail(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Issue New License */}
      {isNewLicenseOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateLicenseSubmit}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">ออก License Key ใหม่โดยตรง</h2>
              <button
                type="button"
                onClick={() => setIsNewLicenseOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  อีเมลครูหรือโรงเรียนผู้รับสิทธิ์
                </label>
                <input
                  type="email"
                  required
                  value={newLicEmail}
                  onChange={(e) => setNewLicEmail(e.target.value)}
                  placeholder="school@example.ac.th"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">เลือกเว็บแอป</label>
                <select
                  value={newLicProductId}
                  onChange={(e) => setNewLicProductId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                >
                  {activeCatalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  แพ็กเกจและระยะเวลารายปี
                </label>
                <select
                  value={newLicPlanId}
                  onChange={(e) => setNewLicPlanId(e.target.value as SubscriptionPlanId)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                >
                  {SUBSCRIPTION_PLANS.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.name} ({pl.durationMonths} เดือน)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  กำหนดรหัส License เอง (เว้นว่างเพื่อให้ระบบสุ่มอัตโนมัติ)
                </label>
                <input
                  type="text"
                  value={newLicCustomKey}
                  onChange={(e) => setNewLicCustomKey(e.target.value.toUpperCase())}
                  placeholder="เช่น MYBOOK-2569-SCH99"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsNewLicenseOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={busyId === 'new-license'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
              >
                {busyId === 'new-license' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>สร้าง License Key</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Product Add / Edit */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProductSubmit}
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h2 className="text-base font-bold text-slate-900">
                {isNewProduct ? 'เพิ่มเว็บแอปใหม่ลงหน้าร้าน edunext.site' : `แก้ไข ${editingProduct.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    รหัส ID (ภาษาอังกฤษ/ตัวเลข/-)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isNewProduct}
                    value={prodFormId}
                    onChange={(e) => setProdFormId(e.target.value)}
                    placeholder="เช่น school-library-app"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl disabled:bg-slate-100 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Slug URL</label>
                  <input
                    type="text"
                    value={prodFormSlug}
                    onChange={(e) => setProdFormSlug(e.target.value)}
                    placeholder="library"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">ชื่อเว็บแอป</label>
                  <input
                    type="text"
                    required
                    value={prodFormName}
                    onChange={(e) => setProdFormName(e.target.value)}
                    placeholder="เช่น ระบบห้องสมุดออนไลน์ EduLib"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">คำโปรยสั้น (Tagline)</label>
                  <input
                    type="text"
                    required
                    value={prodFormTagline}
                    onChange={(e) => setProdFormTagline(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">หมวดหมู่</label>
                  <select
                    value={prodFormCategory}
                    onChange={(e) =>
                      setProdFormCategory(e.target.value as Exclude<AppCategory, 'ทั้งหมด'>)
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  >
                    {APP_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    ราคาตั้งต้นรายปี (บาท / ปี)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodFormPrice}
                    onChange={(e) => setProdFormPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ป้ายกำกับสั้น (ถ้ามี)</label>
                  <input
                    type="text"
                    value={prodFormBadge}
                    onChange={(e) => setProdFormBadge(e.target.value)}
                    placeholder="เช่น แอปใหม่"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">คำอธิบายระบบสั้น</label>
                  <input
                    type="text"
                    value={prodFormTechStack}
                    onChange={(e) => setProdFormTechStack(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    URL รูปภาพหน้าปก (ถ้าเว้นว่างระบบจะแสดงการ์ดอินเทอร์เฟซจำลองให้)
                  </label>
                  <input
                    type="text"
                    value={prodFormImageUrl}
                    onChange={(e) => setProdFormImageUrl(e.target.value)}
                    placeholder="/src/assets/images/..."
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">รายละเอียดเต็ม</label>
                  <textarea
                    rows={3}
                    required
                    value={prodFormDesc}
                    onChange={(e) => setProdFormDesc(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    จุดเด่นความสามารถ (บรรทัดละ 1 ข้อ)
                  </label>
                  <textarea
                    rows={3}
                    value={prodFormHighlights}
                    onChange={(e) => setProdFormHighlights(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              {prodFormError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium"
                >
                  {prodFormError}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={busyId === 'save-product'}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
              >
                {busyId === 'save-product' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>บันทึกข้อมูลเว็บแอป</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Set/Change Owner Password for Username/Password Login */}
      {isPasswordModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveOwnerPassword}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                ตั้งรหัสผ่านสำหรับเข้าสู่ระบบหลังบ้าน
              </h2>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                ตั้งรหัสผ่านสำหรับบัญชีเจ้าของ (<span className="font-mono">{OWNER_ADMIN_EMAIL}</span>)
                เพื่อให้สามารถล็อกอินบนโดเมนจริงด้วย Username <span className="font-mono font-semibold">admin</span> และรหัสผ่านนี้ได้ทันที
              </p>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Password ใหม่ (อย่างน้อย 6 ตัวอักษร)
                </label>
                <input
                  type="password"
                  required
                  value={newOwnerPassword}
                  onChange={(e) => setNewOwnerPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ยืนยัน Password ใหม่
                </label>
                <input
                  type="password"
                  required
                  value={confirmNewOwnerPassword}
                  onChange={(e) => setConfirmNewOwnerPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              {passwordModalError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium"
                >
                  {passwordModalError}
                </div>
              )}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={passwordModalBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
              >
                {passwordModalBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>บันทึกรหัสผ่าน</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
