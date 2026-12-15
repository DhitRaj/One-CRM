import type { AIInstructionConfig, BusinessProfile, FAQ, Policy, Product } from '../../../types';

export const initialBusinessProfile: BusinessProfile = {
  name: 'YADAVA HQ — Smart Living Solutions',
  tagline: 'Autonomous AI Operating System for Modern Commerce',
  description: 'Provider of premium connected smart workplace and IoT home office automation solutions with 24/7 client care.',
  industry: 'Hardware & Smart Workplace Technology',
  hours: 'Mon – Fri: 08:30 – 18:30 (EST), Sat: 10:00 – 15:00',
  email: 'concierge@yadavaone.io',
  phone: '+1 (888) 492-6396',
  address: '450 Lexington Ave, Suite 1400, New York, NY 10017',
  website: 'https://yadavaone.io',
  timeZone: 'America/New_York (EST)'
};

export const initialProducts: Product[] = [
  {
    id: 'prod-1',
    name: 'Yadava Audio Pod Pro',
    sku: 'NXR-POD-PRO-01',
    description: 'Sound-isolated acoustic conference cabin with integrated 4K video bar, active noise cancellation, and automated airflow ventilation.',
    price: 8490,
    category: 'Acoustic Architecture',
    availability: 'in_stock',
    features: ['38dB Class-A Acoustic Isolation', 'Built-in High-Flow HEPA Air filtration', 'Motion Sensor Lighting', 'Power & Ethernet Quick Dock']
  },
  {
    id: 'prod-2',
    name: 'OmniSensor Matrix Ultra',
    sku: 'NXR-SNSR-MTX',
    description: 'Commercial IoT environmental array tracking real-time temperature, humidity, CO2 ppm, particulate matter, and acoustic levels.',
    price: 1250,
    category: 'Sensors & Telemetry',
    availability: 'in_stock',
    features: ['Sub-second latency telemetry', 'BACnet & MQTT API integration', '48-hour internal capacitor backup', 'Tamper-resistant enclosure']
  },
  {
    id: 'prod-3',
    name: 'Gateway Controller Pro v3',
    sku: 'NXR-GW-PRO3',
    description: 'High-availability on-premises industrial gateway running local edge AI intelligence and zero-latency device coordination.',
    price: 2890,
    category: 'Hardware Core',
    availability: 'low_stock',
    features: ['Zigbee 3.0 / Thread / Matter bridge', 'Dual Gigabit LAN failover', 'Encrypted Hardware TPM 2.0', 'Local rule execution during WAN outage']
  },
  {
    id: 'prod-4',
    name: 'Yadava Energy Optimizer Hub',
    sku: 'NXR-ENG-HUB',
    description: 'Sub-panel electrical circuit intelligence system with automated peak-shaving scheduling and utility demand-response dispatch.',
    price: 3450,
    category: 'Energy Systems',
    availability: 'in_stock',
    features: ['Up to 48 individual CT channels', '0.5% Revenue-grade accuracy', 'Automatic rebate reporting (NYSERDA/Title 24)', 'Solar inverter coordination']
  },
  {
    id: 'prod-5',
    name: 'Minimalist Linear Luminaire v3',
    sku: 'NXR-LUM-LIN3',
    description: 'Architectural aluminum pendant lighting with circadian spectrum tuning and invisible gesture dimming sensor.',
    price: 980,
    category: 'Architectural Lighting',
    availability: 'in_stock',
    features: ['CRI 98+ full-spectrum daylight matching', 'Matte Black / Anodized Brass finishes', 'Flicker-free 0.1% smooth dimming', 'Direct/Indirect dual optics']
  }
];

export const initialFAQs: FAQ[] = [
  {
    id: 'faq-1',
    category: 'Pricing & Licensing',
    question: 'How does enterprise volume pricing work for multiple office locations?',
    answer: 'We provide tiered discounts starting at 5+ Pod units (8% discount) and 12+ units (15% discount). Enterprise packages also include complimentary on-site acoustic surveys, dedicated project managers, and 3-year priority on-site SLA warranty.',
    updatedAt: '2026-11-15',
    tags: ['Pricing', 'Discounts', 'Enterprise']
  },
  {
    id: 'faq-2',
    category: 'Hardware & Specs',
    question: 'What electrical specifications are required for the Yadava Audio Pod Pro?',
    answer: 'Each pod requires a standard 110V/15A dedicated circuit (or 230V/10A in EMEA). Maximum power consumption with lighting and dual airflow fans running is 65 Watts. A 3-meter grounded power cord exits from the rear base.',
    updatedAt: '2026-11-12',
    tags: ['Installation', 'Electrical', 'Specs']
  },
  {
    id: 'faq-3',
    category: 'Integrations & Cloud',
    question: 'Can Yadava sensors communicate with existing Building Management Systems (BMS)?',
    answer: 'Yes. The Gateway Controller Pro v3 natively exports BACnet IP, Modbus TCP, and MQTT protocols. It seamlessly interfaces with Honeywell, Johnson Controls, and Schneider Electric BMS environments.',
    updatedAt: '2026-11-10',
    tags: ['Integrations', 'BACnet', 'BMS']
  },
  {
    id: 'faq-4',
    category: 'Policies & Warranty',
    question: 'What is the standard warranty period for hardware components?',
    answer: 'All Yadava commercial hardware includes a 24-month comprehensive replacement warranty covering manufacturing defects, electronic components, and internal fans. Extended 5-year coverage is available via Yadava Care+.',
    updatedAt: '2026-10-28',
    tags: ['Warranty', 'Support', 'Legal']
  },
  {
    id: 'faq-5',
    category: 'Delivery & Setup',
    question: 'How long does physical assembly take on site?',
    answer: 'A standard 4-person audio pod takes approximately 90 minutes to assemble by our certified technicians. It requires no structural wall anchoring and can be relocated if you change office leases.',
    updatedAt: '2026-11-01',
    tags: ['Delivery', 'Assembly', 'Timeline']
  }
];

