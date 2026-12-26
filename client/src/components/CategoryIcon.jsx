import React from 'react';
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

const icons = { Shirt, Watch, Speaker, Tent, Lamp, PartyPopper, Dumbbell, Guitar };

export function CategoryIcon({ name, className = 'h-5 w-5' }) {
  const Icon = icons[name] || Package;
  return <Icon className={className} />;
}
