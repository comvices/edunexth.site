import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Landmark,
  Loader2,
  LogIn,
  Printer,
  QrCode,
  RefreshCw,
  Smartphone,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  CartItem,
  OrderRecord,
  PaymentChannelId,
  PurchasedSubscription,
  TaxInvoiceInfo,
} from '../types';
import {
  addMonthsToIso,
  detectCardBrand,
  formatCardNumber,
  formatExpiry,
  formatTHB,
  formatThaiDate,
  generateLicenseKey,
  generateOrderNumber,
  generatePromptPayQrSvg,
} from '../utils/promptpay';

interface OmnichannelCheckoutModalProps {
  isOpen: boolean;
  user: User | null;
  items: CartItem[];
  couponCode: string;
  includeVat: boolean;
  onSignIn: () => Promise<void>;
  onToggleVat: (enabled: boolean) => void;
  onClose: () => void;
  onOrderComplete: (order: OrderRecord) => Promise<void>;
}

const PAYMENT_TABS: {
  id: PaymentChannelId;
  label: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'promptpay', label: 'PromptPay QR', sub: 'สแกนจ่ายทุกธนาคาร', icon: QrCode },
  { id: 'card', label: 'บัตรเครดิต/เดบิต', sub: 'Visa · MC · ผ่อน 0%', icon: CreditCard },
  { id: 'mobile_banking', label: 'Mobile Banking', sub: 'K PLUS · SCB · KTB', icon: Smartphone },
  { id: 'ewallet', label: 'E-Wallet', sub: 'TrueMoney · LINE Pay', icon: Wallet },
  { id: 'bank_transfer', label: 'โอนเงิน / นิติบุคคล', sub: 'แนบสลิป · ใบกำกับภาษี', icon: Landmark },
];

const MOBILE_BANKS = [
  { id: 'kplus', name: 'K PLUS (กสิกรไทย)', code: 'KBANK' },
  { id: 'scbeasy', name: 'SCB EASY (ไทยพาณิชย์)', code: 'SCB' },
  { id: 'krungthai', name: 'Krungthai NEXT (กรุงไทย)', code: 'KTB' },
  { id: 'bualuang', name: 'Bualuang mBanking (กรุงเทพ)', code: 'BBL' },
  { id: 'kma', name: 'KMA krungsri (กรุงศรี)', code: 'BAY' },
];

const EWALLET_PROVIDERS = [
  { id: 'truemoney', name: 'TrueMoney Wallet', note: 'ยืนยันผ่าน OTP เบอร์วอลเล็ท' },
  { id: 'linepay', name: 'Rabbit LINE Pay', note: 'อนุมัติผ่านแอป LINE' },
  { id: 'alipay', name: 'Alipay+ / WeChat Pay', note: 'รองรับการชำระเงินข้ามประเทศ' },
  { id: 'applepay', name: 'Apple Pay / Google Pay', note: 'ชำระเงินด่วนด้วย Biometric' },
];

