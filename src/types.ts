export interface Contact {
  originalName: string;
  tel: string[];
  newName?: string;
  id: string; // Unique ID for React keys
}

export interface ContactPickerResult {
  name: string[];
  tel: string[];
}
