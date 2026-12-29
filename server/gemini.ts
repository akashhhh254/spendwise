import { GoogleGenAI } from '@google/genai';
import type {
  CampaignGoal,
  CampaignRecord,
  ContentCategory,
  HistoricalPost,
  OptimizationWeights,
} from '../src/shared/types.ts';

const VALID_CATEGORIES: ContentCategory[] = [
  'Skincare',
  'Dermatology',
  'Campus Lifestyle',
  'Beauty Tutorials',
  'Grooming & Fitness',
  'Wellness',
  'Minimalist Fashion',
  'Sustainable Living',
];

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 8 && key !== 'MY_GEMINI_API_KEY');
}

function getClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractBudgetFromText(raw: string, fallback: number): number {
  // Support Indian formats: ₹10,00,000, 10 lakh, 6L, 7.5 lakhs, 500000, 1.2 cr
  const lower = raw.toLowerCase().replace(/,/g, '');
  const crMatch = lower.match(/(?:₹|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(?:cr|crore|crores)\b/);
  if (crMatch) return Math.round(parseFloat(crMatch[1]) * 10000000);

  const lakhMatch = lower.match(/(?:₹|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(?:l|lac|lacs|lakh|lakhs)\b/);
  if (lakhMatch) return Math.round(parseFloat(lakhMatch[1]) * 100000);

  const kMatch = lower.match(/(?:₹|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(?:k|thousand)\b/);
  if (kMatch) return Math.round(parseFloat(kMatch[1]) * 1000);

  const numMatch = lower.match(/(?:₹|rs\.?\s*|inr\s*)(\d{5,9})\b/);
  if (numMatch) return Math.round(parseFloat(numMatch[1]));

  return fallback;
}

export function parseBriefDeterministic(
  campaignId: string,
  rawBrief: string,
  providedBudget?: number
): CampaignGoal {
  const lower = rawBrief.toLowerCase();
  const detectedBudget =
    providedBudget && providedBudget >= 50000
      ? Math.round(providedBudget)
      : extractBudgetFromText(rawBrief, 1000000);

  const matchedCats = new Set<ContentCategory>();
  if (/skin|sunscreen|spf|uv|acne|serum|moistur/.test(lower)) {
    matchedCats.add('Skincare');
    matchedCats.add('Dermatology');
  }
  if (/derm|doctor|clinical|medical|science/.test(lower)) matchedCats.add('Dermatology');
  if (/college|campus|student|hostel|university|gen[\s-]?z/.test(lower)) matchedCats.add('Campus Lifestyle');
  if (/beauty|makeup|tutorial|glow|cosmetic/.test(lower)) matchedCats.add('Beauty Tutorials');
  if (/groom|men|fitness|run|sport|outdoor|sweat/.test(lower)) matchedCats.add('Grooming & Fitness');
  if (/wellness|health|morning|routine/.test(lower)) matchedCats.add('Wellness');
  if (/fashion|minimal|style/.test(lower)) matchedCats.add('Minimalist Fashion');
  if (/sustain|eco|reef|clean/.test(lower)) matchedCats.add('Sustainable Living');

  if (matchedCats.size === 0) {
    matchedCats.add('Skincare');
    matchedCats.add('Campus Lifestyle');
  }

  let primaryObjective: CampaignGoal['primaryObjective'] = 'Balanced Reach & Engagement';
  if (/engagement over reach|prioritize engagement|high engagement|comments|saves/.test(lower) && !/maximum reach and engagement/.test(lower)) {
    primaryObjective = 'Maximum Engagement';
  } else if (/reach over engagement|maximum reach|brand awareness|eyeballs|impressions/.test(lower) && !/reach and engagement/.test(lower)) {
    primaryObjective = 'Maximum Reach';
  }

  const preferEmergingCreators = /emerging|micro|smaller|authentic|niche|rising/.test(lower);
  const avoidSuspiciousEngagement = /suspicious|fake|bot|authentic|audit|reliable|safe/.test(lower) || true;

  const targetAudience = /college|student|campus/.test(lower)
    ? 'College students & young adults (18–24)'
    : /gen[\s-]?z|youth|young/.test(lower)
      ? 'Urban Gen-Z consumers (18–25)'
      : 'Digital-first Indian personal care shoppers';

  const geography = /india|pan[\s-]?india|metro|indian/.test(lower)
    ? 'India (Tier 1 & University Hubs)'
    : 'India (Primary Urban Markets)';

  const productFocus = /sunscreen|spf|uv/.test(lower)
    ? 'Daily sunscreen / UV protection launch'
    : /skincare|serum|moistur/.test(lower)
      ? 'Skincare product launch'
      : 'Consumer brand campaign';

  const extractedConstraints: string[] = [
    `Budget ceiling: ₹${detectedBudget.toLocaleString('en-IN')}`,
    `Priority niches: ${Array.from(matchedCats).join(', ')}`,
  ];
  if (preferEmergingCreators) extractedConstraints.push('Favor emerging high-efficiency creators over macro reach only');
  if (avoidSuspiciousEngagement) extractedConstraints.push('Apply anomaly screening and exclude elevated-risk accounts');

  const ambiguitiesNoted: string[] = [];
  if (!/timeline|week|month|q[1-4]|days/.test(lower)) {
    ambiguitiesNoted.push('Campaign flight duration was unspecified — defaulting to a 4–6 week launch window.');
  }
  if (!/reel|carousel|short|video|static/.test(lower)) {
    ambiguitiesNoted.push('Deliverable format was unspecified — using each creator’s highest-performing historical format.');
  }

  return {
    id: `GOAL-${campaignId}`,
    campaignId,
    rawBrief,
    targetBudget: detectedBudget,
    primaryObjective,
    targetAudience,
    geography,
    productFocus,
    priorityCategories: Array.from(matchedCats),
    preferEmergingCreators,
    avoidSuspiciousEngagement,
    extractedConstraints,
    ambiguitiesNoted,
    parsingMode: 'deterministic_demo',
    createdAt: new Date().toISOString(),
  };
}

export async function parseBriefWithGemini(
  campaignId: string,
  rawBrief: string,
  providedBudget?: number
): Promise<CampaignGoal> {
  const fallback = parseBriefDeterministic(campaignId, rawBrief, providedBudget);
  const ai = getClient();
  if (!ai) return fallback;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You extract structured creator campaign goals from a brand manager brief. Do not invent budgets or metrics. Allowed categories are: Skincare, Dermatology, Campus Lifestyle, Beauty Tutorials, Grooming & Fitness, Wellness, Minimalist Fashion, Sustainable Living.',
      input: `Extract structured campaign goals from this brief. Provided explicit budget INR (use if >0): ${providedBudget ?? 0}.\nBrief: """${rawBrief}"""`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            targetBudget: { type: 'number' },
            primaryObjective: {
              type: 'string',
              enum: ['Balanced Reach & Engagement', 'Maximum Reach', 'Maximum Engagement'],
            },
            targetAudience: { type: 'string' },
            geography: { type: 'string' },
            productFocus: { type: 'string' },
            priorityCategories: {
              type: 'array',
              items: { type: 'string' },
            },
            preferEmergingCreators: { type: 'boolean' },
            avoidSuspiciousEngagement: { type: 'boolean' },
            extractedConstraints: { type: 'array', items: { type: 'string' } },
            ambiguitiesNoted: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'targetBudget',
            'primaryObjective',
            'targetAudience',
            'geography',
            'productFocus',
            'priorityCategories',
            'preferEmergingCreators',
            'avoidSuspiciousEngagement',
            'extractedConstraints',
            'ambiguitiesNoted',
          ],
        },
      },
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) return fallback;
    const parsed = JSON.parse(rawJson) as Partial<CampaignGoal>;
    const cleanCats = (parsed.priorityCategories ?? [])
      .filter((c): c is ContentCategory => VALID_CATEGORIES.includes(c as ContentCategory));

    return {
      ...fallback,
      targetBudget:
        providedBudget && providedBudget >= 50000
          ? Math.round(providedBudget)
          : parsed.targetBudget && parsed.targetBudget >= 50000
            ? Math.round(parsed.targetBudget)
            : fallback.targetBudget,
      primaryObjective: parsed.primaryObjective ?? fallback.primaryObjective,
      targetAudience: parsed.targetAudience || fallback.targetAudience,
      geography: parsed.geography || fallback.geography,
      productFocus: parsed.productFocus || fallback.productFocus,
      priorityCategories: cleanCats.length > 0 ? cleanCats : fallback.priorityCategories,
      preferEmergingCreators: Boolean(parsed.preferEmergingCreators ?? fallback.preferEmergingCreators),
      avoidSuspiciousEngagement: Boolean(
        parsed.avoidSuspiciousEngagement ?? fallback.avoidSuspiciousEngagement
      ),
      extractedConstraints:
        Array.isArray(parsed.extractedConstraints) && parsed.extractedConstraints.length > 0
          ? parsed.extractedConstraints.slice(0, 6)
          : fallback.extractedConstraints,
      ambiguitiesNoted:
        Array.isArray(parsed.ambiguitiesNoted) ? parsed.ambiguitiesNoted.slice(0, 4) : fallback.ambiguitiesNoted,
      parsingMode: 'gemini_live',
    };
  } catch (err) {
    console.warn('[SpendWise Gemini] Brief parsing fallback:', err instanceof Error ? err.message : err);
    return fallback;
  }
}

