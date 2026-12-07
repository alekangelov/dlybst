import {
  Baby, Banknote, Bike, BookOpen, Briefcase, Bus, Car, Circle, Coffee, Dog, Dumbbell, Fuel, Gamepad2, Gift, GraduationCap, HandCoins,
  HeartPulse, House, Landmark, Laptop, Music, PiggyBank, Pizza, Plane, Repeat, Shield, Shirt, ShoppingBag, ShoppingCart, Smartphone,
  Sparkles, Ticket, TrendingUp, Utensils, Wine, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

/** Icons a category can use. Keys are lucide names, stored on the category. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  house: House, 'shopping-cart': ShoppingCart, zap: Zap, bus: Bus, car: Car, fuel: Fuel, bike: Bike, smartphone: Smartphone,
  'heart-pulse': HeartPulse, shield: Shield, utensils: Utensils, pizza: Pizza, coffee: Coffee, wine: Wine, 'shopping-bag': ShoppingBag,
  shirt: Shirt, ticket: Ticket, music: Music, 'gamepad-2': Gamepad2, repeat: Repeat, plane: Plane, gift: Gift, sparkles: Sparkles,
  dumbbell: Dumbbell, 'book-open': BookOpen, 'graduation-cap': GraduationCap, baby: Baby, dog: Dog, laptop: Laptop, wrench: Wrench,
  'piggy-bank': PiggyBank, 'trending-up': TrendingUp, landmark: Landmark, briefcase: Briefcase, banknote: Banknote, 'hand-coins': HandCoins,
  circle: Circle,
};

export function CatIcon(props: { name: string | undefined }) {
  const I = (props.name && CATEGORY_ICONS[props.name]) || Circle;
  return <I aria-hidden="true" />;
}
