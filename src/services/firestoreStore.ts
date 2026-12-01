import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  ActiveLicense,
  OrderRecord,
  SubscriptionPlanId,
  UserProfile,
  WebAppProduct,
} from '../types';
import { addMonthsToIso, generateLicenseKey } from '../utils/promptpay';

export const OWNER_ADMIN_EMAIL = 'phratchayawit.sri@gmail.com';

export function isOwnerAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()
  );
}

function parseIsoTimestamp(val: unknown): string {
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapOrderDoc(data: Record<string, unknown>): OrderRecord {
  return {
    orderNumber: String(data.orderNumber || ''),
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    createdAt: parseIsoTimestamp(data.createdAt),
    customerName: String(data.customerName || ''),
    customerEmail: String(data.customerEmail || ''),
    customerPhone: String(data.customerPhone || ''),
    paymentChannel: data.paymentChannel as OrderRecord['paymentChannel'],
    paymentChannelLabel: String(data.paymentChannelLabel || ''),
    paymentDetail: String(data.paymentDetail || ''),
    subtotal: Number(data.subtotal || 0),
    discount: Number(data.discount || 0),
    vatAmount: Number(data.vatAmount || 0),
    totalAmount: Number(data.totalAmount || 0),
    taxInvoice: data.taxInvoice as OrderRecord['taxInvoice'],
    items: Array.isArray(data.items) ? (data.items as OrderRecord['items']) : [],
    status: (data.status as OrderRecord['status']) || 'ชำระเงินสำเร็จ',
  };
}

function mapLicenseDoc(data: Record<string, unknown>): ActiveLicense {
  return {
    licenseKey: String(data.licenseKey || ''),
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    productId: String(data.productId || ''),
    productName: String(data.productName || ''),
    planId: data.planId as SubscriptionPlanId,
    planName: String(data.planName || ''),
    ownerEmail: String(data.ownerEmail || ''),
    activatedAt: String(data.activatedAt || new Date().toISOString()),
    expiresAt: String(data.expiresAt || new Date().toISOString()),
    lastOrderNumber: String(data.lastOrderNumber || ''),
  };
}

function mapProductDoc(data: Record<string, unknown>): WebAppProduct {
  return {
    id: String(data.id || ''),
    slug: String(data.slug || ''),
    name: String(data.name || ''),
    tagline: String(data.tagline || ''),
    category: data.category as WebAppProduct['category'],
    techStack: String(data.techStack || ''),
    baseAnnualPrice: Number(data.baseAnnualPrice || 0),
    imageUrl: typeof data.imageUrl === 'string' && data.imageUrl ? data.imageUrl : undefined,
    customPreviewType:
      data.customPreviewType === 'docucert' ? 'docucert' : undefined,
    badgeText: typeof data.badgeText === 'string' && data.badgeText ? data.badgeText : undefined,
    description: String(data.description || ''),
    highlights: Array.isArray(data.highlights) ? (data.highlights as string[]) : [],
    specs: Array.isArray(data.specs)
      ? (data.specs as { label: string; value: string }[])
      : [],
    demoMetrics: (data.demoMetrics as WebAppProduct['demoMetrics']) || {
      title: String(data.name || ''),
      primaryStat: 'พร้อมใช้งานบนคลาวด์',
      secondaryStat: 'ระบบรายปี',
      rows: [],
    },
  };
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const safeEmail = (user.email || `${user.uid}@edunext.site`).slice(0, 200);
    const safeName = (user.displayName || safeEmail.split('@')[0] || 'ผู้ใช้งาน').slice(0, 120);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        email: safeEmail,
        displayName: safeName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveOrderAndLicensesToFirestore(
  user: User,
  order: OrderRecord
): Promise<void> {
  const orderPath = `orders/${order.orderNumber}`;
  try {
    const orderPayload: Record<string, unknown> = {
      orderNumber: order.orderNumber.slice(0, 32),
      ownerUid: user.uid,
      customerName: order.customerName.slice(0, 150),
      customerEmail: order.customerEmail.slice(0, 200),
      customerPhone: order.customerPhone.slice(0, 30),
      paymentChannel: order.paymentChannel,
      paymentChannelLabel: order.paymentChannelLabel.slice(0, 100),
      paymentDetail: order.paymentDetail.slice(0, 200),
      subtotal: order.subtotal,
      discount: order.discount,
      vatAmount: order.vatAmount,
      totalAmount: order.totalAmount,
      status: order.status,
      items: order.items.slice(0, 20),
      createdAt: serverTimestamp(),
    };

    if (order.taxInvoice && order.taxInvoice.enabled) {
      orderPayload.taxInvoice = {
        enabled: true,
        companyName: order.taxInvoice.companyName.slice(0, 200),
        taxId: order.taxInvoice.taxId.slice(0, 20),
        branch: order.taxInvoice.branch.slice(0, 100),
        address: order.taxInvoice.address.slice(0, 300),
      };
    }

    await setDoc(doc(db, 'orders', order.orderNumber), orderPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }

  for (const sub of order.items) {
    for (const key of sub.licenseKeys) {
      const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      const licPath = `licenses/${safeKey}`;
      try {
        const licRef = doc(db, 'licenses', safeKey);
        const existingSnap = await getDoc(licRef);

        if (existingSnap.exists() && existingSnap.data()?.ownerUid === user.uid) {
          await updateDoc(licRef, {
            planId: sub.planId,
            planName: sub.planName.slice(0, 120),
            expiresAt: sub.expiresAt.slice(0, 40),
            lastOrderNumber: order.orderNumber.slice(0, 32),
            updatedAt: serverTimestamp(),
          });
        } else if (!existingSnap.exists()) {
          await setDoc(licRef, {
            licenseKey: safeKey,
            ownerUid: user.uid,
            ownerEmail: order.customerEmail.slice(0, 200),
            productId: sub.productId.slice(0, 64),
            productName: sub.productName.slice(0, 120),
            planId: sub.planId,
            planName: sub.planName.slice(0, 120),
            activatedAt: order.createdAt.slice(0, 40),
            expiresAt: sub.expiresAt.slice(0, 40),
            lastOrderNumber: order.orderNumber.slice(0, 32),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, licPath);
      }
    }
  }
}

export function subscribeUserOrdersAndLicenses(
  uid: string,
  onOrders: (orders: OrderRecord[]) => void,
  onLicenses: (licenses: ActiveLicense[]) => void,
  onSyncError: (msg: string) => void
): () => void {
  const ordersQuery = query(collection(db, 'orders'), where('ownerUid', '==', uid));
  const licensesQuery = query(collection(db, 'licenses'), where('ownerUid', '==', uid));

  const unsubOrders = onSnapshot(
    ordersQuery,
    (snapshot) => {
      const fetched = snapshot.docs.map((d) => mapOrderDoc(d.data()));
      fetched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onOrders(fetched);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      } catch (err) {
        onSyncError(err instanceof Error ? err.message : 'ไม่สามารถโหลดคำสั่งซื้อได้');
      }
    }
  );

  const unsubLicenses = onSnapshot(
    licensesQuery,
    (snapshot) => {
      const fetched = snapshot.docs.map((d) => mapLicenseDoc(d.data()));
      fetched.sort((a, b) => new Date(b.activatedAt).getTime() - new Date(a.activatedAt).getTime());
      onLicenses(fetched);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'licenses');
      } catch (err) {
        onSyncError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูล License ได้');
      }
    }
  );

  return () => {
    unsubOrders();
    unsubLicenses();
  };
}

export function subscribePublicProducts(
  onProducts: (products: WebAppProduct[]) => void,
  onError?: (msg: string) => void
): () => void {
  return onSnapshot(
    collection(db, 'products'),
    (snapshot) => {
      const fetched = snapshot.docs.map((d) => mapProductDoc(d.data()));
      onProducts(fetched);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'products');
      } catch (err) {
        onError?.(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการเว็บแอปได้');
      }
    }
  );
}

export function subscribeAllAdminData(
  onOrders: (orders: OrderRecord[]) => void,
  onLicenses: (licenses: ActiveLicense[]) => void,
  onUsers: (users: UserProfile[]) => void,
  onSyncError: (msg: string) => void
): () => void {
  const unsubOrders = onSnapshot(
    collection(db, 'orders'),
    (snapshot) => {
      const fetched = snapshot.docs.map((d) => mapOrderDoc(d.data()));
      fetched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onOrders(fetched);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      } catch (err) {
        onSyncError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลคำสั่งซื้อทั้งหมดได้');
      }
    }
  );

  const unsubLicenses = onSnapshot(
    collection(db, 'licenses'),
    (snapshot) => {
      const fetched = snapshot.docs.map((d) => mapLicenseDoc(d.data()));
      fetched.sort((a, b) => new Date(b.activatedAt).getTime() - new Date(a.activatedAt).getTime());
      onLicenses(fetched);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'licenses');
      } catch (err) {
        onSyncError(err instanceof Error ? err.message : 'ไม่สามารถโหลดสิทธิ์การใช้งานทั้งหมดได้');
      }
    }
  );

  const unsubUsers = onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const fetched: UserProfile[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          email: String(data.email || ''),
          displayName: String(data.displayName || ''),
          createdAt: parseIsoTimestamp(data.createdAt),
          updatedAt: parseIsoTimestamp(data.updatedAt),
        };
      });
      fetched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onUsers(fetched);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch (err) {
        onSyncError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้');
      }
    }
  );

  return () => {
    unsubOrders();
    unsubLicenses();
    unsubUsers();
  };
}

