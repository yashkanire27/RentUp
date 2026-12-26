export const MAX_REPLACEMENT_VALUE_INR = 15000;
export const INSPECTION_WINDOW_HOURS = 12;
export const OTP_TTL_SECONDS = 5 * 60;
export const OTP_RESEND_COOLDOWN_SECONDS = 45;
export const OTP_MAX_ATTEMPTS = 5;

export const INITIAL_CITIES = ['Mumbai', 'Pune', 'Bengaluru'];

export const DEFAULT_CANCELLATION_TIERS = [
  { label: 'More than 72 hours before rental', chargePercent: 0, depositRefundPercent: 100 },
  { label: '24–72 hours before rental', chargePercent: 5, depositRefundPercent: 100 },
  { label: 'Less than 24 hours before rental', chargePercent: 10, depositRefundPercent: 100 },
  { label: 'Owner cancellation', chargePercent: 0, depositRefundPercent: 100 },
];

export const RESTRICTED_ELECTRONICS_ITEMS = [
  'Smartphones',
  'Laptops',
  'Tablets',
  'Gaming consoles',
  'Drones',
  'Expensive cameras and lenses',
  'High-value audio systems',
];

export const INITIAL_CATEGORIES = [
  {
    slug: 'clothing-fashion',
    name: 'Clothing & Fashion',
    description: 'Wedding wear, festive outfits, suits & jackets',
    icon: 'Shirt',
    subcategories: ['Sherwanis', 'Lehengas', 'Dresses', 'Suits', 'Jackets', 'Traditional outfits'],
    commissionPercent: 15,
  },
  {
    slug: 'accessories',
    name: 'Accessories',
    description: 'Statement bags, watches, jewellery & sunglasses',
    icon: 'Watch',
    subcategories: ['Handbags', 'Watches', 'Jewellery', 'Sunglasses'],
    commissionPercent: 15,
  },
  {
    slug: 'electronics-gadgets',
    name: 'Electronics & Gadgets',
    description: 'Speakers, mini projectors, tripods & creator lights',
    icon: 'Speaker',
    subcategories: ['Bluetooth speakers', 'Mini projectors', 'Tripods', 'Ring lights', 'Microphones', 'LED lighting'],
    commissionPercent: 12,
    restrictionNote:
      'Selected affordable items only (<= ₹15,000). Phones, laptops, tablets, consoles, drones, expensive cameras/lenses & high-value audio are not permitted.',
  },
  {
    slug: 'travel-outdoor',
    name: 'Travel & Outdoor',
    description: 'Suitcases, trekking packs, camping gear & tents',
    icon: 'Tent',
    subcategories: ['Suitcases', 'Backpacks', 'Camping equipment', 'Tents'],
    commissionPercent: 14,
  },
  {
    slug: 'home-living',
    name: 'Home & Living',
    description: 'Accent furniture, decor, lamps & occasional appliances',
    icon: 'Lamp',
    subcategories: ['Furniture', 'Home decor', 'Lamps', 'Eligible occasional-use appliances'],
    commissionPercent: 12,
  },
  {
    slug: 'events-parties',
    name: 'Events & Parties',
    description: 'Decorations, lighting, party setups & event props',
    icon: 'PartyPopper',
    subcategories: ['Decorations', 'Party equipment', 'Lighting', 'Event props'],
    commissionPercent: 15,
  },
  {
    slug: 'sports-fitness',
    name: 'Sports & Fitness',
    description: 'Rackets, cricket kits, training gear & dumbbells',
    icon: 'Dumbbell',
    subcategories: ['Badminton rackets', 'Cricket kits', 'Sports equipment', 'Fitness equipment'],
    commissionPercent: 14,
  },
  {
    slug: 'musical-instruments',
    name: 'Musical Instruments',
    description: 'Guitars, keyboards, stands & practice accessories',
    icon: 'Guitar',
    subcategories: ['Guitars', 'Keyboards', 'Musical accessories'],
    commissionPercent: 12,
  },
];
