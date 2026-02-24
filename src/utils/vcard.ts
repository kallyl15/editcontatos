import { Contact } from '../types';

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
    vcardString += `FN:${fn}\r\n`;
    vcardString += `N:${lastName};${firstName};;;\r\n`;
    
    if (contact.tel && contact.tel.length > 0) {
      contact.tel.forEach((phone) => {
        if (phone && phone.trim()) {
          vcardString += `TEL;TYPE=CELL:${phone.trim()}\r\n`;
        }
      });
    }
    
    vcardString += 'END:VCARD\r\n';
  });

  return vcardString;
};

export const downloadVCard = (content: string, filename: string = 'contatos_atualizados.vcf') => {
  const blob = new Blob([content], { type: 'text/vcard;charset=utf-8' });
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
};
