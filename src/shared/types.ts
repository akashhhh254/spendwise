export type ContentCategory =
  | 'Skincare'
  | 'Dermatology'
  | 'Campus Lifestyle'
  | 'Beauty Tutorials'
  | 'Grooming & Fitness'
  | 'Wellness'
  | 'Minimalist Fashion'
  | 'Sustainable Living';

export type PostFormat = 'Reel' | 'Short Video' | 'Carousel' | 'Static Post';

export type CreatorTier = 'Emerging' | 'Mid-Tier' | 'Macro';

export type CampaignStatus = 'Draft' | 'In Review' | 'Approved';

export type RiskLevel = 'Low' | 'Moderate' | 'Elevated';

export type TrendDirection = 'Emerging' | 'Rising' | 'Stable' | 'Declining';

export interface DataProvenance {
  isSynthetic: boolean;
  sourceLabel: string;
  datasetVersion: string;
  note: string;
}

export interface CreatorRecord {
  id: string; // Anonymized ID e.g. CR-101
  cohortLabel: string; // Non-identifying descriptive label
  primaryCategory: ContentCategory;
  secondaryCategories: ContentCategory[];
  tier: CreatorTier;
  region: string;
  language: string;
  followers: number;
  avgPostingFreqPerWeek: number;
  preferredFormat: PostFormat;
  simulatedFeePerPost: number; // INR, clearly labeled simulated
  isFeeSimulated: boolean;
  audienceAge18to24Share: number; // 0..1
  dataCompleteness: number; // 0..1
  brandSafetyNotes: string;
  availableMaxPosts: number;
  recentAvgViews: number;
  recentAvgEngagementRate: number;
  historicalPostCount: number;
  isSynthetic: boolean;
}

export interface HistoricalPost {
  id: string;
  creatorId: string;
  weekNumber: number; // 1..26 chronological
  publishedDate: string; // ISO YYYY-MM-DD
  category: ContentCategory;
  format: PostFormat;
  topicId: string;
  isSponsored: boolean;
  // Strictly pre-publication features:
  followersAtPost: number;
  daysSinceLastPost: number;
  priorAvgViews4: number;
  priorStdViews4: number;
  priorAvgEngRate4: number;
  postingFreqPerWeek: number;
  topicMomentumAtPost: number;
  // Post-publication outcomes (targets only, never input features):
  views: number;
  likes: number;
  comments: number;
  shares: number;
  engagementRate: number; // (likes + comments + shares) / views
  isSynthetic: boolean;
}

export interface PredictionInterval {
  low: number;
  high: number;
  targetCoverage: number; // e.g., 0.80
}

export interface CreatorPrediction {
  creatorId: string;
  modelVersionId: string;
  category: ContentCategory;
  format: PostFormat;
  expectedViews: number;
  viewsInterval: PredictionInterval;
  expectedEngagementRate: number;
  expectedEngagements: number;
  engagementsInterval: PredictionInterval;
  expectedLikes: number;
  expectedComments: number;
  uncertaintyScore: number; // 0..1 normalized relative width
  uncertaintyLabel: 'Low' | 'Moderate' | 'High';
  baselineRecentAvgViews: number;
  deltaVsRecentAvgPct: number;
  featureContributions: Array<{
    feature: string;
    impactPct: number;
    direction: 'positive' | 'negative' | 'neutral';
  }>;
  prePublicationFeaturesUsed: Record<string, number | string>;
  isSyntheticInput: boolean;
}

export interface TrendPoint {
  weekNumber: number;
  date: string;
  actualIndex?: number;
  movingAvg4?: number;
  forecastIndex?: number;
  lowerBound?: number;
  upperBound?: number;
}

export interface TrendForecast {
  topicId: string;
  topicName: string;
  relatedCategories: ContentCategory[];
  currentIndex: number;
  fourWeekGrowthPct: number;
  eightWeekGrowthPct: number;
  forecast6WeekIndex: number;
  forecastDeltaPct: number;
  direction: TrendDirection;
  confidencePct: number;
  confidenceLabel: 'High' | 'Moderate' | 'Low';
  relevanceKeywords: string[];
  relevanceExplanation: string;
  limitationNote: string;
  series: TrendPoint[];
  isSynthetic: boolean;
}

export interface AuditFlag {
  code: string;
  severity: 'Low' | 'Moderate' | 'High';
  title: string;
  evidence: string;
  recommendation: string;
}

export interface AuditResult {
  creatorId: string;
  anomalyScore: number; // 0..1 from Isolation Forest
  riskLevel: RiskLevel;
  engagementConsistencyCV: number;
  commentToLikeRatio: number;
  viewToFollowerRatio: number;
  maxSpikeZScore: number;
  sponsoredDropPct: number;
  brandSuitabilityScore: number; // 0..100 transparent heuristic
  dataCompletenessPct: number;
  flags: AuditFlag[];
  summary: string;
  humanVerificationRecommended: boolean;
  verificationChecklist: string[];
  auditedAt: string;
  isSynthetic: boolean;
}