export interface ModificationIntent {
  actionType: 'reoptimize' | 'explain';
  newBudget?: number;
  targetCreatorId?: string;
  weightChanges: Partial<OptimizationWeights>;
  interpretedAction: string;
  parsingMode: 'gemini_live' | 'deterministic_demo';
}

export function parseModificationDeterministic(
  instruction: string,
  campaign: CampaignRecord
): ModificationIntent {
  const lower = instruction.toLowerCase();
  const creatorMatch = instruction.toUpperCase().match(/CR-\d{3}/);

  // Detect pure explanation questions
  if (/^(why|explain|how did|what makes|tell me about|should we)/.test(lower.trim())) {
    return {
      actionType: 'explain',
      targetCreatorId: creatorMatch?.[0],
      weightChanges: {},
      interpretedAction: creatorMatch
        ? `Explain decision evidence for ${creatorMatch[0]}`
        : 'Explain current campaign recommendation using model and agent evidence',
      parsingMode: 'deterministic_demo',
    };
  }

  const weightChanges: Partial<OptimizationWeights> = {};
  const parts: string[] = [];
  let newBudget: number | undefined;

  const detectedBudget = extractBudgetFromText(instruction, -1);
  if (detectedBudget >= 50000 && detectedBudget !== campaign.totalBudget) {
    newBudget = detectedBudget;
    parts.push(`Set budget to ₹${newBudget.toLocaleString('en-IN')}`);
  } else if (/reduce.*budget|cut.*budget|lower.*budget/.test(lower) && !newBudget) {
    newBudget = Math.max(100000, Math.round(campaign.totalBudget * 0.6 / 50000) * 50000);
    parts.push(`Reduced budget to ₹${newBudget.toLocaleString('en-IN')}`);
  }

  if (/engagement over reach|prioritize engagement|focus on engagement|higher engagement/.test(lower)) {
    weightChanges.engagementWeight = 0.72;
    weightChanges.reachWeight = 0.28;
    parts.push('Shifted objective toward engagement (72% engagement / 28% reach)');
  } else if (/reach over engagement|prioritize reach|maximize reach|more reach|awareness/.test(lower)) {
    weightChanges.reachWeight = 0.74;
    weightChanges.engagementWeight = 0.26;
    parts.push('Shifted objective toward reach (74% reach / 26% engagement)');
  } else if (/balanced/.test(lower)) {
    weightChanges.reachWeight = 0.5;
    weightChanges.engagementWeight = 0.5;
    parts.push('Restored balanced reach and engagement weights (50% / 50%)');
  }

  if (/remove.*suspicious|exclude.*suspicious|no suspicious|zero risk|strict.*audit|safer|high reliability/.test(lower)) {
    weightChanges.excludeElevatedRisk = true;
    weightChanges.auditPenaltyStrength = 0.95;
    weightChanges.minBrandSuitability = 75;
    parts.push('Enforced strict audit exclusion (elevated-risk creators removed)');
  } else if (/allow.*flagged|include.*risk|relax.*audit/.test(lower)) {
    weightChanges.excludeElevatedRisk = false;
    weightChanges.auditPenaltyStrength = 0.45;
    parts.push('Relaxed audit exclusion (risk-penalized with review flags)');
  }

  if (/emerging|smaller|micro|rising creator/.test(lower)) {
    weightChanges.emergingCreatorBoost = 0.85;
    parts.push('Increased priority for emerging high-efficiency creators');
  } else if (/macro|big creator|larger creator/.test(lower)) {
    weightChanges.emergingCreatorBoost = 0.1;
    parts.push('Removed emerging boost to allow larger creator tiers');
  }

  if (/trend|trending|topic/.test(lower)) {
    weightChanges.trendRelevanceWeight = 0.85;
    parts.push('Increased weight on Trend Scout momentum alignment');
  }

  if (parts.length === 0) {
    return {
      actionType: 'explain',
      targetCreatorId: creatorMatch?.[0],
      weightChanges: {},
      interpretedAction: 'Provide grounded explanation from current campaign plan',
      parsingMode: 'deterministic_demo',
    };
  }

  return {
    actionType: 'reoptimize',
    newBudget,
    targetCreatorId: creatorMatch?.[0],
    weightChanges,
    interpretedAction: parts.join(' · '),
    parsingMode: 'deterministic_demo',
  };
}

