import React from 'react';
import {
  ArrowDownLeft,
  Briefcase,
  Building2,
  Car,
  Coffee,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Plane,
  Receipt,
  ShoppingBag,
  Target,
  TrendingUp,
} from 'lucide-react-native';

interface Props {
  category: string;
  size?: number;
  color?: string;
}

export default function CategoryIcon({
  category,
  size = 17,
  color = '#295944',
}: Props) {
  const key = category.toLowerCase();
  const Icon =
    key === 'income' || key === 'gaji'
      ? ArrowDownLeft
      : key === 'freelance' || key === 'bisnis'
        ? Briefcase
        : key === 'investasi'
          ? TrendingUp
          : key === 'bonus' || key === 'hadiah'
            ? Gift
            : key === 'dining' || key === 'makanan'
              ? Coffee
              : key === 'travel'
                ? Plane
                : key === 'transportasi'
                  ? Car
                  : key === 'shopping' || key === 'belanja'
                    ? ShoppingBag
                    : key === 'tagihan'
                      ? Receipt
                      : key === 'hiburan'
                        ? Film
                        : key === 'kesehatan'
                          ? HeartPulse
                          : key === 'pendidikan'
                            ? GraduationCap
                            : key === 'tabungan'
                              ? Target
                              : Building2;

  return <Icon size={size} strokeWidth={1.8} color={color} />;
}