export async function updateOrderStatus(
  orderNumber: string,
  status: OrderRecord['status']
): Promise<void> {
  const path = `orders/${orderNumber}`;
  try {
    await updateDoc(doc(db, 'orders', orderNumber), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminExtendLicense(
  licenseKey: string,
  currentExpiresAt: string,
  monthsToAdd: number
): Promise<void> {
  const path = `licenses/${licenseKey}`;
  try {
    const nextExpires = addMonthsToIso(currentExpiresAt, monthsToAdd);
    await updateDoc(doc(db, 'licenses', licenseKey), {
      expiresAt: nextExpires.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminCreateLicense(params: {
  ownerUid: string;
  ownerEmail: string;
  productId: string;
  productName: string;
  planId: SubscriptionPlanId;
  planName: string;
  durationMonths: number;
  customKey?: string;
}): Promise<string> {
  const rawKey = (
    params.customKey?.trim() || generateLicenseKey(params.productId.toUpperCase().slice(0, 6))
  )
    .toUpperCase()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);

  const safeKey = rawKey.length >= 6 ? rawKey : generateLicenseKey('EDUNEXT');
  const nowIso = new Date().toISOString();
  const expiresIso = addMonthsToIso(nowIso, params.durationMonths);
  const path = `licenses/${safeKey}`;

  try {
    await setDoc(doc(db, 'licenses', safeKey), {
      licenseKey: safeKey,
      ownerUid: (params.ownerUid || 'admin-issued').slice(0, 128),
      ownerEmail: params.ownerEmail.trim().slice(0, 200),
      productId: params.productId.slice(0, 64),
      productName: params.productName.slice(0, 120),
      planId: params.planId,
      planName: params.planName.slice(0, 120),
      activatedAt: nowIso.slice(0, 40),
      expiresAt: expiresIso.slice(0, 40),
      lastOrderNumber: `ADM-${Date.now().toString().slice(-8)}`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return safeKey;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return safeKey;
  }
}

export async function adminDeleteLicense(licenseKey: string): Promise<void> {
  const path = `licenses/${licenseKey}`;
  try {
    await deleteDoc(doc(db, 'licenses', licenseKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function buildSanitizedProductPayload(
  product: WebAppProduct,
  includeCreatedAt: boolean
): Record<string, unknown> {
  const safeId = product.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const safeHighlights =
    product.highlights.filter((h) => h.trim().length > 0).slice(0, 12).length > 0
      ? product.highlights.filter((h) => h.trim().length > 0).slice(0, 12)
      : ['ใช้งานบนคลาวด์ได้ทันที พร้อมสำรองข้อมูลรายวัน'];

  const safeSpecs =
    product.specs.filter((s) => s.label.trim() && s.value.trim()).slice(0, 10).length > 0
      ? product.specs.filter((s) => s.label.trim() && s.value.trim()).slice(0, 10)
      : [{ label: 'รูปแบบการใช้งาน', value: 'Cloud Web App (ต่ออายุรายปี)' }];

  const payload: Record<string, unknown> = {
    id: safeId,
    slug: (product.slug || safeId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    name: product.name.trim().slice(0, 120),
    tagline: product.tagline.trim().slice(0, 240),
    category: product.category,
    techStack: product.techStack.trim().slice(0, 100),
    baseAnnualPrice: Math.max(0, Math.min(1000000, Math.round(product.baseAnnualPrice))),
    description: product.description.trim().slice(0, 1500),
    highlights: safeHighlights,
    specs: safeSpecs,
    demoMetrics: product.demoMetrics || {
      title: product.name.trim().slice(0, 100),
      primaryStat: 'พร้อมใช้งานรายปี',
      secondaryStat: 'edunext.site Cloud',
      rows: [],
    },
    updatedAt: serverTimestamp(),
  };

  if (product.imageUrl && product.imageUrl.trim()) {
    payload.imageUrl = product.imageUrl.trim().slice(0, 300);
  }
  if (product.customPreviewType) {
    payload.customPreviewType = product.customPreviewType;
  }
  if (product.badgeText && product.badgeText.trim()) {
    payload.badgeText = product.badgeText.trim().slice(0, 40);
  }
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export async function seedDefaultProductsToFirestore(
  products: WebAppProduct[]
): Promise<void> {
  for (const prod of products) {
    const path = `products/${prod.id}`;
    try {
      const ref = doc(db, 'products', prod.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, buildSanitizedProductPayload(prod, true));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function saveProductToFirestore(
  product: WebAppProduct,
  isNew: boolean
): Promise<void> {
  const safeId = product.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `products/${safeId}`;
  try {
    const ref = doc(db, 'products', safeId);
    if (isNew) {
      await setDoc(ref, buildSanitizedProductPayload({ ...product, id: safeId }, true));
    } else {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, buildSanitizedProductPayload({ ...product, id: safeId }, true));
      } else {
        await updateDoc(ref, buildSanitizedProductPayload({ ...product, id: safeId }, false));
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
