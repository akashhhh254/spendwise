import type {
  AgentFindingSummary,
  AlternativePlanSummary,
  AuditResult,
  BudgetAllocationItem,
  CampaignGoal,
  CampaignRecord,
  CreatorPrediction,
  CreatorRecord,
  OptimizationWeights,
  ReconciliationEntry,
  TrendForecast,
} from '../../src/shared/types.ts';
import { predictForCreator, type TrainedBundle } from '../ml/engine.ts';

export const DEFAULT_WEIGHTS: OptimizationWeights = {
  reachWeight: 0.48,
  engagementWeight: 0.52,
  emergingCreatorBoost: 0.55,
  trendRelevanceWeight: 0.45,
  auditPenaltyStrength: 0.85,
  excludeElevatedRisk: true,
  minBrandSuitability: 62,
  maxPostsPerCreator: 2,
  maxBudgetSharePerCreator: 0.24,
};

function scoreTrendRelevance(trend: TrendForecast, goal: CampaignGoal): number {
  const briefLower = goal.rawBrief.toLowerCase();
  const catHit = trend.relatedCategories.filter((c) => goal.priorityCategories.includes(c)).length;
  const kwHit = trend.relevanceKeywords.filter((k) => briefLower.includes(k)).length;
  const dirBonus =
    trend.direction === 'Emerging' ? 22 : trend.direction === 'Rising' ? 14 : trend.direction === 'Stable' ? 4 : -14;
  return Math.max(10, Math.min(99, 32 + catHit * 18 + kwHit * 12 + dirBonus));
}

interface PlanCoreResult {
  selectedCreators: BudgetAllocationItem[];
  excludedCreators: CampaignRecord['excludedCreators'];
  reconciliations: ReconciliationEntry[];
  totalSpend: number;
  remainingBudget: number;
  expectedViewsRaw: number;
  expectedViewsAdjusted: number;
  overlapDiscountPct: number;
  expectedViewsLow: number;
  expectedViewsHigh: number;
  expectedEngagements: number;
  blendedEngagementRate: number;
  blendedCpv: number;
  blendedCpe: number;
}

