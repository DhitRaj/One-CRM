import type {
  Customer,
  Conversation,
  Task,
  Product,
  FAQ,
  Policy,
  DocumentItem,
  AIInstructionConfig,
  AutomationRule,
  ActivityItem,
  NotificationItem,
  BusinessProfile
} from '../types';

export const initialBusinessProfile: BusinessProfile = {
  name: 'NEXORA HQ — Smart Living Solutions',
  tagline: 'Autonomous AI Operating System for Modern Commerce',
  description: 'Provider of premium connected smart workplace and IoT home office automation solutions with 24/7 client care.',
  industry: 'Hardware & Smart Workplace Technology',
  hours: 'Mon – Fri: 08:30 – 18:30 (EST), Sat: 10:00 – 15:00',
  email: 'concierge@nexorabrain.io',
  phone: '+1 (888) 492-6396',
  address: '450 Lexington Ave, Suite 1400, New York, NY 10017',
  website: 'https://nexorabrain.io',
  timeZone: 'America/New_York (EST)'
};

export const initialCustomers: Customer[] = [
  {
    id: 'cust-1',
    name: 'Sarah Jenkins',
    email: 'sarah.j@meridianlaw.com',
    phone: '+1 (555) 234-8901',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    company: 'Meridian Law Partners',
    sourceChannel: 'whatsapp',
    status: 'vip',
    intent: 'high',
    assignedTo: 'Alex Morgan',
    createdAt: '2026-10-12',
    lastInteraction: '12 mins ago',
    tags: ['Corporate Client', 'Enterprise Suite', 'Decision Maker'],
    notes: [
      {
        id: 'note-1',
        author: 'Alex Morgan',
        text: 'Met at NYC Tech Summit. Looking to equip 4 conference rooms with Nexora Smart Acoustic pods.',
        createdAt: '2026-11-18 14:20'
      },
      {
        id: 'note-2',
        author: 'AI Brain Assistant',
        text: 'Customer confirmed boardroom acoustic inspection scheduled for Tuesday 10:00 AM.',
        createdAt: '2026-11-20 09:15'
      }
    ],
    memory: {
      preferences: ['Prefers WhatsApp for fast approvals', 'Requires itemized invoiced PDF with Net-30 terms', 'Requires silent weekend installation'],
      productsInterested: ['Nexora Audio Pod Pro', 'Acoustic Wall Panels v2', 'Enterprise Controller License'],
      previousQuestions: ['Is local hardware gateway compliant with ISO 27001?', 'Can soundproofing be installed over existing drywall without permits?'],
      commitments: ['Send revised quote with 8% corporate discount by Friday 4 PM', 'Deliver acoustic sample swatches to Lexington office'],
      lastSummary: 'Discussed final pricing for 4 acoustic conference setups. Approved initial scope, waiting for signed proposal.',
      outstandingIssues: ['Verify if building service elevator is available after 7 PM on Friday.']
    }
  },
  {
    id: 'cust-2',
    name: 'Marcus Vance',
    email: 'm.vance@elevatecap.io',
    phone: '+1 (555) 789-1022',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    company: 'Elevate Capital',
    sourceChannel: 'call',
    status: 'lead',
    intent: 'high',
    assignedTo: 'Elena Rostova',
    createdAt: '2026-11-04',
    lastInteraction: '45 mins ago',
    tags: ['High Value', 'Urgent Inquiry', 'Phone Lead'],
    notes: [
      {
        id: 'note-3',
        author: 'AI Voice Transcriber',
        text: 'Inbound 4-minute call: Requested express quote for private trading floor environmental sensor hub.',
        createdAt: '2026-11-21 11:32'
      }
    ],
    memory: {
      preferences: ['Only direct calls or calendar invites', 'Needs sub-second sensor updates for temperature & CO2'],
      productsInterested: ['OmniSensor Matrix Ultra', 'Wall Display Hub X'],
      previousQuestions: ['What is the battery backup duration in case of power brownout?'],
      commitments: ['Callback scheduled for today at 3:30 PM with hardware lead'],
      lastSummary: 'Expressed strong interest in trading floor monitoring package. Budget approved up to $45k.',
      outstandingIssues: ['Send firmware technical specs sheet before 3 PM.']
    }
  },
  {
    id: 'cust-3',
    name: 'Chloe Lin',
    email: 'chloe@atelierlumiere.design',
    phone: '+1 (555) 412-9988',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    company: 'Atelier Lumière Interiors',
    sourceChannel: 'instagram',
    status: 'active',
    intent: 'medium',
    assignedTo: 'Alex Morgan',
    createdAt: '2026-09-19',
    lastInteraction: '2 hours ago',
    tags: ['Architect / Designer', 'Repeat Buyer', 'Social Referral'],
    notes: [
      {
        id: 'note-4',
        author: 'Alex Morgan',
        text: 'Design partner who specs our architectural fixtures into luxury residential projects.',
        createdAt: '2026-10-02 11:00'
      }
    ],
    memory: {
      preferences: ['Prefers Matte Black and Anodized Brass finishes', 'Requires 3D CAD / BIM files for Revit'],
      productsInterested: ['Minimalist Linear Luminaire v3', 'Smart Kinetic Dimmer switch'],
      previousQuestions: ['Are dimmers compatible with Lutron HomeWorks QS?'],
      commitments: ['Furnish trade discount coupon code for upcoming Tribeca penthouse remodel'],
      lastSummary: 'Asked for finish samples for client presentation next Monday.',
      outstandingIssues: []
    }
  },
  {
    id: 'cust-4',
    name: 'David Zhao',
    email: 'dzhao@quantumsys.tech',
    phone: '+1 (555) 601-3344',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    company: 'Quantum Systems',
    sourceChannel: 'email',
    status: 'churn_risk',
    intent: 'complaint',
    assignedTo: 'Devin Cole',
    createdAt: '2026-08-11',
    lastInteraction: '3 hours ago',
    tags: ['Escalated', 'Hardware Glitch', 'Requires Manager'],
    notes: [
      {
        id: 'note-5',
        author: 'Devin Cole',
        text: 'Customer reported intermittent Zigbee mesh drops on second floor gateway after 2.4 firmware update.',
        createdAt: '2026-11-21 09:40'
      }
    ],
    memory: {
      preferences: ['Prefers email correspondence with ticket ID', 'Very technical CTO persona'],
      productsInterested: ['Gateway Controller Pro'],
      previousQuestions: ['Why did v2.4 patch alter the channel frequency hopping algorithm?'],
      commitments: ['Field engineer dispatch approved for replacement unit if log review confirms hardware flaw'],
      lastSummary: 'Unhappy with firmware regression. Requested engineer phone review within 4 hours.',
      outstandingIssues: ['Firmware rollback package must be verified and delivered.']
    }
  },
  {
    id: 'cust-5',
    name: 'Amara Okafor',
    email: 'amara@solargreenholdings.com',
    phone: '+1 (555) 919-4412',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    company: 'SolarGreen Holdings',
    sourceChannel: 'web',
    status: 'lead',
    intent: 'high',
    assignedTo: 'Alex Morgan',
    createdAt: '2026-11-20',
    lastInteraction: '10 mins ago',
    tags: ['Web Inbound', 'Commercial Retrofit', 'Quote Pending'],
    notes: [
      {
        id: 'note-6',
        author: 'AI Web Concierge',
        text: 'Engaged through homepage interactive calculator. Projected 12,000 sq ft smart energy retrofit.',
        createdAt: '2026-11-20 16:30'
      }
    ],
    memory: {
      preferences: ['Needs ROI payback breakdown under 24 months', 'Eligible for NYSERDA clean energy state rebate'],
      productsInterested: ['Nexora Energy Optimizer Hub', 'PowerSensor Clamp 300A'],
      previousQuestions: ['Does the system connect to BACnet BMS protocols?'],
      commitments: ['Prepare preliminary commercial retrofit feasibility estimate by end of week'],
      lastSummary: 'Reviewing proposal specs. Very promising opportunity (~$72,000 deployment).',
      outstandingIssues: []
    }
  },
  {
    id: 'cust-6',
    name: 'Julian Hayes',
    email: 'j.hayes@korevent.co',
    phone: '+1 (555) 887-2190',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
    company: 'Kore Event Spaces',
    sourceChannel: 'facebook',
    status: 'active',
    intent: 'support',
    assignedTo: 'Elena Rostova',
    createdAt: '2026-10-30',
    lastInteraction: '1 day ago',
    tags: ['Hospitality', 'Support Request'],
    notes: [
      {
        id: 'note-7',
        author: 'Elena Rostova',
        text: 'Helped Julian configure guest WiFi captive portal sync with smart illumination scenes.',
        createdAt: '2026-11-15 15:10'
      }
    ],
    memory: {
      preferences: ['Contact via Facebook Messenger or text'],
      productsInterested: ['Ambient Lighting Sync Bar'],
      previousQuestions: ['How to assign distinct color themes to scheduled event calendars?'],
      commitments: ['Shared knowledge base video tutorial on calendar triggers'],
      lastSummary: 'Configuration resolved successfully. Happy client.',
      outstandingIssues: []
    }
  }
];

