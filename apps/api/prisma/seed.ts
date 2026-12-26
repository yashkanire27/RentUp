/**
 * Development seed script for RentUp / Borrowly.
 * All users/emails/listings created here are CLEARLY LABELLED DEVELOPMENT SEED DATA.
 * Never run sample user/listing seeds in production without disabling demo seeds.
 */
import {
  Prisma,
  PrismaClient,
  UserRole,
  VerificationStatus,
  ListingStatus,
  ItemCondition,
  PromotionType,
  AdSurface,
  AdProvider,
} from '@prisma/client';
import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  DEFAULT_CANCELLATION_TIERS,
  INSPECTION_WINDOW_HOURS,
  MAX_REPLACEMENT_VALUE_PAISE,
  RESTRICTED_ELECTRONICS_ITEMS,
} from '@rentup/shared';

const prisma = new PrismaClient();

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function seedPlatformSettings() {
  const settings = [
    {
      key: 'brand.config',
      description: 'Configurable marketplace branding defaults',
      valueJson: {
        name: process.env.APP_BRAND_NAME || 'Borrowly',
        currency: 'INR',
        supportedCities: [...INITIAL_CITIES],
      },
    },
    {
      key: 'policy.hard_limits',
      description: 'Non-negotiable replacement value ceiling (DB enforced; no admin override)',
      valueJson: {
        maxReplacementValuePaise: MAX_REPLACEMENT_VALUE_PAISE,
        allowAdminOverride: false,
      },
    },
    {
      key: 'policy.inspection',
      description: 'Return inspection window countdown duration in hours',
      valueJson: {
        inspectionWindowHours: INSPECTION_WINDOW_HOURS,
        autoRefundWhenNoClaim: true,
      },
    },
    {
      key: 'policy.cancellation',
      description: 'Default admin-editable cancellation fee percentages (rental fee only)',
      valueJson: {
        tiers: DEFAULT_CANCELLATION_TIERS.map((t) => ({ ...t })),
      } as Prisma.InputJsonValue,
    },
    {
      key: 'policy.restricted_electronics',
      description: 'Electronics prohibited across the marketplace',
      valueJson: {
        blockedTypes: [...RESTRICTED_ELECTRONICS_ITEMS],
      },
    },
  ];

  for (const s of settings) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: { valueJson: s.valueJson, description: s.description },
      create: s,
    });
  }
}

async function seedCategories() {
  const defaultsBySlug: Record<
    string,
    { commissionBps: number; minBps: number; recBps: number; maxBps: number }
  > = {
    'clothing-fashion': { commissionBps: 1500, minBps: 1500, recBps: 2500, maxBps: 4000 },
    accessories: { commissionBps: 1500, minBps: 2000, recBps: 3000, maxBps: 5000 },
    'electronics-gadgets': { commissionBps: 1200, minBps: 2000, recBps: 3000, maxBps: 5000 },
    'travel-outdoor': { commissionBps: 1400, minBps: 1500, recBps: 2500, maxBps: 4500 },
    'home-living': { commissionBps: 1200, minBps: 1500, recBps: 2500, maxBps: 4000 },
    'events-parties': { commissionBps: 1500, minBps: 1500, recBps: 2500, maxBps: 4500 },
    'sports-fitness': { commissionBps: 1400, minBps: 1500, recBps: 2000, maxBps: 4000 },
    'musical-instruments': { commissionBps: 1200, minBps: 2000, recBps: 3000, maxBps: 5000 },
  };

  for (let i = 0; i < INITIAL_CATEGORIES.length; i++) {
    const cat = INITIAL_CATEGORIES[i];
    const policy = defaultsBySlug[cat.slug] ?? {
      commissionBps: 1500,
      minBps: 1500,
      recBps: 2500,
      maxBps: 5000,
    };

    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.shortDescription,
        iconName: cat.iconName,
        sortOrder: i,
        isActive: true,
      },
      create: {
        slug: cat.slug,
        name: cat.name,
        description: cat.shortDescription,
        iconName: cat.iconName,
        commissionRateBps: policy.commissionBps,
        depositMinBps: policy.minBps,
        depositRecommendedBps: policy.recBps,
        depositMaxBps: policy.maxBps,
        restrictedKeywordsJson:
          cat.slug === 'electronics-gadgets' ? [...RESTRICTED_ELECTRONICS_ITEMS] : [],
        sortOrder: i,
        isActive: true,
      },
    });

    for (let j = 0; j < cat.subcategories.length; j++) {
      const subName = cat.subcategories[j];
      const subSlug = slugify(subName);
      await prisma.subcategory.upsert({
        where: { categoryId_slug: { categoryId: record.id, slug: subSlug } },
        update: { name: subName, sortOrder: j, isActive: true },
        create: {
          categoryId: record.id,
          slug: subSlug,
          name: subName,
          sortOrder: j,
          isActive: true,
          isRestricted: false,
        },
      });
    }
  }
}

