import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectMongo } from './config/db.js';
import { Category, Listing, User } from './models/index.js';
import { INITIAL_CATEGORIES } from './utils/constants.js';

async function seed() {
  const ok = await connectMongo();
  if (!ok) {
    console.error('MongoDB is not reachable. Check MONGODB_URI.');
    process.exit(1);
  }

  // 1. Seed 8 Categories
  const categoryMap = {};
  for (const c of INITIAL_CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { slug: c.slug },
      { $set: { ...c, isActive: true } },
      { new: true, upsert: true }
    );
    categoryMap[c.slug] = doc;
  }

  // 2. Seed Dev Accounts (Simplified auth: Phone + Email ONLY; NO Aadhaar/PAN/KYC!)
  const devPasswordHash = await bcrypt.hash('RentUp@123', 10);

  await User.findOneAndUpdate(
    { email: 'admin@rentup.example' },
    {
      $setOnInsert: {
        name: 'RentUp Admin',
        email: 'admin@rentup.example',
        phone: '+919000000001',
        passwordHash: devPasswordHash,
        isEmailVerified: true,
        isPhoneVerified: true,
        role: 'ADMIN',
        city: 'Mumbai',
      },
    },
    { upsert: true }
  );

  const owner = await User.findOneAndUpdate(
    { email: 'rohan@rentup.example' },
    {
      $setOnInsert: {
        name: 'Rohan Deshmukh',
        email: 'rohan@rentup.example',
        phone: '+919000000002',
        passwordHash: devPasswordHash,
        isEmailVerified: true,
        isPhoneVerified: true,
        role: 'USER',
        city: 'Mumbai',
        bio: 'Sharing wedding outfits, speakers & weekend gear in Mumbai & Pune.',
        ratingAvg: 4.9,
        ratingCount: 18,
      },
    },
    { new: true, upsert: true }
  );

  await User.findOneAndUpdate(
    { email: 'aarav@rentup.example' },
    {
      $setOnInsert: {
        name: 'Aarav Sharma',
        email: 'aarav@rentup.example',
        phone: '+919000000003',
        passwordHash: devPasswordHash,
        isEmailVerified: true,
        isPhoneVerified: true,
        role: 'USER',
        city: 'Pune',
      },
    },
    { upsert: true }
  );

  // 3. Seed 6 Rich Approved Listings across Mumbai, Pune & Bengaluru (all <= ₹15,000)
  const listings = [
    {
      title: 'Ivory & Gold Embroidered Wedding Sherwani (Size L)',
      description: 'Silk-blend sherwani worn once, freshly dry-cleaned with matching stole and churidar.',
      catSlug: 'clothing-fashion',
      subcategory: 'Sherwanis',
      images: ['/images/sherwani.svg'],
      city: 'Mumbai',
      area: 'Bandra West',
      pickupAddress: 'Hill Road, Bandra West, Mumbai 400050 (Seed Example)',
      condition: 'NEW_LIKE',
      replacementValue: 8500,
      rentalPrice: 650,
      securityDeposit: 2000,
      includedAccessories: ['Matching stole', 'Cream churidar', 'Garment cover'],
      isFeatured: true,
      ratingAvg: 4.9,
      ratingCount: 12,
    },
    {
      title: 'Terracotta Rose Festive Lehenga & Dupatta (Size M)',
      description: 'Lightweight georgette lehenga with mirror and zari accents — ideal for mehendi & weddings.',
      catSlug: 'clothing-fashion',
      subcategory: 'Lehengas',
      images: ['/images/lehenga.jpg'],
      city: 'Pune',
      area: 'Koregaon Park',
      pickupAddress: 'Lane 6, Koregaon Park, Pune 411001 (Seed Example)',
      condition: 'EXCELLENT',
      replacementValue: 12000,
      rentalPrice: 850,
      securityDeposit: 2800,
      includedAccessories: ['Embroidered blouse', 'Net dupatta', 'Storage pouch'],
      isFeatured: true,
      ratingAvg: 4.8,
      ratingCount: 9,
    },
    {
      title: 'Portable Matte-Black Bluetooth Party Speaker (40W)',
      description: '40W stereo sound with 12-hour battery and IPX5 splash resistance. Eligible affordable electronics.',
      catSlug: 'electronics-gadgets',
      subcategory: 'Bluetooth speakers',
      images: ['/images/speaker.jpg'],
      city: 'Bengaluru',
      area: 'Indiranagar',
      pickupAddress: '100 Feet Road, Indiranagar, Bengaluru 560038 (Seed Example)',
      condition: 'EXCELLENT',
      replacementValue: 9500,
      rentalPrice: 450,
      securityDeposit: 2000,
      includedAccessories: ['USB-C cable', 'AUX cable', 'Carry sleeve'],
      isFeatured: true,
      ratingAvg: 4.8,
      ratingCount: 15,
    },
    {
      title: 'Compact Full-HD Mini LED Projector for Movie Nights',
      description: 'Crisp 1080p-input portable mini projector with HDMI & USB inputs for balcony screenings.',
      catSlug: 'electronics-gadgets',
      subcategory: 'Mini projectors',
      images: ['/images/projector.jpg'],
      city: 'Bengaluru',
      area: 'HSR Layout',
      pickupAddress: 'Sector 2, HSR Layout, Bengaluru 560102 (Seed Example)',
      condition: 'NEW_LIKE',
      replacementValue: 11500,
      rentalPrice: 550,
      securityDeposit: 2500,
      includedAccessories: ['Remote control', 'Power adapter', 'HDMI cable', 'Hard case'],
      isFeatured: true,
      ratingAvg: 4.9,
      ratingCount: 8,
    },
    {
      title: '2-Person Waterproof Camping Dome Tent + Sleeping Mat',
      description: 'Easy 10-minute pitch tent with rainfly, mosquito mesh, pegs, and folded foam mat.',
      catSlug: 'travel-outdoor',
      subcategory: 'Tents',
      images: ['/images/tent.jpg'],
      city: 'Pune',
      area: 'Baner',
      pickupAddress: 'High Street, Baner, Pune 411045 (Seed Example)',
      condition: 'GOOD',
      replacementValue: 6800,
      rentalPrice: 350,
      securityDeposit: 1500,
      includedAccessories: ['Rainfly', '8 tent pegs & ropes', 'Foam mat', 'Carry sack'],
      isFeatured: true,
      ratingAvg: 4.7,
      ratingCount: 11,
    },
    {
      title: 'Natural Spruce Acoustic Guitar + Padded Gig Bag',
      description: 'Warm dreadnought guitar with fresh bronze strings for college fests & open-mic nights.',
      catSlug: 'musical-instruments',
      subcategory: 'Guitars',
      images: ['/images/guitar.jpg'],
      city: 'Mumbai',
      area: 'Powai',
      pickupAddress: 'Hiranandani Gardens, Powai, Mumbai 400076 (Seed Example)',
      condition: 'EXCELLENT',
      replacementValue: 9200,
      rentalPrice: 380,
      securityDeposit: 1800,
      includedAccessories: ['Padded gig bag', 'Capo', '3 picks', 'Clip-on tuner'],
      isFeatured: true,
      ratingAvg: 5.0,
      ratingCount: 7,
    },
  ];

  for (const item of listings) {
    const cat = categoryMap[item.catSlug];
    if (!cat) continue;
    await Listing.findOneAndUpdate(
      { title: item.title, owner: owner._id },
      {
        $setOnInsert: {
          owner: owner._id,
          title: item.title,
          description: item.description,
          category: cat._id,
          subcategory: item.subcategory,
          images: item.images,
          location: { city: item.city, area: item.area, pickupAddress: item.pickupAddress },
          condition: item.condition,
          replacementValue: item.replacementValue,
          rentalPrice: item.rentalPrice,
          rentalPriceUnit: 'DAY',
          securityDeposit: item.securityDeposit,
          includedAccessories: item.includedAccessories,
          status: 'ACTIVE',
          isFeatured: item.isFeatured,
          ratingAvg: item.ratingAvg,
          ratingCount: item.ratingCount,
        },
      },
      { upsert: true }
    );
  }

  console.log('Seeded 8 categories, 3 dev accounts (password: RentUp@123), and 6 active listings.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
