export interface Contact {
  originalName: string;
  tel: string[];
  newName?: string;
  id: string;
  /** The original raw vCard text block — preserved to keep UID and all fields */
  rawVCard?: string;
}

export interface ContactPickerResult {
  name: string[];
  tel: string[];
}
