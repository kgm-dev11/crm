// =========================================================================
// PV Holidays & Trips CRM — Phase 7A Quotation Template Registry (OSS)
// Extensible design registry (designed for up to 10+ templates).
// Completely separate from Budget/Comfort/Premium pricing options.
// =========================================================================

export const TEMPLATE_REGISTRY = [
  {
    id: 'luxury-magazine',
    name: 'Luxury Travel Magazine',
    tagline: 'Editorial cover, serif typography & spacious photo spreads',
    bestFor: 'Honeymoons, luxury resorts & premium holidays',
    category: 'Editorial',
    palette: {
      primary: '#1E293B',
      accent: '#B45309',
      surface: '#FAF8F5',
      text: '#0F172A',
      muted: '#64748B',
      border: '#E5DFD3',
    },
    fonts: {
      heading: 'Georgia, "Times New Roman", serif',
      body: '"Segoe UI", system-ui, -apple-system, sans-serif',
    },
    defaultSectionOrder: [
      'cover',
      'welcome',
      'destination_intro',
      'destination_gallery',
      'customer_info',
      'itinerary',
      'hotel_details',
      'room_gallery',
      'transport',
      'meals',
      'activities',
      'inclusions',
      'exclusions',
      'pricing',
      'payment_terms',
      'cancellation_policy',
      'contact',
    ],
  },
  {
    id: 'modern-professional',
    name: 'Modern Professional',
    tagline: 'Clean white A4 layout, blue accents & structured tables',
    bestFor: 'Family trips, corporate tours & general quotations',
    category: 'Corporate',
    palette: {
      primary: '#2563EB',
      accent: '#1D4ED8',
      surface: '#F8FAFC',
      text: '#0F172A',
      muted: '#64748B',
      border: '#E2E8F0',
    },
    fonts: {
      heading: '"Segoe UI", system-ui, -apple-system, sans-serif',
      body: '"Segoe UI", system-ui, -apple-system, sans-serif',
    },
    defaultSectionOrder: [
      'cover',
      'customer_info',
      'itinerary',
      'hotel_details',
      'transport',
      'meals',
      'activities',
      'inclusions',
      'exclusions',
      'pricing',
      'payment_terms',
      'cancellation_policy',
      'contact',
    ],
  },
  {
    id: 'holiday-explorer',
    name: 'Holiday Explorer',
    tagline: 'Vibrant travel cards, photo collages & visual highlights',
    bestFor: 'Sightseeing, family holidays & group tours',
    category: 'Vibrant',
    palette: {
      primary: '#0D9488',
      accent: '#F59E0B',
      surface: '#F0FDFA',
      text: '#0F172A',
      muted: '#475569',
      border: '#CCFBF1',
    },
    fonts: {
      heading: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
      body: '"Segoe UI", system-ui, -apple-system, sans-serif',
    },
    defaultSectionOrder: [
      'cover',
      'destination_intro',
      'destination_gallery',
      'customer_info',
      'itinerary',
      'activities',
      'hotel_details',
      'room_gallery',
      'meals',
      'transport',
      'inclusions',
      'exclusions',
      'pricing',
      'payment_terms',
      'cancellation_policy',
      'contact',
    ],
  },
];

export const TEMPLATE_MAP = Object.fromEntries(TEMPLATE_REGISTRY.map((t) => [t.id, t]));

export const SECTION_LIBRARY = [
  { type: 'cover', label: 'Cover Page', editable: true },
  { type: 'customer_info', label: 'Customer Information', editable: true },
  { type: 'welcome', label: 'Welcome Message', editable: true },
  { type: 'destination_intro', label: 'Destination Introduction', editable: true },
  { type: 'destination_gallery', label: 'Destination Photographs', editable: true, supportsImages: true },
  { type: 'itinerary', label: 'Day-wise Itinerary', editable: true },
  { type: 'hotel_details', label: 'Hotel & Accommodation', editable: true },
  { type: 'room_gallery', label: 'Room Photographs', editable: true, supportsImages: true },
  { type: 'transport', label: 'Transport Details', editable: true },
  { type: 'meals', label: 'Food & Meal Information', editable: true },
  { type: 'activities', label: 'Sightseeing & Activities', editable: true },
  { type: 'inclusions', label: 'Package Inclusions', editable: true },
  { type: 'exclusions', label: 'Package Exclusions', editable: true },
  { type: 'pricing', label: 'Pricing Summary (Backend Locked)', editable: false, lockedFinancial: true },
  { type: 'payment_terms', label: 'Payment Terms', editable: true },
  { type: 'cancellation_policy', label: 'Cancellation Policy', editable: true },
  { type: 'contact', label: 'Contact Information', editable: true },
  { type: 'custom_text', label: 'Custom Text Section', editable: true },
  { type: 'page_break', label: 'Page Break', editable: false },
];

export function listTemplates() {
  return TEMPLATE_REGISTRY;
}