export const initialConversations: Conversation[] = [
  {
    id: 'conv-1',
    customerId: 'cust-1',
    customerName: 'Sarah Jenkins',
    customerAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    customerPhone: '+1 (555) 234-8901',
    customerEmail: 'sarah.j@meridianlaw.com',
    channel: 'whatsapp',
    status: 'needs_attention',
    priority: 'high',
    lastMessageText: 'Can we finalize the order today if you guarantee installation completion by next Friday?',
    lastMessageTimestamp: '12:44 PM',
    unread: true,
    intent: 'high',
    messages: [
      {
        id: 'm-101',
        conversationId: 'conv-1',
        sender: 'customer',
        senderName: 'Sarah Jenkins',
        text: 'Hi Alex, our managing committee just approved the acoustic pod deployment for 4 conference rooms! 🎉',
        timestamp: '12:28 PM',
        channel: 'whatsapp'
      },
      {
        id: 'm-102',
        conversationId: 'conv-1',
        sender: 'ai',
        senderName: 'NEXORA Business Brain (AI)',
        text: 'Wonderful news, Sarah! We have reserved 4 units of the Nexora Audio Pod Pro in Nordic Oak finish with our certified acoustic crew ready. Would you like us to generate the final Net-30 invoice with the 8% corporate partner rate discussed?',
        timestamp: '12:29 PM',
        channel: 'whatsapp',
        tone: 'professional'
      },
      {
        id: 'm-103',
        conversationId: 'conv-1',
        sender: 'customer',
        senderName: 'Sarah Jenkins',
        text: 'Can we finalize the order today if you guarantee installation completion by next Friday?',
        timestamp: '12:44 PM',
        channel: 'whatsapp'
      }
    ]
  },
  {
    id: 'conv-2',
    customerId: 'cust-2',
    customerName: 'Marcus Vance',
    customerAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    customerPhone: '+1 (555) 789-1022',
    channel: 'call',
    status: 'open',
    priority: 'high',
    lastMessageText: '[Call Summary & Audio 03:42]: Customer requested quotation for trading floor sensor telemetry array.',
    lastMessageTimestamp: '11:35 AM',
    unread: false,
    intent: 'high',
    messages: [
      {
        id: 'm-201',
        conversationId: 'conv-2',
        sender: 'customer',
        senderName: 'Marcus Vance',
        text: 'Incoming Voice Call (Duration: 03:42). Transcript: "Hi there, calling from Elevate Capital trading floor at 30 Rock. We need an environmental monitoring sensor array installed with sub-second polling for CO2, ambient temperature, and acoustic noise. We have up to $45,000 allocated for this quarter. Can someone call me back at 3:30 today?"',
        timestamp: '11:32 AM',
        channel: 'call',
        isCallAudio: true,
        callDuration: '03:42'
      },
      {
        id: 'm-202',
        conversationId: 'conv-2',
        sender: 'ai',
        senderName: 'NEXORA Call Intelligence',
        text: 'Automated Call Log created. Voice transcript analyzed: High-intent enterprise lead detected ($45k budget). Task "Callback Marcus Vance at 3:30 PM" automatically generated.',
        timestamp: '11:35 AM',
        channel: 'call',
        isInternal: true
      }
    ]
  },
  {
    id: 'conv-3',
    customerId: 'cust-4',
    customerName: 'David Zhao',
    customerAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    customerEmail: 'dzhao@quantumsys.tech',
    channel: 'email',
    status: 'human_required',
    priority: 'high',
    lastMessageText: 'The v2.4 firmware update caused intermittent Zigbee disconnects across our entire 2nd floor.',
    lastMessageTimestamp: '09:40 AM',
    unread: true,
    intent: 'complaint',
    messages: [
      {
        id: 'm-301',
        conversationId: 'conv-3',
        sender: 'customer',
        senderName: 'David Zhao',
        text: 'URGENT: The v2.4 firmware update pushed early this morning broke gateway frequency hopping. Devices are dropping off the mesh every 15 minutes. We need direct engineer escalation immediately or a clean rollback instruction.',
        timestamp: '09:40 AM',
        channel: 'email'
      },
      {
        id: 'm-302',
        conversationId: 'conv-3',
        sender: 'ai',
        senderName: 'NEXORA Business Brain (AI)',
        text: 'Hello David, we sincerely apologize for the disruption this firmware anomaly has caused to your second-floor deployment. I have flagged this ticket with Critical Severity (P1) and alerted our Hardware Reliability Engineer, Devin Cole. Our team has prepared the stable v2.3.9 rollback package. Devin is reviewing your telemetry logs now.',
        timestamp: '09:41 AM',
        channel: 'email',
        tone: 'professional'
      }
    ]
  },
  {
    id: 'conv-4',
    customerId: 'cust-5',
    customerName: 'Amara Okafor',
    customerAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    customerEmail: 'amara@solargreenholdings.com',
    channel: 'web',
    status: 'ai_handled',
    priority: 'medium',
    lastMessageText: 'Could you share the PDF specifications sheet for the Nexora Energy Optimizer Hub?',
    lastMessageTimestamp: '10:15 AM',
    unread: false,
    intent: 'high',
    messages: [
      {
        id: 'm-401',
        conversationId: 'conv-4',
        sender: 'customer',
        senderName: 'Amara Okafor',
        text: 'Hello, we are evaluating commercial IoT energy monitoring for 12,000 sq ft office space.',
        timestamp: '10:10 AM',
        channel: 'web'
      },
      {
        id: 'm-402',
        conversationId: 'conv-4',
        sender: 'ai',
        senderName: 'NEXORA Business Brain (AI)',
        text: 'Welcome Amara! For a 12,000 sq ft facility, our Nexora Energy Optimizer Hub paired with three PowerSensor Clamp 300A sets provides real-time circuit-level metering, BACnet BMS integration, and predictive peak-shaving analytics eligible for NYSERDA rebates.',
        timestamp: '10:11 AM',
        channel: 'web',
        tone: 'friendly'
      },
      {
        id: 'm-403',
        conversationId: 'conv-4',
        sender: 'customer',
        senderName: 'Amara Okafor',
        text: 'Could you share the PDF specifications sheet for the Nexora Energy Optimizer Hub?',
        timestamp: '10:15 AM',
        channel: 'web'
      },
      {
        id: 'm-404',
        conversationId: 'conv-4',
        sender: 'ai',
        senderName: 'NEXORA Business Brain (AI)',
        text: 'Certainly! I have generated the download link for the Nexora Energy Optimizer Hub v3 Technical Datasheet (PDF). I have also forwarded your inquiry to our Commercial Solutions Director, Alex Morgan.',
        timestamp: '10:16 AM',
        channel: 'web',
        tone: 'concise'
      }
    ]
  },
  {
    id: 'conv-5',
    customerId: 'cust-3',
    customerName: 'Chloe Lin',
    customerAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    channel: 'instagram',
    status: 'resolved',
    priority: 'low',
    lastMessageText: 'Thanks so much! The brass samples arrived and the client loves them.',
    lastMessageTimestamp: 'Yesterday',
    unread: false,
    intent: 'medium',
    messages: [
      {
        id: 'm-501',
        conversationId: 'conv-5',
        sender: 'customer',
        senderName: 'Chloe Lin',
        text: 'Hey team! Loving the new Minimalist Linear Luminaire photos you posted on IG. Are sample finish chips available for interior designers?',
        timestamp: 'Yesterday 14:10',
        channel: 'instagram'
      },
      {
        id: 'm-502',
        conversationId: 'conv-5',
        sender: 'human',
        senderName: 'Alex Morgan',
        text: 'Hi Chloe! Yes indeed, we sent a curated finish swatch box directly to your studio in SoHo via courier yesterday.',
        timestamp: 'Yesterday 14:25',
        channel: 'instagram'
      },
      {
        id: 'm-503',
        conversationId: 'conv-5',
        sender: 'customer',
        senderName: 'Chloe Lin',
        text: 'Thanks so much! The brass samples arrived and the client loves them.',
        timestamp: 'Yesterday 17:30',
        channel: 'instagram'
      }
    ]
  },
  {
    id: 'conv-6',
    customerId: 'cust-6',
    customerName: 'Julian Hayes',
    customerAvatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
    channel: 'facebook',
    status: 'resolved',
    priority: 'low',
    lastMessageText: 'Got the schedule working with our evening DJ roster, appreciate the fast help.',
    lastMessageTimestamp: 'Nov 19',
    unread: false,
    intent: 'support',
    messages: [
      {
        id: 'm-601',
        conversationId: 'conv-6',
        sender: 'customer',
        senderName: 'Julian Hayes',
        text: 'Quick question on setting ambient lighting presets for private dining events.',
        timestamp: 'Nov 19 11:00',
        channel: 'facebook'
      },
      {
        id: 'm-602',
        conversationId: 'conv-6',
        sender: 'ai',
        senderName: 'NEXORA Business Brain (AI)',
        text: 'Hi Julian! You can create custom lighting scenes by opening Settings → Lighting Presets → New Scene. Name it "Dining Mood" and toggle Warm 2200K at 35% brightness. Here is a 45-second video guide.',
        timestamp: 'Nov 19 11:01',
        channel: 'facebook',
        tone: 'friendly'
      },
      {
        id: 'm-603',
        conversationId: 'conv-6',
        sender: 'customer',
        senderName: 'Julian Hayes',
        text: 'Got the schedule working with our evening DJ roster, appreciate the fast help.',
        timestamp: 'Nov 19 11:15',
        channel: 'facebook'
      }
    ]
  }
];

