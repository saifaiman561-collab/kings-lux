import React from 'react';
import {
  Bell,
  CreditCard,
  Crown,
  Flame,
  Gift,
  Globe,
  Headphones,
  Heart,
  HelpCircle,
  Home,
  Info,
  LayoutGrid,
  MapPin,
  MessageCircle,
  Package,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  User,
  Wallet,
} from 'lucide-react';

const ICON_MAP = {
  home: Home,
  bag: ShoppingBag,
  flame: Flame,
  user: User,
  gift: Gift,
  grid: LayoutGrid,
  heart: Heart,
  tag: Tag,
  bell: Bell,
  crown: Crown,
  sparkles: Sparkles,
  package: Package,
  rotate: RotateCcw,
  star: Star,
  wallet: Wallet,
  card: CreditCard,
  share: Share2,
  globe: Globe,
  map: MapPin,
  shield: ShieldCheck,
  help: HelpCircle,
  info: Info,
  headphones: Headphones,
  whatsapp: MessageCircle,
};

export default function CmsIcon({ name, className = 'h-5 w-5', style }) {
  const IconComp = ICON_MAP[name] || Sparkles;
  return <IconComp className={className} style={style} />;
}