export function getTemplateById(templateId) {
  return TEMPLATE_MAP[templateId] || null;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function listToHtml(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return '<p>To be customized with the customer.</p>';
  }
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

/**
 * Generates initial editable section blocks from customer-safe quotation & itinerary data.
 * NEVER includes supplier purchase costs, unit costs, markup, margin, profit, or internal notes.
 */
export function buildDefaultSections(templateId, quotation, itinerary = null) {
  const template = getTemplateById(templateId) || TEMPLATE_REGISTRY[0];
  const dest = escapeHtml(quotation.destination || 'Your Destination');
  const cust = escapeHtml(quotation.customerName || 'Valued Guest');
  const qtNo = escapeHtml(quotation.number || '');
  const pax = Number(quotation.travellers || 1);

  const hotelItems = (quotation.items || []).filter((i) =>
    /hotel|stay|resort|room|accommodation/i.test(i.category || i.description || '')
  );
  const transportItems = (quotation.items || []).filter((i) =>
    /transport|vehicle|cab|car|transfer|innova|sedan|flight/i.test(i.category || i.description || '')
  );
  const mealItems = (quotation.items || []).filter((i) =>
    /meal|food|breakfast|dinner|lunch/i.test(i.category || i.description || '')
  );
  const activityItems = (quotation.items || []).filter((i) =>
    /activit|sightseeing|tour|ticket|boating|guide/i.test(i.category || i.description || '')
  );

  const itineraryHtml =
    itinerary?.days?.length > 0
      ? itinerary.days
          .map(
            (d) => `
            <h3>Day ${d.dayNumber}: ${escapeHtml(d.title)}</h3>
            <p>${[
              d.hotelName ? `<strong>Stay:</strong> ${escapeHtml(d.hotelName)}` : '',
              d.transport ? `<strong>Transport:</strong> ${escapeHtml(d.transport)}` : '',
              d.meals ? `<strong>Meals:</strong> ${escapeHtml(d.meals)}` : '',
            ]
              .filter(Boolean)
              .join(' &nbsp;|&nbsp; ')}</p>
            ${d.items?.length ? listToHtml(d.items.map((it) => it.title)) : ''}
          `
          )
          .join('')
      : `<p>Detailed day-by-day itinerary for <strong>${dest}</strong> will be finalized upon confirmation.</p>`;

  const builders = {
    cover: {
      title: `${quotation.destination || 'Holiday'} Proposal`,
      html: `<p>Prepared exclusively for <strong>${cust}</strong> · Quotation <strong>${qtNo}</strong></p>`,
      images: [],
    },
    welcome: {
      title: `Dear ${quotation.customerName || 'Guest'},`,
      html: `<p>Thank you for choosing <strong>PV Holidays &amp; Trips</strong>. We are delighted to present this customized travel proposal for <strong>${dest}</strong> for <strong>${pax} travellers</strong>.</p>`,
      images: [],
    },
    destination_intro: {
      title: `Discover ${quotation.destination || 'Your Destination'}`,
      html: `<p>Experience the scenic charm, curated stays, and comfortable private transfers crafted around your travel dates and preferences.</p>`,
      images: [],
    },
    destination_gallery: {
      title: 'Destination Highlights',
      html: `<p>Upload photographs of ${dest} landmarks, landscapes, and experiences.</p>`,
      images: [],
      layout: 'grid-2',
    },
    customer_info: {
      title: 'Trip & Guest Details',
      html: `<p><strong>Guest:</strong> ${cust} &nbsp;|&nbsp; <strong>Destination:</strong> ${dest} &nbsp;|&nbsp; <strong>Travellers:</strong> ${pax}</p>`,
      images: [],
    },
    itinerary: {
      title: 'Day-wise Itinerary',
      html: itineraryHtml,
      images: [],
    },
    hotel_details: {
      title: 'Hotel & Accommodation',
      html: hotelItems.length
        ? listToHtml(hotelItems.map((i) => `${i.category}: ${i.description}`))
        : '<p>Handpicked accommodation arranged per package selection.</p>',
      images: [],
    },
    room_gallery: {
      title: 'Accommodation & Room Gallery',
      html: '<p>Add photographs of selected hotels and room categories.</p>',
      images: [],
      layout: 'grid-2',
    },
    transport: {
      title: 'Transport Arrangements',
      html: transportItems.length
        ? listToHtml(transportItems.map((i) => `${i.category}: ${i.description}`))
        : '<p>Private air-conditioned vehicle with experienced driver and tolls as specified.</p>',
      images: [],
    },
    meals: {
      title: 'Food & Meal Plan',
      html: mealItems.length
        ? listToHtml(mealItems.map((i) => `${i.category}: ${i.description}`))
        : '<p>Daily breakfast included as specified in the package inclusions.</p>',
      images: [],
    },
    activities: {
      title: 'Sightseeing & Activities',
      html: activityItems.length
        ? listToHtml(activityItems.map((i) => `${i.category}: ${i.description}`))
        : '<p>Curated sightseeing experiences included as per itinerary.</p>',
      images: [],
    },
    inclusions: {
      title: 'Package Inclusions',
      html: listToHtml(quotation.inclusions),
      images: [],
    },
    exclusions: {
      title: 'Package Exclusions',
      html: listToHtml(quotation.exclusions),
      images: [],
    },
    pricing: {
      title: 'Price Summary',
      html: '<p>Authoritative customer-facing amounts synced automatically from the backend pricing engine.</p>',
      lockedFinancial: true,
      images: [],
    },
    payment_terms: {
      title: 'Payment Terms',
      html: '<ul><li>Advance payment confirms hotel and transport reservations.</li><li>Remaining balance is payable prior to departure.</li></ul>',
      images: [],
    },
    cancellation_policy: {
      title: 'Cancellation Policy',
      html: '<ul><li>Cancellation charges depend on supplier policies and days remaining before departure.</li><li>Refunds, if applicable, are processed after supplier confirmation.</li></ul>',
      images: [],
    },
    contact: {
      title: 'PV Holidays & Trips',
      html: '<p>We look forward to welcoming you on this memorable journey. Reach out to your travel consultant for any customization requests.</p>',
      images: [],
    },
  };

  return template.defaultSectionOrder.map((type, idx) => ({
    id: `sec-${type}-${idx + 1}`,
    type,
    visible: true,
    ...builders[type],
  }));
}