function runConstrainedAllocator(
  budget: number,
  goal: CampaignGoal,
  weights: OptimizationWeights,
  creators: CreatorRecord[],
  predictions: Map<string, CreatorPrediction>,
  audits: Map<string, AuditResult>,
  topicAlignmentByCreator: Map<string, number>,
  topTrendNames: string[]
): PlanCoreResult {
  const eligible: Array<{
    creator: CreatorRecord;
    pred: CreatorPrediction;
    audit: AuditResult;
    trendPct: number;
    utilityPerRupee: number;
    actionNote: string;
    agreement: BudgetAllocationItem['agentAgreement'];
  }> = [];

  const excludedCreators: CampaignRecord['excludedCreators'] = [];
  const reconciliations: ReconciliationEntry[] = [];

  // Normalize weights to sum = 1
  const rwSum = weights.reachWeight + weights.engagementWeight || 1;
  const rW = weights.reachWeight / rwSum;
  const eW = weights.engagementWeight / rwSum;

  for (const creator of creators) {
    const pred = predictions.get(creator.id)!;
    const audit = audits.get(creator.id)!;
    const trendPct = topicAlignmentByCreator.get(creator.id) ?? 55;

    const categoryMatch =
      goal.priorityCategories.includes(creator.primaryCategory) ||
      creator.secondaryCategories.some((c) => goal.priorityCategories.includes(c));

    // Strict Decision Engine reconciliation rules: Audit concerns CANNOT be overridden by positive predictions!
    if (weights.excludeElevatedRisk && audit.riskLevel === 'Elevated') {
      excludedCreators.push({
        creatorId: creator.id,
        tier: creator.tier,
        primaryCategory: creator.primaryCategory,
        auditRiskLevel: audit.riskLevel,
        reason: `Excluded by Campaign Auditor: ${audit.flags[0]?.title ?? 'Elevated anomaly score'} (anomaly ${audit.anomalyScore}).`,
      });
      reconciliations.push({
        creatorId: creator.id,
        trendSignal: trendPct >= 68 ? `High relevance (${trendPct}%)` : `Moderate (${trendPct}%)`,
        intelSignal: `${pred.expectedViews.toLocaleString('en-IN')} predicted views (${(pred.expectedEngagementRate * 100).toFixed(1)}% ER)`,
        auditSignal: `Elevated risk (${audit.anomalyScore}) — ${audit.flags[0]?.title ?? 'verification needed'}`,
        resolution: 'Audit safeguard overrode positive reach forecast to protect budget integrity.',
        actionTaken: 'Excluded',
      });
      continue;
    }

    if (audit.brandSuitabilityScore < weights.minBrandSuitability) {
      excludedCreators.push({
        creatorId: creator.id,
        tier: creator.tier,
        primaryCategory: creator.primaryCategory,
        auditRiskLevel: audit.riskLevel,
        reason: `Brand suitability score (${audit.brandSuitabilityScore}/100) below minimum threshold (${weights.minBrandSuitability}).`,
      });
      continue;
    }

    if (creator.simulatedFeePerPost > budget) {
      excludedCreators.push({
        creatorId: creator.id,
        tier: creator.tier,
        primaryCategory: creator.primaryCategory,
        auditRiskLevel: audit.riskLevel,
        reason: `Single-post simulated fee (₹${creator.simulatedFeePerPost.toLocaleString('en-IN')}) exceeds available budget.`,
      });
      continue;
    }

    const catBoost = categoryMatch ? 1.24 : 0.78;
    const emergingMult =
      creator.tier === 'Emerging'
        ? 1 + weights.emergingCreatorBoost * 0.42
        : creator.tier === 'Mid-Tier'
          ? 1 + weights.emergingCreatorBoost * 0.1
          : 0.96 - weights.emergingCreatorBoost * 0.14;
    const trendMult = 0.8 + (trendPct / 100) * (0.35 + weights.trendRelevanceWeight * 0.35);

    // Risk penalty reduces utility even when Elevated accounts are permitted under relaxed mode
    const auditMult =
      audit.riskLevel === 'Low'
        ? 1.04
        : audit.riskLevel === 'Moderate'
          ? 1 - 0.18 * weights.auditPenaltyStrength
          : 1 - 0.58 * weights.auditPenaltyStrength;

    const audienceFit =
      /student|college|18–24|gen-z/i.test(goal.targetAudience)
        ? 0.85 + creator.audienceAge18to24Share * 0.3
        : 1.0;

    // Combined expected value (engagement weighted relative to ~20 views equivalence)
    const rawValue = pred.expectedViews * rW + pred.expectedEngagements * 18 * eW;
    const utilityPerRupee =
      (rawValue * catBoost * emergingMult * trendMult * auditMult * audienceFit) /
      creator.simulatedFeePerPost;

    let agreement: BudgetAllocationItem['agentAgreement'] = 'Aligned';
    let actionNote = 'Trend Scout, Influencer Intel, and Campaign Auditor align cleanly.';
    if (audit.riskLevel === 'Elevated') {
      agreement = 'Constrained Override';
      actionNote =
        'Unusual engagement pattern detected — verification recommended; allocation penalized and capped at 1 test post.';
      reconciliations.push({
        creatorId: creator.id,
        trendSignal: `${trendPct}% topic fit`,
        intelSignal: `${pred.expectedViews.toLocaleString('en-IN')} predicted views`,
        auditSignal: `Elevated risk (${audit.anomalyScore})`,
        resolution: 'Penalized ranking and capped to 1 test deliverable pending manual audit.',
        actionTaken: 'Flagged for Review',
      });
    } else if (audit.riskLevel === 'Moderate') {
      agreement = 'Reconciled Caution';
      actionNote = 'Strong forecasted return tempered by moderate audit variance; routine review noted.';
      reconciliations.push({
        creatorId: creator.id,
        trendSignal: `${trendPct}% topic fit`,
        intelSignal: `${pred.expectedViews.toLocaleString('en-IN')} predicted views`,
        auditSignal: `Moderate variance (${audit.anomalyScore})`,
        resolution: 'Selected with reduced confidence rating and pre-contract insights check.',
        actionTaken: 'Reduced Allocation',
      });
    }

    eligible.push({
      creator,
      pred,
      audit,
      trendPct,
      utilityPerRupee,
      actionNote,
      agreement,
    });
  }

  // Greedy marginal-utility optimizer across (creator, next post count) honoring diminishing returns & caps
  const postCounts = new Map<string, number>();
  let remaining = budget;
  const maxShareSpend = Math.max(50000, budget * weights.maxBudgetSharePerCreator);

  while (remaining >= 29000) {
    let bestCandidate: (typeof eligible)[number] | null = null;
    let bestMarginalScore = -1;

    for (const item of eligible) {
      const currentPosts = postCounts.get(item.creator.id) ?? 0;
      const riskCap = item.audit.riskLevel === 'Elevated' ? 1 : item.creator.availableMaxPosts;
      const maxAllowedPosts = Math.min(weights.maxPostsPerCreator, riskCap);
      if (currentPosts >= maxAllowedPosts) continue;

      const fee = item.creator.simulatedFeePerPost;
      if (fee > remaining) continue;
      if ((currentPosts + 1) * fee > maxShareSpend && budget >= 250000 && eligible.length >= 5) {
        continue;
      }

      // Diminishing marginal returns for repeat posts with the same creator
      const dimFactor = currentPosts === 0 ? 1.0 : currentPosts === 1 ? 0.84 : 0.7;
      // Small diversification bonus for adding a new creator first
      const diversityBonus = currentPosts === 0 ? 1.12 : 0.96;
      const score = item.utilityPerRupee * dimFactor * diversityBonus;

      if (score > bestMarginalScore) {
        bestMarginalScore = score;
        bestCandidate = item;
      }
    }

    if (!bestCandidate) break;
    const prev = postCounts.get(bestCandidate.creator.id) ?? 0;
    postCounts.set(bestCandidate.creator.id, prev + 1);
    remaining -= bestCandidate.creator.simulatedFeePerPost;
  }

  // Estimate audience overlap haircut transparently based on shared category concentration
  const selectedRawEntries = eligible.filter((e) => (postCounts.get(e.creator.id) ?? 0) > 0);
  const categoryCounts = new Map<string, number>();
  for (const e of selectedRawEntries) {
    categoryCounts.set(e.creator.primaryCategory, (categoryCounts.get(e.creator.primaryCategory) ?? 0) + 1);
  }
  const sameCategoryExtras = Array.from(categoryCounts.values()).reduce(
    (sum, c) => sum + Math.max(0, c - 1),
    0
  );
  const overlapDiscountPct = Number(
    Math.min(18, Math.max(2, sameCategoryExtras * 1.45 + Math.max(0, selectedRawEntries.length - 4) * 0.5)).toFixed(1)
  );
  const overlapMultiplier = 1 - overlapDiscountPct / 100;

  let totalSpend = 0;
  let expectedViewsRaw = 0;
  let expectedViewsAdjusted = 0;
  let expectedViewsLow = 0;
  let expectedViewsHigh = 0;
  let expectedEngagements = 0;

  const selectedCreators: BudgetAllocationItem[] = selectedRawEntries
    .map((item) => {
      const posts = postCounts.get(item.creator.id)!;
      const spend = posts * item.creator.simulatedFeePerPost;
      // Sum diminishing returns across assigned posts
      let postMultSum = 0;
      for (let p = 0; p < posts; p++) {
        postMultSum += p === 0 ? 1.0 : p === 1 ? 0.86 : 0.74;
      }
      const viewsRaw = Math.round(item.pred.expectedViews * postMultSum);
      const viewsAdj = Math.round(viewsRaw * overlapMultiplier);
      const viewsLow = Math.round(item.pred.viewsInterval.low * postMultSum * overlapMultiplier);
      const viewsHigh = Math.round(item.pred.viewsInterval.high * postMultSum * overlapMultiplier);
      const engs = Math.round(item.pred.expectedEngagements * postMultSum * overlapMultiplier);
      const cpv = Number(((spend / Math.max(1, viewsAdj)) * 1000).toFixed(2));
      const cpe = Number((spend / Math.max(1, engs)).toFixed(2));

      totalSpend += spend;
      expectedViewsRaw += viewsRaw;
      expectedViewsAdjusted += viewsAdj;
      expectedViewsLow += viewsLow;
      expectedViewsHigh += viewsHigh;
      expectedEngagements += engs;

      const decisionConfidence: BudgetAllocationItem['decisionConfidence'] =
        item.audit.riskLevel === 'Low' && item.pred.uncertaintyLabel !== 'High'
          ? 'High'
          : item.audit.riskLevel === 'Elevated'
            ? 'Low'
            : 'Moderate';

      if (item.audit.riskLevel === 'Low' && reconciliations.length < 8) {
        reconciliations.push({
          creatorId: item.creator.id,
          trendSignal: `${item.trendPct}% alignment with rising topics`,
          intelSignal: `${item.pred.expectedViews.toLocaleString('en-IN')} predicted views/post`,
          auditSignal: `Low risk (${item.audit.anomalyScore}) · ${item.audit.brandSuitabilityScore}/100 fit`,
          resolution: `Consensus selection (${posts} post${posts > 1 ? 's' : ''}).`,
          actionTaken: 'Selected',
        });
      }

      const alternativeMissed =
        item.creator.tier === 'Emerging'
          ? 'Fewer raw followers per single post compared to Macro creators (₹2.4L–₹4.1L/post), requiring coordination of more creators.'
          : 'Higher rupee cost per post and lower marginal efficiency than top emerging skincare peers.';

      return {
        creatorId: item.creator.id,
        cohortLabel: item.creator.cohortLabel,
        primaryCategory: item.creator.primaryCategory,
        tier: item.creator.tier,
        followers: item.creator.followers,
        posts,
        simulatedFeePerPost: item.creator.simulatedFeePerPost,
        totalSpend: spend,
        budgetSharePct: Number(((spend / Math.max(1, budget)) * 100).toFixed(1)),
        expectedViewsRaw: viewsRaw,
        expectedViewsOverlapAdjusted: viewsAdj,
        expectedViewsLow: viewsLow,
        expectedViewsHigh: viewsHigh,
        expectedEngagements: engs,
        expectedEngRate: item.pred.expectedEngagementRate,
        cpvInr: cpv,
        cpeInr: cpe,
        auditRiskLevel: item.audit.riskLevel,
        anomalyScore: item.audit.anomalyScore,
        trendAlignmentPct: item.trendPct,
        decisionConfidence,
        agentAgreement: item.agreement,
        agentDisagreementNote: item.actionNote,
        explainability: {
          whySelected: `Selected for strong cost-adjusted performance in ${item.creator.primaryCategory} (${Math.round(item.creator.audienceAge18to24Share * 100)}% age 18–24 audience) aligned with ${topTrendNames[0] ?? 'priority campaign trends'}, with ${item.audit.riskLevel.toLowerCase()} audit risk.`,
          whyThisAmount: `Allocated ${posts} deliverable${posts > 1 ? 's' : ''} at ₹${item.creator.simulatedFeePerPost.toLocaleString('en-IN')}/post (simulated benchmark), representing ${((spend / Math.max(1, budget)) * 100).toFixed(1)}% of total budget while honoring the ${Math.round(weights.maxBudgetSharePerCreator * 100)}% single-creator cap.`,
          supportingEvidence: `ML model predicts ${item.pred.expectedViews.toLocaleString('en-IN')} views/post (${item.pred.deltaVsRecentAvgPct >= 0 ? '+' : ''}${item.pred.deltaVsRecentAvgPct}% vs recent 4-post avg) and ${(item.pred.expectedEngagementRate * 100).toFixed(2)}% engagement rate; Isolation Forest anomaly score is ${item.audit.anomalyScore}.`,
          tradeOffSacrifice: alternativeMissed,
          whatCouldProveWrong: `Algorithm distribution shifts on ${item.creator.preferredFormat} format, higher-than-expected ad fatigue on sponsored posts, or competing launch seasonality pushing outcomes below ₹${item.pred.viewsInterval.low.toLocaleString('en-IN')} views/post.`,
          confidenceStatement: `${decisionConfidence} confidence (${item.pred.uncertaintyLabel.toLowerCase()} model interval width; audit ${item.audit.riskLevel.toLowerCase()} risk).`,
          missingInformation:
            'Real negotiated rate card, verified native audience city-tier breakdown, and exact cross-creator follower overlap remain unavailable in Demo Mode.',
        },
      };
    })
    .sort((a, b) => b.totalSpend - a.totalSpend);

  // Add non-selected eligible creators to excluded list for transparency
  for (const item of eligible) {
    if ((postCounts.get(item.creator.id) ?? 0) === 0) {
      excludedCreators.push({
        creatorId: item.creator.id,
        tier: item.creator.tier,
        primaryCategory: item.creator.primaryCategory,
        auditRiskLevel: item.audit.riskLevel,
        reason: `Outranked on marginal value-per-rupee or deferred by budget cap (simulated fee ₹${item.creator.simulatedFeePerPost.toLocaleString('en-IN')}).`,
      });
    }
  }

  return {
    selectedCreators,
    excludedCreators,
    reconciliations,
    totalSpend,
    remainingBudget: budget - totalSpend,
    expectedViewsRaw,
    expectedViewsAdjusted,
    overlapDiscountPct,
    expectedViewsLow,
    expectedViewsHigh,
    expectedEngagements,
    blendedEngagementRate: Number(
      (expectedEngagements / Math.max(1, expectedViewsAdjusted)).toFixed(4)
    ),
    blendedCpv: Number(((totalSpend / Math.max(1, expectedViewsAdjusted)) * 1000).toFixed(2)),
    blendedCpe: Number((totalSpend / Math.max(1, expectedEngagements)).toFixed(2)),
  };
}

