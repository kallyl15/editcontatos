import { Contact } from '../types';

/**
 * Normalizes a phone number by removing spaces, dashes, parentheses, dots.
 */
const normalizePhone = (phone: string): string => {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');
  return hasPlus ? `+${digits}` : digits;
};

/**
 * Extracts a field value from a vCard line.
 * Handles parameters like FN;CHARSET=UTF-8:Name
 */
const extractFieldValue = (line: string): string => {
  const colonIdx = line.indexOf(':');
  if (colonIdx === -1) return '';
  return line.substring(colonIdx + 1).trim();
};

/**
 * Parses a .vcf file content and extracts contacts.
 * PRESERVES the raw vCard text for each contact so we can
 * modify only the name and keep UID + all other fields intact.
 */
export const parseVCard = (vcfContent: string): Contact[] => {
  const contacts: Contact[] = [];

  // Remove BOM if present
  const content = vcfContent.replace(/^\uFEFF/, '');

  // Split into individual vCard blocks (keeping BEGIN:VCARD and END:VCARD)
  const regex = /(BEGIN:VCARD[\s\S]*?END:VCARD)/gi;
  let match;

  let index = 0;
  while ((match = regex.exec(content)) !== null) {
    const rawBlock = match[1].trim();
    let name = '';
    const phones: string[] = [];

    // Unfold lines (continuation lines start with space/tab)
    const rawLines = rawBlock.split(/\r?\n/);
    const lines: string[] = [];
    for (const line of rawLines) {
      if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
        lines[lines.length - 1] += line.substring(1);
      } else {
        lines.push(line);
      }
    }

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Extract FN
      if (/^FN[;:]/i.test(trimmed)) {
        name = extractFieldValue(trimmed);
      }

      // Extract N as fallback name
      if (!name && /^N[;:]/i.test(trimmed) && !/^NOTE/i.test(trimmed)) {
        const val = extractFieldValue(trimmed);
        const parts = val.split(';');
        const lastName = (parts[0] || '').trim();
        const firstName = (parts[1] || '').trim();
        if (firstName || lastName) {
          name = [firstName, lastName].filter(Boolean).join(' ');
        }
      }

      // Extract TEL
      if (/^TEL[;:]/i.test(trimmed)) {
        const phone = extractFieldValue(trimmed);
        if (phone) phones.push(phone);
      }
    }

    if (name || phones.length > 0) {
      contacts.push({
        id: `imported-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 5)}`,
        originalName: name || 'Sem Nome',
        tel: phones,
        newName: name || 'Sem Nome',
        rawVCard: rawBlock,
      });
      index++;
    }
  }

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

/**
 * Replaces the FN and N fields in a raw vCard block with a new name.
 * Preserves ALL other fields (UID, TEL, EMAIL, PHOTO, etc.)
 */
const replaceNameInRawVCard = (rawVCard: string, newName: string): string => {
  const lines = rawVCard.split(/\r?\n/);
  const newLines: string[] = [];
  let fnReplaced = false;
  let nReplaced = false;

  // Build new N field
  const nameParts = newName.split(' ');
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
  const firstName = nameParts[0] || newName;

  for (const line of lines) {
    const trimmed = line.trim();

    // Replace FN line
    if (/^FN[;:]/i.test(trimmed)) {
      newLines.push(`FN:${newName}`);
      fnReplaced = true;
      continue;
    }

    // Replace N line
    if (/^N[;:]/i.test(trimmed) && !/^NOTE/i.test(trimmed)) {
      newLines.push(`N:${lastName};${firstName};;;`);
      nReplaced = true;
      continue;
    }

    newLines.push(line);
  }

  // If FN or N weren't found, add them after VERSION line
  if (!fnReplaced || !nReplaced) {
    const result: string[] = [];
    for (const line of newLines) {
      result.push(line);
      if (/^VERSION/i.test(line.trim())) {
        if (!fnReplaced) {
          result.push(`FN:${newName}`);
          fnReplaced = true;
        }
        if (!nReplaced) {
          result.push(`N:${lastName};${firstName};;;`);
          nReplaced = true;
        }
      }
    }
    return result.join('\r\n');
  }

  return newLines.join('\r\n');
};

/**
 * Generates vCard content from contacts.
 * If a contact has rawVCard (from import), modifies only the name in the original.
 * If no rawVCard (demo/picker), creates a new vCard block.
 */
export const generateVCard = (contacts: Contact[]): string => {
  const blocks: string[] = [];

  contacts.forEach((contact) => {
    const fn = contact.newName?.trim() || contact.originalName;

    if (contact.rawVCard) {
      // PRESERVE the original vCard, just replace the name
      blocks.push(replaceNameInRawVCard(contact.rawVCard, fn));
    } else {
      // Create new vCard (for demo/picker contacts without raw data)
      const nameParts = fn.split(' ');
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
      const firstName = nameParts[0] || fn;

      let vcardString = '';
      vcardString += 'BEGIN:VCARD\r\n';
      vcardString += 'VERSION:3.0\r\n';
      vcardString += `FN:${fn}\r\n`;
      vcardString += `N:${lastName};${firstName};;;\r\n`;

      if (contact.tel && contact.tel.length > 0) {
        contact.tel.forEach((phone) => {
          const normalized = normalizePhone(phone);
          if (normalized) {
            vcardString += `TEL;TYPE=CELL:${normalized}\r\n`;
          }
        });
      }

      vcardString += 'END:VCARD\r\n';
      blocks.push(vcardString);
    }
  });

  // Ensure each block ends with proper line ending before joining
  return blocks.map(b => {
    const trimmed = b.trimEnd();
    return trimmed + '\r\n';
  }).join('');
};

/**
 * Downloads or shares a vCard file.
 */
export const downloadVCard = async (
  content: string,
  filename: string = 'contatos_atualizados.vcf'
): Promise<'shared' | 'downloaded' | 'fallback'> => {
  const blob = new Blob([content], { type: 'text/vcard' });
  const file = new File([blob], filename, { type: 'text/vcard' });

  // Method 1: Web Share API (iOS 15+, Android)
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Contatos Atualizados',
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') return 'shared';
      console.warn('Web Share failed:', err);
    }
  }

  // Method 2: Standard download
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

  return 'fallback';
};