export async function parseModificationWithGemini(
  instruction: string,
  campaign: CampaignRecord
): Promise<ModificationIntent> {
  const fallback = parseModificationDeterministic(instruction, campaign);
  const ai = getClient();
  if (!ai) return fallback;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'Classify a brand manager command to modify or question an influencer campaign plan. Return exact JSON only. Do not invent creator IDs or budgets not implied by the user instruction.',
      input: `Current budget INR: ${campaign.totalBudget}. Current weights: ${JSON.stringify(campaign.weights)}. Instruction: """${instruction}"""`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            actionType: { type: 'string', enum: ['reoptimize', 'explain'] },
            newBudget: { type: 'number', description: '0 if unchanged' },
            targetCreatorId: { type: 'string', description: 'e.g. CR-104 or empty string' },
            reachWeight: { type: 'number', description: '-1 if unchanged else 0..1' },
            engagementWeight: { type: 'number', description: '-1 if unchanged else 0..1' },
            emergingCreatorBoost: { type: 'number', description: '-1 if unchanged else 0..1' },
            excludeElevatedRisk: { type: 'string', enum: ['unchanged', 'true', 'false'] },
            interpretedAction: { type: 'string' },
          },
          required: [
            'actionType',
            'newBudget',
            'targetCreatorId',
            'reachWeight',
            'engagementWeight',
            'emergingCreatorBoost',
            'excludeElevatedRisk',
            'interpretedAction',
          ],
        },
      },
    });

    const txt = interaction.output_text?.trim();
    if (!txt) return fallback;
    const p = JSON.parse(txt) as {
      actionType: 'reoptimize' | 'explain';
      newBudget: number;
      targetCreatorId: string;
      reachWeight: number;
      engagementWeight: number;
      emergingCreatorBoost: number;
      excludeElevatedRisk: 'unchanged' | 'true' | 'false';
      interpretedAction: string;
    };

    const weightChanges: Partial<OptimizationWeights> = {};
    if (p.reachWeight >= 0 && p.reachWeight <= 1) weightChanges.reachWeight = p.reachWeight;
    if (p.engagementWeight >= 0 && p.engagementWeight <= 1) weightChanges.engagementWeight = p.engagementWeight;
    if (p.emergingCreatorBoost >= 0 && p.emergingCreatorBoost <= 1) {
      weightChanges.emergingCreatorBoost = p.emergingCreatorBoost;
    }
    if (p.excludeElevatedRisk === 'true') {
      weightChanges.excludeElevatedRisk = true;
      weightChanges.auditPenaltyStrength = 0.95;
    } else if (p.excludeElevatedRisk === 'false') {
      weightChanges.excludeElevatedRisk = false;
    }

    return {
      actionType: p.actionType,
      newBudget: p.newBudget >= 50000 ? Math.round(p.newBudget) : undefined,
      targetCreatorId: p.targetCreatorId?.trim() || undefined,
      weightChanges,
      interpretedAction: p.interpretedAction || fallback.interpretedAction,
      parsingMode: 'gemini_live',
    };
  } catch (err) {
    console.warn('[SpendWise Gemini] Modification parsing fallback:', err instanceof Error ? err.message : err);
    return fallback;
  }
}

