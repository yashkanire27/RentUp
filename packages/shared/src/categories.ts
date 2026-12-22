export interface CategorySeed {
  slug: string;
  name: string;
  shortDescription: string;
  iconName: string;
  subcategories: string[];
  accentBg: string;
  accentText: string;
  restrictionNote?: string;
}

export const INITIAL_CATEGORIES: readonly CategorySeed[] = [
  {
    slug: 'clothing-fashion',
    name: 'Clothing & Fashion',
    shortDescription: 'Wedding wear, festive outfits, suits & jackets',
    iconName: 'Shirt',
    subcategories: [
      'Sherwanis',
      'Lehengas',
      'Dresses',
      'Suits',
      'Jackets',
      'Traditional outfits',
    ],
    accentBg: 'bg-rose-50',
    accentText: 'text-rose-700',
  },
  {
    slug: 'accessories',
    name: 'Accessories',
    shortDescription: 'Statement bags, watches, jewellery & sunglasses',
    iconName: 'Watch',
    subcategories: ['Handbags', 'Watches', 'Jewellery', 'Sunglasses'],
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-700',
  },
  {
    slug: 'electronics-gadgets',
    name: 'Electronics & Gadgets',
    shortDescription: 'Speakers, mini projectors, tripods & creator lights',
    iconName: 'Speaker',
    subcategories: [
      'Bluetooth speakers',
      'Mini projectors',
      'Tripods',
      'Ring lights',
      'Microphones',
      'LED lighting',
    ],
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
    restrictionNote:
      'Selected affordable items only (≤ ₹15,000). Phones, laptops, tablets, consoles, drones, expensive cameras/lenses & high-value audio are not permitted.',
  },
  {
    slug: 'travel-outdoor',
    name: 'Travel & Outdoor',
    shortDescription: 'Suitcases, trekking packs, camping gear & tents',
    iconName: 'Tent',
    subcategories: ['Suitcases', 'Backpacks', 'Camping equipment', 'Tents'],
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
  },
  {
    slug: 'home-living',
    name: 'Home & Living',
    shortDescription: 'Accent furniture, decor, lamps & occasional appliances',
    iconName: 'Lamp',
    subcategories: [
      'Furniture',
      'Home decor',
      'Lamps',
      'Eligible occasional-use appliances',
    ],
    accentBg: 'bg-stone-100',
    accentText: 'text-stone-700',
  },
  {
    slug: 'events-parties',
    name: 'Events & Parties',
    shortDescription: 'Decorations, lighting, party setups & event props',
    iconName: 'PartyPopper',
    subcategories: ['Decorations', 'Party equipment', 'Lighting', 'Event props'],
    accentBg: 'bg-orange-50',
    accentText: 'text-orange-700',
  },
  {
    slug: 'sports-fitness',
    name: 'Sports & Fitness',
    shortDescription: 'Rackets, cricket kits, training gear & dumbbells',
    iconName: 'Dumbbell',
    subcategories: [
      'Badminton rackets',
      'Cricket kits',
      'Sports equipment',
      'Fitness equipment',
    ],
    accentBg: 'bg-lime-50',
    accentText: 'text-lime-700',
  },
  {
    slug: 'musical-instruments',
    name: 'Musical Instruments',
    shortDescription: 'Guitars, keyboards, stands & practice accessories',
    iconName: 'Guitar',
    subcategories: ['Guitars', 'Keyboards', 'Musical accessories'],
    accentBg: 'bg-teal-50',
    accentText: 'text-teal-700',
  },
] as const;
