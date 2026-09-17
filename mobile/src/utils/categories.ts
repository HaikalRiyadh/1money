export interface Category {
  id: string;
  label: string;
  icon: string;
  color: string;
}

export const EXPENSE_CATEGORIES: Category[] = [
  { id: 'makanan', label: 'Makanan', icon: '🍜', color: '#F59E0B' },
  { id: 'transportasi', label: 'Transportasi', icon: '🚗', color: '#3B82F6' },
  { id: 'belanja', label: 'Belanja', icon: '🛍️', color: '#EC4899' },
  { id: 'tagihan', label: 'Tagihan', icon: '🧾', color: '#8B5CF6' },
  { id: 'hiburan', label: 'Hiburan', icon: '🎬', color: '#EF4444' },
  { id: 'kesehatan', label: 'Kesehatan', icon: '💊', color: '#10B981' },
  { id: 'pendidikan', label: 'Pendidikan', icon: '📚', color: '#06B6D4' },
  { id: 'lainnya', label: 'Lainnya', icon: '📦', color: '#64748B' },
];

export const INCOME_CATEGORIES: Category[] = [
  { id: 'gaji', label: 'Gaji', icon: '💼', color: '#10B981' },
  { id: 'bonus', label: 'Bonus', icon: '🎁', color: '#F59E0B' },
  { id: 'bisnis', label: 'Bisnis', icon: '🏪', color: '#3B82F6' },
  { id: 'investasi', label: 'Investasi', icon: '📈', color: '#8B5CF6' },
  { id: 'lainnya', label: 'Lainnya', icon: '📦', color: '#64748B' },
];

export function getCategories(type: 'INCOME' | 'EXPENSE'): Category[] {
  return type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function getCategoryLabel(id: string, type?: 'INCOME' | 'EXPENSE'): string {
  const all = type ? getCategories(type) : [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  return all.find((c) => c.id === id)?.label ?? id;
}

export function getCategoryIcon(id: string, type?: 'INCOME' | 'EXPENSE'): string {
  const all = type ? getCategories(type) : [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  return all.find((c) => c.id === id)?.icon ?? '📦';
}