export const initialTasks: Task[] = [
  {
    id: 'task-1',
    title: 'Confirm installation crew availability for Meridian Law 4-pod setup',
    customerId: 'cust-1',
    customerName: 'Sarah Jenkins',
    type: 'follow_up',
    priority: 'high',
    dueDate: '2026-11-21',
    status: 'pending',
    assignedUser: 'Alex Morgan',
    createdAt: '2026-11-20 15:00',
    conversationId: 'conv-1'
  },
  {
    id: 'task-2',
    title: 'Executive Callback: Marcus Vance ($45k trading floor sensor array)',
    customerId: 'cust-2',
    customerName: 'Marcus Vance',
    type: 'call_customer',
    priority: 'high',
    dueDate: '2026-11-21',
    status: 'pending',
    assignedUser: 'Elena Rostova',
    createdAt: '2026-11-21 11:35',
    conversationId: 'conv-2'
  },
  {
    id: 'task-3',
    title: 'Dispatch stable v2.3.9 firmware rollback instructions to David Zhao',
    customerId: 'cust-4',
    customerName: 'David Zhao',
    type: 'resolve_complaint',
    priority: 'high',
    dueDate: '2026-11-20',
    status: 'in_progress',
    assignedUser: 'Devin Cole',
    createdAt: '2026-11-21 09:45',
    conversationId: 'conv-3'
  },
  {
    id: 'task-4',
    title: 'Generate formal commercial feasibility quotation for SolarGreen retrofit',
    customerId: 'cust-5',
    customerName: 'Amara Okafor',
    type: 'send_quotation',
    priority: 'medium',
    dueDate: '2026-11-23',
    status: 'pending',
    assignedUser: 'Alex Morgan',
    createdAt: '2026-11-20 16:40',
    conversationId: 'conv-4'
  },
  {
    id: 'task-5',
    title: 'Verify arrival of brass sample palette at Atelier Lumière SoHo studio',
    customerId: 'cust-3',
    customerName: 'Chloe Lin',
    type: 'review_customer',
    priority: 'low',
    dueDate: '2026-11-22',
    status: 'completed',
    assignedUser: 'Alex Morgan',
    createdAt: '2026-11-19 14:30',
    conversationId: 'conv-5'
  },
  {
    id: 'task-6',
    title: 'Quarterly account satisfaction review with Kore Event Spaces',
    customerId: 'cust-6',
    customerName: 'Julian Hayes',
    type: 'review_customer',
    priority: 'low',
    dueDate: '2026-11-28',
    status: 'pending',
    assignedUser: 'Elena Rostova',
    createdAt: '2026-11-18 10:00',
    conversationId: 'conv-6'
  }
];