export async function generateGroundedExplanation(
  question: string,
  campaign: CampaignRecord,
  targetCreatorId?: string
): Promise<string> {
  const creator = targetCreatorId
    ? campaign.selectedCreators.find((c) => c.creatorId === targetCreatorId)
    : undefined;
  const excluded = targetCreatorId
    ? campaign.excludedCreators.find((c) => c.creatorId === targetCreatorId)
    : undefined;

  const deterministicText = creator
    ? `${creator.creatorId} (${creator.tier}, ${creator.primaryCategory}) was selected for ${creator.posts} post(s) at ₹${creator.totalSpend.toLocaleString('en-IN')} simulated total spend. Model-predicted views: ${creator.expectedViewsOverlapAdjusted.toLocaleString('en-IN')} overlap-adjusted (80% range ${creator.expectedViewsLow.toLocaleString('en-IN')}–${creator.expectedViewsHigh.toLocaleString('en-IN')}), expected engagement rate ${(creator.expectedEngRate * 100).toFixed(2)}%, CPV ₹${creator.cpvInr}/1K views. Audit status: ${creator.auditRiskLevel} risk (anomaly score ${creator.anomalyScore}). Trade-off: ${creator.explainability.tradeOffSacrifice}`
    : excluded
      ? `${excluded.creatorId} (${excluded.tier}, ${excluded.primaryCategory}) was not selected in the current plan. Reason: ${excluded.reason} Audit status: ${excluded.auditRiskLevel} risk.`
      : `Current plan allocates ₹${campaign.totalSpend.toLocaleString('en-IN')} of ₹${campaign.totalBudget.toLocaleString('en-IN')} across ${campaign.selectedCreators.length} anonymized creators (${campaign.overlapDiscountPct}% overlap haircut applied). Expected reach is ${campaign.expectedViewsAdjusted.toLocaleString('en-IN')} views (80% interval ${campaign.expectedViewsLow.toLocaleString('en-IN')}–${campaign.expectedViewsHigh.toLocaleString('en-IN')}) and ${campaign.expectedEngagements.toLocaleString('en-IN')} engagements (${(campaign.blendedEngagementRate * 100).toFixed(2)}% rate, CPV ₹${campaign.blendedCpv}/1K views). Note: fees and historical data are from Demo Mode (synthetic dataset ${campaign.datasetVersion}).`;

  const ai = getClient();
  if (!ai) return deterministicText;

  try {
    const contextFact = creator ?? excluded ?? {
      totalBudget: campaign.totalBudget,
      totalSpend: campaign.totalSpend,
      remainingBudget: campaign.remainingBudget,
      expectedViewsAdjusted: campaign.expectedViewsAdjusted,
      expectedViewsLow: campaign.expectedViewsLow,
      expectedViewsHigh: campaign.expectedViewsHigh,
      expectedEngagements: campaign.expectedEngagements,
      blendedCpv: campaign.blendedCpv,
      blendedCpe: campaign.blendedCpe,
      selectedCount: campaign.selectedCreators.length,
      excludedCount: campaign.excludedCreators.length,
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are SpendWise AI explaining a creator campaign decision in plain business language (3–4 sentences max). CRITICAL: Never invent, round creatively, or introduce ANY number that is not explicitly present in the provided JSON facts. Clearly mention uncertainty and demo-mode simulated fees when relevant.',
      input: `Question: "${question}"\nExact server-computed facts JSON:\n${JSON.stringify(contextFact)}`,
    });
    return interaction.output_text?.trim() || deterministicText;
  } catch {
    return deterministicText;
  }
}

