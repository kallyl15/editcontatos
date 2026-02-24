import { Contact } from './types';

export const generateVCard = (contacts: Contact[]): string => {
  let vcardString = '';

  contacts.forEach((contact) => {
    // Use the new name if available, otherwise fallback to original (though UI enforces edit)
    const fn = contact.newName || contact.originalName;
    
    // vCard 3.0 format
    vcardString += 'BEGIN:VCARD\n';
    vcardString += 'VERSION:3.0\n';
    vcardString += `FN:${fn}\n`;
    
    // Add all phone numbers
    if (contact.tel && contact.tel.length > 0) {
      contact.tel.forEach((phone) => {
        // Clean phone number if needed, but usually raw is fine for vCard
        vcardString += `TEL;TYPE=CELL:${phone}\n`;
      });
    }
    
    vcardString += 'END:VCARD\n';
  });

  return vcardString;
};

export const downloadVCard = (content: string, filename: string = 'contatos_atualizados.vcf') => {
  const blob = new Blob([content], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  
  // Cleanup
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
