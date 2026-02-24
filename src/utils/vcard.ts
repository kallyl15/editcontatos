import { Contact } from '../types';

/**
 * Normalizes a phone number for vCard by removing spaces, dashes, 
 * parentheses, and dots, keeping only digits and leading +.
 */
const normalizePhone = (phone: string): string => {
  const trimmed = phone.trim();
  if (!trimmed) return '';

  // Keep the leading + if present, then only digits
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');

  return hasPlus ? `+${digits}` : digits;
};

export const generateVCard = (contacts: Contact[]): string => {
  let vcardString = '';

  contacts.forEach((contact) => {
    const fn = contact.newName?.trim() || contact.originalName;

    // Split name for N field (vCard spec: Last;First;Middle;Prefix;Suffix)
    const nameParts = fn.split(' ');
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
    const firstName = nameParts[0] || fn;

    vcardString += 'BEGIN:VCARD\r\n';
    vcardString += 'VERSION:3.0\r\n';
    vcardString += `PRODID:-//EditContatos//BR\r\n`;
    vcardString += `FN:${fn}\r\n`;
    vcardString += `N:${lastName};${firstName};;;\r\n`;

    // Add ALL phone numbers — crucial for iOS to merge/match contacts
    if (contact.tel && contact.tel.length > 0) {
      contact.tel.forEach((phone, phoneIndex) => {
        const normalized = normalizePhone(phone);
        if (normalized) {
          if (phoneIndex === 0) {
            vcardString += `TEL;TYPE=CELL,VOICE,pref:${normalized}\r\n`;
          } else {
            vcardString += `TEL;TYPE=CELL,VOICE:${normalized}\r\n`;
          }
        }
      });
    }

    vcardString += 'END:VCARD\r\n';
  });

  return vcardString;
};

/**
 * Detect if running on iOS Safari
 */
const isIOSSafari = (): boolean => {
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS|Chrome/.test(ua);
  return isIOS || isSafari;
};

export const downloadVCard = (content: string, filename: string = 'contatos_atualizados.vcf') => {
  // Use UTF-8 BOM for better iOS compatibility
  const bom = '\uFEFF';
  const fullContent = bom + content;

  if (isIOSSafari()) {
    // iOS Safari blocks programmatic downloads via anchor clicks.
    // Instead, we open the VCF content as a data URI.
    // Safari will recognize the .vcf MIME type and trigger the 
    // "Add to Contacts" flow automatically.
    const encoded = encodeURIComponent(fullContent);
    const dataUri = `data:text/vcard;charset=utf-8,${encoded}`;
    window.location.href = dataUri;
  } else {
    // Standard download for Chrome, Firefox, etc.
    const blob = new Blob([fullContent], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    // Cleanup after small delay
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 100);
  }
};
