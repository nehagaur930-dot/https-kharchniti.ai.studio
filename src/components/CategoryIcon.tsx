import {
  Car,
  Film,
  HeartPulse,
  MoreHorizontal,
  ReceiptText,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import type { Category } from '../types';
import { CATEGORY_CONFIG } from '../constants';

interface CategoryIconProps {
  category: Category;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  withContainer?: boolean;
}

const ICON_MAP = {
  Food: Utensils,
  Travel: Car,
  Shopping: ShoppingBag,
  Bills: ReceiptText,
  Health: HeartPulse,
  Entertainment: Film,
  Other: MoreHorizontal,
} as const;

export function CategoryIcon({
  category,
  size = 'md',
  className = '',
  withContainer = true,
}: CategoryIconProps) {
  const Icon = ICON_MAP[category] ?? MoreHorizontal;
  const config = CATEGORY_CONFIG[category] ?? CATEGORY_CONFIG.Other;

  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-[18px] h-[18px]';

  if (!withContainer) {
    return <Icon className={`${iconSize} ${config.iconColor} ${className}`} aria-hidden="true" />;
  }

  const boxSize = size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-11 h-11 rounded-xl' : 'w-10 h-10 rounded-xl';

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${boxSize} ${config.softBg} ${className}`}
      aria-hidden="true"
    >
      <Icon className={`${iconSize} ${config.iconColor}`} />
    </span>
  );
}