export interface OptimizationWeights {
  reachWeight: number; // 0..1
  engagementWeight: number; // 0..1
  emergingCreatorBoost: number; // 0..1
  trendRelevanceWeight: number; // 0..1
  auditPenaltyStrength: number; // 0..1
  excludeElevatedRisk: boolean;
  minBrandSuitability: number; // 0..100
  maxPostsPerCreator: number; // 1..3
  maxBudgetSharePerCreator: number; // 0.1..0.5
}

export interface CampaignGoal {
  id: string;
  campaignId: string;
  rawBrief: string;
  targetBudget: number;
  primaryObjective: 'Balanced Reach & Engagement' | 'Maximum Reach' | 'Maximum Engagement';
  targetAudience: string;
  geography: string;
  productFocus: string;
  priorityCategories: ContentCategory[];
  preferEmergingCreators: boolean;
  avoidSuspiciousEngagement: boolean;
  extractedConstraints: string[];
  ambiguitiesNoted: string[];
  parsingMode: 'gemini_live' | 'deterministic_demo';
  createdAt: string;
}

export interface ExplainabilityRecord {
  whySelected: string;
  whyThisAmount: string;
  supportingEvidence: string;
  tradeOffSacrifice: string;
  whatCouldProveWrong: string;
  confidenceStatement: string;
  missingInformation: string;
}

export interface BudgetAllocationItem {
  creatorId: string;
  cohortLabel: string;
  primaryCategory: ContentCategory;
  tier: CreatorTier;
  followers: number;
  posts: number;
  simulatedFeePerPost: number;
  totalSpend: number;
  budgetSharePct: number;
  expectedViewsRaw: number;
  expectedViewsOverlapAdjusted: number;
  expectedViewsLow: number;
  expectedViewsHigh: number;
  expectedEngagements: number;
  expectedEngRate: number;
  cpvInr: number; // Cost per 1,000 views
  cpeInr: number; // Cost per engagement
  auditRiskLevel: RiskLevel;
  anomalyScore: number;
  trendAlignmentPct: number;
  decisionConfidence: 'High' | 'Moderate' | 'Low';
  agentAgreement: 'Aligned' | 'Reconciled Caution' | 'Constrained Override';
  agentDisagreementNote: string;
  explainability: ExplainabilityRecord;
}

export interface AlternativePlanSummary {
  planKey: 'recommended' | 'safer_verified' | 'emerging_reach';
  label: string;
  description: string;
  creatorCount: number;
  totalSpend: number;
  remainingBudget: number;
  expectedViews: number;
  expectedViewsLow: number;
  expectedViewsHigh: number;
  expectedEngagements: number;
  avgEngagementRate: number;
  blendedCpv: number;
  blendedCpe: number;
  elevatedRiskCount: number;
  emergingSharePct: number;
  topCreatorIds: string[];
}

export interface AgentFindingSummary {
  agent: 'Trend Scout' | 'Influencer Intel' | 'Campaign Auditor';
  status: 'Completed';
  headline: string;
  keyFindings: string[];
  confidenceLabel: 'High' | 'Moderate' | 'Low';
  caveat: string;
}

export interface ReconciliationEntry {
  creatorId: string;
  trendSignal: string;
  intelSignal: string;
  auditSignal: string;
  resolution: string;
  actionTaken: 'Selected' | 'Reduced Allocation' | 'Flagged for Review' | 'Excluded';
}

export interface CampaignRevision {
  id: string;
  campaignId: string;
  revisionNumber: number;
  instruction: string;
  interpretedAction: string;
  parsingMode: 'gemini_live' | 'deterministic_demo';
  previousBudget: number;
  newBudget: number;
  previousViews: number;
  newViews: number;
  previousEngagements: number;
  newEngagements: number;
  narrativeResponse: string;
  modelVersionId: string;
  createdAt: string;
}

export interface ApprovalRecord {
  id: string;
  campaignId: string;
  approvedBy: string;
  role: string;
  decision: 'Approved' | 'Changes Requested';
  note: string;
  approvedBudget: number;
  selectedCreatorCount: number;
  modelVersionId: string;
  timestamp: string;
}

