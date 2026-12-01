import React, { useState } from 'react';
import { Minus, Plus, RefreshCw, ShoppingBag, Trash2, X } from 'lucide-react';
import { CartItem } from '../types';
import { formatTHB } from '../utils/promptpay';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  couponCode: string;
  includeVat: boolean;
  onClose: () => void;
  onUpdateQuantity: (
    productId: string,
    planId: string,
    purchaseType: 'new' | 'renewal',
    targetKey: string | undefined,
    delta: number
  ) => void;
  onRemoveItem: (
    productId: string,
    planId: string,
    purchaseType: 'new' | 'renewal',
    targetKey: string | undefined
  ) => void;
  onApplyCoupon: (code: string) => void;
  onToggleVat: (enabled: boolean) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  couponCode,
  includeVat,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onApplyCoupon,
  onToggleVat,
  onCheckout,
}) => {
  const [couponInput, setCouponInput] = useState(couponCode);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => {
    const unitPrice =
      Math.round((item.product.baseAnnualPrice * item.plan.priceMultiplier) / 100) * 100;
    return sum + unitPrice * item.quantity;
  }, 0);

  const isDiscountValid = couponCode.trim().toUpperCase() === 'EDUNEXT10';
  const discount = isDiscountValid ? Math.round(subtotal * 0.1) : 0;
  const taxableBase = Math.max(0, subtotal - discount);
  const vatAmount = includeVat ? Math.round(taxableBase * 0.07) : 0;
  const totalAmount = taxableBase + vatAmount;

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = couponInput.trim().toUpperCase();
    if (!cleaned) {
      onApplyCoupon('');
      setCouponMessage(null);
      return;
    }
    if (cleaned === 'EDUNEXT10') {
      onApplyCoupon(cleaned);
      setCouponMessage('ใช้โค้ดส่วนลด 10% สำเร็จ');
    } else {
      onApplyCoupon('');
      setCouponMessage('ไม่พบโค้ดส่วนลดนี้ (ลองใช้โค้ด EDUNEXT10)');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]">
      <div
        className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="ตะกร้าสินค้า"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-slate-900" />
            <h2 className="text-base font-semibold text-slate-900">
              ตะกร้าแพ็กเกจรายปี ({items.reduce((acc, i) => acc + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดตะกร้าสินค้า"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="text-base font-semibold text-slate-900">ยังไม่มีรายการในตะกร้า</p>
              <p className="text-sm text-slate-500 mt-1 max-w-xs">
                เลือกเปิดใช้งานเว็บแอปรายปี หรือเลือกต่ออายุสิทธิ์เดิมที่กำลังจะหมดอายุ
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-200">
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
                      className="py-4 first:pt-0 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {item.product.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.purchaseType === 'renewal' ? (
                            <span className="inline-flex items-center gap-1 text-[#2563EB] font-medium">
                              <RefreshCw className="w-3 h-3" />
                              <span>ต่ออายุ {item.plan.durationMonths} เดือน</span>
                            </span>
                          ) : (
                            <span>เปิดสิทธิ์ใหม่ · {item.plan.durationMonths} เดือน</span>
                          )}
                          {' · '}
                          {item.plan.name}
                        </p>
                        {item.targetLicenseKey && (
                          <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                            Key: {item.targetLicenseKey}
                          </p>
                        )}
                        <p className="font-mono text-sm font-medium text-slate-900 mt-2 tabular-nums">
                          {formatTHB(unitPrice)} {item.plan.billingLabel}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(
                                item.product.id,
                                item.plan.id,
                                item.purchaseType,
                                item.targetLicenseKey,
                                -1
                              )
                            }
                            aria-label="ลดจำนวน"
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs font-medium text-slate-900 tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(
                                item.product.id,
                                item.plan.id,
                                item.purchaseType,
                                item.targetLicenseKey,
                                1
                              )
                            }
                            aria-label="เพิ่มจำนวน"
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveItem(
                              item.product.id,
                              item.plan.id,
                              item.purchaseType,
                              item.targetLicenseKey
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบออก</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Promo Code */}
              <form onSubmit={handleCouponSubmit} className="pt-4 border-t border-slate-200">
                <label htmlFor="coupon-input" className="block text-xs font-medium text-slate-700 mb-2">
                  โค้ดส่วนลด (เช่น <span className="font-mono text-slate-900">EDUNEXT10</span>)
                </label>
                <div className="flex gap-2">
                  <input
                    id="coupon-input"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="กรอกโค้ดส่วนลด"
                    className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    ใช้โค้ด
                  </button>
                </div>
                {couponMessage && (
                  <p
                    className={`text-xs mt-1.5 ${
                      isDiscountValid ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {couponMessage}
                  </p>
                )}
              </form>

              {/* Corporate VAT Toggle */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeVat}
                  onChange={(e) => onToggleVat(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-900 block">
                    ต้องการใบกำกับภาษีเต็มรูปแบบ (VAT 7%)
                  </span>
                  <span className="text-slate-500">
                    สำหรับโรงเรียน สถาบันการศึกษา หรือหน่วยงานราชการ
                  </span>
                </div>
              </label>
            </>
          )}
        </div>

        {/* Footer Summary */}
        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-slate-200 bg-slate-50 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>รวมค่าบริการรายปี</span>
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
              <div className="flex justify-between items-baseline pt-2 border-t border-slate-200">
                <span className="font-semibold text-slate-900">ยอดชำระสุทธิ</span>
                <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {formatTHB(totalAmount)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3.5 px-5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              ดำเนินการชำระเงิน ({formatTHB(totalAmount)})
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