export const initialProducts: Product[] = [
  {
    id: 'prod-1',
    name: 'Nexora Audio Pod Pro',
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
    name: 'Nexora Energy Optimizer Hub',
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
    question: 'What electrical specifications are required for the Nexora Audio Pod Pro?',
    answer: 'Each pod requires a standard 110V/15A dedicated circuit (or 230V/10A in EMEA). Maximum power consumption with lighting and dual airflow fans running is 65 Watts. A 3-meter grounded power cord exits from the rear base.',
    updatedAt: '2026-11-12',
    tags: ['Installation', 'Electrical', 'Specs']
  },
  {
    id: 'faq-3',
    category: 'Integrations & Cloud',
    question: 'Can Nexora sensors communicate with existing Building Management Systems (BMS)?',
    answer: 'Yes. The Gateway Controller Pro v3 natively exports BACnet IP, Modbus TCP, and MQTT protocols. It seamlessly interfaces with Honeywell, Johnson Controls, and Schneider Electric BMS environments.',
    updatedAt: '2026-11-10',
    tags: ['Integrations', 'BACnet', 'BMS']
  },
  {
    id: 'faq-4',
    category: 'Policies & Warranty',
    question: 'What is the standard warranty period for hardware components?',
    answer: 'All Nexora commercial hardware includes a 24-month comprehensive replacement warranty covering manufacturing defects, electronic components, and internal fans. Extended 5-year coverage is available via Nexora Care+.',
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
    content: `1. Certificate of Insurance (COI): We furnish standard $5M commercial general liability COI naming client property management as additional insured.\n2. Security Clearance: All NEXORA field technicians are background-checked, insured, and wear branded safety identification.\n3. Power Requirements: Clean, uninterrupted power supply must be accessible within 10 feet of assembly location during commissioning.`,
    lastUpdated: '2026-11-08'
  }
];

