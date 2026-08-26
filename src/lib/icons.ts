import {
  Banknote,
  Briefcase,
  Bus,
  Car,
  CreditCard,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PartyPopper,
  PawPrint,
  PiggyBank,
  Plane,
  Receipt,
  ShoppingCart,
  Smartphone,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AccountKind } from '../types/database'

/** Curated set — the DB stores the key, so entries must never be renamed. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  tag: Tag,
  wallet: Wallet,
  briefcase: Briefcase,
  'trending-up': TrendingUp,
  home: Home,
  utensils: Utensils,
  car: Car,
  bus: Bus,
  'heart-pulse': HeartPulse,
  'party-popper': PartyPopper,
  'graduation-cap': GraduationCap,
  'shopping-cart': ShoppingCart,
  plane: Plane,
  dumbbell: Dumbbell,
  'paw-print': PawPrint,
  smartphone: Smartphone,
  wifi: Wifi,
  zap: Zap,
  receipt: Receipt,
  laptop: Laptop,
  'piggy-bank': PiggyBank,
  banknote: Banknote,
}

export const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS)

export function categoryIcon(key: string): LucideIcon {
  return CATEGORY_ICONS[key] ?? Tag
}

export const ACCOUNT_KINDS: Record<AccountKind, { label: string; icon: LucideIcon }> = {
  checking: { label: 'Conta corrente', icon: Landmark },
  savings: { label: 'Poupança', icon: PiggyBank },
  credit_card: { label: 'Cartão de crédito', icon: CreditCard },
  cash: { label: 'Dinheiro', icon: Banknote },
  investment: { label: 'Investimento', icon: TrendingUp },
}

export const ACCOUNT_KIND_KEYS = Object.keys(ACCOUNT_KINDS) as AccountKind[]
