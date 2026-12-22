import {
  Dumbbell,
  Guitar,
  Lamp,
  Package,
  PartyPopper,
  Shirt,
  Speaker,
  Tent,
  Watch,
} from 'lucide-react';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Shirt,
  Watch,
  Speaker,
  Tent,
  Lamp,
  PartyPopper,
  Dumbbell,
  Guitar,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = iconMap[name] ?? Package;
  return <Icon className={className} />;
}
