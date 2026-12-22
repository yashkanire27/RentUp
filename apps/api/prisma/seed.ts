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
    where: { phoneE164: '+910000000001' },
    update: {},
    create: {
      phoneE164: '+910000000001',
      email: 'admin.dev@borrowly.example',
      role: UserRole.ADMIN,
      termsAcceptedAt: now,
      profile: {
        create: { fullName: 'Borrowly Dev Admin', city: 'Mumbai' },
      },
    },
  });

  await prisma.user.upsert({
    where: { phoneE164: '+910000000002' },
    update: {},
    create: {
      phoneE164: '+910000000002',
      email: 'support.dev@borrowly.example',
      role: UserRole.SUPPORT_MODERATOR,
      termsAcceptedAt: now,
      profile: {
        create: { fullName: 'Borrowly Dev Moderator', city: 'Bengaluru' },
      },
    },
  });

  const owner = await prisma.user.upsert({
    where: { phoneE164: '+910000000003' },
    update: {},
    create: {
      phoneE164: '+910000000003',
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
          verifiedAt: now,
          reviewedBy: admin.id,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { phoneE164: '+910000000004' },
    update: {},
    create: {
      phoneE164: '+910000000004',
      email: 'renter.dev@borrowly.example',
      role: UserRole.USER,
      termsAcceptedAt: now,
      profile: {
        create: { fullName: 'Aarav Sharma (Dev Seed)', city: 'Pune' },
      },
    },
  });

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

  const fashionCat = await prisma.category.findUnique({ where: { slug: 'clothing-fashion' } });
  const sherwaniSub = fashionCat
    ? await prisma.subcategory.findUnique({
        where: { categoryId_slug: { categoryId: fashionCat.id, slug: 'sherwanis' } },
      })
    : null;

  if (fashionCat && sherwaniSub) {
    await prisma.listing.upsert({
      where: { slug: 'dev-seed-ivory-gold-sherwani' },
      update: {},
      create: {
        ownerId: owner.id,
        categoryId: fashionCat.id,
        subcategoryId: sherwaniSub.id,
        addressId: ownerAddress.id,
        city: 'Mumbai',
        localityArea: 'Bandra West',
        title: 'Ivory & Gold Embroidered Wedding Sherwani (Dev Seed)',
        slug: 'dev-seed-ivory-gold-sherwani',
        description:
          'Development seed listing — silk-blend wedding sherwani worn once, freshly dry-cleaned.',
        condition: ItemCondition.NEW_LIKE,
        includedAccessoriesJson: ['Matching stole', 'Cream churidar', 'Garment cover'],
        replacementValuePaise: 850000, // ₹8,500 (<= ₹15,000 limit)
        dailyRatePaise: 65000, // ₹650/day
        weekendRatePaise: 150000,
        securityDepositPaise: 200000, // ₹2,000 mandatory non-zero refundable deposit
        status: ListingStatus.APPROVED,
        moderatedBy: admin.id,
        moderatedAt: now,
        images: {
          create: [
            {
              storageKey: 'dev-seed/sherwani.svg',
              url: '/images/sherwani.svg',
              altText: 'Ivory and gold sherwani',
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
