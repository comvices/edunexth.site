import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  CalendarClock,
  Check,
  Copy,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  Receipt,
  RefreshCw,
  X,
} from 'lucide-react';
import { ActiveLicense, OrderRecord } from '../types';
import { formatTHB, formatThaiDate, getDaysRemaining } from '../utils/promptpay';

interface OrderHistoryModalProps {
  isOpen: boolean;
  user: User | null;
  orders: OrderRecord[];
  activeLicenses: ActiveLicense[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose: () => void;
  onRenewLicense: (license: ActiveLicense) => void;
}

export const OrderHistoryModal: React.FC<OrderHistoryModalProps> = ({
  isOpen,
  user,
  orders,
  activeLicenses,
  onSignIn,
  onSignOut,
  onClose,
  onRenewLicense,
}) => {
  const [activeTab, setActiveTab] = useState<'licenses' | 'orders'>('licenses');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  if (!isOpen) return null;

  const handleCopy = (key: string) => {
    navigator.clipboard?.writeText(key);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleDownloadManifest = (order: OrderRecord) => {
    const blob = new Blob([JSON.stringify(order, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edunext-order-${order.orderNumber}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await onSignIn();
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-history-title"
    >
      <div className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="order-history-title" className="text-base font-bold text-slate-900">
              คลัง License รายปีและประวัติการชำระเงิน
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ตรวจสอบวันหมดอายุและกดต่ออายุสิทธิ์การใช้งานเว็บแอปบน edunext.site
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดคลังสิทธิ์"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Account Bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          {user ? (
            <>
              <span className="text-slate-600">
                บัญชีผู้ใช้งาน: <strong className="text-slate-900">{user.email}</strong>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ออกจากระบบ</span>
              </button>
            </>
          ) : (
            <>
              <span className="text-slate-600">
                เข้าสู่ระบบ Google เพื่อซิงก์สิทธิ์รายปีและประวัติใบเสร็จข้ามอุปกรณ์
              </span>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-[#2563EB] text-slate-900 font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>{authBusy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}</span>
              </button>
            </>
          )}
        </div>

        {/* Segmented Tab */}
        <div className="px-6 pt-4 pb-2 border-b border-slate-100">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('licenses')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'licenses'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>สิทธิ์ที่ใช้งานอยู่ ({activeLicenses.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'orders'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>ประวัติใบเสร็จ ({orders.length})</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'licenses' ? (
            activeLicenses.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-3">
                  <CalendarClock className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  ยังไม่มีสิทธิ์ใช้งานรายปีที่เปิดใช้งาน
                </p>
                <p className="text-xs text-slate-500">
                  เมื่อสมัครแพ็กเกจรายปี (เช่น MYbOOK, จัดตารางสอน หรือเลือกตั้งสภานักเรียน) วันหมดอายุและปุ่มต่ออายุจะแสดงที่นี่
                </p>
              </div>
            ) : (
              activeLicenses.map((lic) => {
                const daysLeft = getDaysRemaining(lic.expiresAt);
                const isNearExpiry = daysLeft <= 30;
                return (
                  <div
                    key={lic.licenseKey}
                    className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{lic.productName}</span>
                        <span className="text-xs text-slate-500">· {lic.planName}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => handleCopy(lic.licenseKey)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 hover:border-[#2563EB] font-mono text-[#1D4ED8] cursor-pointer"
                        >
                          <span>{lic.licenseKey}</span>
                          {copiedKey === lic.licenseKey ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-400" />
                          )}
                        </button>

                        <span className="text-slate-600 tabular-nums">
                          หมดอายุ: <strong className="text-slate-900">{formatThaiDate(lic.expiresAt)}</strong>
                        </span>

                        <span
                          className={`font-medium tabular-nums ${
                            daysLeft <= 0
                              ? 'text-red-700'
                              : isNearExpiry
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {daysLeft > 0 ? `(เหลือ ${daysLeft} วัน)` : '(หมดอายุแล้ว)'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRenewLicense(lic)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>ต่ออายุ +1 ปี</span>
                    </button>
                  </div>
                );
              })
            )
          ) : orders.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-3">
                <Receipt className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900">ยังไม่มีประวัติคำสั่งซื้อ</p>
              <p className="text-xs text-slate-500">
                เมื่อชำระเงินสำเร็จ ใบเสร็จรับเงินและรหัส License Key จะถูกบันทึกไว้ที่นี่อัตโนมัติ
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.orderNumber}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-slate-600">
                    <span className="font-mono font-semibold text-slate-900">
                      {order.orderNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(order.createdAt).toLocaleString('th-TH', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{order.paymentChannelLabel}</span>
                    <span aria-hidden="true">·</span>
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
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatTHB(order.totalAmount)}
                  </span>
                </div>

                <div className="p-4 space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={`${item.productId}-${item.planName}-${item.purchaseType}`}
                      className="space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          {item.productName} ({item.planName}) ·{' '}
                          {item.purchaseType === 'renewal' ? 'ต่ออายุรายปี' : 'เปิดใช้งานใหม่'} ×{' '}
                          {item.quantity}
                        </span>
                        <span className="text-emerald-700 font-medium">
                          ใช้งานได้ถึง {formatThaiDate(item.expiresAt)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.licenseKeys.map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => handleCopy(key)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-[#2563EB] font-mono text-xs text-[#1D4ED8] cursor-pointer"
                          >
                            <span>{key}</span>
                            {copiedKey === key ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 text-slate-400" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>บัญชีผู้ใช้: {order.customerEmail}</span>
                    <button
                      type="button"
                      onClick={() => handleDownloadManifest(order)}
                      className="inline-flex items-center gap-1.5 font-medium text-[#2563EB] hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ดาวน์โหลดเอกสารสิทธิ์</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
