import QRCode from 'qrcode';

export function formatTHB(amount: number): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatThaiDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function addMonthsToIso(baseIso: string, months: number): string {
  const date = new Date(baseIso);
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date();
    fallback.setMonth(fallback.getMonth() + months);
    return fallback.toISOString();
  }
  const now = new Date();
  const anchor = date > now ? date : now;
  const next = new Date(anchor.getTime());
  next.setMonth(next.getMonth() + months);
  return next.toISOString();
}

export function getDaysRemaining(expiresAtIso: string): number {
  const diffMs = new Date(expiresAtIso).getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function generateLicenseKey(prefix = 'EDUNEXT'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const segment = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${prefix}-${segment()}-${segment()}-${segment()}`;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `EN-${y}${m}${d}-${rand}`;
}

// EMVCo CRC-16/CCITT-FALSE
function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${id}${len}${value}`;
}

export function buildPromptPayPayload(targetId: string, amount: number): string {
  const sanitized = targetId.replace(/[^0-9]/g, '');
  let formattedTarget = '';

  if (sanitized.length === 13) {
    formattedTarget = tlv('02', sanitized);
  } else {
    const normalized = sanitized.startsWith('0')
      ? `0066${sanitized.slice(1)}`
      : sanitized;
    formattedTarget = tlv('01', normalized);
  }

  const merchantAccountInfo = tlv('29', tlv('00', 'A000000677010111') + formattedTarget);
  const amountStr = amount > 0 ? tlv('54', amount.toFixed(2)) : '';

  const payloadWithoutCrc =
    tlv('00', '01') +
    tlv('01', amount > 0 ? '12' : '11') +
    merchantAccountInfo +
    tlv('53', '764') +
    amountStr +
    tlv('58', 'TH') +
    '6304';

  return payloadWithoutCrc + crc16(payloadWithoutCrc);
}

export async function generatePromptPayQrSvg(targetId: string, amount: number): Promise<string> {
  const payload = buildPromptPayPayload(targetId, amount);
  return QRCode.toDataURL(payload, {
    width: 240,
    margin: 2,
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

export function detectCardBrand(cardNumber: string): 'Visa' | 'Mastercard' | 'JCB' | 'UnionPay' | 'Card' {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(digits)) return 'Mastercard';
  if (/^35(2[89]|[3-8][0-9])/.test(digits)) return 'JCB';
  if (digits.startsWith('62')) return 'UnionPay';
  return 'Card';
}

export function formatCardNumber(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}