async function seedPromotionPackages() {
  const packages: Array<{
    name: string;
    promotionType: PromotionType;
    durationDays: number;
    pricePaise: number;
    placement: string;
  }> = [
    { name: 'Featured 3 Days', promotionType: PromotionType.FEATURED_LISTING, durationDays: 3, pricePaise: 9900, placement: 'search_top' },
    { name: 'Featured 7 Days', promotionType: PromotionType.FEATURED_LISTING, durationDays: 7, pricePaise: 19900, placement: 'search_top' },
    { name: 'Featured 15 Days', promotionType: PromotionType.FEATURED_LISTING, durationDays: 15, pricePaise: 34900, placement: 'search_top' },
    { name: 'Homepage Boost 3 Days', promotionType: PromotionType.HOMEPAGE, durationDays: 3, pricePaise: 19900, placement: 'homepage_featured' },
    { name: 'Homepage Boost 7 Days', promotionType: PromotionType.HOMEPAGE, durationDays: 7, pricePaise: 39900, placement: 'homepage_featured' },
    { name: 'Homepage Boost 15 Days', promotionType: PromotionType.HOMEPAGE, durationDays: 15, pricePaise: 69900, placement: 'homepage_featured' },
    { name: 'Category Boost 3 Days', promotionType: PromotionType.CATEGORY_BOOST, durationDays: 3, pricePaise: 7900, placement: 'category_feed' },
    { name: 'Category Boost 7 Days', promotionType: PromotionType.CATEGORY_BOOST, durationDays: 7, pricePaise: 14900, placement: 'category_feed' },
    { name: 'Category Boost 15 Days', promotionType: PromotionType.CATEGORY_BOOST, durationDays: 15, pricePaise: 26900, placement: 'category_feed' },
    { name: 'City Boost 3 Days', promotionType: PromotionType.CITY_BOOST, durationDays: 3, pricePaise: 12900, placement: 'city_feed' },
    { name: 'City Boost 7 Days', promotionType: PromotionType.CITY_BOOST, durationDays: 7, pricePaise: 24900, placement: 'city_feed' },
    { name: 'City Boost 15 Days', promotionType: PromotionType.CITY_BOOST, durationDays: 15, pricePaise: 42900, placement: 'city_feed' },
  ];

  for (const pkg of packages) {
    await prisma.promotionPackage.upsert({
      where: {
        promotionType_durationDays: {
          promotionType: pkg.promotionType,
          durationDays: pkg.durationDays,
        },
      },
      update: { name: pkg.name, pricePaise: pkg.pricePaise, placement: pkg.placement },
      create: pkg,
    });
  }
}

async function seedAdPlacements() {
  // Never add placements on checkout, payment, chat, dispute, or booking confirmation screens.
  const placements = [
    { slotKey: 'web_home_banner', name: 'Homepage Mid Banner', surface: AdSurface.WEB, provider: AdProvider.DIRECT },
    { slotKey: 'web_explore_inline', name: 'Explore Feed Inline Card', surface: AdSurface.WEB, provider: AdProvider.DIRECT },
    { slotKey: 'web_categories_footer', name: 'Categories Footer Slot', surface: AdSurface.WEB, provider: AdProvider.ADSENSE },
    { slotKey: 'mobile_explore_banner', name: 'Mobile Explore Banner', surface: AdSurface.MOBILE, provider: AdProvider.ADMOB },
  ];

  for (const p of placements) {
    await prisma.adPlacement.upsert({
      where: { slotKey: p.slotKey },
      update: { name: p.name },
      create: { ...p, isEligiblePage: true, isActive: false },
    });
  }
}