export const initialDocuments: DocumentItem[] = [
  {
    id: 'doc-1',
    name: 'NEXORA_Product_Catalog_2026_v4.pdf',
    size: '14.2 MB',
    type: 'PDF Document',
    uploadDate: '2026-11-10',
    status: 'processed',
    vectorChunks: 342
  },
  {
    id: 'doc-2',
    name: 'Acoustic_Isolation_Test_Lab_Report_ISO354.pdf',
    size: '5.8 MB',
    type: 'PDF Document',
    uploadDate: '2026-11-12',
    status: 'processed',
    vectorChunks: 128
  },
  {
    id: 'doc-3',
    name: 'Enterprise_Master_Services_Agreement_Template.docx',
    size: '840 KB',
    type: 'Word Document',
    uploadDate: '2026-11-15',
    status: 'processed',
    vectorChunks: 64
  },
  {
    id: 'doc-4',
    name: 'Commercial_Rebate_Incentives_Schedule_2026.xlsx',
    size: '2.1 MB',
    type: 'Spreadsheet',
    uploadDate: '2026-11-18',
    status: 'processed',
    vectorChunks: 92
  },
  {
    id: 'doc-5',
    name: 'Firmware_v2.4.1_Release_Notes_Patch_Summary.pdf',
    size: '1.4 MB',
    type: 'PDF Document',
    uploadDate: '2026-11-21',
    status: 'processing',
    vectorChunks: 38
  }
];

