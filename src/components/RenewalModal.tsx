import React, { useState } from 'react';
import { CalendarClock, Check, KeyRound, RefreshCw, X } from 'lucide-react';
import { SUBSCRIPTION_PLANS, WEB_APP_PRODUCTS } from '../data/apps';
import { ActiveLicense, SubscriptionPlan, WebAppProduct } from '../types';
import {
  addMonthsToIso,
  formatTHB,
  formatThaiDate,
  getDaysRemaining,
} from '../utils/promptpay';

interface RenewalModalProps {
  isOpen: boolean;
  products?: WebAppProduct[];
  activeLicenses: ActiveLicense[];
  preselectedProduct?: WebAppProduct | null;
  preselectedLicenseKey?: string;
  onClose: () => void;
  onProceedRenewal: (
    product: WebAppProduct,
    plan: SubscriptionPlan,
    licenseKey: string,
    currentExpiresAt: string,
    goCheckoutImmediately: boolean
  ) => void;
}

export const RenewalModal: React.FC<RenewalModalProps> = ({
  isOpen,
  products,
  activeLicenses,
  preselectedProduct,
  preselectedLicenseKey,
  onClose,
  onProceedRenewal,
}) => {
  const catalogList = products && products.length > 0 ? products : WEB_APP_PRODUCTS;
  const [selectedProductId, setSelectedProductId] = useState<string>(
    preselectedProduct?.id || catalogList[0].id
  );
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlan['id']>('school');
  const [licenseKeyInput, setLicenseKeyInput] = useState<string>(preselectedLicenseKey || '');
  const [currentExpiryInput, setCurrentExpiryInput] = useState<string>(
    new Date().toISOString()
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      if (preselectedProduct) {
        setSelectedProductId(preselectedProduct.id);
      }
      if (preselectedLicenseKey) {
        setLicenseKeyInput(preselectedLicenseKey);
        const found = activeLicenses.find((l) => l.licenseKey === preselectedLicenseKey);
        if (found) {
          setSelectedProductId(found.productId);
          setSelectedPlanId(found.planId);
          setCurrentExpiryInput(found.expiresAt);
        }
      }
    }
  }, [isOpen, preselectedProduct, preselectedLicenseKey, activeLicenses]);

  if (!isOpen) return null;

  const selectedProduct =
    catalogList.find((p) => p.id === selectedProductId) || catalogList[0];
  const selectedPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) || SUBSCRIPTION_PLANS[0];

  const renewalPrice =
    Math.round((selectedProduct.baseAnnualPrice * selectedPlan.priceMultiplier) / 100) * 100;

  const newExpiresAt = addMonthsToIso(currentExpiryInput, selectedPlan.durationMonths);

  const handleSelectSavedLicense = (lic: ActiveLicense) => {
    setLicenseKeyInput(lic.licenseKey);
    setSelectedProductId(lic.productId);
    setSelectedPlanId(lic.planId);
    setCurrentExpiryInput(lic.expiresAt);
    setErrorMsg(null);
  };

  const handleSubmit = (goCheckoutImmediately: boolean) => {
    const cleanedKey = licenseKeyInput.trim().toUpperCase();
    if (cleanedKey.length < 6) {
      setErrorMsg('กรุณากรอกรหัส License Key เดิม หรือเลือกจากรายการสิทธิ์ที่มีอยู่');
      return;
    }
    onProceedRenewal(
      selectedProduct,
      selectedPlan,
      cleanedKey,
      currentExpiryInput,
      goCheckoutImmediately
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="renewal-modal-title"
    >
      <div className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-5 h-5 text-[#2563EB]" />
            <div>
              <h2 id="renewal-modal-title" className="text-base font-bold text-slate-900">
                ต่ออายุการใช้งานเว็บแอปรายปี (Annual License Renewal)
              </h2>
              <p className="text-xs text-slate-500">
                ต่ออายุสิทธิ์เดิมเพื่อใช้งานต่อเนื่อง ข้อมูลและสถิติทั้งหมดจะถูกเก็บรักษาไว้ครบถ้วน
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างต่ออายุ"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6 space-y-6">
          {/* Existing Active Licenses (if any) */}
          {activeLicenses.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                เลือกจากสิทธิ์การใช้งานที่คุณเคยเปิดใช้บนเบราว์เซอร์นี้
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeLicenses.map((lic) => {
                  const daysLeft = getDaysRemaining(lic.expiresAt);
                  const isSelected = licenseKeyInput === lic.licenseKey;
                  return (
                    <button
                      key={lic.licenseKey}
                      type="button"
                      onClick={() => handleSelectSavedLicense(lic)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#2563EB] bg-[#2563EB]/5 ring-1 ring-[#2563EB]'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {lic.productName}
                        </span>
                        <span
                          className={`text-[11px] font-medium shrink-0 tabular-nums ${
                            daysLeft <= 30 ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {daysLeft > 0 ? `เหลือ ${daysLeft} วัน` : 'หมดอายุแล้ว'}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#1D4ED8] mt-1">
                        {lic.licenseKey}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        หมดอายุเดิม: {formatThaiDate(lic.expiresAt)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* License Key Input + Product Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="renewal-license-key"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                รหัส License Key หรือรหัสโรงเรียนที่ต้องการต่ออายุ
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="renewal-license-key"
                  type="text"
                  value={licenseKeyInput}
                  onChange={(e) => {
                    setLicenseKeyInput(e.target.value.toUpperCase());
                    setErrorMsg(null);
                  }}
                  placeholder="เช่น EDUNEXT-MYBK-2568 หรือกรอกรหัสเดิมของโรงเรียน"
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              {!licenseKeyInput && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span>ตัวอย่างรหัสสำหรับทดสอบต่ออายุ:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setLicenseKeyInput('MYBOOK-2568-SCH01');
                      setSelectedProductId('mybook-attendance');
                    }}
                    className="font-mono text-[#2563EB] hover:underline cursor-pointer"
                  >
                    MYBOOK-2568-SCH01
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setLicenseKeyInput('SCHED-2568-SCH02');
                      setSelectedProductId('eduschedule-timetable');
                    }}
                    className="font-mono text-[#2563EB] hover:underline cursor-pointer"
                  >
                    SCHED-2568-SCH02
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setLicenseKeyInput('EDUVOTE-2568-SCH03');
                      setSelectedProductId('eduvote-election');
                    }}
                    className="font-mono text-[#2563EB] hover:underline cursor-pointer"
                  >
                    EDUVOTE-2568-SCH03
                  </button>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="renewal-product-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                เลือกเว็บแอปที่ต้องการต่ออายุ
              </label>
              <select
                id="renewal-product-select"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
              >
                {catalogList.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="renewal-plan-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                เลือกระยะเวลาต่ออายุ
              </label>
              <select
                id="renewal-plan-select"
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value as SubscriptionPlan['id'])}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
              >
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} ({plan.durationMonths} เดือน)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Renewal Summary Card */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <CalendarClock className="w-4 h-4 text-[#2563EB]" />
              <span>สรุปรอบต่ออายุสิทธิ์การใช้งาน</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
              <div>
                <span className="text-slate-500 block">เว็บแอปที่ต่ออายุ</span>
                <span className="font-semibold text-slate-900 mt-0.5 block">
                  {selectedProduct.name}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">ระยะเวลาขยายสิทธิ์</span>
                <span className="font-semibold text-emerald-700 mt-0.5 block tabular-nums">
                  +{selectedPlan.durationMonths} เดือน (ถึง {formatThaiDate(newExpiresAt)})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">ค่าบริการต่ออายุ</span>
                <span className="font-mono text-base font-bold text-slate-900 mt-0.5 block tabular-nums">
                  {formatTHB(renewalPrice)} {selectedPlan.billingLabel}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2 text-xs text-slate-600">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                วันหมดอายุใหม่จะนับต่อจากวันหมดอายุเดิมอัตโนมัติ ไม่เสียวันใช้งานที่เหลืออยู่
              </span>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
            >
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="px-4 py-2.5 min-h-[42px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            เพิ่มรายการต่ออายุลงตะกร้า
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            ต่ออายุและชำระเงินทันที ({formatTHB(renewalPrice)})
          </button>
        </div>
      </div>
    </div>
  );
};