export async function runLiveGeminiBaselineSample(testPosts: HistoricalPost[]): Promise<{
  evaluatedCount: number;
  maeViews: number;
  rmseViews: number;
  r2Views: number;
  mapeViewsPct: number;
  modelUsed: string;
} | null> {
  const ai = getClient();
  if (!ai || testPosts.length === 0) return null;

  const sample = testPosts.slice(0, 12);
  const promptItems = sample.map((p, idx) => ({
    idx,
    creatorId: p.creatorId,
    category: p.category,
    format: p.format,
    isSponsored: p.isSponsored,
    followersAtPost: p.followersAtPost,
    priorAvgViews4: p.priorAvgViews4,
    priorAvgEngRatePct: Number((p.priorAvgEngRate4 * 100).toFixed(2)),
    postingFreqPerWeek: p.postingFreqPerWeek,
    topicMomentumAtPost: p.topicMomentumAtPost,
  }));

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'Predict expected post views using only the pre-publication attributes provided. Return a JSON array of { idx, predictedViews } objects.',
    input: JSON.stringify(promptItems),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            idx: { type: 'integer' },
            predictedViews: { type: 'number' },
          },
          required: ['idx', 'predictedViews'],
        },
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) return null;
  const preds = JSON.parse(text) as Array<{ idx: number; predictedViews: number }>;
  const predMap = new Map(preds.map((p) => [p.idx, Math.max(500, Math.round(p.predictedViews))]));

  const actuals: number[] = [];
  const predicted: number[] = [];
  for (let i = 0; i < sample.length; i++) {
    const pv = predMap.get(i);
    if (pv !== undefined) {
      actuals.push(sample[i].views);
      predicted.push(pv);
    }
  }
  if (actuals.length === 0) return null;

  const n = actuals.length;
  const meanY = actuals.reduce((a, b) => a + b, 0) / n;
  let mae = 0;
  let mse = 0;
  let mape = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const err = actuals[i] - predicted[i];
    mae += Math.abs(err);
    mse += err * err;
    mape += Math.abs(err) / Math.max(1, actuals[i]);
    ssTot += (actuals[i] - meanY) ** 2;
  }

  return {
    evaluatedCount: n,
    maeViews: Math.round(mae / n),
    rmseViews: Math.round(Math.sqrt(mse / n)),
    r2Views: Number((1 - mse / Math.max(1, ssTot)).toFixed(3)),
    mapeViewsPct: Number(((mape / n) * 100).toFixed(1)),
    modelUsed: 'gemini-helium',
  };
}
