export interface CategoryOption {
  id: string;
  label: string;
}

export const EXPENSE_CATEGORIES: CategoryOption[] = [
  { id: 'Makanan', label: 'Makanan' },
  { id: 'Transportasi', label: 'Transportasi' },
  { id: 'Belanja', label: 'Belanja' },
  { id: 'Tagihan', label: 'Tagihan' },
  { id: 'Hiburan', label: 'Hiburan' },
  { id: 'Kesehatan', label: 'Kesehatan' },
  { id: 'Pendidikan', label: 'Pendidikan' },
  { id: 'Lainnya', label: 'Lainnya' },
];

export const INCOME_CATEGORIES: CategoryOption[] = [
  { id: 'Gaji', label: 'Gaji' },
  { id: 'Freelance', label: 'Freelance' },
  { id: 'Investasi', label: 'Investasi' },
  { id: 'Bonus', label: 'Bonus' },
  { id: 'Hadiah', label: 'Hadiah' },
  { id: 'Lainnya', label: 'Lainnya' },
];

export function getCategories(type: 'INCOME' | 'EXPENSE'): CategoryOption[] {
  return type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}
