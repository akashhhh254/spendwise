import type {
  ContentCategory,
  CreatorRecord,
  CreatorTier,
  DataProvenance,
  HistoricalPost,
  PostFormat,
} from '../../src/shared/types.ts';

export const DEMO_PROVENANCE: DataProvenance = {
  isSynthetic: true,
  sourceLabel: 'Synthetic Demo Dataset (Demo Mode)',
  datasetVersion: 'sw-demo-synth-v1.0',
  note: 'All creator records, historical post metrics, topic series, and INR fees are synthetic development data created to demonstrate the end-to-end SpendWise AI pipeline without external APIs.',
};

// Deterministic Mulberry32 PRNG so ML evaluation & demo results are 100% reproducible
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalNoise(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = Math.max(1e-7, rng());
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export interface RawTopicSeed {
  topicId: string;
  topicName: string;
  relatedCategories: ContentCategory[];
  baseValue: number;
  slopePerWeek: number;
  acceleration: number;
  seasonalityAmp: number;
  volatility: number;
  relevanceKeywords: string[];
  relevanceExplanation: string;
}

export const TOPIC_SEEDS: RawTopicSeed[] = [
  {
    topicId: 'top-uv-filter',
    topicName: 'UV Filter & PA++++ Science',
    relatedCategories: ['Dermatology', 'Skincare'],
    baseValue: 46,
    slopePerWeek: 1.55,
    acceleration: 0.045,
    seasonalityAmp: 4.5,
    volatility: 3.1,
    relevanceKeywords: ['sunscreen', 'spf', 'uv', 'pa++++', 'dermatology', 'skincare', 'protection'],
    relevanceExplanation:
      'Ingredient-literate Indian Gen-Z audiences increasingly inspect UVA/UVB filter ratings before buying daily sunscreen.',
  },
  {
    topicId: 'top-campus-spf',
    topicName: 'Sweat-Resistant Campus SPF',
    relatedCategories: ['Campus Lifestyle', 'Skincare', 'Grooming & Fitness'],
    baseValue: 39,
    slopePerWeek: 1.4,
    acceleration: 0.032,
    seasonalityAmp: 5.5,
    volatility: 3.8,
    relevanceKeywords: ['college', 'campus', 'students', 'sweat', 'humidity', 'commute', 'outdoor', 'sunscreen'],
    relevanceExplanation:
      'Direct fit for college commuters dealing with humid weather and long outdoor hours between lectures.',
  },
  {
    topicId: 'top-gel-matte',
    topicName: 'Zero-White-Cast Gel Sunscreen',
    relatedCategories: ['Skincare', 'Beauty Tutorials', 'Grooming & Fitness'],
    baseValue: 54,
    slopePerWeek: 1.12,
    acceleration: 0.02,
    seasonalityAmp: 3.5,
    volatility: 3.2,
    relevanceKeywords: ['gel', 'matte', 'white cast', 'oily skin', 'sunscreen', 'brown skin', 'texture'],
    relevanceExplanation:
      'High-intent comparison reels testing texture on Indian skin tones consistently drive saves and comment questions.',
  },
  {
    topicId: 'top-derm-reels',
    topicName: 'Derm-Backed 30s Myth Busting',
    relatedCategories: ['Dermatology', 'Wellness', 'Skincare'],
    baseValue: 52,
    slopePerWeek: 0.92,
    acceleration: 0.015,
    seasonalityAmp: 2.8,
    volatility: 2.9,
    relevanceKeywords: ['dermatologist', 'myth', 'clinical', 'authentic', 'science', 'skincare', 'routine'],
    relevanceExplanation:
      'Short clinical explainers build trust quickly when brands need credible audience education without hard selling.',
  },
  {
    topicId: 'top-mineral-chem',
    topicName: 'Mineral vs Chemical SPF Tests',
    relatedCategories: ['Skincare', 'Beauty Tutorials', 'Dermatology'],
    baseValue: 48,
    slopePerWeek: 0.58,
    acceleration: 0.008,
    seasonalityAmp: 2.4,
    volatility: 3.4,
    relevanceKeywords: ['mineral', 'chemical', 'sensitive', 'spf', 'compare', 'sunscreen'],
    relevanceExplanation:
      'Steady mid-funnel comparison format useful for retargeting audiences evaluating active ingredients.',
  },
  {
    topicId: 'top-3step-routine',
    topicName: 'Minimalist 3-Step Hostel Routine',
    relatedCategories: ['Campus Lifestyle', 'Minimalist Fashion', 'Sustainable Living'],
    baseValue: 61,
    slopePerWeek: 0.14,
    acceleration: -0.004,
    seasonalityAmp: 3.2,
    volatility: 2.7,
    relevanceKeywords: ['hostel', 'minimalist', 'budget', 'student', 'routine', 'affordable'],
    relevanceExplanation:
      'Stable baseline format reaching hostel and budget-conscious college shoppers, though growth is maturing.',
  },
  {
    topicId: 'top-heavy-cream',
    topicName: 'Heavy Tinted Cream Hauls',
    relatedCategories: ['Beauty Tutorials', 'Minimalist Fashion'],
    baseValue: 64,
    slopePerWeek: -0.68,
    acceleration: -0.012,
    seasonalityAmp: 2.2,
    volatility: 3.5,
    relevanceKeywords: ['makeup', 'tinted', 'heavy', 'glam', 'haul'],
    relevanceExplanation:
      'Declining engagement share relative to lightweight gel and bare-skin SPF formats in warm Indian climates.',
  },
  {
    topicId: 'top-fragrance-unbox',
    topicName: 'Luxury Fragrance Unboxing',
    relatedCategories: ['Minimalist Fashion', 'Wellness'],
    baseValue: 57,
    slopePerWeek: -0.35,
    acceleration: -0.005,
    seasonalityAmp: 1.9,
    volatility: 3.0,
    relevanceKeywords: ['luxury', 'perfume', 'fragrance', 'unboxing'],
    relevanceExplanation:
      'Low thematic relevance for mass college sunscreen launch; included as a control trend for filtering.',
  },
];

interface CreatorBlueprint {
  id: string;
  cohortLabel: string;
  primaryCategory: ContentCategory;
  secondaryCategories: ContentCategory[];
  tier: CreatorTier;
  region: string;
  language: string;
  followers: number;
  baseViewRate: number; // views per follower
  baseEngRate: number; // engagement rate
  avgFreq: number;
  preferredFormat: PostFormat;
  simulatedFee: number;
  audience18to24: number;
  completeness: number;
  anomalyProfile?: 'like_spike' | 'uniform_eng' | 'follower_mismatch' | 'category_drift';
  brandSafetyNotes: string;
  availableMaxPosts: number;
}

const CREATOR_BLUEPRINTS: CreatorBlueprint[] = [
  { id: 'CR-101', cohortLabel: 'Emerging Skincare Educator · West', primaryCategory: 'Skincare', secondaryCategories: ['Campus Lifestyle'], tier: 'Emerging', region: 'Pune / Mumbai', language: 'English + Hindi', followers: 42000, baseViewRate: 0.72, baseEngRate: 0.068, avgFreq: 2.1, preferredFormat: 'Reel', simulatedFee: 45000, audience18to24: 0.74, completeness: 0.98, brandSafetyNotes: 'Consistent ingredient reviews; zero prior policy warnings.', availableMaxPosts: 3 },
  { id: 'CR-102', cohortLabel: 'Clinical Derm Resident · South', primaryCategory: 'Dermatology', secondaryCategories: ['Skincare'], tier: 'Mid-Tier', region: 'Bengaluru', language: 'English', followers: 138000, baseViewRate: 0.49, baseEngRate: 0.056, avgFreq: 1.6, preferredFormat: 'Short Video', simulatedFee: 115000, audience18to24: 0.61, completeness: 1.0, brandSafetyNotes: 'Evidence-led captions; clear sponsorship disclosures.', availableMaxPosts: 2 },
  { id: 'CR-103', cohortLabel: 'Campus Routine Vlogger · North', primaryCategory: 'Campus Lifestyle', secondaryCategories: ['Skincare', 'Minimalist Fashion'], tier: 'Emerging', region: 'Delhi NCR', language: 'Hinglish', followers: 54000, baseViewRate: 0.66, baseEngRate: 0.063, avgFreq: 2.4, preferredFormat: 'Reel', simulatedFee: 52000, audience18to24: 0.86, completeness: 0.96, brandSafetyNotes: 'Strong college hostel reach; natural brand integrations.', availableMaxPosts: 3 },
  { id: 'CR-104', cohortLabel: 'Sun-Care Texture Tester · West', primaryCategory: 'Skincare', secondaryCategories: ['Beauty Tutorials'], tier: 'Emerging', region: 'Ahmedabad', language: 'Hindi + English', followers: 36000, baseViewRate: 0.81, baseEngRate: 0.074, avgFreq: 2.0, preferredFormat: 'Reel', simulatedFee: 38000, audience18to24: 0.78, completeness: 0.97, brandSafetyNotes: 'High comment quality on outdoor UV camera demos.', availableMaxPosts: 3 },
  { id: 'CR-105', cohortLabel: 'Men’s Grooming & Run Club · South', primaryCategory: 'Grooming & Fitness', secondaryCategories: ['Campus Lifestyle', 'Skincare'], tier: 'Emerging', region: 'Hyderabad', language: 'English + Hindi', followers: 48000, baseViewRate: 0.61, baseEngRate: 0.059, avgFreq: 1.8, preferredFormat: 'Reel', simulatedFee: 46000, audience18to24: 0.72, completeness: 0.95, brandSafetyNotes: 'Outdoor running content pairs well with sweat-proof SPF.', availableMaxPosts: 3 },
  { id: 'CR-106', cohortLabel: 'Mid-Tier Skincare Analyst · East', primaryCategory: 'Skincare', secondaryCategories: ['Dermatology'], tier: 'Mid-Tier', region: 'Kolkata', language: 'English + Bengali', followers: 164000, baseViewRate: 0.44, baseEngRate: 0.051, avgFreq: 1.9, preferredFormat: 'Carousel', simulatedFee: 118000, audience18to24: 0.64, completeness: 0.98, brandSafetyNotes: 'Detailed ingredient carousels with strong save rates.', availableMaxPosts: 2 },
  { id: 'CR-107', cohortLabel: 'Beauty Promo Account · North', primaryCategory: 'Beauty Tutorials', secondaryCategories: ['Skincare'], tier: 'Mid-Tier', region: 'Chandigarh', language: 'Hinglish', followers: 192000, baseViewRate: 0.46, baseEngRate: 0.062, avgFreq: 2.2, preferredFormat: 'Reel', simulatedFee: 125000, audience18to24: 0.68, completeness: 0.91, anomalyProfile: 'like_spike', brandSafetyNotes: 'Unusual single-week burst in likes without proportional comments.', availableMaxPosts: 2 },
  { id: 'CR-108', cohortLabel: 'Hostel Skincare Micro · East', primaryCategory: 'Campus Lifestyle', secondaryCategories: ['Skincare'], tier: 'Emerging', region: 'Guwahati', language: 'English + Hindi', followers: 28000, baseViewRate: 0.78, baseEngRate: 0.072, avgFreq: 2.3, preferredFormat: 'Reel', simulatedFee: 29000, audience18to24: 0.89, completeness: 0.96, brandSafetyNotes: 'High trust among engineering and university cohorts.', availableMaxPosts: 3 },
  { id: 'CR-109', cohortLabel: 'Dermatology Explainer · West', primaryCategory: 'Dermatology', secondaryCategories: ['Wellness'], tier: 'Mid-Tier', region: 'Mumbai', language: 'English', followers: 215000, baseViewRate: 0.39, baseEngRate: 0.048, avgFreq: 1.4, preferredFormat: 'Short Video', simulatedFee: 155000, audience18to24: 0.56, completeness: 1.0, brandSafetyNotes: 'Board-aligned medical commentary; reliable disclosure.', availableMaxPosts: 2 },
  { id: 'CR-110', cohortLabel: 'Affordable Beauty Finder · South', primaryCategory: 'Beauty Tutorials', secondaryCategories: ['Campus Lifestyle', 'Skincare'], tier: 'Emerging', region: 'Chennai', language: 'English + Tamil', followers: 59000, baseViewRate: 0.58, baseEngRate: 0.064, avgFreq: 2.5, preferredFormat: 'Reel', simulatedFee: 56000, audience18to24: 0.81, completeness: 0.97, brandSafetyNotes: 'Strong student-budget focus and high comment reply rate.', availableMaxPosts: 3 },
  { id: 'CR-111', cohortLabel: 'Macro Beauty & Lifestyle · West', primaryCategory: 'Beauty Tutorials', secondaryCategories: ['Skincare'], tier: 'Macro', region: 'Mumbai', language: 'Hindi + English', followers: 620000, baseViewRate: 0.27, baseEngRate: 0.036, avgFreq: 1.5, preferredFormat: 'Reel', simulatedFee: 340000, audience18to24: 0.54, completeness: 0.96, brandSafetyNotes: 'Large top-of-funnel reach; higher CPV than emerging peers.', availableMaxPosts: 2 },
  { id: 'CR-112', cohortLabel: 'Sensitive Skin Journal · South', primaryCategory: 'Skincare', secondaryCategories: ['Wellness'], tier: 'Emerging', region: 'Kochi', language: 'English', followers: 33000, baseViewRate: 0.69, baseEngRate: 0.069, avgFreq: 1.7, preferredFormat: 'Carousel', simulatedFee: 35000, audience18to24: 0.69, completeness: 0.99, brandSafetyNotes: 'Clean aesthetic; strong fit for fragrance-free/mineral positioning.', availableMaxPosts: 3 },
  { id: 'CR-113', cohortLabel: 'Trend Reel Aggregator · North', primaryCategory: 'Skincare', secondaryCategories: ['Campus Lifestyle'], tier: 'Mid-Tier', region: 'Jaipur', language: 'Hinglish', followers: 145000, baseViewRate: 0.43, baseEngRate: 0.058, avgFreq: 2.8, preferredFormat: 'Reel', simulatedFee: 92000, audience18to24: 0.71, completeness: 0.88, anomalyProfile: 'uniform_eng', brandSafetyNotes: 'Engagement ratio shows abnormally low week-to-week variance.', availableMaxPosts: 2 },
  { id: 'CR-114', cohortLabel: 'Outdoor Fitness Student · West', primaryCategory: 'Grooming & Fitness', secondaryCategories: ['Campus Lifestyle'], tier: 'Emerging', region: 'Pune', language: 'Hinglish', followers: 44000, baseViewRate: 0.64, baseEngRate: 0.055, avgFreq: 2.0, preferredFormat: 'Reel', simulatedFee: 41000, audience18to24: 0.83, completeness: 0.95, brandSafetyNotes: 'High outdoor sports visibility; strong male student reach.', availableMaxPosts: 3 },
  { id: 'CR-115', cohortLabel: 'Sustainable Care Voice · South', primaryCategory: 'Sustainable Living', secondaryCategories: ['Skincare', 'Wellness'], tier: 'Emerging', region: 'Bengaluru', language: 'English', followers: 51000, baseViewRate: 0.52, baseEngRate: 0.061, avgFreq: 1.6, preferredFormat: 'Short Video', simulatedFee: 49000, audience18to24: 0.65, completeness: 0.98, brandSafetyNotes: 'Reef-safe and packaging transparency niche.', availableMaxPosts: 2 },
  { id: 'CR-116', cohortLabel: 'Macro Campus Entertainment · North', primaryCategory: 'Campus Lifestyle', secondaryCategories: ['Minimalist Fashion'], tier: 'Macro', region: 'Delhi NCR', language: 'Hinglish', followers: 780000, baseViewRate: 0.23, baseEngRate: 0.031, avgFreq: 1.3, preferredFormat: 'Reel', simulatedFee: 410000, audience18to24: 0.79, completeness: 0.94, brandSafetyNotes: 'Broad awareness but weaker category depth for skincare.', availableMaxPosts: 2 },
  { id: 'CR-117', cohortLabel: 'Wellness & Morning Routine · West', primaryCategory: 'Wellness', secondaryCategories: ['Skincare'], tier: 'Mid-Tier', region: 'Mumbai', language: 'English', followers: 122000, baseViewRate: 0.41, baseEngRate: 0.049, avgFreq: 1.5, preferredFormat: 'Short Video', simulatedFee: 105000, audience18to24: 0.58, completeness: 0.97, brandSafetyNotes: 'Polished morning skincare routines; low sponsorship fatigue.', availableMaxPosts: 2 },
  { id: 'CR-118', cohortLabel: 'Legacy Macro Lifestyle · North', primaryCategory: 'Minimalist Fashion', secondaryCategories: ['Beauty Tutorials'], tier: 'Macro', region: 'Delhi NCR', language: 'English', followers: 510000, baseViewRate: 0.08, baseEngRate: 0.021, avgFreq: 1.0, preferredFormat: 'Static Post', simulatedFee: 295000, audience18to24: 0.44, completeness: 0.89, anomalyProfile: 'follower_mismatch', brandSafetyNotes: 'Severe follower-to-view compression; abrupt recent spike.', availableMaxPosts: 1 },
  { id: 'CR-119', cohortLabel: 'Acne-Safe Routine Guide · Central', primaryCategory: 'Skincare', secondaryCategories: ['Dermatology', 'Campus Lifestyle'], tier: 'Emerging', region: 'Indore', language: 'Hindi + English', followers: 61000, baseViewRate: 0.67, baseEngRate: 0.066, avgFreq: 2.2, preferredFormat: 'Reel', simulatedFee: 58000, audience18to24: 0.80, completeness: 0.97, brandSafetyNotes: 'High comment engagement asking for non-comedogenic SPF recs.', availableMaxPosts: 3 },
  { id: 'CR-120', cohortLabel: 'Men’s Everyday Skincare · West', primaryCategory: 'Grooming & Fitness', secondaryCategories: ['Skincare'], tier: 'Mid-Tier', region: 'Mumbai', language: 'Hindi + English', followers: 176000, baseViewRate: 0.42, baseEngRate: 0.047, avgFreq: 1.8, preferredFormat: 'Reel', simulatedFee: 132000, audience18to24: 0.67, completeness: 0.96, brandSafetyNotes: 'Practical grooming breakdowns; solid conversion intent.', availableMaxPosts: 2 },
  { id: 'CR-121', cohortLabel: 'Brown-Skin Beauty Lab · South', primaryCategory: 'Beauty Tutorials', secondaryCategories: ['Skincare'], tier: 'Mid-Tier', region: 'Hyderabad', language: 'English', followers: 112000, baseViewRate: 0.48, baseEngRate: 0.054, avgFreq: 1.7, preferredFormat: 'Reel', simulatedFee: 96000, audience18to24: 0.63, completeness: 0.98, brandSafetyNotes: 'Consistent wear-test storytelling in daylight.', availableMaxPosts: 2 },
  { id: 'CR-122', cohortLabel: 'Multi-Niche Giveaway Feed · North', primaryCategory: 'Minimalist Fashion', secondaryCategories: ['Campus Lifestyle'], tier: 'Mid-Tier', region: 'Lucknow', language: 'Hinglish', followers: 158000, baseViewRate: 0.25, baseEngRate: 0.041, avgFreq: 3.1, preferredFormat: 'Static Post', simulatedFee: 88000, audience18to24: 0.59, completeness: 0.64, anomalyProfile: 'category_drift', brandSafetyNotes: 'Incomplete disclosure metadata and off-category crypto/giveaway posts.', availableMaxPosts: 2 },
  { id: 'CR-123', cohortLabel: 'College Fashion & Skin · East', primaryCategory: 'Campus Lifestyle', secondaryCategories: ['Minimalist Fashion', 'Skincare'], tier: 'Emerging', region: 'Kolkata', language: 'English + Hindi', followers: 39000, baseViewRate: 0.63, baseEngRate: 0.062, avgFreq: 2.0, preferredFormat: 'Reel', simulatedFee: 37000, audience18to24: 0.85, completeness: 0.96, brandSafetyNotes: 'Natural get-ready-with-me college mornings featuring SPF.', availableMaxPosts: 3 },
  { id: 'CR-124', cohortLabel: 'Macro Derm & Skin Science · South', primaryCategory: 'Dermatology', secondaryCategories: ['Skincare'], tier: 'Macro', region: 'Bengaluru', language: 'English', followers: 345000, baseViewRate: 0.36, baseEngRate: 0.045, avgFreq: 1.4, preferredFormat: 'Short Video', simulatedFee: 245000, audience18to24: 0.57, completeness: 0.99, brandSafetyNotes: 'Trusted authority anchor for upper-mid funnel credibility.', availableMaxPosts: 2 },
];

export interface TopicWeekRow {
  topicId: string;
  weekNumber: number;
  date: string;
  value: number;
}

export function weekToIsoDate(weekNumber: number): string {
  // Week 1 = 2026-06-01, Week 26 = 2026-11-23
  const base = new Date(Date.UTC(2026, 5, 1));
  base.setUTCDate(base.getUTCDate() + (weekNumber - 1) * 7);
  return base.toISOString().slice(0, 10);
}

export function generateSeedDataset(): {
  creators: CreatorRecord[];
  posts: HistoricalPost[];
  topicHistory: TopicWeekRow[];
  provenance: DataProvenance;
} {
  const rng = createRng(20270127);

  // 1. Build 26-week topic activity histories
  const topicHistory: TopicWeekRow[] = [];
  const topicMomentumLookup = new Map<string, number>();

  for (const seed of TOPIC_SEEDS) {
    let prev = seed.baseValue;
    for (let w = 1; w <= 26; w++) {
      const wave = Math.sin((w / 26) * Math.PI * 2) * seed.seasonalityAmp;
      const trend = seed.baseValue + seed.slopePerWeek * (w - 1) + seed.acceleration * Math.pow(w - 1, 1.5);
      const val = Math.max(12, Math.min(99, trend + wave + normalNoise(rng) * seed.volatility));
      const rounded = Number(val.toFixed(1));
      topicHistory.push({
        topicId: seed.topicId,
        weekNumber: w,
        date: weekToIsoDate(w),
        value: rounded,
      });
      const momentum = w === 1 ? 0 : (rounded - prev) / Math.max(10, prev);
      topicMomentumLookup.set(`${seed.topicId}:${w}`, Number((rounded / 100 + momentum * 0.6).toFixed(4)));
      prev = rounded;
    }
  }

  // 2. Build chronological historical posts with STRICT pre-publication features
  const posts: HistoricalPost[] = [];
  const creators: CreatorRecord[] = [];
  let postCounter = 1;

  for (const bp of CREATOR_BLUEPRINTS) {
    const creatorPosts: HistoricalPost[] = [];
    const formatPool: PostFormat[] =
      bp.preferredFormat === 'Reel'
        ? ['Reel', 'Reel', 'Reel', 'Short Video', 'Carousel']
        : bp.preferredFormat === 'Short Video'
          ? ['Short Video', 'Short Video', 'Reel', 'Carousel']
          : bp.preferredFormat === 'Carousel'
            ? ['Carousel', 'Carousel', 'Reel', 'Static Post']
            : ['Static Post', 'Static Post', 'Carousel', 'Reel'];

    const eligibleTopics = TOPIC_SEEDS.filter(
      (t) =>
        t.relatedCategories.includes(bp.primaryCategory) ||
        bp.secondaryCategories.some((c) => t.relatedCategories.includes(c))
    );
    const topicPool = eligibleTopics.length > 0 ? eligibleTopics : TOPIC_SEEDS;

    // 18 chronological posts spanning Weeks 1..26
    const totalPosts = bp.tier === 'Macro' ? 16 : 18;
    const weekSpacing = 25 / (totalPosts - 1);
    const pastViews: number[] = [];
    const pastEngRates: number[] = [];

    // Warm-up latent average for Week 1 prior feature
    let currentFollowers = Math.round(bp.followers * 0.91);
    const warmStartViews = bp.followers * bp.baseViewRate * 0.92;
    const warmStartEng = bp.baseEngRate;

    for (let i = 0; i < totalPosts; i++) {
      const weekNumber = Math.max(1, Math.min(26, Math.round(1 + i * weekSpacing)));
      const format = formatPool[Math.floor(rng() * formatPool.length)];
      const topic = topicPool[Math.floor(rng() * topicPool.length)];
      const isSponsored = rng() < 0.24;
      const daysSinceLastPost = Math.max(
        2,
        Math.round((7 / bp.avgFreq) * (0.75 + rng() * 0.55))
      );

      // Slowly drift followers prior to post
      const growthStep = bp.tier === 'Emerging' ? 0.0085 : bp.tier === 'Mid-Tier' ? 0.0045 : 0.0018;
      currentFollowers = Math.round(currentFollowers * (1 + growthStep + rng() * 0.003));

      // Compute strictly pre-publication rolling stats from previous posts only
      const windowViews = pastViews.slice(-4);
      const windowEng = pastEngRates.slice(-4);
      const priorAvgViews4 =
        windowViews.length > 0
          ? windowViews.reduce((a, b) => a + b, 0) / windowViews.length
          : warmStartViews;
      const priorStdViews4 =
        windowViews.length >= 2
          ? Math.sqrt(
              windowViews.reduce((acc, v) => acc + Math.pow(v - priorAvgViews4, 2), 0) /
                windowViews.length
            )
          : priorAvgViews4 * 0.16;
      const priorAvgEngRate4 =
        windowEng.length > 0
          ? windowEng.reduce((a, b) => a + b, 0) / windowEng.length
          : warmStartEng;

      const topicMomentum = topicMomentumLookup.get(`${topic.topicId}:${weekNumber}`) ?? 0.5;

      // Ground-truth generative outcome model (non-linear effects ML can genuinely learn)
      const formatMult =
        format === 'Reel' ? 1.18 : format === 'Short Video' ? 1.07 : format === 'Carousel' ? 0.91 : 0.72;
      const sponsoredMult = isSponsored ? 0.88 : 1.02;
      const topicBoost = 0.82 + topicMomentum * 0.42;
      const cadenceMult =
        daysSinceLastPost >= 3 && daysSinceLastPost <= 6 ? 1.05 : daysSinceLastPost > 10 ? 0.91 : 0.97;
      const categoryLift =
        bp.primaryCategory === 'Skincare' || bp.primaryCategory === 'Dermatology'
          ? 1.06
          : bp.primaryCategory === 'Campus Lifestyle'
            ? 1.04
            : 0.96;
      const timeTrend = 1 + (weekNumber - 1) * (bp.tier === 'Emerging' ? 0.009 : 0.003);
      const noiseMult = Math.exp(normalNoise(rng) * (bp.anomalyProfile === 'uniform_eng' ? 0.03 : 0.15));

      let views = Math.max(
        1800,
        Math.round(
          currentFollowers *
            bp.baseViewRate *
            formatMult *
            sponsoredMult *
            topicBoost *
            cadenceMult *
            categoryLift *
            timeTrend *
            noiseMult
        )
      );

      // Engagement rate model
      const engFormatMult =
        format === 'Carousel' ? 1.14 : format === 'Reel' ? 1.06 : format === 'Short Video' ? 1.02 : 0.82;
      const engSponMult = isSponsored ? 0.84 : 1.02;
      let engRate =
        bp.baseEngRate *
        engFormatMult *
        engSponMult *
        (0.9 + topicMomentum * 0.2) *
        (1 + normalNoise(rng) * 0.11);

      let commentShare = 0.058 + rng() * 0.035;
      let shareShare = 0.08 + rng() * 0.05;

      // Deliberate realistic anomalies for Agent 3 (Campaign Auditor / Isolation Forest)
      if (bp.anomalyProfile === 'like_spike' && (i === 11 || i === 15)) {
        views = Math.round(views * 1.45);
        engRate = 0.175 + rng() * 0.025; // sudden spike in likes
        commentShare = 0.005; // comments flat!
        shareShare = 0.01;
      } else if (bp.anomalyProfile === 'uniform_eng') {
        engRate = 0.0582 + (rng() - 0.5) * 0.0014; // suspiciously identical
        commentShare = 0.011;
      } else if (bp.anomalyProfile === 'follower_mismatch') {
        views = i === 13 ? Math.round(bp.followers * 0.52) : Math.round(bp.followers * 0.055 * noiseMult);
        engRate = i === 13 ? 0.098 : 0.016 + rng() * 0.004;
        commentShare = 0.009;
      } else if (bp.anomalyProfile === 'category_drift') {
        if (isSponsored) {
          engRate *= 0.56;
        }
        if (i >= 12) {
          views = Math.round(views * 0.68);
        }
      }

      engRate = Math.max(0.009, Math.min(0.24, Number(engRate.toFixed(4))));
      const totalEng = Math.max(40, Math.round(views * engRate));
      const comments = Math.max(2, Math.round(totalEng * commentShare));
      const shares = Math.max(3, Math.round(totalEng * shareShare));
      const likes = Math.max(20, totalEng - comments - shares);

      const post: HistoricalPost = {
        id: `PST-${String(postCounter++).padStart(4, '0')}`,
        creatorId: bp.id,
        weekNumber,
        publishedDate: weekToIsoDate(weekNumber),
        category: bp.primaryCategory,
        format,
        topicId: topic.topicId,
        isSponsored,
        followersAtPost: currentFollowers,
        daysSinceLastPost,
        priorAvgViews4: Math.round(priorAvgViews4),
        priorStdViews4: Math.round(priorStdViews4),
        priorAvgEngRate4: Number(priorAvgEngRate4.toFixed(4)),
        postingFreqPerWeek: bp.avgFreq,
        topicMomentumAtPost: topicMomentum,
        views,
        likes,
        comments,
        shares,
        engagementRate: Number(((likes + comments + shares) / views).toFixed(4)),
        isSynthetic: true,
      };

      creatorPosts.push(post);
      posts.push(post);
      pastViews.push(views);
      pastEngRates.push(post.engagementRate);
    }

    const last4 = creatorPosts.slice(-4);
    const recentAvgViews = Math.round(last4.reduce((a, p) => a + p.views, 0) / last4.length);
    const recentAvgEng = Number(
      (last4.reduce((a, p) => a + p.engagementRate, 0) / last4.length).toFixed(4)
    );

    creators.push({
      id: bp.id,
      cohortLabel: bp.cohortLabel,
      primaryCategory: bp.primaryCategory,
      secondaryCategories: bp.secondaryCategories,
      tier: bp.tier,
      region: bp.region,
      language: bp.language,
      followers: bp.followers,
      avgPostingFreqPerWeek: bp.avgFreq,
      preferredFormat: bp.preferredFormat,
      simulatedFeePerPost: bp.simulatedFee,
      isFeeSimulated: true,
      audienceAge18to24Share: bp.audience18to24,
      dataCompleteness: bp.completeness,
      brandSafetyNotes: bp.brandSafetyNotes,
      availableMaxPosts: bp.availableMaxPosts,
      recentAvgViews,
      recentAvgEngagementRate: recentAvgEng,
      historicalPostCount: creatorPosts.length,
      isSynthetic: true,
    });
  }

  return {
    creators,
    posts,
    topicHistory,
    provenance: DEMO_PROVENANCE,
  };
}