export const initialAIInstructions: AIInstructionConfig = {
  identity: 'NEXORA Business Brain — Intelligent Commercial Concierge',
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

export const initialAutomations: AutomationRule[] = [
  {
    id: 'auto-1',
    name: 'New Inbound Enquiry → Create Customer Record & Notify Owner',
    description: 'When a new message arrives from an unknown phone or email across any channel, automatically parse contact info, create customer profile, and trigger high-priority notification.',
    trigger: 'Incoming message from unrecognized sender',
    action: 'Create Customer in CRM + Push Notification to Alex Morgan',
    status: 'active',
    lastRun: '12 mins ago',
    runsCount: 148,
    successRate: 99.3,
    recentLogs: [
      { id: 'log-1', timestamp: '12:28 PM', status: 'success', details: 'Parsed WhatsApp inquiry from +1 (555) 234-8901 (Sarah Jenkins). Record created.' },
      { id: 'log-2', timestamp: '10:10 AM', status: 'success', details: 'Parsed Web Chat lead from amara@solargreenholdings.com. Tagged #CommercialRetrofit.' }
    ]
  },
  {
    id: 'auto-2',
    name: 'High-Intent Lead Detected → Mark Priority & Auto-Create Follow-Up',
    description: 'When conversation analysis detects buying intent score > 80% or budget mentions, elevate priority to Urgent and generate a scheduled call task.',
    trigger: 'Intent classification = High or Budget mentioned',
    action: 'Set Conversation Priority = High + Create Task with Due Date = Today',
    status: 'active',
    lastRun: '45 mins ago',
    runsCount: 62,
    successRate: 100,
    recentLogs: [
      { id: 'log-3', timestamp: '11:35 AM', status: 'success', details: 'Marcus Vance voice call analyzed ($45k budget). Priority marked High. Task generated.' },
      { id: 'log-4', timestamp: 'Yesterday', status: 'success', details: 'SolarGreen $72k retrofit project identified. Assigned to Alex Morgan.' }
    ]
  },
  {
    id: 'auto-3',
    name: 'Unanswered Conversation Alert → Reminder Escalation',
    description: 'If a customer message has gone unanswered by human or AI for longer than 15 minutes during operating business hours, trigger an alert to the duty manager.',
    trigger: 'Customer message idle for > 15 minutes',
    action: 'Send SMS / Slack alert to Duty Manager + Flag In Box as Needs Attention',
    status: 'active',
    lastRun: '3 hours ago',
    runsCount: 19,
    successRate: 95.0,
    recentLogs: [
      { id: 'log-5', timestamp: '09:55 AM', status: 'success', details: 'Escalation triggered for David Zhao ticket #conv-3 (Firmware P1).' }
    ]
  },
  {
    id: 'auto-4',
    name: 'Customer Complaint Detected → Immediate Executive Escalation',
    description: 'Sentiment analysis identifying severe dissatisfaction, hardware malfunction, or contract dissatisfaction instantly alerts senior management and stops autonomous bot replies.',
    trigger: 'Sentiment = Negative AND Intent = Complaint',
    action: 'Switch Conversation Mode to Human Required + Urgent Alert to C-Suite',
    status: 'active',
    lastRun: '3 hours ago',
    runsCount: 8,
    successRate: 100,
    recentLogs: [
      { id: 'log-6', timestamp: '09:41 AM', status: 'success', details: 'Complaint flag triggered for Quantum Systems gateway incident. Auto-reply paused.' }
    ]
  },
  {
    id: 'auto-5',
    name: 'Follow-Up Task Due → Automated Workspace Notification',
    description: 'Scans all pending tasks every morning at 08:30 AM and notifies assignees of overdue and same-day priority action items.',
    trigger: 'Cron schedule (Every day at 08:30 EST)',
    action: 'Broadcast Morning Agenda & Task Checklist to Workspace Team',
    status: 'active',
    lastRun: 'Today at 08:30 AM',
    runsCount: 310,
    successRate: 100,
    recentLogs: [
      { id: 'log-7', timestamp: '08:30 AM', status: 'success', details: 'Daily brief compiled: 3 high-priority follow-ups dispatched to team members.' }
    ]
  }
];

export const initialActivities: ActivityItem[] = [
  {
    id: 'act-1',
    type: 'message',
    title: 'New WhatsApp message received',
    description: 'Sarah Jenkins requested installation timeline confirmation for 4 acoustic pods.',
    timestamp: '12 mins ago',
    channel: 'whatsapp',
    customerName: 'Sarah Jenkins'
  },
  {
    id: 'act-2',
    type: 'ai_reply',
    title: 'AI Business Brain suggested quote',
    description: 'Generated Net-30 invoice draft with 8% corporate discount for Meridian Law.',
    timestamp: '15 mins ago',
    channel: 'whatsapp',
    customerName: 'Sarah Jenkins'
  },
  {
    id: 'act-3',
    type: 'enquiry',
    title: 'Inbound phone call logged & transcribed',
    description: 'Marcus Vance from Elevate Capital called regarding $45k trading floor sensor telemetry.',
    timestamp: '45 mins ago',
    channel: 'call',
    customerName: 'Marcus Vance'
  },
  {
    id: 'act-4',
    type: 'task_created',
    title: 'Automated task generated',
    description: 'Assigned "Callback Marcus Vance at 3:30 PM" to Elena Rostova.',
    timestamp: '45 mins ago',
    customerName: 'Marcus Vance'
  },
  {
    id: 'act-5',
    type: 'status_change',
    title: 'Conversation escalated to Human Required',
    description: 'David Zhao ticket marked as Complaint (firmware v2.4 mesh regression).',
    timestamp: '3 hours ago',
    channel: 'email',
    customerName: 'David Zhao'
  },
  {
    id: 'act-6',
    type: 'task_completed',
    title: 'Task marked completed',
    description: 'Alex Morgan verified delivery of brass sample swatches to Atelier Lumière SoHo.',
    timestamp: 'Yesterday',
    customerName: 'Chloe Lin'
  }
];

export const initialNotifications: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'High-Intent Lead: Sarah Jenkins',
    description: 'Ready to finalize order for 4 Nexora Audio Pods ($33,960 potential value).',
    timestamp: '12 mins ago',
    read: false,
    type: 'lead',
    targetTab: 'inbox',
    targetId: 'conv-1'
  },
  {
    id: 'notif-2',
    title: 'Executive Callback Scheduled',
    description: 'Marcus Vance (Elevate Capital) requested call at 3:30 PM today.',
    timestamp: '45 mins ago',
    read: false,
    type: 'task',
    targetTab: 'tasks',
    targetId: 'task-2'
  },
  {
    id: 'notif-3',
    title: 'Urgent Issue Escalated',
    description: 'Quantum Systems reported Zigbee dropoffs on second floor after v2.4 update.',
    timestamp: '3 hours ago',
    read: false,
    type: 'urgent',
    targetTab: 'inbox',
    targetId: 'conv-3'
  },
  {
    id: 'notif-4',
    title: 'AI Business Brain Refreshed',
    description: 'New product catalog document indexed (342 vector embeddings generated).',
    timestamp: '5 hours ago',
    read: true,
    type: 'info',
    targetTab: 'brain'
  }
];