export const initialPolicies: Policy[] = [
  {
    id: 'pol-1',
    title: 'Commercial Refund & Return Policy',
    slug: 'refund',
    summary: '30-day satisfaction guarantee for standard hardware with a 15% restocking fee on custom architectural finishes.',
    content: `1. Standard Stock Items: Clients may initiate a return within 30 days of physical delivery for unused units in original shipping packaging.\n2. Restocking Fee: A standard 15% inspection and repackaging fee applies to opened hardware units.\n3. Custom Finishes: Custom powder-coated or bespoke wood grain pods are non-refundable once production manufacturing begins.\n4. Damaged Shipments: Any shipping transit discrepancies must be recorded on the freight carrier bill of lading within 48 hours of drop-off.`,
    lastUpdated: '2026-10-15'
  },
  {
    id: 'pol-2',
    title: 'Order Cancellation & Schedule Changes',
    slug: 'cancellation',
    summary: 'Notice requirements for cancelling delivery orders or rescheduling certified technician installation dates.',
    content: `1. Cancellation Window: Hardware orders may be canceled without penalty within 72 hours of purchase order execution.\n2. Post-Dispatch: Orders canceled after dispatch from our central distribution hub incur return freight charges.\n3. Installation Rescheduling: Certified on-site installation bookings may be rescheduled free of charge with at least 48 business hours prior notice.\n4. Short-Notice Rescheduling: Rescheduling with less than 24 business hours notice incurs a $250 technician trip fee.`,
    lastUpdated: '2026-10-18'
  },
  {
    id: 'pol-3',
    title: 'Delivery, Freight & White-Glove Staging',
    slug: 'delivery',
    summary: 'Freight protocols, loading dock access specifications, and lift-gate requirements for heavy acoustic assemblies.',
    content: `1. Freight Delivery: All Audio Pods and palletized equipment ship via designated commercial LTL freight with lift-gate service.\n2. Loading Dock Access: Client must guarantee freight elevator or dock access with minimum 84-inch door clearances.\n3. White Glove Delivery: Includes uncrating, room-of-choice placement, complete physical assembly, and debris removal.\n4. Weekend Delivery: Available upon request in metro regions with 10 business days advance reservation.`,
    lastUpdated: '2026-11-02'
  },
  {
    id: 'pol-4',
    title: 'Hardware Limited Warranty & SLA',
    slug: 'warranty',
    summary: 'Two-year advance hardware replacement warranty, 24/7 technical hotline access, and rapid RMA advance swap.',
    content: `1. Warranty Term: 24 months from date of installation covering all electrical, fan, sensor, and structural components.\n2. Advance Hardware Replacement: If remote diagnostics confirm hardware defect, replacement components ship within 24 hours prior to return of defective parts.\n3. Exclusions: Cosmetic scratches caused after handoff, water damage, or electrical surges without surge suppression are excluded.\n4. Firmware Support: All controllers receive guaranteed security patches and firmware stability updates for a minimum of 5 years.`,
    lastUpdated: '2026-11-05'
  },
  {
    id: 'pol-5',
    title: 'Technician Booking & Site Rules',
    slug: 'booking',
    summary: 'Building access regulations, insurance certificates (COI), and technician safety compliance guidelines.',
    content: `1. Certificate of Insurance (COI): We furnish standard $5M commercial general liability COI naming client property management as additional insured.\n2. Security Clearance: All YADAVA field technicians are background-checked, insured, and wear branded safety identification.\n3. Power Requirements: Clean, uninterrupted power supply must be accessible within 10 feet of assembly location during commissioning.`,
    lastUpdated: '2026-11-08'
  }
];

export const initialAIInstructions: AIInstructionConfig = {
  identity: 'YADAVA One — Intelligent Commercial Concierge',
  tone: 'professional',
  generalRules: [
    'Always prioritize customer confidence and speak with authoritative yet courteous expertise.',
    'Quote exact retail prices only from verified product catalog; offer enterprise discounts when quantity exceeds 4 units.',
    'Always ask clarifying questions about room dimensions, electrical setup, and timeline before suggesting specific acoustic models.',
    'Confirm any scheduled technician site visits with time, date, and customer address.'
  ],
  allowedTopics: [
    'Product specifications, dimensions, acoustic decibel ratings, and finish options',
    'General price quotes, corporate tier schedules, and estimated lead times',
    'Warranty guidelines, RMA return process, and standard White-Glove delivery expectations',
    'Energy rebate compliance, BACnet protocol compatibilities, and setup guides'
  ],
  forbiddenTopics: [
    'Never make binding legal promises outside published Master Services Agreements',
    'Do not disclose internal cost margins or confidential supplier partner agreements',
    'Do not provide speculative firmware release dates without engineering sign-off',
    'Do not agree to custom liability waivers without legal review'
  ],
  escalationTriggers: [
    'Customer mentions words: lawsuit, lawyer, dispute, chargeback, or BBB complaint',
    'Customer reports smoke, burnt smell, or physical safety hazard with electrical components',
    'High-intent enterprise lead with budget exceeding $25,000 requesting executive callback',
    'Repeat hardware regression or firmware malfunction affecting more than 3 units'
  ],
  autoReplyChannels: ['whatsapp', 'web', 'instagram', 'facebook', 'email'],
  responseSpeedSeconds: 3
};
