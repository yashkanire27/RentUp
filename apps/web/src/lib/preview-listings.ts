import { ItemCondition, VerificationStatus, type ListingSummary } from '@rentup/shared';

/**
 * PHASE 1 UI PREVIEW DATA ONLY.
 * Clearly identified as non-persistent preview items used solely to validate
 * the design system, cards, filters, and detail layout prior to Phase 2–5
 * PostgreSQL + NestJS API integration.
 *
 * Every item strictly complies with:
 * - replacementValuePaise <= 1,500,000 (₹15,000 hard ceiling)
 * - securityDepositPaise > 0 and <= replacementValuePaise
 */
export const PREVIEW_LISTINGS: ListingSummary[] = [
  {
    id: 'lst-ivory-sherwani-01',
    title: 'Ivory & Gold Embroidered Wedding Sherwani (Size L)',
    description:
      'Worn once for a family sangeet in Mumbai. Crisp ivory silk-blend sherwani with subtle gold thread embroidery, matching stole, and churidar. Freshly dry-cleaned and stored in a breathable garment bag.',
    categorySlug: 'clothing-fashion',
    categoryName: 'Clothing & Fashion',
    subcategory: 'Sherwanis',
    city: 'Mumbai',
    localityArea: 'Bandra West (approx. area)',
    condition: ItemCondition.NEW_LIKE,
    replacementValuePaise: 850000, // ₹8,500
    dailyRatePaise: 65000, // ₹650/day
    weekendRatePaise: 150000, // ₹1,500/weekend
    weeklyRatePaise: 290000,
    securityDepositPaise: 200000, // ₹2,000 refundable
    minRentalDays: 1,
    maxRentalDays: 7,
    includedAccessories: ['Matching silk stole', 'Cream churidar', 'Garment cover bag', 'Wooden hanger'],
    imageUrl: '/images/sherwani.svg',
    galleryUrls: ['/images/sherwani.svg'],
    owner: {
      name: 'Rohan Deshmukh',
      initials: 'RD',
      verificationStatus: VerificationStatus.VERIFIED,
      rating: 4.9,
      reviewCount: 24,
      responseTime: 'Usually replies in 15 mins',
      memberSince: '2025',
    },
    rating: 4.9,
    reviewCount: 18,
    isFeatured: true,
    availableLabel: 'Available this weekend',
    attributes: {
      Size: 'L (Chest 40")',
      Colour: 'Ivory & Gold',
      Fabric: 'Silk blend',
      Cleaning: 'Dry-clean included',
    },
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'lst-terracotta-lehenga-02',
    title: 'Terracotta Rose Festive Lehenga & Dupatta (Size M)',
    description:
      'Lightweight georgette lehenga with delicate mirror and zari accents — comfortable enough for dancing at outdoor weddings and mehendi functions. Semi-adjusted blouse with margin included.',
    categorySlug: 'clothing-fashion',
    categoryName: 'Clothing & Fashion',
    subcategory: 'Lehengas',
    city: 'Pune',
    localityArea: 'Koregaon Park (approx. area)',
    condition: ItemCondition.EXCELLENT,
    replacementValuePaise: 1200000, // ₹12,000
    dailyRatePaise: 85000, // ₹850/day
    weekendRatePaise: 195000,
    weeklyRatePaise: 380000,
    securityDepositPaise: 280000, // ₹2,800 refundable
    minRentalDays: 1,
    maxRentalDays: 5,
    includedAccessories: ['Embroidered blouse', 'Net dupatta', 'Protective storage pouch'],
    imageUrl: '/images/lehenga.jpg',
    galleryUrls: ['/images/lehenga.jpg'],
    owner: {
      name: 'Ananya Kulkarni',
      initials: 'AK',
      verificationStatus: VerificationStatus.VERIFIED,
      rating: 4.8,
      reviewCount: 19,
      responseTime: 'Usually replies in 25 mins',
      memberSince: '2025',
    },
    rating: 4.9,
    reviewCount: 12,
    isFeatured: true,
    isSponsored: true,
    availableLabel: 'Available now',
    attributes: {
      Size: 'M (Waist 29–31")',
      Colour: 'Terracotta Rose',
      Fabric: 'Georgette',
      Occasion: 'Mehendi / Reception',
    },
    createdAt: '2026-12-14T08:30:00.000Z',
  },
  {
    id: 'lst-bluetooth-speaker-03',
    title: 'Portable Matte-Black Bluetooth Party Speaker (40W)',
    description:
      'Punchy 40W stereo sound with 12-hour battery life and splash resistance. Ideal for house parties, terrace dinners, and small workshops. Strictly within eligible affordable electronics.',
    categorySlug: 'electronics-gadgets',
    categoryName: 'Electronics & Gadgets',
    subcategory: 'Bluetooth speakers',
    city: 'Bengaluru',
    localityArea: 'Indiranagar (approx. area)',
    condition: ItemCondition.EXCELLENT,
    replacementValuePaise: 950000, // ₹9,500
    dailyRatePaise: 45000, // ₹450/day
    weekendRatePaise: 95000,
    weeklyRatePaise: 210000,
    securityDepositPaise: 200000, // ₹2,000 refundable
    minRentalDays: 1,
    maxRentalDays: 10,
    includedAccessories: ['USB-C charging cable', 'AUX cable', 'Padded carry sleeve'],
    imageUrl: '/images/speaker.jpg',
    galleryUrls: ['/images/speaker.jpg'],
    owner: {
      name: 'Karthik Nair',
      initials: 'KN',
      verificationStatus: VerificationStatus.VERIFIED,
      rating: 4.7,
      reviewCount: 31,
      responseTime: 'Usually replies in 10 mins',
      memberSince: '2025',
    },
    rating: 4.8,
    reviewCount: 22,
    isFeatured: true,
    availableLabel: 'Available tomorrow',
    attributes: {
      Output: '40W RMS',
      Battery: 'Up to 12 hours',
      WaterResistance: 'IPX5 splash resistant',
      Connectivity: 'Bluetooth 5.3 / AUX',
    },
    createdAt: '2026-12-18T12:00:00.000Z',
  },
  {
    id: 'lst-mini-projector-04',
    title: 'Compact Full-HD Mini LED Projector for Movie Nights',
    description:
      'Crisp 1080p-supported portable projector with keystone correction and HDMI/USB inputs. Perfect for balcony IPL screenings, birthday slideshows, and cozy weekend movie nights.',
    categorySlug: 'electronics-gadgets',
    categoryName: 'Electronics & Gadgets',
    subcategory: 'Mini projectors',
    city: 'Bengaluru',
    localityArea: 'HSR Layout (approx. area)',
    condition: ItemCondition.NEW_LIKE,
    replacementValuePaise: 1150000, // ₹11,500
    dailyRatePaise: 55000, // ₹550/day
    weekendRatePaise: 120000,
    weeklyRatePaise: 260000,
    securityDepositPaise: 250000, // ₹2,500 refundable
    minRentalDays: 1,
    maxRentalDays: 7,
    includedAccessories: ['Remote control', 'Power adapter', 'HDMI cable', 'Hard travel case'],
    imageUrl: '/images/projector.jpg',
    galleryUrls: ['/images/projector.jpg'],
    owner: {
      name: 'Meera Iyer',
      initials: 'MI',
      verificationStatus: VerificationStatus.VERIFIED,
      rating: 4.9,
      reviewCount: 15,
      responseTime: 'Usually replies in 20 mins',
      memberSince: '2026',
    },
    rating: 4.8,
    reviewCount: 11,
    isFeatured: true,
    availableLabel: 'Available now',
    attributes: {
      Resolution: '720p native / 1080p input',
      Ports: 'HDMI, USB, 3.5mm audio',
      ThrowSize: '40" to 120"',
      Weight: '1.1 kg',
    },
    createdAt: '2026-12-19T15:00:00.000Z',
  },
  {
    id: 'lst-camping-tent-05',
    title: 'Sage 2-Person Waterproof Camping Dome Tent + Mat',
    description:
      'Easy 10-minute pitch dome tent with rainfly, mosquito mesh, and compact carry bag. Tested on Sahyadri and Chikmagalur weekend trips. Clean and fully aired after every rental.',
    categorySlug: 'travel-outdoor',
    categoryName: 'Travel & Outdoor',
    subcategory: 'Tents',
    city: 'Pune',
    localityArea: 'Baner (approx. area)',
    condition: ItemCondition.GOOD,
    replacementValuePaise: 680000, // ₹6,800
    dailyRatePaise: 35000, // ₹350/day
    weekendRatePaise: 75000,
    weeklyRatePaise: 165000,
    securityDepositPaise: 150000, // ₹1,500 refundable
    minRentalDays: 1,
    maxRentalDays: 14,
    includedAccessories: ['Rainfly cover', '8 tent pegs & guy ropes', 'Folded foam mat', 'Carry sack'],
    imageUrl: '/images/tent.jpg',
    galleryUrls: ['/images/tent.jpg'],
    owner: {
      name: 'Siddharth Joshi',
      initials: 'SJ',
      verificationStatus: VerificationStatus.VERIFIED,
      rating: 4.8,
      reviewCount: 28,
      responseTime: 'Usually replies in 30 mins',
      memberSince: '2025',
    },
    rating: 4.7,
    reviewCount: 16,
    isFeatured: true,
    availableLabel: 'Available this weekend',
    attributes: {
      Capacity: '2 adults',
      Waterproof: 'PU 2000mm',
      PackedWeight: '2.4 kg',
      SetupTime: '~10 minutes',
    },
    createdAt: '2026-12-11T09:00:00.000Z',
  },
  {
    id: 'lst-acoustic-guitar-06',
    title: 'Natural Spruce Acoustic Dreadnought Guitar + Gig Bag',
    description:
      'Warm, well-set-up acoustic guitar ideal for open-mic nights, college fests, or trying out playing before buying your own. Fresh bronze strings installed this month.',
    categorySlug: 'musical-instruments',
    categoryName: 'Musical Instruments',
    subcategory: 'Guitars',
    city: 'Mumbai',
    localityArea: 'Powai (approx. area)',
    condition: ItemCondition.EXCELLENT,
    replacementValuePaise: 920000, // ₹9,200
    dailyRatePaise: 38000, // ₹380/day
    weekendRatePaise: 85000,
    weeklyRatePaise: 180000,
    securityDepositPaise: 180000, // ₹1,800 refundable
    minRentalDays: 1,
    maxRentalDays: 14,
    includedAccessories: ['Padded gig bag', 'Capo', '3 picks', 'Clip-on tuner'],
    imageUrl: '/images/guitar.jpg',
    galleryUrls: ['/images/guitar.jpg'],
    owner: {
      name: 'Devansh Shah',
      initials: 'DS',
      verificationStatus: VerificationStatus.VERIFIED,
      rating: 5.0,
      reviewCount: 14,
      responseTime: 'Usually replies in 15 mins',
      memberSince: '2025',
    },
    rating: 5.0,
    reviewCount: 9,
    isFeatured: true,
    availableLabel: 'Available now',
    attributes: {
      Body: 'Dreadnought (Spruce top)',
      Strings: 'Steel (Phosphor Bronze)',
      Handedness: 'Right-handed',
      Extras: 'Tuner + Capo included',
    },
    createdAt: '2026-12-16T14:20:00.000Z',
  },
  {
    id: 'lst-ring-light-kit-07',
    title: '18" Bi-Colour Ring Light & Tripod Creator Kit',
    description:
      'Dimmable studio ring light with sturdy 7ft tripod stand and dual phone mounts. Great for content shoots, makeup prep, and home interviews.',
    categorySlug: 'events-parties',
    categoryName: 'Events & Parties',
    subcategory: 'Lighting',
    city: 'Mumbai',
    localityArea: 'Andheri West (approx. area)',
    condition: ItemCondition.GOOD,
    replacementValuePaise: 420000, // ₹4,200
    dailyRatePaise: 25000, // ₹250/day
    weekendRatePaise: 55000,
    securityDepositPaise: 90000, // ₹900 refundable
    minRentalDays: 1,
    maxRentalDays: 7,
    includedAccessories: ['7ft tripod stand', 'Phone clamp', 'Power cable', 'Carry pouch'],
    imageUrl: '/images/projector.jpg',
    galleryUrls: ['/images/projector.jpg'],
    owner: {
      name: 'Priya Menon',
      initials: 'PM',
      verificationStatus: VerificationStatus.VERIFIED,
      rating: 4.6,
      reviewCount: 10,
      responseTime: 'Usually replies in 1 hr',
      memberSince: '2026',
    },
    rating: 4.6,
    reviewCount: 7,
    isFeatured: false,
    availableLabel: 'Available now',
    attributes: {
      Diameter: '18 inches',
      ColourTemp: '3200K–5600K',
      MaxHeight: '7 ft',
    },
    createdAt: '2026-12-08T11:00:00.000Z',
  },
  {
    id: 'lst-badminton-pair-08',
    title: 'Carbon-Graphite Badminton Racket Pair + Shuttle Tube',
    description:
      'Two lightweight intermediate rackets strung at 24 lbs, perfect for weekend turf sessions with friends without investing in a full kit.',
    categorySlug: 'sports-fitness',
    categoryName: 'Sports & Fitness',
    subcategory: 'Badminton rackets',
    city: 'Bengaluru',
    localityArea: 'Koramangala (approx. area)',
    condition: ItemCondition.EXCELLENT,
    replacementValuePaise: 540000, // ₹5,400
    dailyRatePaise: 22000, // ₹220/day
    weekendRatePaise: 48000,
    securityDepositPaise: 100000, // ₹1,000 refundable
    minRentalDays: 1,
    maxRentalDays: 7,
    includedAccessories: ['2 graphite rackets', 'Full-length cover', '1 nylon shuttle tube (6 pcs)'],
    imageUrl: '/images/tent.jpg',
    galleryUrls: ['/images/tent.jpg'],
    owner: {
      name: 'Nikhil Rao',
      initials: 'NR',
      verificationStatus: VerificationStatus.VERIFIED,
      rating: 4.8,
      reviewCount: 9,
      responseTime: 'Usually replies in 40 mins',
      memberSince: '2026',
    },
    rating: 4.8,
    reviewCount: 6,
    isFeatured: false,
    availableLabel: 'Available tomorrow',
    attributes: {
      Weight: '4U (83g)',
      Tension: '24 lbs',
      Quantity: 'Pair (2 rackets)',
    },
    createdAt: '2026-12-12T17:45:00.000Z',
  },
];

export function getListingById(id: string): ListingSummary | undefined {
  return PREVIEW_LISTINGS.find((item) => item.id === id);
}