export interface CampaignRecord {
  id: string;
  title: string;
  brandName: string;
  status: CampaignStatus;
  goal: CampaignGoal;
  weights: OptimizationWeights;
  modelVersionId: string;
  datasetVersion: string;
  isDemoMode: boolean;
  totalBudget: number;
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
  selectedCreators: BudgetAllocationItem[];
  excludedCreators: Array<{
    creatorId: string;
    tier: CreatorTier;
    primaryCategory: ContentCategory;
    reason: string;
    auditRiskLevel: RiskLevel;
  }>;
  alternativePlans: AlternativePlanSummary[];
  agentFindings: AgentFindingSummary[];
  reconciliations: ReconciliationEntry[];
  matchedTrends: Array<{
    topicId: string;
    topicName: string;
    direction: TrendDirection;
    forecastDeltaPct: number;
    relevanceScore: number;
    whyRelevant: string;
  }>;
  overallConfidence: 'High' | 'Moderate' | 'Low';
  keyLimitations: string[];
  executiveSummary: string;
  revisions: CampaignRevision[];
  approvals: ApprovalRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface ModelMetricRow {
  modelName: string;
  modelType: 'Primary ML' | 'Comparison ML' | 'Simple Baseline' | 'LLM Baseline';
  maeViews: number;
  rmseViews: number;
  r2Views: number;
  mapeViewsPct: number;
  maeEngRatePctPts: number;
  intervalCoverage80Pct: number | null;
  note: string;
  isSimulatedBaseline?: boolean;
}

export interface BacktestAllocationResult {
  budget: number;
  testPeriodLabel: string;
  spendwiseStrategy: {
    creatorCount: number;
    totalSpend: number;
    realizedViews: number;
    realizedEngagements: number;
    blendedCpv: number;
    blendedCpe: number;
    elevatedRiskSelected: number;
    creatorIds: string[];
  };
  mostFollowedBaseline: {
    creatorCount: number;
    totalSpend: number;
    realizedViews: number;
    realizedEngagements: number;
    blendedCpv: number;
    blendedCpe: number;
    elevatedRiskSelected: number;
    creatorIds: string[];
  };
  viewsDeltaPct: number;
  engagementsDeltaPct: number;
  cpvImprovementPct: number;
  methodologyNote: string;
}

export interface ModelEvaluationRecord {
  id: string;
  modelVersionId: string;
  datasetVersion: string;
  isSyntheticData: boolean;
  trainedAt: string;
  totalRows: number;
  trainRows: number;
  calibrationRows: number;
  testRows: number;
  trainPeriod: string;
  testPeriod: string;
  splitStrategy: string;
  featuresUsed: string[];
  excludedPostPubFields: string[];
  targetCoveragePct: number;
  actualCoverage80Pct: number;
  meanIntervalWidthPct: number;
  comparisons: ModelMetricRow[];
  categoryPerformance: Array<{
    category: ContentCategory;
    testCount: number;
    maeViews: number;
    r2Views: number;
    recentAvgMaeViews: number;
  }>;
  residualSamples: Array<{
    postId: string;
    creatorId: string;
    weekNumber: number;
    actualViews: number;
    predictedViews: number;
    lowViews: number;
    highViews: number;
    inInterval: boolean;
  }>;
  featureImportance: Array<{
    feature: string;
    importancePct: number;
  }>;
  allocationBacktest: BacktestAllocationResult;
  failuresAndLimitations: string[];
}

export interface ModelVersionRecord {
  id: string;
  algorithm: string;
  trainedAt: string;
  datasetVersion: string;
  isSyntheticData: boolean;
  hyperparameters: {
    numTrees: number;
    maxDepth: number;
    learningRate: number;
    ridgeLambda: number;
    conformalAlpha: number;
    isolationTrees: number;
  };
  active: boolean;
}

export interface WorkspaceSettings {
  workspaceName: string;
  organization: string;
  managerName: string;
  managerRole: string;
  defaultCurrency: 'INR';
  defaultBudget: number;
  defaultWeights: OptimizationWeights;
  demoModeNoticeAcknowledged: boolean;
  aiIntegrationStatus: 'gemini_configured' | 'demo_offline';
  activeModelVersionId: string;
  datasetVersion: string;
}

export interface OverviewPayload {
  summary: {
    activeCampaigns: number;
    approvedCampaigns: number;
    totalPlannedBudget: number;
    predictedCampaignReach: number;
    predictedEngagements: number;
    blendedEngagementRate: number;
    creatorsIndexed: number;
    flaggedForReview: number;
    modelVersionId: string;
    modelR2: number;
    intervalCoverage80Pct: number;
    isDemoMode: boolean;
    aiIntegrationStatus: 'gemini_configured' | 'demo_offline';
  };
  featuredCampaign: CampaignRecord;
  recentCampaigns: Array<{
    id: string;
    title: string;
    status: CampaignStatus;
    totalBudget: number;
    totalSpend: number;
    expectedViewsAdjusted: number;
    expectedEngagements: number;
    selectedCount: number;
    updatedAt: string;
  }>;
  agentActivity: AgentFindingSummary[];
  recentRevisions: CampaignRevision[];
  topTrends: TrendForecast[];
  provenance: DataProvenance;
}
