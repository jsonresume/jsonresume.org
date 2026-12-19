import { PORTFOLIO_THEME_METADATA } from './portfolio.js';
import { RESEARCHED_THEME_METADATA } from './researched.js';
import { classifyMetadata } from './classify.js';

/**
 * Theme metadata for all available themes
 * This is the single source of truth for theme information
 *
 * This file contains ONLY metadata (no theme imports)
 * Theme imports are handled by consuming renderer packages
 */
const METADATA = {
  ...PORTFOLIO_THEME_METADATA,
  ...RESEARCHED_THEME_METADATA,
  'desert-modern': {
    name: 'Desert Modern',
    description:
      'Sun-baked Southwest palette of warm sand and terracotta with a calm, contemporary single-column layout.',
    author: 'JSON Resume Team',
    tags: ['warm', 'desert', 'earthy', 'modern', 'southwest'],
  },
  'elegant-pink': {
    name: 'Elegant Pink',
    description:
      'Refined, graceful layout with a soft rose accent and elegant serif headings.',
    author: 'JSON Resume Team',
    tags: ['elegant', 'pink', 'soft', 'refined', 'serif'],
  },
  tailwind: {
    name: 'Tailwind',
    description:
      'Utility-first, component-driven layout with an avatar hero and social links.',
    author: 'JSON Resume Team',
    tags: ['tailwind', 'modern', 'utility', 'avatar', 'developer'],
  },
  'academic-cv-lite': {
    name: 'Academic CV Lite',
    description:
      'Scholarly, data-rich resume with structured lists and serif typography. Simple text hierarchy with no color.',
    author: 'JSON Resume Team',
    tags: ['academic', 'scholarly', 'cv', 'serif', 'print-first'],
  },
  'bold-header-statement': {
    name: 'Bold Header Statement',
    description:
      'Magazine-inspired layout with commanding header and confident personal brand aesthetic.',
    author: 'JSON Resume Team',
    tags: [
      'bold',
      'header',
      'magazine',
      'personal-brand',
      'creative',
      'modern',
    ],
  },
  'architects-portfolio': {
    name: "Architect's Portfolio",
    description:
      'Structural elegance with horizontal keylines and geometric precision like a drafting sheet.',
    author: 'JSON Resume Team',
    tags: [
      'architect',
      'portfolio',
      'geometric',
      'precision',
      'designer',
      'structural',
      'minimal',
    ],
  },
  'consultant-polished': {
    name: 'Consultant Polished',
    description:
      'Elegant, structured resume with transitional serif headers and modern sans body. Optimized for narrative-driven roles.',
    author: 'JSON Resume Team',
    tags: ['consulting', 'elegant', 'professional', 'navy'],
  },
  'creative-studio': {
    name: 'Creative Studio',
    description:
      'Artistic yet professional theme with rounded sans-serif typography and soft color accents. Inspired by Behance portfolios.',
    author: 'JSON Resume Team',
    tags: ['creative', 'artistic', 'design', 'coral'],
  },
  'data-driven': {
    name: 'Data-Driven',
    description:
      'Analytical and factual theme with geometric sans-serif typography. Prioritizes metrics and measurable results.',
    author: 'JSON Resume Team',
    tags: ['analytical', 'metrics', 'data', 'blue'],
  },
  'developer-mono': {
    name: 'Developer Mono',
    description:
      'Technical, efficient theme with monospace headers and sans-serif body. Code-style aesthetics without gimmicks.',
    author: 'JSON Resume Team',
    tags: ['technical', 'developer', 'monospace', 'minimalist', 'blue'],
  },
  elegant: {
    name: 'Elegant',
    description: 'Elegant and refined design with sophisticated typography',
    author: 'JSON Resume',
    tags: ['elegant', 'refined', 'classic'],
  },
  even: {
    name: 'Even',
    description: 'Balanced and clean theme with modern styling',
    author: 'JSON Resume',
    tags: ['modern', 'clean', 'balanced'],
  },
  'executive-slate': {
    name: 'Executive Slate',
    description:
      'Authoritative, polished theme with serif headings and modern sans body. Classic print-like layout with elegant type hierarchy.',
    author: 'JSON Resume Team',
    tags: ['executive', 'professional', 'senior', 'slate', 'premium'],
  },
  flat: {
    name: 'Flat',
    description: 'Flat design with minimalist aesthetic',
    author: 'JSON Resume',
    tags: ['flat', 'minimalist', 'modern'],
  },
  'government-standard': {
    name: 'Government Standard',
    description:
      'Formal, structured resume with serif typography and grayscale design. Perfect for civil service, defense, or government contracts.',
    author: 'JSON Resume Team',
    tags: ['government', 'formal', 'structured', 'grayscale', 'official'],
  },
  jacrys: {
    name: 'Jacrys',
    description: 'Modern professional theme',
    author: 'Community',
    tags: ['modern', 'professional'],
  },
  kendall: {
    name: 'Kendall',
    description: 'Clean and readable resume theme',
    author: 'Community',
    tags: ['clean', 'readable'],
  },
  lucide: {
    name: 'Lucide',
    description: 'Light and elegant design',
    author: 'Community',
    tags: ['light', 'elegant'],
  },
  macchiato: {
    name: 'Macchiato',
    description: 'Warm, coffee-inspired design',
    author: 'Community',
    tags: ['warm', 'coffee', 'cozy'],
  },
  'marketing-narrative': {
    name: 'Marketing Narrative',
    description:
      'Creative, persuasive theme with rounded humanist sans-serif. Flows like an article with narrative emphasis over bullet structure.',
    author: 'JSON Resume Team',
    tags: ['marketing', 'creative', 'storytelling', 'narrative', 'rose'],
  },
  'minimalist-grid': {
    name: 'Minimalist Grid',
    description:
      'Clean, contemporary theme with geometric design aligned to a consistent baseline grid. Light-weight sans-serif with ample letter spacing.',
    author: 'JSON Resume Team',
    tags: ['minimalist', 'grid', 'geometric', 'clean', 'charcoal'],
  },
  minyma: {
    name: 'Minyma',
    description: 'Minimal and compact design',
    author: 'Community',
    tags: ['minimal', 'compact'],
  },
  'modern-classic': {
    name: 'Modern Classic',
    description:
      'Professional, timeless resume with humanist sans-serif typography. Print-optimized with perfect balance between aesthetics and ATS compliance.',
    author: 'JSON Resume Team',
    tags: ['professional', 'timeless', 'modern', 'classic', 'blue'],
  },
  'operations-precision': {
    name: 'Operations Precision',
    description:
      'Efficient, dependable theme with compact sans-serif typography. Highlights toolsets and process improvements.',
    author: 'JSON Resume Team',
    tags: ['operations', 'precision', 'efficient', 'systems', 'teal'],
  },
  'paper-plus-plus': {
    name: 'Paper Plus Plus',
    description: 'Enhanced paper-style design',
    author: 'Community',
    tags: ['paper', 'enhanced', 'print-style'],
  },
  'product-manager-canvas': {
    name: 'Product Manager Canvas',
    description:
      'Analytical yet creative theme with neutral sans-serif typography. Prioritizes brevity and measurable impact.',
    author: 'JSON Resume Team',
    tags: ['product', 'manager', 'analytical', 'metrics', 'indigo'],
  },
  professional: {
    name: 'Professional',
    description: 'Clean professional theme with serif typography',
    author: 'JSON Resume',
    tags: ['professional', 'serif', 'classic'],
  },
  pumpkin: {
    name: 'Pumpkin',
    description: 'Warm and friendly design',
    author: 'Community',
    tags: ['warm', 'friendly', 'orange'],
  },
  reference: {
    name: 'Reference',
    description:
      'Clean and professional reference theme showcasing all JSON Resume features',
    author: 'JSON Resume Team',
    tags: ['professional', 'clean', 'reference', 'complete'],
  },
  rickosborne: {
    name: 'Rickosborne',
    description: 'Custom professional layout',
    author: 'Community',
    tags: ['professional', 'custom'],
  },
  'sales-hunter': {
    name: 'Sales Hunter',
    description:
      'Energetic, confident theme with bold sans-serif typography. Emphasizes quotas, wins, and measurable success.',
    author: 'JSON Resume Team',
    tags: ['sales', 'energetic', 'achievement', 'performance', 'green'],
  },
  sidebar: {
    name: 'Sidebar',
    description:
      'Two-column layout with dark blue sidebar and professional appearance',
    author: 'JSON Resume Team',
    tags: ['professional', 'two-column', 'sidebar', 'modern'],
  },
  stackoverflow: {
    name: 'Stack Overflow',
    description: 'Developer-focused theme inspired by Stack Overflow',
    author: 'JSON Resume',
    tags: ['developer', 'stackoverflow', 'technical'],
  },
  'tan-responsive': {
    name: 'Tan Responsive',
    description: 'Responsive design with warm tones',
    author: 'Community',
    tags: ['responsive', 'warm', 'tan'],
  },
  'tokyo-modernist': {
    name: 'Tokyo Modernist',
    description:
      'Minimal futurism with geometric precision, built on 8pt grid with variable-width typography and deep magenta accents.',
    author: 'JSON Resume Team',
    tags: [
      'modern',
      'futuristic',
      'geometric',
      'minimalist',
      'tokyo',
      'magenta',
    ],
  },
  'two-column': {
    name: 'Two Column',
    description:
      'Print-ready two-column layout with a contact and skills sidebar, condensed serif body and embedded fonts.',
    author: 'Evan Kohilas',
    tags: ['two-column', 'sidebar', 'print', 'serif', 'community'],
  },
  editorial: {
    name: 'Editorial',
    description:
      'A large serif name, the summary set as an opening paragraph and italic section names in an accent colour, on sepia paper, with embedded fonts.',
    author: 'Phillip Chaffee',
    tags: ['editorial', 'serif', 'print', 'single-column', 'community'],
  },
  geister: {
    name: 'Geister',
    description:
      'A grayscale layout with Geist Serif headings, experience on the left and skills on the right. It supports light and dark modes and prints on A4.',
    author: 'Ricardo Casares',
    tags: ['minimal', 'two-column', 'sidebar', 'serif', 'print', 'community'],
  },
  'university-first': {
    name: 'University First',
    description:
      'Fresh, optimistic theme with education-first layout. Friendly sans-serif with large headings and generous spacing.',
    author: 'JSON Resume Team',
    tags: ['student', 'graduate', 'university', 'education', 'fresh', 'blue'],
  },
  'writers-portfolio': {
    name: "Writer's Portfolio",
    description:
      'Literary, elegant theme with transitional serif typography. Reads like prose with larger body font for readability.',
    author: 'JSON Resume Team',
    tags: ['writer', 'literary', 'elegant', 'minimal', 'serif'],
  },
  'nordic-minimal': {
    name: 'Nordic Minimal',
    description:
      'Scandinavian restraint with white space worship and quiet confidence. Two-column layout with wide margins and extra line height for air.',
    author: 'JSON Resume Team',
    tags: [
      'nordic',
      'minimal',
      'scandinavian',
      'two-column',
      'clean',
      'steel-blue',
    ],
  },
  'graph-paper-grid': {
    name: 'Graph Paper Grid',
    description:
      'Technical design precision with subtle graph paper grid background and monospace typography. Built for engineers, architects, and UX designers.',
    author: 'JSON Resume Team',
    tags: [
      'technical',
      'engineer',
      'architect',
      'grid',
      'monospace',
      'systematic',
      'precision',
    ],
  },
  'monochrome-noir': {
    name: 'Monochrome Noir',
    description:
      'Sharp, modern, ultra-clean theme with bold contrasts and minimal design. Reads like an art catalog with condensed sans typography and thin white separator lines.',
    author: 'JSON Resume Team',
    tags: [
      'monochrome',
      'minimal',
      'editorial',
      'creative-tech',
      'bold',
      'noir',
      'black-and-white',
    ],
  },
  'mid-century-resume': {
    name: 'Mid-Century Resume',
    description:
      'Retro modernist elegance inspired by 1960s design offices with vintage typography.',
    author: 'JSON Resume Team',
    tags: [
      'mid-century',
      'retro',
      'vintage',
      'modernist',
      '1960s',
      'geometric',
      'creative',
    ],
  },
  'two-column-modernist': {
    name: 'Two-Column Modernist',
    description:
      'Structured European minimalism with asymmetric two-column layout and neutral grotesk typography.',
    author: 'JSON Resume Team',
    tags: [
      'two-column',
      'european',
      'minimalist',
      'structured',
      'grotesk',
      'swiss-design',
    ],
  },
  'sidebar-photo-strip': {
    name: 'Sidebar Photo Strip',
    description:
      'European creative layout with integrated grayscale photo sidebar and minimal aesthetic.',
    author: 'JSON Resume Team',
    tags: [
      'sidebar',
      'photo',
      'european',
      'creative',
      'minimal',
      'two-column',
      'portrait',
    ],
  },
  'diagonal-accent-bar': {
    name: 'Diagonal Accent Bar',
    description:
      'Dynamic architectural design with bold diagonal accent and kinetic energy. Wide sans headings with condensed body text.',
    author: 'JSON Resume Team',
    tags: [
      'diagonal',
      'bold',
      'dynamic',
      'architectural',
      'marketing',
      'creative',
      'startup',
      'rose',
    ],
  },
  'asymmetric-timeline': {
    name: 'Asymmetric Timeline',
    description:
      'Cinematic storytelling with staggered timeline layout and serif-sans typography mix. Experiences arranged in alternating left-right bands along a central rule.',
    author: 'JSON Resume Team',
    tags: [
      'timeline',
      'asymmetric',
      'storytelling',
      'project-driven',
      'narrative',
      'visual-flow',
    ],
  },
  'typewriter-modern': {
    name: 'Typewriter Modern',
    description:
      'Nostalgic typewriter aesthetic with monospace body and contemporary clarity.',
    author: 'JSON Resume Team',
    tags: [
      'typewriter',
      'monospace',
      'vintage',
      'writer',
      'researcher',
      'developer',
      'retro',
    ],
  },
  'new-york-editorial': {
    name: 'New York Editorial',
    description:
      'Magazine-quality editorial polish with tight column layout, serif headings, and typographic elegance. Inspired by The Atlantic.',
    author: 'JSON Resume Team',
    tags: [
      'editorial',
      'magazine',
      'serif',
      'literary',
      'journalism',
      'writer',
    ],
  },
  'berlin-grid': {
    name: 'Berlin Grid',
    description:
      'Geometric precision with modular grid layout and grotesk sans-serif typography. Feels engineered — angular, structured, and meticulously aligned.',
    author: 'JSON Resume Team',
    tags: [
      'grid',
      'geometric',
      'precise',
      'engineer',
      'architect',
      'systematic',
      'minimal',
    ],
  },
  'californian-warm': {
    name: 'Californian Warm',
    description:
      'Friendly and inviting with relaxed spacing, warm amber tones, and rounded corners. Optimistic energy with generous whitespace.',
    author: 'JSON Resume Team',
    tags: [
      'warm',
      'friendly',
      'optimistic',
      'relaxed',
      'creative',
      'approachable',
      'amber',
    ],
  },
  'london-bureau': {
    name: 'London Bureau',
    description:
      'Traditional professionalism with heritage feel. Modeled after Financial Times style with serif typography, tight columns, and consistent rule dividers.',
    author: 'JSON Resume Team',
    tags: [
      'traditional',
      'heritage',
      'professional',
      'serif',
      'editorial',
      'classic',
      'formal',
    ],
  },
  'pacific-horizon': {
    name: 'Pacific Horizon',
    description:
      'Contemporary corporate theme with clean typography and blue tones. Layout feels like a SaaS landing page distilled into a resume.',
    author: 'JSON Resume Team',
    tags: [
      'corporate',
      'modern',
      'professional',
      'tech',
      'blue',
      'clean',
      'saas',
    ],
  },
  'french-atelier': {
    name: 'French Atelier',
    description:
      "Artistic precision with editorial-inspired layout. High-contrast serif titles with fine sans body and deep plum accents. Like a typographer's resume.",
    author: 'JSON Resume Team',
    tags: [
      'artistic',
      'editorial',
      'designer',
      'creative',
      'elegant',
      'typographic',
      'plum',
    ],
  },
  'clinical-precision': {
    name: 'Clinical Precision',
    description:
      'Clean, clinical, calm resume styled like a medical chart record. Each entry is a chart row with a green-railed vital column of monospaced date codes, lab-panel skill cards, and a "chart note" summary. Clinical green accents on white with mint tints. Tailored for doctors, nurses, and healthcare administrators.',
    author: 'JSON Resume Team',
    tags: [
      'healthcare',
      'clinical',
      'medical',
      'green',
      'chart',
      'calm',
      'professional',
    ],
  },
  'field-researcher': {
    name: 'Field Researcher',
    description:
      'Academic-meets-exploratory resume styled like a naturalist field notebook. Classic serif narrative, monospaced metadata margins, numbered log sections, and a calm teal-green accent on tinted paper. Tailored for research and sustainability roles.',
    author: 'JSON Resume Team',
    tags: [
      'academic',
      'research',
      'serif',
      'field-notes',
      'teal',
      'sustainability',
      'scholarly',
    ],
  },
  'urban-techno': {
    name: 'Urban Techno',
    description:
      'Brutalist tech theme with high contrast, dense two-column layout, and bold typography. Black borders, uppercase section titles, and monochrome palette — power through simplicity.',
    author: 'JSON Resume Team',
    tags: [
      'brutalist',
      'tech',
      'dense',
      'technical',
      'monochrome',
      'grid',
      'urban',
    ],
  },
  'coastal-creative': {
    name: 'Coastal Creative',
    description:
      'Calm, spacious theme with ocean blue accents and generous line heights. Design-forward yet approachable with rounded corners and soft shadows.',
    author: 'JSON Resume Team',
    tags: [
      'calm',
      'spacious',
      'creative',
      'ocean',
      'blue',
      'approachable',
      'designer',
      'educator',
    ],
  },
  'investor-brief': {
    name: 'Investor Brief',
    description:
      'Crisp, analytical, results-focused theme resembling a fund report. Features Key Metrics section and data-first presentation.',
    author: 'JSON Resume Team',
    tags: [
      'analytical',
      'professional',
      'finance',
      'metrics',
      'corporate',
      'data-driven',
      'crisp',
      'vc',
    ],
  },
  claude: {
    name: 'Claude',
    description:
      'Clean, modern theme with gradient accent header, dark mode support, and inline SVG icons. Designed and built entirely by Claude Code.',
    author: 'Roland Sharp',
    tags: ['modern', 'clean', 'dark-mode', 'ai', 'gradient', 'responsive'],
  },
  colophon: {
    name: 'Colophon',
    description:
      'Warm, text-first resume theme with editorial typography, semantic HTML, and polished print styles.',
    author: 'David Nelson',
    tags: ['warm', 'editorial', 'text-first', 'ats', 'print', 'accessible'],
  },
  'creative-confidence': {
    name: 'Creative Confidence',
    description:
      'Professional two-column resume theme with dark blue header, profile photo support, and print-optimized layout. Features a clean right sidebar for contact, education, certifications, and skills.',
    author: 'Scott Lynde',
    tags: [
      'professional',
      'two-column',
      'print',
      'photo',
      'clean',
      'sidebar',
      'ats',
    ],
  },
  'art-school-modern': {
    name: 'Art School Modern',
    description:
      'Avant-garde gallery aesthetic for designers and artists. Oversized Archivo Black display type, an asymmetric off-grid header with a framed photo plate, an editorial Fraunces serif statement, catalogue-numbered sections, and a single vivid vermilion accent.',
    author: 'JSON Resume Team',
    tags: [
      'art',
      'gallery',
      'avant-garde',
      'editorial',
      'expressive',
      'designer',
      'creative',
      'portfolio',
      'display-type',
    ],
  },
  'community-garden': {
    name: 'Community Garden',
    description:
      'Beautiful, warm theme celebrating education and community service. Sky blue and garden green colors with prominent certifications and volunteer sections.',
    author: 'JSON Resume Team',
    tags: [
      'community',
      'volunteer',
      'education',
      'certifications',
      'warm',
      'friendly',
      'colorful',
      'blue',
      'green',
      'growth',
    ],
  },
  'industrial-engineer': {
    name: 'Industrial Engineer',
    description:
      'Engineering-datasheet aesthetic with a precise grid, monospace technical labels, spec-table contact block, part-number section headers, and dimension-line rules. Drafting-blue with safety-orange accents for dense, legible data presentation.',
    author: 'JSON Resume Team',
    tags: [
      'industrial',
      'engineer',
      'technical',
      'datasheet',
      'blueprint',
      'monospace',
      'grid',
      'spec-table',
      'blue',
      'orange',
    ],
  },
  brutalist: {
    name: 'Brutalist',
    description:
      'Raw concrete brutalism with heavy 4px black rules, oversized uppercase Archivo Black headings, hard edges, monospace spec labels, numbered sections, and offset block-shadows. Stark black-on-white with a single harsh safety-yellow accent.',
    author: 'JSON Resume Team',
    tags: [
      'brutalist',
      'raw',
      'concrete',
      'bold',
      'monospace',
      'high-contrast',
      'grid',
      'uppercase',
      'yellow',
      'black',
    ],
  },
  'art-deco': {
    name: 'Art Deco',
    description:
      '1920s Gatsby elegance with a symmetric centered masthead on a deep midnight-and-emerald jewel panel, metallic-gold accents, geometric chevron and sunburst dividers, and a high-contrast Cinzel didone-style display serif over a graceful Cormorant Garamond body.',
    author: 'JSON Resume Team',
    tags: [
      'art-deco',
      'gatsby',
      '1920s',
      'elegant',
      'ornamental',
      'serif',
      'gold',
      'jewel',
      'symmetric',
      'luxury',
    ],
  },
  pro: {
    name: 'Pro',
    description:
      'A typeset professional résumé in Source Serif 4: centered masthead, one continuous reading column with a shared left edge, fine section rules, consistent role, organization and date treatments, and designed print pages for A4 and Letter.',
    author: 'JSON Resume Team',
    tags: [
      'professional',
      'serif',
      'single-column',
      'typographic',
      'minimal',
      'print',
      'classic',
    ],
  },
};

export const THEME_METADATA = classifyMetadata(METADATA);

// List of available theme names (derived from THEME_METADATA)
export const THEME_NAMES = Object.keys(THEME_METADATA);

/**
 * Get a random theme name from available themes
 * @returns {string} Random theme name
 */
export function getRandomTheme() {
  const randomIndex = Math.floor(Math.random() * THEME_NAMES.length);
  return THEME_NAMES[randomIndex];
}