export const OmnichannelCheckoutModal: React.FC<OmnichannelCheckoutModalProps> = ({
  isOpen,
  user,
  items,
  couponCode,
  includeVat,
  onSignIn,
  onToggleVat,
  onClose,
  onOrderComplete,
}) => {
  const [channel, setChannel] = useState<PaymentChannelId>('promptpay');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  // Tax invoice fields
  const [taxCompany, setTaxCompany] = useState('');
  const [taxId, setTaxId] = useState('');
  const [taxBranch, setTaxBranch] = useState('สำนักงานใหญ่');
  const [taxAddress, setTaxAddress] = useState('');

  // PromptPay state
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrSecondsLeft, setQrSecondsLeft] = useState(900);

  // Card state
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [installmentMonths, setInstallmentMonths] = useState<0 | 3 | 6 | 10>(0);

  // Mobile banking state
  const [selectedBank, setSelectedBank] = useState('kplus');
  const [mobileBankingPhone, setMobileBankingPhone] = useState('');

  // E-Wallet state
  const [selectedWallet, setSelectedWallet] = useState('truemoney');
  const [walletAccount, setWalletAccount] = useState('');

  // Bank Transfer state
  const [transferRef, setTransferRef] = useState('');
  const [slipFileName, setSlipFileName] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Flow state
  const [formError, setFormError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (user) {
      if (!customerName && user.displayName) setCustomerName(user.displayName);
      if (!customerEmail && user.email) setCustomerEmail(user.email);
    }
  }, [user, customerName, customerEmail]);

  const subtotal = items.reduce((sum, item) => {
    const unitPrice =
      Math.round((item.product.baseAnnualPrice * item.plan.priceMultiplier) / 100) * 100;
    return sum + unitPrice * item.quantity;
  }, 0);
  const discount =
    couponCode.trim().toUpperCase() === 'EDUNEXT10' ? Math.round(subtotal * 0.1) : 0;
  const taxableBase = Math.max(0, subtotal - discount);
  const vatAmount = includeVat ? Math.round(taxableBase * 0.07) : 0;
  const totalAmount = taxableBase + vatAmount;

  useEffect(() => {
    if (!isOpen || totalAmount <= 0) return;
    let active = true;
    generatePromptPayQrSvg('0105567012345', totalAmount)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, totalAmount]);

  useEffect(() => {
    if (!isOpen || channel !== 'promptpay' || completedOrder) return;
    setQrSecondsLeft(900);
    const timer = window.setInterval(() => {
      setQrSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, channel, completedOrder]);

  if (!isOpen) return null;

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleCopyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const validateAndSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!customerName.trim()) {
      setFormError('กรุณากรอกชื่อ-นามสกุลผู้รับสิทธิ์ใช้งาน');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setFormError('กรุณากรอกอีเมลให้ถูกต้องเพื่อจัดส่งรหัส License Key และวันหมดอายุ');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 9) {
      setFormError('กรุณากรอกเบอร์โทรศัพท์ติดต่อ 9–10 หลัก');
      return;
    }

    if (includeVat) {
      if (!taxCompany.trim() || taxId.replace(/\D/g, '').length !== 13 || !taxAddress.trim()) {
        setFormError('กรุณากรอกชื่อนิติบุคคล เลขประจำตัวผู้เสียภาษี 13 หลัก และที่อยู่ออกใบกำกับภาษี');
        return;
      }
    }

    let channelLabel = '';
    let channelDetail = '';

    if (channel === 'promptpay') {
      channelLabel = 'Thai QR PromptPay';
      channelDetail = `ชำระผ่าน PromptPay QR (${formatTHB(totalAmount)})`;
    } else if (channel === 'card') {
      const rawDigits = cardNumber.replace(/\D/g, '');
      if (rawDigits.length < 13) {
        setFormError('กรุณากรอกหมายเลขบัตรเครดิต / เดบิตให้ครบถ้วน');
        return;
      }
      if (!cardName.trim() || cardExpiry.length < 5 || cardCvv.length < 3) {
        setFormError('กรุณากรอกชื่อบนบัตร วันหมดอายุ (MM/YY) และรหัส CVV ให้ครบถ้วน');
        return;
      }
      const brand = detectCardBrand(rawDigits);
      const last4 = rawDigits.slice(-4);
      channelLabel = `บัตร ${brand}`;
      channelDetail =
        installmentMonths > 0
          ? `${brand} ลงท้าย ${last4} (ผ่อน 0% ${installmentMonths} เดือน)`
          : `${brand} ลงท้าย ${last4} (ชำระเต็มจำนวน)`;
    } else if (channel === 'mobile_banking') {
      if (mobileBankingPhone.replace(/\D/g, '').length < 9) {
        setFormError('กรุณากรอกเบอร์โทรศัพท์ที่ผูกกับแอป Mobile Banking');
        return;
      }
      const bankObj = MOBILE_BANKS.find((b) => b.id === selectedBank);
      channelLabel = bankObj?.name || 'Mobile Banking';
      channelDetail = `อนุมัติผ่านแอป ${bankObj?.code} (${mobileBankingPhone})`;
    } else if (channel === 'ewallet') {
      if (!walletAccount.trim()) {
        setFormError('กรุณากรอกเบอร์โทรศัพท์หรือบัญชี E-Wallet ที่ต้องการชำระ');
        return;
      }
      const walletObj = EWALLET_PROVIDERS.find((w) => w.id === selectedWallet);
      channelLabel = walletObj?.name || 'E-Wallet';
      channelDetail = `${walletObj?.name} (${walletAccount.trim()})`;
    } else if (channel === 'bank_transfer') {
      if (!transferRef.trim() && !slipFileName) {
        setFormError('กรุณากรอกเลขที่อ้างอิงการโอนเงิน หรือแนบหลักฐานสลิป');
        return;
      }
      channelLabel = 'โอนเงินผ่านธนาคาร / นิติบุคคล';
      channelDetail = slipFileName
        ? `แนบสลิป ${slipFileName}`
        : `อ้างอิงโอนเงิน: ${transferRef.trim()}`;
    }

    setIsProcessing(true);
    window.setTimeout(async () => {
      const nowIso = new Date().toISOString();
      const purchasedItems: PurchasedSubscription[] = items.map((item) => {
        const unitPrice =
          Math.round((item.product.baseAnnualPrice * item.plan.priceMultiplier) / 100) * 100;
        const expiresAt =
          item.purchaseType === 'renewal'
            ? addMonthsToIso(item.currentExpiresAt || nowIso, item.plan.durationMonths)
            : addMonthsToIso(nowIso, item.plan.durationMonths);

        const licenseKeys =
          item.purchaseType === 'renewal' && item.targetLicenseKey
            ? [item.targetLicenseKey]
            : Array.from({ length: item.quantity }, () =>
                generateLicenseKey(item.product.slug.toUpperCase().slice(0, 6))
              );

        return {
          productId: item.product.id,
          productName: item.product.name,
          planId: item.plan.id,
          planName: item.plan.name,
          purchaseType: item.purchaseType,
          durationMonths: item.plan.durationMonths,
          quantity: item.quantity,
          unitPrice,
          licenseKeys,
          expiresAt,
        };
      });

      const taxInfo: TaxInvoiceInfo | undefined = includeVat
        ? {
            enabled: true,
            companyName: taxCompany.trim(),
            taxId: taxId.replace(/\D/g, ''),
            branch: taxBranch.trim() || 'สำนักงานใหญ่',
            address: taxAddress.trim(),
          }
        : undefined;

      const order: OrderRecord = {
        orderNumber: generateOrderNumber(),
        createdAt: nowIso,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        paymentChannel: channel,
        paymentChannelLabel: channelLabel,
        paymentDetail: channelDetail,
        subtotal,
        discount,
        vatAmount,
        totalAmount,
        taxInvoice: taxInfo,
        items: purchasedItems,
        status: channel === 'bank_transfer' ? 'รอตรวจสอบสลิป' : 'ชำระเงินสำเร็จ',
      };

      try {
        await onOrderComplete(order);
        setCompletedOrder(order);
      } catch (err) {
        setFormError(
          err instanceof Error
            ? 'เกิดข้อผิดพลาดในการบันทึกคำสั่งซื้อ กรุณาลองใหม่อีกครั้ง'
            : 'ไม่สามารถบันทึกคำสั่งซื้อได้'
        );
      } finally {
        setIsProcessing(false);
      }
    }, 650);
  };

  const handleDownloadLicensePackage = (order: OrderRecord) => {
    const manifest = {
      domain: 'edunext.site',
      billingModel: 'Annual Subscription & Renewal',
      orderNumber: order.orderNumber,
      issuedAt: order.createdAt,
      subscriber: {
        name: order.customerName,
        email: order.customerEmail,
      },
      payment: {
        channel: order.paymentChannelLabel,
        detail: order.paymentDetail,
        totalTHB: order.totalAmount,
      },
      subscriptions: order.items,
      renewalGuide: [
        '1. เข้าสู่เว็บแอปที่ https://edunext.site และกรอกรหัส License Key เพื่อเปิดใช้งานหรือต่ออายุอัตโนมัติ',
        '2. ระบบจะแจ้งเตือนล่วงหน้า 30 วันก่อนครบกำหนดรายปีทางอีเมลที่ลงทะเบียนไว้',
        '3. สามารถต่ออายุล่วงหน้าได้ทุกเมื่อในเมนู "ต่ออายุสิทธิ์" โดยไม่เสียวันใช้งานคงเหลือ',
      ],
    };

    const blob = new Blob([JSON.stringify(manifest, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edunext-subscription-${order.orderNumber}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetAndClose = () => {
    setCompletedOrder(null);
    setFormError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-title"
    >
      <div className="relative w-full max-w-5xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="checkout-title" className="text-lg font-bold text-slate-900">
              {completedOrder
                ? completedOrder.status === 'รอตรวจสอบสลิป'
                  ? `บันทึกคำสั่งซื้อรอตรวจสอบสลิป · ${completedOrder.orderNumber}`
                  : `ยืนยันสิทธิ์รายปีสำเร็จ · ${completedOrder.orderNumber}`
                : 'ชำระค่าบริการรายปีและต่ออายุสิทธิ์ — edunext.site'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {completedOrder
                ? completedOrder.status === 'รอตรวจสอบสลิป'
                  ? 'ระบบบันทึกหลักฐานการโอนแล้ว เจ้าของระบบจะอนุมัติยอดโอนและออกใบกำกับภาษีให้ทันทีที่ตรวจสอบเสร็จ'
                  : 'ระบบได้เปิดใช้งาน / ขยายวันหมดอายุ และจัดส่งใบเสร็จไปยังอีเมลของคุณเรียบร้อยแล้ว'
                : 'ระบบชำระเงินรองรับทุกช่องทาง พร้อมเปิดสิทธิ์หรือขยายวันหมดอายุให้อัตโนมัติทันที'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="ปิดหน้าชำระเงิน"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {completedOrder ? (
          /* Post-Order Confirmation & Annual License Vault */
          <div className="overflow-y-auto p-6 sm:p-8 space-y-6">
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl border ${
                completedOrder.status === 'รอตรวจสอบสลิป'
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className={`w-6 h-6 shrink-0 mt-0.5 ${
                    completedOrder.status === 'รอตรวจสอบสลิป'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                />
                <div>
                  <p className="text-base font-bold text-slate-900">
                    {completedOrder.status === 'รอตรวจสอบสลิป'
                      ? `รับข้อมูลการโอนเงินแล้ว (${completedOrder.paymentChannelLabel}) · รอตรวจสอบสลิป`
                      : `ชำระเงินสำเร็จผ่าน ${completedOrder.paymentChannelLabel}`}
                  </p>
                  <p className="text-sm text-slate-600 mt-0.5">
                    เลขที่คำสั่งซื้อ{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {completedOrder.orderNumber}
                    </span>{' '}
                    · บัญชีผู้ใช้ <span className="font-medium">{completedOrder.customerEmail}</span>
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <span className="text-xs text-slate-500 block">ยอดชำระสุทธิ</span>
                <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {formatTHB(completedOrder.totalAmount)}
                </span>
              </div>
            </div>

            {/* Active License Keys & Expiry */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                รหัส License Key และวันหมดอายุการใช้งาน
              </h3>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {completedOrder.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.planName}-${item.purchaseType}`}
                    className="p-4 sm:p-5 bg-white space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {item.productName} ({item.planName})
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.purchaseType === 'renewal' ? 'ต่ออายุการใช้งาน' : 'เปิดสิทธิ์ใช้งานใหม่'} · ระยะเวลา{' '}
                          {item.durationMonths} เดือน · ใช้งานได้ถึง{' '}
                          <span className="font-semibold text-emerald-700">
                            {formatThaiDate(item.expiresAt)}
                          </span>
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatTHB(item.unitPrice * item.quantity)}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {item.licenseKeys.map((key) => (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200"
                        >
                          <code className="font-mono text-xs sm:text-sm font-semibold text-[#1D4ED8]">
                            {key}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyText(key, key)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                          >
                            {copiedKey === key ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700">คัดลอกแล้ว</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>คัดลอก Key</span>
                              </>
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {completedOrder.taxInvoice && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p className="font-semibold text-slate-900">ข้อมูลใบกำกับภาษีเต็มรูปแบบ</p>
                <p className="text-slate-600">
                  {completedOrder.taxInvoice.companyName} ({completedOrder.taxInvoice.branch}) ·
                  เลขประจำตัวผู้เสียภาษี{' '}
                  <span className="font-mono">{completedOrder.taxInvoice.taxId}</span>
                </p>
                <p className="text-slate-500">{completedOrder.taxInvoice.address}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleDownloadLicensePackage(completedOrder)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>ดาวน์โหลดเอกสาร License รายปี</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>พิมพ์ใบเสร็จรับเงิน</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-4 py-2.5 min-h-[40px] rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                กลับสู่หน้าร้าน edunext.site
              </button>
            </div>
          </div>
        ) : (
          /* Active Omnichannel Checkout Form */
          <form onSubmit={validateAndSubmit} className="overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12">
            {/* Left Column */}
            <div className="lg:col-span-7 p-6 sm:p-8 space-y-7 border-b lg:border-b-0 lg:border-r border-slate-200">
              {!user && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-slate-600">
                    เข้าสู่ระบบ Google เพื่อซิงก์สิทธิ์รายปีลงฐานข้อมูลคลาวด์ของคุณ
                  </span>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-[#2563EB] text-slate-900 font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>เข้าสู่ระบบด้วย Google</span>
                  </button>
                </div>
              )}

              {/* Step 1 */}
              <section className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  01. ข้อมูลผู้รับสิทธิ์และแจ้งเตือนวันหมดอายุรายปี
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="buyer-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                      ชื่อ-นามสกุล / ชื่อโรงเรียน
                    </label>
                    <input
                      id="buyer-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="เช่น อ.พิมพ์ชนก วัฒนากูล"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="buyer-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                      เบอร์โทรศัพท์
                    </label>
                    <input
                      id="buyer-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="081-234-5678"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="buyer-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                      อีเมลสำหรับรับ License Key และแจ้งเตือนต่ออายุล่วงหน้า 30 วัน
                    </label>
                    <input
                      id="buyer-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="teacher@school.ac.th"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                      required
                    />
                  </div>
                </div>

                {/* Corporate Tax Invoice Toggle & Fields */}
                <div className="pt-1">
                  <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeVat}
                      onChange={(e) => onToggleVat(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                    />
                    <Building2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>ออกใบกำกับภาษีเต็มรูปแบบในนามโรงเรียน / บริษัท (VAT 7%)</span>
                  </label>

                  {includeVat && (
                    <div className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          ชื่อสถานศึกษา / บริษัท
                        </label>
                        <input
                          type="text"
                          value={taxCompany}
                          onChange={(e) => setTaxCompany(e.target.value)}
                          placeholder="โรงเรียนตัวอย่างวิทยา"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          เลขประจำตัวผู้เสียภาษี (13 หลัก)
                        </label>
                        <input
                          type="text"
                          maxLength={13}
                          value={taxId}
                          onChange={(e) => setTaxId(e.target.value.replace(/\D/g, ''))}
                          placeholder="0105567012345"
                          className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          สาขา
                        </label>
                        <input
                          type="text"
                          value={taxBranch}
                          onChange={(e) => setTaxBranch(e.target.value)}
                          placeholder="สำนักงานใหญ่"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          ที่อยู่จดทะเบียนสำหรับออกใบกำกับภาษี
                        </label>
                        <input
                          type="text"
                          value={taxAddress}
                          onChange={(e) => setTaxAddress(e.target.value)}
                          placeholder="เลขที่ อาคาร ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Step 2: Payment Channel Tabs */}
              <section className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  02. เลือกช่องทางการชำระเงิน
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {PAYMENT_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = channel === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setChannel(tab.id);
                          setFormError(null);
                        }}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#2563EB] bg-[#2563EB]/5 ring-1 ring-[#2563EB]'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#2563EB]' : 'text-slate-600'
                            }`}
                          />
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {tab.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 truncate">{tab.sub}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Channel-Specific Interactive Panel */}
                <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70">
                  {channel === 'promptpay' && (
                    <div className="flex flex-col sm:flex-row items-center gap-6">
                      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shrink-0 text-center">
                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt="PromptPay QR Code สำหรับชำระเงิน"
                            className="w-44 h-44 object-contain"
                          />
                        ) : (
                          <div className="w-44 h-44 flex items-center justify-center bg-slate-100 rounded-lg text-xs text-slate-500">
                            กำลังสร้าง QR...
                          </div>
                        )}
                        <p className="font-mono text-[10px] text-slate-500 mt-2">
                          THAI QR PAYMENT
                        </p>
                      </div>
                      <div className="space-y-3 text-sm">
                        <div>
                          <p className="font-semibold text-slate-900">
                            สแกนจ่ายด้วยแอปธนาคารทุกแห่งในไทย
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            บัญชีรับชำระ: บจก. เอ็ดดูเน็กซ์ ไซต์ (edunext.site)
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-xs bg-white p-3 rounded-xl border border-slate-200">
                          <div>
                            <span className="text-slate-500 block">ยอดโอนพอดี</span>
                            <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                              {formatTHB(totalAmount)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">QR หมดอายุใน</span>
                            <span className="font-mono text-base font-semibold text-[#2563EB] tabular-nums">
                              {formatCountdown(qrSecondsLeft)}
                            </span>
                          </div>
                        </div>
                        {qrDataUrl && (
                          <a
                            href={qrDataUrl}
                            download={`edunext-promptpay-${totalAmount}.png`}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>บันทึกรูป QR Code ไว้ในเครื่อง</span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {channel === 'card' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">
                          กรอกข้อมูลบัตรเครดิต หรือเดบิต
                        </span>
                        <span className="font-mono text-xs text-slate-500">
                          {cardNumber ? detectCardBrand(cardNumber) : 'Visa · Mastercard · JCB'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            หมายเลขบัตร 16 หลัก
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                            placeholder="4532 0192 8475 1120"
                            className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            ชื่อผู้ถือบัตร (ภาษาอังกฤษตามหน้าบัตร)
                          </label>
                          <input
                            type="text"
                            value={cardName}
                            onChange={(e) => setCardName(e.target.value.toUpperCase())}
                            placeholder="PIMCHANOK WATTHANAKUL"
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            วันหมดอายุ (MM/YY)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                            placeholder="08/29"
                            className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            รหัสความปลอดภัย (CVV/CVC)
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                            placeholder="•••"
                            className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-2">
                          รูปแบบการชำระ (รองรับผ่อน 0% สำหรับยอด ฿3,000 ขึ้นไป)
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {([0, 3, 6, 10] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setInstallmentMonths(m)}
                              className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                                installmentMonths === m
                                  ? 'bg-white border-[#2563EB] text-[#1D4ED8]'
                                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              {m === 0
                                ? 'เต็มจำนวน'
                                : `0% ${m} เดือน (${formatTHB(Math.ceil(totalAmount / m))}/ด.)`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {channel === 'mobile_banking' && (
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-semibold text-slate-900 mb-2">
                          เลือกแอปพลิเคชันธนาคารที่ต้องการอนุมัติรายการ
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {MOBILE_BANKS.map((bank) => (
                            <button
                              key={bank.id}
                              type="button"
                              onClick={() => setSelectedBank(bank.id)}
                              className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors cursor-pointer flex items-center justify-between ${
                                selectedBank === bank.id
                                  ? 'bg-white border-[#2563EB] text-slate-900 ring-1 ring-[#2563EB]'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <span>{bank.name}</span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {bank.code}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          เบอร์มือถือที่ผูกกับแอปธนาคาร (เพื่อส่งคำขออนุมัติ Push Notification)
                        </label>
                        <input
                          type="tel"
                          value={mobileBankingPhone}
                          onChange={(e) => setMobileBankingPhone(e.target.value)}
                          placeholder="081-234-5678"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                    </div>
                  )}

                  {channel === 'ewallet' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {EWALLET_PROVIDERS.map((provider) => (
                          <button
                            key={provider.id}
                            type="button"
                            onClick={() => setSelectedWallet(provider.id)}
                            className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                              selectedWallet === provider.id
                                ? 'bg-white border-[#2563EB] ring-1 ring-[#2563EB]'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <p className="text-xs font-semibold text-slate-900">{provider.name}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{provider.note}</p>
                          </button>
                        ))}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          เบอร์โทรศัพท์หรือบัญชี E-Wallet
                        </label>
                        <input
                          type="text"
                          value={walletAccount}
                          onChange={(e) => setWalletAccount(e.target.value)}
                          placeholder="081-234-5678 หรืออีเมลบัญชี"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                    </div>
                  )}

                  {channel === 'bank_transfer' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1">
                          <p className="text-xs font-semibold text-slate-900">ธนาคารกสิกรไทย (KBANK)</p>
                          <p className="text-xs text-slate-500">บจก. เอ็ดดูเน็กซ์ ไซต์</p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                              142-8-90512-3
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyText('kbank', '1428905123')}
                              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                            >
                              {copiedKey === 'kbank' ? 'คัดลอกแล้ว' : 'คัดลอก'}
                            </button>
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1">
                          <p className="text-xs font-semibold text-slate-900">ธนาคารไทยพาณิชย์ (SCB)</p>
                          <p className="text-xs text-slate-500">บจก. เอ็ดดูเน็กซ์ ไซต์</p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                              409-2-18445-0
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyText('scb', '4092184450')}
                              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                            >
                              {copiedKey === 'scb' ? 'คัดลอกแล้ว' : 'คัดลอก'}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            เลขที่อ้างอิงสลิป / เวลาโอน
                          </label>
                          <input
                            type="text"
                            value={transferRef}
                            onChange={(e) => setTransferRef(e.target.value)}
                            placeholder="เช่น REF98412 · 14:25 น."
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            แนบหลักฐานสลิปโอนเงิน
                          </label>
                          <label className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-dashed border-slate-300 rounded-lg hover:border-[#2563EB] cursor-pointer truncate">
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {slipFileName || 'เลือกไฟล์รูปสลิป (.jpg / .png / .pdf)'}
                            </span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) setSlipFileName(file.name);
                              }}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {formError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {formError}
                </div>
              )}
            </div>

            {/* Right Column */}
            <div className="lg:col-span-5 p-6 sm:p-8 bg-slate-50 flex flex-col justify-between">
              <div className="space-y-5">
                <h3 className="text-sm font-semibold text-slate-900">สรุปรายการค่าบริการรายปี</h3>

                <div className="divide-y divide-slate-200 bg-white rounded-xl border border-slate-200 px-4">
                  {items.map((item) => {
                    const unitPrice =
                      Math.round((item.product.baseAnnualPrice * item.plan.priceMultiplier) / 100) *
                      100;
                    const itemKey = `${item.product.id}-${item.plan.id}-${item.purchaseType}-${
                      item.targetLicenseKey || 'new'
                    }`;
                    return (
                      <div
                        key={itemKey}
                        className="py-3.5 flex items-start justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">
                            {item.product.name}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {item.purchaseType === 'renewal' ? (
                              <span className="inline-flex items-center gap-1 text-[#2563EB] font-medium">
                                <RefreshCw className="w-3 h-3" />
                                <span>ต่ออายุ +{item.plan.durationMonths} เดือน</span>
                              </span>
                            ) : (
                              <span>เปิดสิทธิ์ใหม่ {item.plan.durationMonths} เดือน</span>
                            )}{' '}
                            · {item.plan.name} × {item.quantity}
                          </p>
                          {item.targetLicenseKey && (
                            <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                              {item.targetLicenseKey}
                            </p>
                          )}
                        </div>
                        <span className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                          {formatTHB(unitPrice * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2 text-sm pt-2">
                  <div className="flex justify-between text-slate-600">
                    <span>ยอดรวมค่าบริการ</span>
                    <span className="font-mono tabular-nums">{formatTHB(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>ส่วนลด ({couponCode})</span>
                      <span className="font-mono tabular-nums">-{formatTHB(discount)}</span>
                    </div>
                  )}
                  {includeVat && (
                    <div className="flex justify-between text-slate-600">
                      <span>ภาษีมูลค่าเพิ่ม 7%</span>
                      <span className="font-mono tabular-nums">{formatTHB(vatAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline pt-3 border-t border-slate-200">
                    <span className="font-semibold text-slate-900">ยอดชำระทั้งสิ้น</span>
                    <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {formatTHB(totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-200 space-y-3">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-400 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>กำลังตรวจสอบและอัปเดตวันหมดอายุสิทธิ์...</span>
                    </>
                  ) : (
                    <span>
                      {channel === 'promptpay'
                        ? `ยืนยันการชำระเงินผ่าน PromptPay (${formatTHB(totalAmount)})`
                        : `ชำระเงิน ${formatTHB(totalAmount)}`}
                    </span>
                  )}
                </button>
                <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                  การทำรายการอยู่ภายใต้การเข้ารหัส SSL 256-bit บนโดเมน edunext.site
                  พร้อมแจ้งเตือนวันต่ออายุล่วงหน้า 30 วันก่อนครบกำหนดรายปี
                </p>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