async function seedDevUsersAndListings() {
  if (process.env.NODE_ENV === 'production') {
    console.log('Skipping development demo users & listings in production.');
    return;
  }

  const now = new Date();

  const admin = await prisma.user.upsert({
    where: { phoneE164: '+919000000001' },
    update: {},
    create: {
      phoneE164: '+919000000001',
      email: 'admin.dev@borrowly.example',
      role: UserRole.ADMIN,
      termsAcceptedAt: now,
      profile: {
        create: { fullName: 'Borrowly Dev Admin', city: 'Mumbai' },
      },
    },
  });

  await prisma.user.upsert({
    where: { phoneE164: '+919000000002' },
    update: {},
    create: {
      phoneE164: '+919000000002',
      email: 'support.dev@borrowly.example',
      role: UserRole.SUPPORT_MODERATOR,
      termsAcceptedAt: now,
      profile: {
        create: { fullName: 'Borrowly Dev Moderator', city: 'Bengaluru' },
      },
    },
  });

  const owner = await prisma.user.upsert({
    where: { phoneE164: '+919000000003' },
    update: {},
    create: {
      phoneE164: '+919000000003',
      email: 'owner.dev@borrowly.example',
      role: UserRole.USER,
      isOwnerEnabled: true,
      termsAcceptedAt: now,
      ownerPolicyAcceptedAt: now,
      profile: {
        create: { fullName: 'Rohan Deshmukh (Dev Seed)', city: 'Mumbai' },
      },
      ownerVerification: {
        create: {
          status: VerificationStatus.VERIFIED,
          providerName: 'manual_sandbox',
          maskedIdRef: 'DEV-SEED-XXXX',
          addressVerifiedAt: now,
          verifiedAt: now,
          reviewedBy: admin.id,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { phoneE164: '+919000000004' },
    update: {},
    create: {
      phoneE164: '+919000000004',
      email: 'renter.dev@borrowly.example',
      role: UserRole.USER,
      termsAcceptedAt: now,
      profile: {
        create: { fullName: 'Aarav Sharma (Dev Seed)', city: 'Pune' },
      },
    },
  });

  // Ensure verified owner has a primary payout account & profile photo for publish readiness
  await prisma.userProfile.updateMany({
    where: { userId: owner.id, avatarUrl: null },
    data: { avatarUrl: '/images/sherwani.svg' },
  });
  const existingPayout = await prisma.payoutAccount.findFirst({ where: { userId: owner.id } });
  if (!existingPayout) {
    await prisma.payoutAccount.create({
      data: {
        userId: owner.id,
        accountType: 'UPI',
        maskedIdentifier: 'ro**@okaxis',
        beneficiaryName: 'Rohan Deshmukh',
        verificationStatus: VerificationStatus.VERIFIED,
        isPrimary: true,
      },
    });
  }

  const existingAddress = await prisma.address.findFirst({ where: { userId: owner.id } });
  const ownerAddress =
    existingAddress ??
    (await prisma.address.create({
      data: {
        userId: owner.id,
        label: 'Dev Seed Pickup',
        city: 'Mumbai',
        localityArea: 'Bandra West',
        addressLine1: 'Sample Street (DEV SEED ONLY)',
        pincode: '400050',
        isDefault: true,
        isPickupLocation: true,
      },
    }));

  const sampleListings = [
    {
      catSlug: 'clothing-fashion',
      subSlug: 'sherwanis',
      city: 'Mumbai',
      localityArea: 'Bandra West',
      title: 'Ivory & Gold Embroidered Wedding Sherwani (Dev Seed)',
      slug: 'dev-seed-ivory-gold-sherwani',
      description: 'Silk-blend wedding sherwani worn once, freshly dry-cleaned with matching stole and churidar.',
      condition: ItemCondition.NEW_LIKE,
      accessories: ['Matching stole', 'Cream churidar', 'Garment cover'],
      replacementValuePaise: 850000,
      dailyRatePaise: 65000,
      weekendRatePaise: 150000,
      securityDepositPaise: 200000,
      imageUrl: '/images/sherwani.svg',
      storageKey: 'dev-seed/sherwani.svg',
    },
    {
      catSlug: 'clothing-fashion',
      subSlug: 'lehengas',
      city: 'Pune',
      localityArea: 'Koregaon Park',
      title: 'Terracotta Rose Festive Lehenga & Dupatta (Dev Seed)',
      slug: 'dev-seed-terracotta-lehenga',
      description: 'Lightweight georgette lehenga with mirror and zari accents — ideal for mehendi and weddings.',
      condition: ItemCondition.EXCELLENT,
      accessories: ['Embroidered blouse', 'Net dupatta', 'Storage pouch'],
      replacementValuePaise: 1200000,
      dailyRatePaise: 85000,
      weekendRatePaise: 195000,
      securityDepositPaise: 280000,
      imageUrl: '/images/lehenga.jpg',
      storageKey: 'dev-seed/lehenga.jpg',
    },
    {
      catSlug: 'electronics-gadgets',
      subSlug: 'bluetooth-speakers',
      city: 'Bengaluru',
      localityArea: 'Indiranagar',
      title: 'Portable Bluetooth Party Speaker 40W (Dev Seed)',
      slug: 'dev-seed-bluetooth-speaker',
      description: '40W stereo sound with 12-hour battery and splash resistance. Strictly eligible affordable electronics.',
      condition: ItemCondition.EXCELLENT,
      accessories: ['USB-C cable', 'AUX cable', 'Carry sleeve'],
      replacementValuePaise: 950000,
      dailyRatePaise: 45000,
      weekendRatePaise: 95000,
      securityDepositPaise: 200000,
      imageUrl: '/images/speaker.jpg',
      storageKey: 'dev-seed/speaker.jpg',
    },
    {
      catSlug: 'electronics-gadgets',
      subSlug: 'mini-projectors',
      city: 'Bengaluru',
      localityArea: 'HSR Layout',
      title: 'Compact Full-HD Mini LED Projector (Dev Seed)',
      slug: 'dev-seed-mini-projector',
      description: 'Portable 1080p-input mini projector for balcony movie nights, screenings, and birthdays.',
      condition: ItemCondition.NEW_LIKE,
      accessories: ['Remote', 'Power adapter', 'HDMI cable', 'Hard case'],
      replacementValuePaise: 1150000,
      dailyRatePaise: 55000,
      weekendRatePaise: 120000,
      securityDepositPaise: 250000,
      imageUrl: '/images/projector.jpg',
      storageKey: 'dev-seed/projector.jpg',
    },
    {
      catSlug: 'travel-outdoor',
      subSlug: 'tents',
      city: 'Pune',
      localityArea: 'Baner',
      title: '2-Person Waterproof Camping Dome Tent + Mat (Dev Seed)',
      slug: 'dev-seed-camping-tent',
      description: 'Easy 10-minute pitch dome tent with rainfly, mosquito mesh, and folded foam mat.',
      condition: ItemCondition.GOOD,
      accessories: ['Rainfly', '8 pegs & ropes', 'Foam mat', 'Carry sack'],
      replacementValuePaise: 680000,
      dailyRatePaise: 35000,
      weekendRatePaise: 75000,
      securityDepositPaise: 150000,
      imageUrl: '/images/tent.jpg',
      storageKey: 'dev-seed/tent.jpg',
    },
    {
      catSlug: 'musical-instruments',
      subSlug: 'guitars',
      city: 'Mumbai',
      localityArea: 'Powai',
      title: 'Natural Spruce Acoustic Guitar + Gig Bag (Dev Seed)',
      slug: 'dev-seed-acoustic-guitar',
      description: 'Warm dreadnought acoustic guitar with fresh bronze strings for college fests and open mics.',
      condition: ItemCondition.EXCELLENT,
      accessories: ['Padded gig bag', 'Capo', '3 picks', 'Clip-on tuner'],
      replacementValuePaise: 920000,
      dailyRatePaise: 38000,
      weekendRatePaise: 85000,
      securityDepositPaise: 180000,
      imageUrl: '/images/guitar.jpg',
      storageKey: 'dev-seed/guitar.jpg',
    },
  ];

  for (const item of sampleListings) {
    const cat = await prisma.category.findUnique({ where: { slug: item.catSlug } });
    const sub = cat
      ? await prisma.subcategory.findUnique({
          where: { categoryId_slug: { categoryId: cat.id, slug: item.subSlug } },
        })
      : null;
    if (!cat || !sub) continue;

    await prisma.listing.upsert({
      where: { slug: item.slug },
      update: { city: item.city, localityArea: item.localityArea, status: ListingStatus.APPROVED },
      create: {
        ownerId: owner.id,
        categoryId: cat.id,
        subcategoryId: sub.id,
        addressId: ownerAddress.id,
        city: item.city,
        localityArea: item.localityArea,
        title: item.title,
        slug: item.slug,
        description: item.description,
        condition: item.condition,
        includedAccessoriesJson: item.accessories,
        replacementValuePaise: item.replacementValuePaise,
        dailyRatePaise: item.dailyRatePaise,
        weekendRatePaise: item.weekendRatePaise,
        securityDepositPaise: item.securityDepositPaise,
        status: ListingStatus.APPROVED,
        moderatedBy: admin.id,
        moderatedAt: now,
        images: {
          create: [
            {
              storageKey: item.storageKey,
              url: item.imageUrl,
              altText: item.title,
              sortOrder: 0,
              isPrimary: true,
            },
          ],
        },
      },
    });
  }
}

async function main() {
  console.log('Seeding RentUp / Borrowly database...');
  await seedPlatformSettings();
  await seedCategories();
  await seedPromotionPackages();
  await seedAdPlacements();
  await seedDevUsersAndListings();
  console.log('Database seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