function summarizePlan(
  planKey: AlternativePlanSummary['planKey'],
  label: string,
  description: string,
  core: PlanCoreResult
): AlternativePlanSummary {
  const emergingSpend = core.selectedCreators
    .filter((c) => c.tier === 'Emerging')
    .reduce((s, c) => s + c.totalSpend, 0);
  return {
    planKey,
    label,
    description,
    creatorCount: core.selectedCreators.length,
    totalSpend: core.totalSpend,
    remainingBudget: core.remainingBudget,
    expectedViews: core.expectedViewsAdjusted,
    expectedViewsLow: core.expectedViewsLow,
    expectedViewsHigh: core.expectedViewsHigh,
    expectedEngagements: core.expectedEngagements,
    avgEngagementRate: core.blendedEngagementRate,
    blendedCpv: core.blendedCpv,
    blendedCpe: core.blendedCpe,
    elevatedRiskCount: core.selectedCreators.filter((c) => c.auditRiskLevel === 'Elevated').length,
    emergingSharePct: Math.round((emergingSpend / Math.max(1, core.totalSpend)) * 100),
    topCreatorIds: core.selectedCreators.slice(0, 5).map((c) => c.creatorId),
  };
}

export function orchestrateCampaign(params: {
  campaignId: string;
  title: string;
  brandName: string;
  goal: CampaignGoal;
  weights: OptimizationWeights;
  creators: CreatorRecord[];
  bundle: TrainedBundle;
  existingRevisions?: CampaignRecord['revisions'];
  existingApprovals?: CampaignRecord['approvals'];
  status?: CampaignRecord['status'];
  createdAt?: string;
}): CampaignRecord {
  const { campaignId, title, brandName, goal, weights, creators, bundle } = params;

  // --- AGENT 1: TREND SCOUT ---
  const matchedTrends = bundle.trends
    .map((trend) => ({
      topicId: trend.topicId,
      topicName: trend.topicName,
      direction: trend.direction,
      forecastDeltaPct: trend.forecastDeltaPct,
      relevanceScore: scoreTrendRelevance(trend, goal),
      whyRelevant: trend.relevanceExplanation,
      relatedCategories: trend.relatedCategories,
      currentIndex: trend.currentIndex,
    }))
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 5);

  const avgTopicMomentum =
    matchedTrends.reduce((s, t) => s + t.currentIndex / 100, 0) / Math.max(1, matchedTrends.length);

  // --- AGENT 2: INFLUENCER INTEL (Trained ML predictions) ---
  const predictions = new Map<string, CreatorPrediction>();
  const topicAlignmentByCreator = new Map<string, number>();

  for (const c of creators) {
    const matching = matchedTrends.filter(
      (t) =>
        t.relatedCategories.includes(c.primaryCategory) ||
        c.secondaryCategories.some((sc) => t.relatedCategories.includes(sc))
    );
    const localMomentum =
      matching.length > 0
        ? matching.reduce((s, t) => s + t.currentIndex / 100, 0) / matching.length
        : avgTopicMomentum * 0.85;
    const alignPct =
      matching.length > 0
        ? Math.min(98, Math.round(matching.reduce((s, t) => s + t.relevanceScore, 0) / matching.length))
        : 44;

    topicAlignmentByCreator.set(c.id, alignPct);
    predictions.set(c.id, predictForCreator(bundle, c, localMomentum, true));
  }

  // --- AGENT 3: CAMPAIGN AUDITOR (Isolation Forest outputs) ---
  const auditMap = new Map(bundle.audits.map((a) => [a.creatorId, a]));

  // --- CENTRAL DECISION ENGINE & BUDGET OPTIMIZER ---
  const mainPlan = runConstrainedAllocator(
    goal.targetBudget,
    goal,
    weights,
    creators,
    predictions,
    auditMap,
    topicAlignmentByCreator,
    matchedTrends.map((t) => t.topicName)
  );

  // Alternative 1: Safer Verified Mix (Low risk only, max suitability)
  const saferWeights: OptimizationWeights = {
    ...weights,
    excludeElevatedRisk: true,
    auditPenaltyStrength: 1.0,
    minBrandSuitability: 78,
    maxPostsPerCreator: 2,
  };
  const saferCore = runConstrainedAllocator(
    goal.targetBudget,
    goal,
    saferWeights,
    creators,
    predictions,
    auditMap,
    topicAlignmentByCreator,
    matchedTrends.map((t) => t.topicName)
  );

  // Alternative 2: Emerging Efficiency Focus
  const emergingWeights: OptimizationWeights = {
    ...weights,
    emergingCreatorBoost: 0.92,
    engagementWeight: 0.65,
    reachWeight: 0.35,
    maxPostsPerCreator: 3,
  };
  const emergingCore = runConstrainedAllocator(
    goal.targetBudget,
    goal,
    emergingWeights,
    creators,
    predictions,
    auditMap,
    topicAlignmentByCreator,
    matchedTrends.map((t) => t.topicName)
  );

  const alternativePlans: AlternativePlanSummary[] = [
    summarizePlan(
      'recommended',
      'Recommended Balanced Plan',
      'Optimizes current manager weights with audit screening and diminishing-return post caps.',
      mainPlan
    ),
    summarizePlan(
      'safer_verified',
      'High-Assurance Verified Mix',
      'Enforces stricter brand-suitability floor (78+) and heavier penalty on any variance flags.',
      saferCore
    ),
    summarizePlan(
      'emerging_reach',
      'Emerging Efficiency Mix',
      'Shifts spend toward smaller high-engagement creators with up to 3 posts each.',
      emergingCore
    ),
  ];

  const elevatedCount = bundle.audits.filter((a) => a.riskLevel === 'Elevated').length;
  const moderateCount = bundle.audits.filter((a) => a.riskLevel === 'Moderate').length;

  const agentFindings: AgentFindingSummary[] = [
    {
      agent: 'Trend Scout',
      status: 'Completed',
      headline: `${matchedTrends[0]?.topicName ?? 'Skincare'} leads forecast growth (+${matchedTrends[0]?.forecastDeltaPct ?? 0}% over 6 weeks).`,
      keyFindings: matchedTrends.slice(0, 3).map(
        (t) => `${t.topicName} (${t.direction}): ${t.forecastDeltaPct >= 0 ? '+' : ''}${t.forecastDeltaPct}% 6-week projection, relevance ${t.relevanceScore}/100.`
      ),
      confidenceLabel: 'Moderate',
      caveat: 'Derived from synthetic 26-week topic indices using Holt linear smoothing.',
    },
    {
      agent: 'Influencer Intel',
      status: 'Completed',
      headline: `Generated leakage-free forecasts for ${creators.length} anonymized creators using ${bundle.version.id}.`,
      keyFindings: [
        `Holdout test R²: ${bundle.evaluation.comparisons[0]?.r2Views ?? 0} · MAE: ${bundle.evaluation.comparisons[0]?.maeViews.toLocaleString('en-IN')} views.`,
        `Measured 80% prediction interval coverage: ${bundle.evaluation.actualCoverage80Pct}% on Weeks 20–26.`,
        `Selected portfolio projects ${mainPlan.expectedViewsAdjusted.toLocaleString('en-IN')} overlap-adjusted views at ₹${mainPlan.blendedCpv}/1K views.`,
      ],
      confidenceLabel: bundle.evaluation.actualCoverage80Pct >= 72 ? 'High' : 'Moderate',
      caveat: 'Predictions reflect pre-publication features only; simulated creator fees are used for INR budgeting.',
    },
    {
      agent: 'Campaign Auditor',
      status: 'Completed',
      headline: `Flagged ${elevatedCount} elevated-risk and ${moderateCount} moderate-variance profile(s) for verification.`,
      keyFindings: [
        `${weights.excludeElevatedRisk ? 'Strict mode active: elevated-risk accounts automatically excluded.' : 'Relaxed mode active: elevated-risk accounts heavily penalized and capped at 1 post.'}`,
        `Isolation Forest (64 trees) analyzed comment/like ratios, variance CV, reach compression, and completeness.`,
        `No creator is labeled "fake" — unusual patterns carry explicit human verification checklists.`,
      ],
      confidenceLabel: 'High',
      caveat: 'Statistical anomalies can reflect giveaways or paid boosts rather than artificial activity.',
    },
  ];

  const hasLowConfSelected = mainPlan.selectedCreators.some((c) => c.auditRiskLevel === 'Elevated');
  const overallConfidence: CampaignRecord['overallConfidence'] = hasLowConfSelected
    ? 'Low'
    : bundle.evaluation.actualCoverage80Pct >= 75 && mainPlan.selectedCreators.length >= 5
      ? 'High'
      : 'Moderate';

  const now = new Date().toISOString();
  return {
    id: campaignId,
    title,
    brandName,
    status: params.status ?? 'In Review',
    goal,
    weights,
    modelVersionId: bundle.version.id,
    datasetVersion: bundle.version.datasetVersion,
    isDemoMode: true,
    totalBudget: goal.targetBudget,
    totalSpend: mainPlan.totalSpend,
    remainingBudget: mainPlan.remainingBudget,
    expectedViewsRaw: mainPlan.expectedViewsRaw,
    expectedViewsAdjusted: mainPlan.expectedViewsAdjusted,
    overlapDiscountPct: mainPlan.overlapDiscountPct,
    expectedViewsLow: mainPlan.expectedViewsLow,
    expectedViewsHigh: mainPlan.expectedViewsHigh,
    expectedEngagements: mainPlan.expectedEngagements,
    blendedEngagementRate: mainPlan.blendedEngagementRate,
    blendedCpv: mainPlan.blendedCpv,
    blendedCpe: mainPlan.blendedCpe,
    selectedCreators: mainPlan.selectedCreators,
    excludedCreators: mainPlan.excludedCreators,
    alternativePlans,
    agentFindings,
    reconciliations: mainPlan.reconciliations.slice(0, 10),
    matchedTrends: matchedTrends.map((t) => ({
      topicId: t.topicId,
      topicName: t.topicName,
      direction: t.direction,
      forecastDeltaPct: t.forecastDeltaPct,
      relevanceScore: t.relevanceScore,
      whyRelevant: t.whyRelevant,
    })),
    overallConfidence,
    keyLimitations: [
      'Demo Mode: Creator records, historical posts, topic indices, and INR fees are synthetic benchmarks.',
      `Audience Overlap Disclosure: A ${mainPlan.overlapDiscountPct}% category-based overlap haircut is applied because follower-level overlap matrices are unavailable.`,
      'Prediction Intervals: 80% range assumes future distribution resembles Weeks 1–26; viral spikes or platform shifts can exceed bounds.',
      'Human Approval Required: Flagged verification items should be confirmed with native 90-day insights prior to contracting.',
    ],
    executiveSummary: `Allocating ₹${mainPlan.totalSpend.toLocaleString('en-IN')} (${((mainPlan.totalSpend / Math.max(1, goal.targetBudget)) * 100).toFixed(1)}% utilized) across ${mainPlan.selectedCreators.length} anonymized creators projects ${mainPlan.expectedViewsAdjusted.toLocaleString('en-IN')} overlap-adjusted views (80% interval: ${mainPlan.expectedViewsLow.toLocaleString('en-IN')}–${mainPlan.expectedViewsHigh.toLocaleString('en-IN')}) and ${mainPlan.expectedEngagements.toLocaleString('en-IN')} engagements (${(mainPlan.blendedEngagementRate * 100).toFixed(2)}% blended ER). ${weights.excludeElevatedRisk ? `${elevatedCount} elevated-risk account(s) were withheld by Campaign Auditor safeguards.` : 'Elevated-risk accounts remain penalized and capped at 1 post.'}`,
    revisions: params.existingRevisions ?? [],
    approvals: params.existingApprovals ?? [],
    createdAt: params.createdAt ?? now,
    updatedAt: now,
  };
}
