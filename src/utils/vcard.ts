import { Contact } from '../types';

/**
 * Normalizes a phone number for vCard by removing spaces, dashes, 
 * parentheses, and dots, keeping only digits and leading +.
 */
const normalizePhone = (phone: string): string => {
  const trimmed = phone.trim();
  if (!trimmed) return '';

  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');

  return hasPlus ? `+${digits}` : digits;
};

/**
 * Parses a .vcf file content and extracts contacts.
 * Supports vCard 2.1, 3.0, and 4.0 formats.
 */
export const parseVCard = (vcfContent: string): Contact[] => {
  const contacts: Contact[] = [];

  // Remove BOM if present
  const content = vcfContent.replace(/^\uFEFF/, '');

  // Split by BEGIN:VCARD to get individual cards
  const cards = content.split(/BEGIN:VCARD/i).filter(c => c.trim());

  cards.forEach((card, index) => {
    let name = '';
    const phones: string[] = [];

    // Split card into lines, handling line folding (lines starting with space/tab are continuations)
    const rawLines = card.split(/\r?\n/);
    const lines: string[] = [];
    for (const line of rawLines) {
      if (line.startsWith(' ') || line.startsWith('\t')) {
        // Continuation of previous line
        if (lines.length > 0) {
          lines[lines.length - 1] += line.substring(1);
        }
      } else {
        lines.push(line);
      }
    }

    for (const line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;

      // Extract FN (Full Name)
      if (/^FN[;:]/i.test(trimmedLine)) {
        const colonIdx = trimmedLine.indexOf(':');
        if (colonIdx !== -1) {
          name = trimmedLine.substring(colonIdx + 1).trim();
        }
      }

      // Extract N (Structured Name) as fallback
      if (!name && /^N[;:]/i.test(trimmedLine)) {
        const colonIdx = trimmedLine.indexOf(':');
        if (colonIdx !== -1) {
          const parts = trimmedLine.substring(colonIdx + 1).split(';');
          const lastName = (parts[0] || '').trim();
          const firstName = (parts[1] || '').trim();
          if (firstName || lastName) {
            name = [firstName, lastName].filter(Boolean).join(' ');
          }
        }
      }

      // Extract TEL (Phone numbers)
      if (/^TEL[;:]/i.test(trimmedLine)) {
        const colonIdx = trimmedLine.indexOf(':');
        if (colonIdx !== -1) {
          const phone = trimmedLine.substring(colonIdx + 1).trim();
          if (phone) {
            phones.push(phone);
          }
        }
      }
    }

    // Only add if we have a name or phone
    if (name || phones.length > 0) {
      contacts.push({
        id: `imported-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 5)}`,
        originalName: name || 'Sem Nome',
        tel: phones,
        newName: name || 'Sem Nome',
      });
    }
  });

  return contacts;
};

/**
 * Reads a file and returns its text content.
 */
export const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string || '');
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo.'));
    reader.readAsText(file, 'utf-8');
  });
};

export const generateVCard = (contacts: Contact[]): string => {
  let vcardString = '';

  contacts.forEach((contact) => {
    const fn = contact.newName?.trim() || contact.originalName;

    const nameParts = fn.split(' ');
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
    const firstName = nameParts[0] || fn;

    vcardString += 'BEGIN:VCARD\r\n';
    vcardString += 'VERSION:3.0\r\n';
    vcardString += `PRODID:-//EditContatos//BR\r\n`;
    vcardString += `FN:${fn}\r\n`;
    vcardString += `N:${lastName};${firstName};;;\r\n`;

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
 * Downloads or shares a vCard file.
 * Uses Web Share API on mobile (works on iOS Safari/Chrome), 
 * falls back to standard download on desktop.
 * Returns 'shared' | 'downloaded' | 'fallback' to indicate what happened.
 */
export const downloadVCard = async (
  content: string,
  filename: string = 'contatos_atualizados.vcf'
): Promise<'shared' | 'downloaded' | 'fallback'> => {
  const bom = '\uFEFF';
  const fullContent = bom + content;
  const blob = new Blob([fullContent], { type: 'text/vcard;charset=utf-8' });
  const file = new File([blob], filename, { type: 'text/vcard;charset=utf-8' });

  // Method 1: Web Share API with file (works on iOS 15+, Android)
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Contatos Atualizados',
        text: 'Abra este arquivo para atualizar seus contatos.',
      });
      return 'shared';
    } catch (err: any) {
      // User cancelled the share — that's ok, don't fall through
      if (err?.name === 'AbortError') {
        return 'shared';
      }
      // Share failed, try fallback
      console.warn('Web Share failed, trying fallback:', err);
    }
  }

  // Method 2: Standard download (works on desktop and Android Chrome)
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 200);
    return 'downloaded';
  } catch (err) {
    console.warn('Standard download failed:', err);
  }

  // Method 3: Return fallback — the UI will show a visible link
  return 'fallback';
};