export const initialAnalytics = {
  totalConversations: 184,
  newCustomers: 32,
  pendingFollowups: 5,
  highIntentLeads: 14,
  avgResponseTime: '1m 24s',
  unresolvedConversations: 3,
  completedFollowups: 28,
  conversionRate: '24.6%',
  activityByDay: [
    { day: 'Mon', count: 22, aiHandled: 16, humanHandled: 6 },
    { day: 'Tue', count: 28, aiHandled: 21, humanHandled: 7 },
    { day: 'Wed', count: 35, aiHandled: 26, humanHandled: 9 },
    { day: 'Thu', count: 31, aiHandled: 24, humanHandled: 7 },
    { day: 'Fri', count: 42, aiHandled: 33, humanHandled: 9 },
    { day: 'Sat', count: 18, aiHandled: 15, humanHandled: 3 },
    { day: 'Sun', count: 14, aiHandled: 12, humanHandled: 2 }
  ],
  channelDistribution: [
    { channel: 'WhatsApp', percentage: 38, count: 70, color: '#25D366' },
    { channel: 'Website Chat', percentage: 25, count: 46, color: '#635BFF' },
    { channel: 'Email', percentage: 16, count: 29, color: '#0EA5E9' },
    { channel: 'Phone Calls', percentage: 11, count: 20, color: '#F59E0B' },
    { channel: 'Instagram', percentage: 6, count: 11, color: '#E1306C' },
    { channel: 'Facebook', percentage: 4, count: 8, color: '#1877F2' }
  ],
  intentDistribution: [
    { label: 'High Intent Lead', count: 68, percentage: 37, color: '#16A34A' },
    { label: 'Product Inquiry', count: 52, percentage: 28, color: '#635BFF' },
    { label: 'Customer Support', count: 38, percentage: 21, color: '#0EA5E9' },
    { label: 'Complaint / Regression', count: 14, percentage: 8, color: '#DC2626' },
    { label: 'General / Other', count: 12, percentage: 6, color: '#94A3B8' }
  ]
};
