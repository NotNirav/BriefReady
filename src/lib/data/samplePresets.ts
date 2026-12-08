import type { ProjectDomain } from "../core/schemas";

export interface SamplePreset {
  id: string;
  label: string;
  channel: string;
  domain: ProjectDomain;
  clientPersona: string;
  description: string;
  expectedVagueSignals: string[];
  rawText: string;
  sampleFollowUpReply: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: "whatsapp-web-dev",
    label: "Ultra-Vague WhatsApp Web Dev",
    channel: "WhatsApp",
    domain: "web_dev",
    clientPersona: "Local Artisan Bakery Owner",
    description:
      "Fast-moving informal client chat with subjective aesthetics, an open-ended 'etc.', missing hosting/payment specs, and an ASAP deadline.",
    expectedVagueSignals: [
      "modern",
      "ASAP",
      "clean",
      "simple",
      "similar to",
      "etc.",
      "lightweight",
      "fast",
    ],
    rawText:
      "Hey! Need a modern website for my bakery business ASAP. Should look clean and simple, maybe similar to Blue Bottle Coffee, with online ordering and contact form etc. Keep it lightweight and fast. Let me know when you can start!",
    sampleFollowUpReply:
      "We need 4 pages (Home, Menu, Order, Contact), Stripe checkout for local pickup only, launch target is June 20, and we already have a domain on Namecheap plus product photos ready.",
  },
  {
    id: "saas-ui-ux-email",
    label: "Partial SaaS UI/UX Redesign Email",
    channel: "Email",
    domain: "ui_ux",
    clientPersona: "B2B Analytics Product Lead",
    description:
      "Partially specified product redesign email missing viewport breakpoints, user role matrix, design system handoff format, and board demo date.",
    expectedVagueSignals: ["professional", "user-friendly", "soon", "nice"],
    rawText:
      "Hi team, we want to refresh our analytics dashboard UI so it feels more professional and user-friendly for enterprise customers. Currently users get lost in the reporting tab. Ideally we want clickable prototypes ready soon before our Q3 board demo, mobile support would be nice too.",
    sampleFollowUpReply:
      "Deliverable should be a Figma component library and interactive prototype for desktop first (1440px) with 2 user roles: Admin and Viewer. Board demo is July 15, and final approval is from our Head of Product.",
  },
  {
    id: "coffee-landing-chat",
    label: "Messy Coffee Subscription Landing Page",
    channel: "Slack / Chat",
    domain: "content",
    clientPersona: "DTC Specialty Coffee Founder",
    description:
      "Rambling multi-topic request mixing landing page copywriting, email welcome flows, unconfirmed pricing tiers, and a tight budget constraint.",
    expectedVagueSignals: ["good-looking", "etc.", "tight", "simple"],
    rawText:
      "Hey quick one - launching a specialty coffee subscription box next month. Need punchy landing page copy + email welcome sequence, good-looking layout, clear pricing tiers, FAQ, etc. Tone shouldn't be corporate, keep it warm and tight. Budget is tight too so let's keep scope simple.",
    sampleFollowUpReply:
      "There are 2 subscription tiers ($18/mo single origin and $32/mo roaster's choice), 3 welcome emails, and our founder will provide tasting notes and roast dates by Friday.",
  },
];

export const STRESS_DEMO_PRESET: SamplePreset = {
  id: "contradictory-hinglish-web",
  label: "Contradictions & Hinglish Stress Demo",
  channel: "WhatsApp / Mixed",
  domain: "web_dev",
  clientPersona: "D2C Founder Switching Deadlines Mid-Thread",
  description:
    "Demonstrates deterministic conflict detection across competing dates, tight budget vs. Stripe e-commerce scope, and Hinglish phrasing.",
  expectedVagueSignals: ["modern", "simple", "tight", "ASAP"],
  rawText:
    "Bhai we need a modern & simple e-commerce site with Stripe checkout and user accounts ASAP. Target launch next Friday rakhna, wait actually launch 28 June ko move karna. Budget is tight so keep everything clean.",
  sampleFollowUpReply:
    "Let's lock 28 June as the hard launch date, 5 pages total, and keep Stripe checkout for 12 core products with a fixed $1,800 budget cap.",
};

export function getSamplePresetById(id: string): SamplePreset | undefined {
  if (id === STRESS_DEMO_PRESET.id) {
    return STRESS_DEMO_PRESET;
  }
  return SAMPLE_PRESETS.find((preset) => preset.id === id);
}
