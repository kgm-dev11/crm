import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env'), override: false });
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: false });

const prisma = new PrismaClient();

async function seed() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PROD_SEED !== 'true') {
    throw new Error('Refusing to run demo seed script in production mode.');
  }

  console.log('[seed] Seeding PV Holidays & Trips CRM (idempotent development dataset)...');

  // 1. Roles
  const roleDefs = [
    { name: 'Administrator', description: 'Full system access' },
    { name: 'Sales Manager', description: 'Leads, quotations, bookings, and sales team' },
    { name: 'Travel Consultant', description: 'Customer enquiries, itineraries, and follow-ups' },
    { name: 'Operations Lead', description: 'Suppliers, hotels, vehicles, and vouchers' },
    { name: 'Finance Executive', description: 'Invoices, payments, and expenses' },
  ];

  const roles = {};
  for (const r of roleDefs) {
    roles[r.name] = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
  }

  // 2. Users / Employees
  const userDefs = [
    { email: 'karthik@pvholidays.in', fullName: 'Karthik Rajan', phone: '+91 98400 11201', department: 'Sales', jobTitle: 'Sales Manager', role: 'Sales Manager' },
    { email: 'meera@pvholidays.in', fullName: 'Meera Subramanian', phone: '+91 98400 11202', department: 'Sales', jobTitle: 'Senior Travel Consultant', role: 'Travel Consultant' },
    { email: 'divya@pvholidays.in', fullName: 'Divya Prasad', phone: '+91 98400 11203', department: 'Sales', jobTitle: 'Travel Consultant', role: 'Travel Consultant' },
    { email: 'arjun.ops@pvholidays.in', fullName: 'Arjun Nair', phone: '+91 98400 11204', department: 'Operations', jobTitle: 'Operations Lead', role: 'Operations Lead' },
    { email: 'priya.fin@pvholidays.in', fullName: 'Priya Venkat', phone: '+91 98400 11205', department: 'Finance', jobTitle: 'Finance Executive', role: 'Finance Executive' },
    { email: 'admin@pvholidays.in', fullName: 'Gowtham S.', phone: '+91 98400 11200', department: 'Management', jobTitle: 'Administrator', role: 'Administrator' },
  ];

  const users = {};
  for (const u of userDefs) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, phone: u.phone, department: u.department, jobTitle: u.jobTitle },
      create: { email: u.email, fullName: u.fullName, phone: u.phone, department: u.department, jobTitle: u.jobTitle },
    });
    users[u.email] = user;

    await prisma.userRoleAssignment.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roles[u.role].id } },
      update: {},
      create: { userId: user.id, roleId: roles[u.role].id },
    });
  }

  // 3. Lead Sources
  const sourceDefs = [
    { name: 'WhatsApp', code: 'WHATSAPP' },
    { name: 'Phone', code: 'PHONE' },
    { name: 'Website', code: 'WEBSITE' },
    { name: 'Referral', code: 'REFERRAL' },
    { name: 'Instagram', code: 'INSTAGRAM' },
    { name: 'Walk-in', code: 'WALK_IN' },
    { name: 'Email', code: 'EMAIL' },
  ];

  const sources = {};
  for (const s of sourceDefs) {
    sources[s.name] = await prisma.leadSource.upsert({
      where: { code: s.code },
      update: { name: s.name },
      create: s,
    });
  }

  // 4. Customers & Travellers (consistent with Phase 2 Arun Kumar scenario)
  const customerDefs = [
    {
      customerCode: 'PVC-2026-0041',
      fullName: 'Arun Kumar',
      email: 'arun.kumar@example.in',
      phone: '+91 98401 44210',
      city: 'Chennai',
      state: 'Tamil Nadu',
      preferredDestination: 'Hill Stations',
      preferences: 'Vegetarian meals preferred, family-friendly resorts with mountain view, private AC Innova.',
      note: 'Referred by friend. Quick decision maker on WhatsApp; paid ₹15,000 advance within 24 hours.',
      travellers: [
        { fullName: 'Arun Kumar', age: 38, gender: 'Male', relation: 'Primary', idProofStatus: 'Aadhaar Verified', isChild: false },
        { fullName: 'Kavitha Arun', age: 34, gender: 'Female', relation: 'Spouse', idProofStatus: 'Aadhaar Verified', isChild: false },
        { fullName: 'Roshan Arun', age: 9, gender: 'Male', relation: 'Child', idProofStatus: 'School ID', isChild: true },
        { fullName: 'Meenakshi Devi', age: 62, gender: 'Female', relation: 'Mother', idProofStatus: 'Aadhaar Verified', isChild: false },
      ],
    },
    {
      customerCode: 'PVC-2026-0038',
      fullName: 'Ananya Sharma',
      email: 'ananya.sharma@example.in',
      phone: '+91 98201 77410',
      city: 'Bengaluru',
      state: 'Karnataka',
      preferredDestination: 'Kerala',
      preferences: 'Boutique resorts, private houseboat experience, slow-paced itinerary.',
      note: 'Repeat customer from 2025 Coorg trip.',
      travellers: [
        { fullName: 'Ananya Sharma', age: 31, gender: 'Female', relation: 'Primary', idProofStatus: 'Passport Verified', isChild: false },
        { fullName: 'Siddharth Rao', age: 33, gender: 'Male', relation: 'Spouse', idProofStatus: 'Passport Verified', isChild: false },
      ],
    },
    {
      customerCode: 'PVC-2026-0035',
      fullName: 'Rajesh Khanna',
      email: 'rajesh.khanna@example.in',
      phone: '+91 99002 33890',
      city: 'Hyderabad',
      state: 'Telangana',
      preferredDestination: 'International',
      preferences: '4-star central hotels, Indian breakfast options, airport transfers included.',
      note: 'Travelling with family; requires wheelchair assistance at airport.',
      travellers: [
        { fullName: 'Rajesh Khanna', age: 44, gender: 'Male', relation: 'Primary', idProofStatus: 'Passport Ready', isChild: false },
        { fullName: 'Sunita Khanna', age: 41, gender: 'Female', relation: 'Spouse', idProofStatus: 'Passport Ready', isChild: false },
        { fullName: 'Aarav Khanna', age: 12, gender: 'Male', relation: 'Child', idProofStatus: 'Passport Ready', isChild: true },
        { fullName: 'Riya Khanna', age: 8, gender: 'Female', relation: 'Child', idProofStatus: 'Passport Ready', isChild: true },
      ],
    },
    {
      customerCode: 'PVC-2026-0032',
      fullName: 'Neha Kulkarni',
      email: 'neha.k@example.in',
      phone: '+91 97654 12809',
      city: 'Pune',
      state: 'Maharashtra',
      preferredDestination: 'Bali',
      preferences: 'Private pool villa in Ubud, candle-light dinner, romantic sightseeing.',
      note: 'Honeymoon trip — floral bed decor requested.',
      travellers: [
        { fullName: 'Neha Kulkarni', age: 27, gender: 'Female', relation: 'Primary', idProofStatus: 'Passport Verified', isChild: false },
        { fullName: 'Rohan Kulkarni', age: 29, gender: 'Male', relation: 'Spouse', idProofStatus: 'Passport Verified', isChild: false },
      ],
    },
    {
      customerCode: 'PVC-2026-0029',
      fullName: 'Suresh Iyer',
      email: 'suresh.iyer@example.in',
      phone: '+91 94440 88120',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      preferredDestination: 'South India',
      preferences: 'Clean vegetarian food, senior-friendly hotels with lift access.',
      note: 'Travels every December with extended family.',
      travellers: [
        { fullName: 'Suresh Iyer', age: 56, gender: 'Male', relation: 'Primary', idProofStatus: 'Aadhaar Verified', isChild: false },
        { fullName: 'Padma Iyer', age: 52, gender: 'Female', relation: 'Spouse', idProofStatus: 'Aadhaar Verified', isChild: false },
      ],
    },
  ];

  const customers = {};
  for (const c of customerDefs) {
    const cust = await prisma.customer.upsert({
      where: { customerCode: c.customerCode },
      update: {
        fullName: c.fullName,
        phone: c.phone,
        city: c.city,
        state: c.state,
        preferredDestination: c.preferredDestination,
        preferences: c.preferences,
      },
      create: {
        customerCode: c.customerCode,
        fullName: c.fullName,
        email: c.email,
        phone: c.phone,
        city: c.city,
        state: c.state,
        preferredDestination: c.preferredDestination,
        preferences: c.preferences,
      },
    });
    customers[c.customerCode] = cust;

    const existingTravellers = await prisma.traveller.count({ where: { customerId: cust.id } });
    if (existingTravellers === 0) {
      await prisma.traveller.createMany({
        data: c.travellers.map((t) => ({ ...t, customerId: cust.id })),
      });
    }

    const existingNotes = await prisma.customerNote.count({ where: { customerId: cust.id } });
    if (existingNotes === 0 && c.note) {
      await prisma.customerNote.create({
        data: {
          customerId: cust.id,
          authorId: users['karthik@pvholidays.in'].id,
          content: c.note,
          isPinned: true,
        },
      });
    }
  }

  // 5. Travel Packages
  const packageDefs = [
    {
      packageCode: 'PVP-KL-01',
      name: 'Munnar Misty Hills Family Getaway',
      destination: 'Munnar, Kerala',
      category: 'Family',
      durationDays: 4,
      durationNights: 3,
      startingPrice: '12000.00',
      accommodation: '3★/4★ Tea County or Leaf Munnar (Breakfast included)',
      transportation: 'Private AC Innova Crysta with driver & Cochin airport pickup/drop',
      highlights: ['Eravikulam National Park', 'Mattupetty Dam & Boating', 'Tea Museum', 'Top Station Viewpoint', 'Spice Plantation Walk'],
      description: 'Our bestseller 4-day hill station retreat crafted for families seeking cool tea-garden mornings and comfortable stays in Munnar.',
    },
    {
      packageCode: 'PVP-KL-02',
      name: 'Kerala Backwaters & Hills Classic',
      destination: 'Munnar, Thekkady & Alleppey',
      category: 'Classic',
      durationDays: 6,
      durationNights: 5,
      startingPrice: '22500.00',
      accommodation: '4★ Hill Resort + 1N Private AC Deluxe Houseboat',
      transportation: 'Private AC Sedan / Innova for entire circuit',
      highlights: ['Tea Estates', 'Periyar Lake Cruise', 'Kathakali Show', 'Alleppey Backwater Cruise'],
      description: 'Experience misty tea hills, wildlife reserves, and tranquil Kerala backwaters in one seamless journey.',
    },
    {
      packageCode: 'PVP-TN-03',
      name: 'Ooty & Coorg Coffee Trails',
      destination: 'Ooty & Coorg',
      category: 'Family',
      durationDays: 5,
      durationNights: 4,
      startingPrice: '14500.00',
      accommodation: '3★ Heritage Hill Hotels with breakfast & dinner option',
      transportation: 'Private AC Cab from Coimbatore or Bengaluru',
      highlights: ['Nilgiri Mountain Railway', 'Botanical Gardens', 'Abbey Falls', 'Dubare Elephant Camp'],
      description: 'Twin hill stations blending colonial charm in Ooty with lush coffee estates in Coorg.',
    },
    {
      packageCode: 'PVP-GA-04',
      name: 'Goa Sun & Sand Escape',
      destination: 'North & South Goa',
      category: 'Group',
      durationDays: 4,
      durationNights: 3,
      startingPrice: '13800.00',
      accommodation: '4★ Beach Resort near Calangute / Benaulim',
      transportation: 'Airport transfers + private sightseeing vehicle',
      highlights: ['Aguada Fort', 'Sunset Cruise', 'Baga & Calangute Beaches', 'Water Sports Combo'],
      description: 'Vibrant coastal holiday ideal for friends, couples, and corporate offsite groups.',
    },
    {
      packageCode: 'PVP-INT-05',
      name: 'Bali Romantic Villa Retreat',
      destination: 'Ubud & Seminyak, Bali',
      category: 'Honeymoon',
      durationDays: 6,
      durationNights: 5,
      startingPrice: '68000.00',
      accommodation: 'Private Pool Villa (Ubud) + 4★ Beachfront Resort (Seminyak)',
      transportation: 'Private AC chauffeur throughout stay',
      highlights: ['Uluwatu Kecak Dance', 'Nusa Penida Day Tour', 'Tegallalang Rice Terrace', 'Floating Breakfast'],
      description: 'Curated international honeymoon package with private villas, scenic temples, and island hopping.',
    },
    {
      packageCode: 'PVP-INT-06',
      name: 'Dubai Family Discovery',
      destination: 'Dubai, UAE',
      category: 'International',
      durationDays: 5,
      durationNights: 4,
      startingPrice: '44500.00',
      accommodation: '4★ Hotel in Bur Dubai / Downtown with daily breakfast',
      transportation: 'Airport transfers + excursion coaches',
      highlights: ['Burj Khalifa 124th Floor', 'Desert Safari with BBQ', 'Dhow Cruise Marina', 'Miracle Garden'],
      description: 'Packed family holiday combining modern icons, desert adventure, and easy logistics.',
    },
  ];

  const packages = {};
  for (const p of packageDefs) {
    packages[p.packageCode] = await prisma.travelPackage.upsert({
      where: { packageCode: p.packageCode },
      update: {
        name: p.name,
        destination: p.destination,
        category: p.category,
        startingPrice: p.startingPrice,
        accommodation: p.accommodation,
        transportation: p.transportation,
        highlights: p.highlights,
        description: p.description,
      },
      create: p,
    });
  }

  // 6. Leads
  const leadDefs = [
    {
      referenceCode: 'LD-2026-0412',
      customerName: 'Arun Kumar',
      email: 'arun.kumar@example.in',
      phone: '+91 98401 44210',
      destination: 'Munnar',
      travelDate: new Date('2026-12-26'),
      returnDate: new Date('2026-12-29'),
      adultsCount: 3,
      childrenCount: 1,
      budgetAmount: '48000.00',
      status: 'CONVERTED',
      source: 'WhatsApp',
      customerCode: 'PVC-2026-0041',
      assignee: 'karthik@pvholidays.in',
      notes: '4D/3N family trip to Munnar. Quotation QT-2026-0301 approved for ₹48,000. Advance ₹15,000 received via UPI.',
    },
    {
      referenceCode: 'LD-2026-0415',
      customerName: 'Ananya Sharma',
      email: 'ananya.sharma@example.in',
      phone: '+91 98201 77410',
      destination: 'Alleppey & Kumarakom',
      travelDate: new Date('2027-01-12'),
      returnDate: new Date('2027-01-16'),
      adultsCount: 2,
      childrenCount: 0,
      budgetAmount: '56000.00',
      status: 'QUOTATION_SENT',
      source: 'Referral',
      customerCode: 'PVC-2026-0038',
      assignee: 'karthik@pvholidays.in',
      notes: 'Interested in 1N luxury houseboat + 3N lakefront resort.',
    },
    {
      referenceCode: 'LD-2026-0416',
      customerName: 'Rajesh Khanna',
      email: 'rajesh.khanna@example.in',
      phone: '+91 99002 33890',
      destination: 'Dubai',
      travelDate: new Date('2027-01-22'),
      returnDate: new Date('2027-01-26'),
      adultsCount: 2,
      childrenCount: 2,
      budgetAmount: '185000.00',
      status: 'NEGOTIATION',
      source: 'Website',
      customerCode: 'PVC-2026-0035',
      assignee: 'meera@pvholidays.in',
      notes: 'Reviewing visa fees and Burj Khalifa At The Top tickets.',
    },
    {
      referenceCode: 'LD-2026-0417',
      customerName: 'Priya Murugan',
      email: 'priya.murugan@example.in',
      phone: '+91 98941 55208',
      destination: 'Kodaikanal',
      travelDate: new Date('2027-01-09'),
      returnDate: new Date('2027-01-11'),
      adultsCount: 2,
      childrenCount: 0,
      budgetAmount: '24000.00',
      status: 'NEW',
      source: 'Instagram',
      customerCode: null,
      assignee: 'divya@pvholidays.in',
      notes: 'Enquired via Instagram DM about weekend couple package.',
    },
    {
      referenceCode: 'LD-2026-0418',
      customerName: 'Deepak Shenoy',
      email: 'deepak.shenoy@example.in',
      phone: '+91 97400 88931',
      destination: 'Ooty & Coonoor',
      travelDate: new Date('2027-01-15'),
      returnDate: new Date('2027-01-18'),
      adultsCount: 4,
      childrenCount: 2,
      budgetAmount: '62000.00',
      status: 'CONTACTED',
      source: 'Phone',
      customerCode: null,
      assignee: 'divya@pvholidays.in',
      notes: 'Requested family rooms with bonfire option.',
    },
    {
      referenceCode: 'LD-2026-0419',
      customerName: 'Santhosh Reddy',
      email: 'santhosh.r@example.in',
      phone: '+91 90001 44312',
      destination: 'Goa',
      travelDate: new Date('2027-02-05'),
      returnDate: new Date('2027-02-08'),
      adultsCount: 6,
      childrenCount: 0,
      budgetAmount: '96000.00',
      status: 'QUALIFIED',
      source: 'WhatsApp',
      customerCode: null,
      assignee: 'meera@pvholidays.in',
      notes: 'Friends reunion trip; wants North Goa beach resort & yacht cruise.',
    },
    {
      referenceCode: 'LD-2026-0404',
      customerName: 'Neha Kulkarni',
      email: 'neha.k@example.in',
      phone: '+91 97654 12809',
      destination: 'Bali',
      travelDate: new Date('2026-12-28'),
      returnDate: new Date('2027-01-02'),
      adultsCount: 2,
      childrenCount: 0,
      budgetAmount: '145000.00',
      status: 'CONVERTED',
      source: 'Referral',
      customerCode: 'PVC-2026-0032',
      assignee: 'meera@pvholidays.in',
      notes: 'Honeymoon booking confirmed.',
    },
  ];

  const leads = {};
  for (const l of leadDefs) {
    leads[l.referenceCode] = await prisma.lead.upsert({
      where: { referenceCode: l.referenceCode },
      update: {
        customerName: l.customerName,
        destination: l.destination,
        budgetAmount: l.budgetAmount,
        status: l.status,
      },
      create: {
        referenceCode: l.referenceCode,
        customerName: l.customerName,
        email: l.email,
        phone: l.phone,
        destination: l.destination,
        travelDate: l.travelDate,
        returnDate: l.returnDate,
        adultsCount: l.adultsCount,
        childrenCount: l.childrenCount,
        budgetAmount: l.budgetAmount,
        status: l.status,
        notes: l.notes,
        sourceId: sources[l.source].id,
        customerId: l.customerCode ? customers[l.customerCode].id : null,
        assignedToId: users[l.assignee].id,
      },
    });
  }

  // 7. Arun Kumar Munnar End-to-End Demo Flow (Trip → Itinerary → Quotation → Booking → Payment → Invoice)
  const arun = customers['PVC-2026-0041'];
  const arunTrip = await prisma.trip.upsert({
    where: { tripCode: 'TRP-2026-0181' },
    update: { status: 'CONFIRMED' },
    create: {
      tripCode: 'TRP-2026-0181',
      title: 'Munnar Misty Hills — Arun Kumar Family',
      destination: 'Munnar',
      startDate: new Date('2026-12-26'),
      endDate: new Date('2026-12-29'),
      adultsCount: 3,
      childrenCount: 1,
      status: 'CONFIRMED',
      notes: 'Vegetarian meals preferred. 4D/3N family trip.',
      customerId: arun.id,
      leadId: leads['LD-2026-0412'].id,
      packageId: packages['PVP-KL-01'].id,
    },
  });

  const arunQuotation = await prisma.quotation.upsert({
    where: { quotationNumber: 'QT-2026-0301' },
    update: { totalAmount: '48000.00', status: 'APPROVED' },
    create: {
      quotationNumber: 'QT-2026-0301',
      optionLabel: 'Standard Family Package',
      status: 'APPROVED',
      subtotalAmount: '46000.00',
      marginAmount: '8000.00',
      discountAmount: '0.00',
      taxAmount: '2000.00',
      totalAmount: '48000.00',
      validUntil: new Date('2026-12-20'),
      inclusions: [
        '3 nights stay at Tea County Munnar (2 Deluxe Rooms)',
        'Daily breakfast & dinner (vegetarian options)',
        'Private AC Innova Crysta with driver & Cochin transfers',
        'Eravikulam National Park entry passes & boating',
      ],
      exclusions: ['Airfare / train tickets', 'Personal expenses & lunches'],
      customerId: arun.id,
      tripId: arunTrip.id,
    },
  });

  // Seed Arun Kumar 4D/3N Itinerary if missing
  let arunItinerary = await prisma.itinerary.findFirst({ where: { tripId: arunTrip.id } });
  if (!arunItinerary) {
    arunItinerary = await prisma.itinerary.create({
      data: {
        title: 'Munnar Misty Hills — Arun Kumar Family',
        summary: '4 days / 3 nights private family retreat with tea-garden stay, Eravikulam, Mattupetty, and Top Station.',
        tripId: arunTrip.id,
        packageId: packages['PVP-KL-01'].id,
      },
    });
    const daysData = [
      {
        dayNumber: 1,
        title: 'Arrival at Cochin & Scenic Drive to Munnar',
        hotelName: 'Tea County Munnar (2 Deluxe Rooms)',
        transport: 'Private AC Innova Crysta (Cochin Airport → Munnar, 4 hrs)',
        meals: 'Dinner at Hotel',
        notes: 'Stop at pure-veg restaurant near Adimali for lunch.',
        items: ['Pickup at Cochin Airport (09:30 AM)', 'Cheeyappara & Valara Waterfalls', 'Check-in & tea garden view deck'],
      },
      {
        dayNumber: 2,
        title: 'Munnar Local Sightseeing & Tea Experience',
        hotelName: 'Tea County Munnar (2 Deluxe Rooms)',
        transport: 'Private AC Innova Crysta (Full-day local)',
        meals: 'Breakfast & Dinner',
        notes: 'Eravikulam tickets pre-booked online.',
        items: ['Eravikulam National Park', 'KDHP Tea Museum & tasting', 'Mattupetty Dam & Echo Point', 'Kundala Lake boating'],
      },
      {
        dayNumber: 3,
        title: 'Top Station, Blossom Park & Spice Garden',
        hotelName: 'Tea County Munnar (2 Deluxe Rooms)',
        transport: 'Private AC Innova Crysta (Full-day local)',
        meals: 'Breakfast & Dinner',
        notes: 'Optional Kathakali show in the evening.',
        items: ['Top Station viewpoint', 'Blossom Hydel Park', 'Guided Spice Plantation walk', 'Local market souvenir shopping'],
      },
      {
        dayNumber: 4,
        title: 'Check-out & Return Transfer to Cochin',
        hotelName: 'Check-out 10:00 AM',
        transport: 'Private AC Innova Crysta (Munnar → Cochin Airport)',
        meals: 'Breakfast',
        notes: 'Confirm flight timings 24 hours prior.',
        items: ['Relaxed breakfast & tea-estate photos', 'Drop at Cochin International Airport by 05:00 PM'],
      },
    ];
    for (const d of daysData) {
      const createdDay = await prisma.itineraryDay.create({
        data: {
          itineraryId: arunItinerary.id,
          dayNumber: d.dayNumber,
          title: d.title,
          hotelName: d.hotelName,
          transport: d.transport,
          meals: d.meals,
          notes: d.notes,
        },
      });
      await prisma.itineraryItem.createMany({
        data: d.items.map((title, idx) => ({
          itineraryDayId: createdDay.id,
          type: 'SIGHTSEEING',
          title,
          sortOrder: idx + 1,
        })),
      });
    }
    await prisma.quotation.update({
      where: { id: arunQuotation.id },
      data: { itineraryId: arunItinerary.id },
    });
  }

  // Seed Quotation Items for Arun Kumar if missing
  const existingQtItems = await prisma.quotationItem.count({ where: { quotationId: arunQuotation.id } });
  if (existingQtItems === 0) {
    await prisma.quotationItem.createMany({
      data: [
        { quotationId: arunQuotation.id, category: 'Hotel', description: 'Tea County Munnar — 3N (2 Deluxe Rooms)', quantity: 1, unitCost: '20000.00', totalCost: '20000.00' },
        { quotationId: arunQuotation.id, category: 'Transport', description: 'Private AC Innova Crysta (4 Days + Cochin Transfers)', quantity: 1, unitCost: '10000.00', totalCost: '10000.00' },
        { quotationId: arunQuotation.id, category: 'Activities', description: 'Eravikulam National Park & Mattupetty Boating', quantity: 1, unitCost: '6000.00', totalCost: '6000.00' },
        { quotationId: arunQuotation.id, category: 'Other', description: 'Driver Allowance, Tolls & Permits', quantity: 1, unitCost: '2000.00', totalCost: '2000.00' },
      ],
    });
  }

  const arunBooking = await prisma.booking.upsert({
    where: { bookingReference: 'PVB-2026-0181' },
    update: { totalAmount: '48000.00', status: 'CONFIRMED' },
    create: {
      bookingReference: 'PVB-2026-0181',
      status: 'CONFIRMED',
      totalAmount: '48000.00',
      confirmedAt: new Date('2026-12-17T14:20:00Z'),
      notes: 'Advance ₹15,000 received via UPI. Balance ₹33,000 due before 23 Dec 2026.',
      customerId: arun.id,
      tripId: arunTrip.id,
      quotationId: arunQuotation.id,
    },
  });

  const arunInvoice = await prisma.invoice.upsert({
    where: { invoiceNumber: 'INV-2026-0141' },
    update: { totalAmount: '48000.00', status: 'PARTIALLY_PAID' },
    create: {
      invoiceNumber: 'INV-2026-0141',
      bookingId: arunBooking.id,
      customerId: arun.id,
      status: 'PARTIALLY_PAID',
      subtotalAmount: '46000.00',
      taxAmount: '2000.00',
      discountAmount: '0.00',
      totalAmount: '48000.00',
      dueDate: new Date('2026-12-23'),
      issuedAt: new Date('2026-12-17T14:30:00Z'),
    },
  });

  await prisma.payment.upsert({
    where: { receiptNumber: 'PAY-2026-0091' },
    update: { amount: '15000.00', status: 'VERIFIED' },
    create: {
      receiptNumber: 'PAY-2026-0091',
      bookingId: arunBooking.id,
      invoiceId: arunInvoice.id,
      recordedById: users['priya.fin@pvholidays.in'].id,
      amount: '15000.00',
      method: 'UPI',
      status: 'VERIFIED',
      transactionRef: 'UPI/635298441203',
      paidAt: new Date('2026-12-17T15:10:00Z'),
      notes: 'Advance payment for Arun Kumar Munnar 4D/3N booking.',
    },
  });

  // Seed Arun Kumar Hotel, Vehicle & Operational Checklist if missing
  if ((await prisma.hotelReservation.count({ where: { bookingId: arunBooking.id } })) === 0) {
    await prisma.hotelReservation.create({
      data: {
        bookingId: arunBooking.id,
        hotelName: 'Tea County Munnar',
        roomCategory: 'Deluxe Room (2 Rooms)',
        roomsCount: 2,
        mealPlan: 'Breakfast & Dinner (Pure Veg)',
        checkInDate: new Date('2026-12-26'),
        checkOutDate: new Date('2026-12-29'),
        confirmationNumber: 'TCM-77412',
        status: 'CONFIRMED',
      },
    });
  }

  if ((await prisma.vehicleAssignment.count({ where: { bookingId: arunBooking.id } })) === 0) {
    await prisma.vehicleAssignment.create({
      data: {
        bookingId: arunBooking.id,
        vehicleType: 'Toyota Innova Crysta',
        vehicleNumber: 'KL-06-G-4821',
        driverName: 'Suresh Babu',
        driverPhone: '+91 94471 22890',
        pickupDetails: 'Cochin Airport (COK) · 26 Dec, 09:30 AM',
        dropDetails: 'Cochin Airport (COK) · 29 Dec, 05:00 PM',
      },
    });
  }

  if ((await prisma.operationalTask.count({ where: { bookingId: arunBooking.id } })) === 0) {
    await prisma.operationalTask.createMany({
      data: [
        { bookingId: arunBooking.id, label: 'Advance payment received (₹15,000)', isDone: true, sortOrder: 1 },
        { bookingId: arunBooking.id, label: 'Hotel rooms blocked & confirmation #TCM-77412 received', isDone: true, sortOrder: 2 },
        { bookingId: arunBooking.id, label: 'Innova Crysta & driver assigned', isDone: true, sortOrder: 3 },
        { bookingId: arunBooking.id, label: 'Eravikulam National Park passes reserved', isDone: true, sortOrder: 4 },
        { bookingId: arunBooking.id, label: 'Traveller ID proofs collected (4/4)', isDone: true, sortOrder: 5 },
        { bookingId: arunBooking.id, label: 'Collect remaining balance (₹33,000)', isDone: false, sortOrder: 6 },
        { bookingId: arunBooking.id, label: 'Dispatch final vouchers & driver contact on WhatsApp', isDone: false, sortOrder: 7 },
      ],
    });
  }

  // Also seed a second confirmed booking (Neha Kulkarni — Bali)
  const neha = customers['PVC-2026-0032'];
  const nehaTrip = await prisma.trip.upsert({
    where: { tripCode: 'TRP-2026-0182' },
    update: { status: 'CONFIRMED' },
    create: {
      tripCode: 'TRP-2026-0182',
      title: 'Bali Honeymoon — Neha Kulkarni',
      destination: 'Bali',
      startDate: new Date('2026-12-28'),
      endDate: new Date('2027-01-02'),
      adultsCount: 2,
      childrenCount: 0,
      status: 'CONFIRMED',
      customerId: neha.id,
      leadId: leads['LD-2026-0404'].id,
      packageId: packages['PVP-INT-05'].id,
    },
  });

  const nehaBooking = await prisma.booking.upsert({
    where: { bookingReference: 'PVB-2026-0182' },
    update: { totalAmount: '142800.00', status: 'CONFIRMED' },
    create: {
      bookingReference: 'PVB-2026-0182',
      status: 'CONFIRMED',
      totalAmount: '142800.00',
      confirmedAt: new Date('2026-12-06T10:00:00Z'),
      customerId: neha.id,
      tripId: nehaTrip.id,
    },
  });

  await prisma.payment.upsert({
    where: { receiptNumber: 'PAY-2026-0086' },
    update: { amount: '94800.00', status: 'VERIFIED' },
    create: {
      receiptNumber: 'PAY-2026-0086',
      bookingId: nehaBooking.id,
      recordedById: users['priya.fin@pvholidays.in'].id,
      amount: '94800.00',
      method: 'BANK_TRANSFER',
      status: 'VERIFIED',
      transactionRef: 'NEFT/ICIC0092817',
      paidAt: new Date('2026-12-07T11:30:00Z'),
      notes: 'Advance payment for Bali Honeymoon.',
    },
  });

  // 8. Tasks (only insert if empty for idempotency)
  const existingTasks = await prisma.task.count();
  if (existingTasks === 0) {
    await prisma.task.createMany({
      data: [
        {
          title: 'Collect remaining balance (₹33,000) from Arun Kumar',
          description: 'Send UPI reminder along with Munnar hotel voucher preview.',
          type: 'PAYMENT_FOLLOW_UP',
          status: 'PENDING',
          priority: 'HIGH',
          dueDate: new Date('2026-12-23'),
          referenceRef: 'PVB-2026-0181',
          assignedToId: users['karthik@pvholidays.in'].id,
          customerId: arun.id,
          tripId: arunTrip.id,
        },
        {
          title: 'Share final driver contact & voucher with Arun Kumar',
          description: 'Driver Suresh Babu (+91 94471 22890), Innova Crysta.',
          type: 'WHATSAPP',
          status: 'PENDING',
          priority: 'MEDIUM',
          dueDate: new Date('2026-12-24'),
          referenceRef: 'PVB-2026-0181',
          assignedToId: users['arjun.ops@pvholidays.in'].id,
          customerId: arun.id,
          tripId: arunTrip.id,
        },
        {
          title: 'Follow up with Ananya Sharma on Kerala quotation',
          description: 'Confirm full-time AC upgrade on houseboat.',
          type: 'CALL',
          status: 'PENDING',
          priority: 'HIGH',
          dueDate: new Date('2026-12-20'),
          referenceRef: 'LD-2026-0415',
          assignedToId: users['karthik@pvholidays.in'].id,
          customerId: customers['PVC-2026-0038'].id,
          leadId: leads['LD-2026-0415'].id,
        },
        {
          title: 'Send revised Dubai quotation after discount check',
          description: 'Review ₹4,000 discount with Sales Manager.',
          type: 'EMAIL',
          status: 'OVERDUE',
          priority: 'URGENT',
          dueDate: new Date('2026-12-17'),
          referenceRef: 'LD-2026-0416',
          assignedToId: users['meera@pvholidays.in'].id,
          customerId: customers['PVC-2026-0035'].id,
          leadId: leads['LD-2026-0416'].id,
        },
        {
          title: 'Verify Arun Kumar advance payment (₹15,000 UPI)',
          description: 'Matched bank statement ref UPI/635298441203.',
          type: 'INTERNAL',
          status: 'COMPLETED',
          priority: 'HIGH',
          dueDate: new Date('2026-12-17'),
          completedAt: new Date('2026-12-17T15:15:00Z'),
          referenceRef: 'PVB-2026-0181',
          assignedToId: users['priya.fin@pvholidays.in'].id,
          customerId: arun.id,
          tripId: arunTrip.id,
        },
      ],
    });
  }

  // 9. Suppliers
  await prisma.supplier.upsert({
    where: { code: 'SUP-KL-001' },
    update: {},
    create: {
      code: 'SUP-KL-001',
      name: 'Tea County Munnar (KTDC)',
      category: 'HOTEL',
      contactPerson: 'Hari Krishnan',
      phone: '+91 4865 230460',
      email: 'reservations@teacountymunnar.example',
      city: 'Munnar',
      state: 'Kerala',
      notes: 'Preferred 4★ partner in Munnar.',
    },
  });

  // 10. Activities
  const existingActivities = await prisma.activity.count();
  if (existingActivities === 0) {
    await prisma.activity.createMany({
      data: [
        {
          type: 'payment',
          title: 'Advance payment verified',
          detail: '₹15,000 received via UPI from Arun Kumar (PVB-2026-0181 · Munnar)',
          entityType: 'Booking',
          entityId: arunBooking.id,
          actorId: users['priya.fin@pvholidays.in'].id,
          customerId: arun.id,
        },
        {
          type: 'booking',
          title: 'Quotation approved & converted',
          detail: 'QT-2026-0301 (₹48,000) converted to booking PVB-2026-0181',
          entityType: 'Quotation',
          entityId: arunQuotation.id,
          actorId: users['karthik@pvholidays.in'].id,
          customerId: arun.id,
        },
        {
          type: 'lead',
          title: 'New Instagram enquiry created',
          detail: 'LD-2026-0417 — Priya Murugan · Kodaikanal (₹24,000)',
          entityType: 'Lead',
          entityId: leads['LD-2026-0417'].id,
          actorId: users['divya@pvholidays.in'].id,
        },
        {
          type: 'payment',
          title: 'Advance payment recorded',
          detail: '₹94,800 received via Bank Transfer from Neha Kulkarni (PVB-2026-0182 · Bali)',
          entityType: 'Booking',
          entityId: nehaBooking.id,
          actorId: users['priya.fin@pvholidays.in'].id,
          customerId: neha.id,
        },
      ],
    });
  }

  console.log('[seed] Completed cleanly!');
}

seed()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
