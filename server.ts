import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { SpendWiseStore } from './server/db/store.ts';
import { predictForCreator } from './server/ml/engine.ts';
import { callMlServicePredict, checkMlServiceHealth } from './server/ml/client.ts';
import { DEFAULT_WEIGHTS, orchestrateCampaign } from './server/agents/orchestrator.ts';
import {
  generateGroundedExplanation,
  isGeminiConfigured,
  parseBriefWithGemini,
  parseModificationWithGemini,
  runLiveGeminiBaselineSample,
} from './server/gemini.ts';
import type {
  ApprovalRecord,
  CampaignRevision,
  OptimizationWeights,
  OverviewPayload,
} from './src/shared/types.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));

// Security response headers (iframe-friendly, no X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const store = new SpendWiseStore();

// Validation Schemas
const weightsSchema = z.object({
  reachWeight: z.number().min(0).max(1),
  engagementWeight: z.number().min(0).max(1),
  emergingCreatorBoost: z.number().min(0).max(1),
  trendRelevanceWeight: z.number().min(0).max(1),
  auditPenaltyStrength: z.number().min(0).max(1),
  excludeElevatedRisk: z.boolean(),
  minBrandSuitability: z.number().min(0).max(100),
  maxPostsPerCreator: z.number().int().min(1).max(3),
  maxBudgetSharePerCreator: z.number().min(0.1).max(0.6),
});

const analyzeSchema = z.object({
  brief: z.string().min(12).max(2500),
  budget: z.number().min(50000).max(50000000).optional(),
  title: z.string().min(2).max(120).optional(),
  brandName: z.string().min(2).max(100).optional(),
});

const optimizeSchema = z.object({
  campaignId: z.string().min(2).max(60),
  budget: z.number().min(50000).max(50000000).optional(),
  weights: weightsSchema.partial().optional(),
  planPreset: z.enum(['recommended', 'safer_verified', 'emerging_reach']).optional(),
});

const modifySchema = z.object({
  campaignId: z.string().min(2).max(60),
  instruction: z.string().min(3).max(1200),
});

const approveSchema = z.object({
  decision: z.enum(['Approved', 'Changes Requested']),
  note: z.string().max(800).optional(),
  approvedBy: z.string().min(2).max(100).optional(),
});

const retrainSchema = z.object({
  numTrees: z.number().int().min(10).max(80).optional(),
  maxDepth: z.number().int().min(2).max(5).optional(),
  learningRate: z.number().min(0.02).max(0.3).optional(),
  ridgeLambda: z.number().min(0.1).max(10).optional(),
});

const mlPredictSchema = z.object({
  category: z.string().min(2).max(64),
  format: z.enum(['Reel', 'Short Video', 'Carousel', 'Static Post']),
  is_sponsored: z.union([z.literal(0), z.literal(1)]).default(1),
  followers_at_post: z.number().positive().max(100000000),
  prior_avg_views_4: z.number().positive().max(100000000),
  prior_avg_eng_rate_4: z.number().positive().max(1),
  prior_views_cv_4: z.number().min(0).max(5).optional(),
  posting_freq_per_week: z.number().positive().max(50),
  days_since_last_post: z.number().min(0).max(365),
  topic_momentum_at_post: z.number().min(0).max(1),
});

// Helper: wrap async handlers cleanly
const wrap =
  (fn: (req: Request, res: Response) => Promise<void> | void) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };

// --- REST API ROUTES ---

app.get(
  '/api/health',
  wrap(async (_req, res) => {
    const mlService = await checkMlServiceHealth();
    res.json({
      status: 'ok',
      modelVersionId: store.bundle.version.id,
      geminiConfigured: isGeminiConfigured(),
      datasetVersion: store.db.provenance.datasetVersion,
      isDemoMode: true,
      mlService,
    });
  })
);

app.post(
  '/api/ml/predict',
  wrap(async (req, res) => {
    const parsed = mlPredictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid prediction payload.', details: parsed.error.flatten() });
      return;
    }
    const result = await callMlServicePredict(parsed.data);
    if (result.status !== 200 || !result.data) {
      res.status(result.status).json({ error: result.error ?? 'ML service prediction unavailable.' });
      return;
    }
    res.json(result.data);
  })
);

app.get(
  '/api/overview',
  wrap((_req, res) => {
    const featured = store.db.campaigns[0];
    const totalPlannedBudget = store.db.campaigns.reduce((s, c) => s + c.totalBudget, 0);
    const approvedCount = store.db.campaigns.filter((c) => c.status === 'Approved').length;
    const flaggedCount = store.bundle.audits.filter((a) => a.riskLevel === 'Elevated').length;
    const primaryMetric = store.bundle.evaluation.comparisons[0];

    const payload: OverviewPayload = {
      summary: {
        activeCampaigns: store.db.campaigns.length,
        approvedCampaigns: approvedCount,
        totalPlannedBudget,
        predictedCampaignReach: featured.expectedViewsAdjusted,
        predictedEngagements: featured.expectedEngagements,
        blendedEngagementRate: featured.blendedEngagementRate,
        creatorsIndexed: store.db.creators.length,
        flaggedForReview: flaggedCount,
        modelVersionId: store.bundle.version.id,
        modelR2: primaryMetric?.r2Views ?? 0,
        intervalCoverage80Pct: store.bundle.evaluation.actualCoverage80Pct,
        isDemoMode: true,
        aiIntegrationStatus: isGeminiConfigured() ? 'gemini_configured' : 'demo_offline',
      },
      featuredCampaign: featured,
      recentCampaigns: store.db.campaigns.slice(0, 6).map((c) => ({
        id: c.id,
        title: c.title,
        status: c.status,
        totalBudget: c.totalBudget,
        totalSpend: c.totalSpend,
        expectedViewsAdjusted: c.expectedViewsAdjusted,
        expectedEngagements: c.expectedEngagements,
        selectedCount: c.selectedCreators.length,
        updatedAt: c.updatedAt,
      })),
      agentActivity: featured.agentFindings,
      recentRevisions: store.db.campaign_revisions.slice(0, 6),
      topTrends: [...store.bundle.trends]
        .sort((a, b) => b.forecastDeltaPct - a.forecastDeltaPct)
        .slice(0, 4),
      provenance: store.db.provenance,
    };

    res.json(payload);
  })
);

app.get(
  '/api/campaigns',
  wrap((_req, res) => {
    res.json({
      campaigns: store.db.campaigns,
      provenance: store.db.provenance,
    });
  })
);

app.get(
  '/api/campaigns/:id',
  wrap((req, res) => {
    const campaign = store.db.campaigns.find((c) => c.id === req.params.id);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    res.json({ campaign, provenance: store.db.provenance });
  })
);

app.post(
  '/api/campaigns',
  wrap(async (req, res) => {
    const parsed = analyzeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid campaign brief input.', details: parsed.error.flatten() });
      return;
    }
    const nextNum = store.db.campaigns.length + 1;
    const campaignId = `CMP-2027-${String(nextNum).padStart(2, '0')}`;
    const goal = await parseBriefWithGemini(campaignId, parsed.data.brief, parsed.data.budget);

    const weights: OptimizationWeights = {
      ...store.db.settings.defaultWeights,
      reachWeight:
        goal.primaryObjective === 'Maximum Reach'
          ? 0.72
          : goal.primaryObjective === 'Maximum Engagement'
            ? 0.28
            : 0.48,
      engagementWeight:
        goal.primaryObjective === 'Maximum Reach'
          ? 0.28
          : goal.primaryObjective === 'Maximum Engagement'
            ? 0.72
            : 0.52,
      emergingCreatorBoost: goal.preferEmergingCreators ? 0.75 : 0.35,
      excludeElevatedRisk: goal.avoidSuspiciousEngagement,
    };

    const title =
      parsed.data.title?.trim() ||
      `${goal.productFocus.split(' ').slice(0, 3).join(' ')} Plan`;
    const campaign = orchestrateCampaign({
      campaignId,
      title,
      brandName: parsed.data.brandName?.trim() || store.db.settings.organization,
      goal,
      weights,
      creators: store.db.creators,
      bundle: store.bundle,
      status: 'In Review',
    });

    store.upsertCampaign(campaign);
    res.status(201).json({ campaign, provenance: store.db.provenance });
  })
);

app.post(
  '/api/campaigns/analyze',
  wrap(async (req, res) => {
    const parsed = analyzeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid campaign brief input.', details: parsed.error.flatten() });
      return;
    }
    const tempId = `PREVIEW-${Date.now()}`;
    const goal = await parseBriefWithGemini(tempId, parsed.data.brief, parsed.data.budget);
    res.json({ goal, provenance: store.db.provenance });
  })
);

app.post(
  '/api/campaigns/optimize',
  wrap((req, res) => {
    const parsed = optimizeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid optimization request.', details: parsed.error.flatten() });
      return;
    }
    const existing = store.db.campaigns.find((c) => c.id === parsed.data.campaignId);
    if (!existing) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }

    let nextWeights: OptimizationWeights = {
      ...existing.weights,
      ...(parsed.data.weights ?? {}),
    };

    if (parsed.data.planPreset === 'safer_verified') {
      nextWeights = {
        ...nextWeights,
        excludeElevatedRisk: true,
        auditPenaltyStrength: 1.0,
        minBrandSuitability: 78,
        maxPostsPerCreator: 2,
      };
    } else if (parsed.data.planPreset === 'emerging_reach') {
      nextWeights = {
        ...nextWeights,
        emergingCreatorBoost: 0.92,
        engagementWeight: 0.65,
        reachWeight: 0.35,
        maxPostsPerCreator: 3,
      };
    }

    const nextBudget = parsed.data.budget ?? existing.totalBudget;
    const nextGoal = { ...existing.goal, targetBudget: nextBudget };

    const updated = orchestrateCampaign({
      campaignId: existing.id,
      title: existing.title,
      brandName: existing.brandName,
      goal: nextGoal,
      weights: nextWeights,
      creators: store.db.creators,
      bundle: store.bundle,
      existingRevisions: existing.revisions,
      existingApprovals: existing.approvals,
      status: existing.status === 'Approved' ? 'In Review' : existing.status,
      createdAt: existing.createdAt,
    });

    const revision: CampaignRevision = {
      id: `REV-${Date.now()}`,
      campaignId: existing.id,
      revisionNumber: existing.revisions.length + 1,
      instruction: parsed.data.planPreset
        ? `Applied preset: ${parsed.data.planPreset.replace('_', ' ')}`
        : `Adjusted budget/weights (₹${nextBudget.toLocaleString('en-IN')})`,
      interpretedAction: `Recalculated portfolio across ${updated.selectedCreators.length} creators`,
      parsingMode: 'deterministic_demo',
      previousBudget: existing.totalBudget,
      newBudget: updated.totalBudget,
      previousViews: existing.expectedViewsAdjusted,
      newViews: updated.expectedViewsAdjusted,
      previousEngagements: existing.expectedEngagements,
      newEngagements: updated.expectedEngagements,
      narrativeResponse: updated.executiveSummary,
      modelVersionId: store.bundle.version.id,
      createdAt: new Date().toISOString(),
    };
    updated.revisions = [revision, ...existing.revisions];
    store.db.campaign_revisions.unshift(revision);
    store.upsertCampaign(updated);

    res.json({ campaign: updated, revision });
  })
);

app.post(
  '/api/campaigns/modify',
  wrap(async (req, res) => {
    const parsed = modifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid modification instruction.', details: parsed.error.flatten() });
      return;
    }
    const existing = store.db.campaigns.find((c) => c.id === parsed.data.campaignId);
    if (!existing) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }

    const intent = await parseModificationWithGemini(parsed.data.instruction, existing);

    if (intent.actionType === 'explain') {
      const answer = await generateGroundedExplanation(
        parsed.data.instruction,
        existing,
        intent.targetCreatorId
      );
      const revision: CampaignRevision = {
        id: `REV-${Date.now()}`,
        campaignId: existing.id,
        revisionNumber: existing.revisions.length + 1,
        instruction: parsed.data.instruction,
        interpretedAction: intent.interpretedAction,
        parsingMode: intent.parsingMode,
        previousBudget: existing.totalBudget,
        newBudget: existing.totalBudget,
        previousViews: existing.expectedViewsAdjusted,
        newViews: existing.expectedViewsAdjusted,
        previousEngagements: existing.expectedEngagements,
        newEngagements: existing.expectedEngagements,
        narrativeResponse: answer,
        modelVersionId: store.bundle.version.id,
        createdAt: new Date().toISOString(),
      };
      existing.revisions = [revision, ...existing.revisions];
      existing.updatedAt = revision.createdAt;
      store.db.campaign_revisions.unshift(revision);
      store.upsertCampaign(existing);
      res.json({ campaign: existing, revision, actionType: 'explain', answer });
      return;
    }

    const nextWeights: OptimizationWeights = {
      ...existing.weights,
      ...intent.weightChanges,
    };
    const nextBudget = intent.newBudget ?? existing.totalBudget;
    const nextGoal = { ...existing.goal, targetBudget: nextBudget };

    const updated = orchestrateCampaign({
      campaignId: existing.id,
      title: existing.title,
      brandName: existing.brandName,
      goal: nextGoal,
      weights: nextWeights,
      creators: store.db.creators,
      bundle: store.bundle,
      existingRevisions: existing.revisions,
      existingApprovals: existing.approvals,
      status: 'In Review',
      createdAt: existing.createdAt,
    });

    const deltaViews = updated.expectedViewsAdjusted - existing.expectedViewsAdjusted;
    const deltaEng = updated.expectedEngagements - existing.expectedEngagements;
    const narrative = `${intent.interpretedAction}. Updated spend is ₹${updated.totalSpend.toLocaleString('en-IN')} of ₹${updated.totalBudget.toLocaleString('en-IN')} across ${updated.selectedCreators.length} creators (${deltaViews >= 0 ? '+' : ''}${deltaViews.toLocaleString('en-IN')} views, ${deltaEng >= 0 ? '+' : ''}${deltaEng.toLocaleString('en-IN')} engagements vs previous revision).`;

    const revision: CampaignRevision = {
      id: `REV-${Date.now()}`,
      campaignId: existing.id,
      revisionNumber: existing.revisions.length + 1,
      instruction: parsed.data.instruction,
      interpretedAction: intent.interpretedAction,
      parsingMode: intent.parsingMode,
      previousBudget: existing.totalBudget,
      newBudget: updated.totalBudget,
      previousViews: existing.expectedViewsAdjusted,
      newViews: updated.expectedViewsAdjusted,
      previousEngagements: existing.expectedEngagements,
      newEngagements: updated.expectedEngagements,
      narrativeResponse: narrative,
      modelVersionId: store.bundle.version.id,
      createdAt: new Date().toISOString(),
    };
    updated.revisions = [revision, ...existing.revisions];
    store.db.campaign_revisions.unshift(revision);
    store.upsertCampaign(updated);

    res.json({ campaign: updated, revision, actionType: 'reoptimize', answer: narrative });
  })
);

app.post(
  '/api/campaigns/:id/approve',
  wrap((req, res) => {
    const parsed = approveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid approval payload.', details: parsed.error.flatten() });
      return;
    }
    const campaign = store.db.campaigns.find((c) => c.id === req.params.id);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }

    const approval: ApprovalRecord = {
      id: `APR-${Date.now()}`,
      campaignId: campaign.id,
      approvedBy: parsed.data.approvedBy?.trim() || store.db.settings.managerName?.trim() || 'Brand Manager',
      role: store.db.settings.managerRole,
      decision: parsed.data.decision,
      note: parsed.data.note?.trim() || (parsed.data.decision === 'Approved' ? 'Plan reviewed and approved for outreach verification.' : 'Requested further creator adjustments.'),
      approvedBudget: campaign.totalSpend,
      selectedCreatorCount: campaign.selectedCreators.length,
      modelVersionId: store.bundle.version.id,
      timestamp: new Date().toISOString(),
    };

    campaign.status = parsed.data.decision === 'Approved' ? 'Approved' : 'In Review';
    campaign.approvals = [approval, ...campaign.approvals];
    campaign.updatedAt = approval.timestamp;
    store.db.approval_records.unshift(approval);
    store.upsertCampaign(campaign);

    res.json({ campaign, approval });
  })
);

app.get(
  '/api/creators',
  wrap((_req, res) => {
    const auditMap = new Map(store.bundle.audits.map((a) => [a.creatorId, a]));
    const items = store.db.creators.map((creator) => {
      const prediction = predictForCreator(store.bundle, creator, 0.64, true);
      const audit = auditMap.get(creator.id)!;
      const history = store.db.historical_posts
        .filter((p) => p.creatorId === creator.id)
        .sort((a, b) => a.weekNumber - b.weekNumber);
      return { creator, prediction, audit, history };
    });
    res.json({ creators: items, provenance: store.db.provenance, modelVersionId: store.bundle.version.id });
  })
);

app.get(
  '/api/creators/:id/prediction',
  wrap((req, res) => {
    const creator = store.db.creators.find((c) => c.id === req.params.id);
    if (!creator) {
      res.status(404).json({ error: 'Creator not found.' });
      return;
    }
    const prediction = predictForCreator(store.bundle, creator, 0.64, true);
    const audit = store.bundle.audits.find((a) => a.creatorId === creator.id);
    const history = store.db.historical_posts
      .filter((p) => p.creatorId === creator.id)
      .sort((a, b) => a.weekNumber - b.weekNumber);
    res.json({ creator, prediction, audit, history, provenance: store.db.provenance });
  })
);

app.get(
  '/api/trends',
  wrap((_req, res) => {
    res.json({
      trends: store.bundle.trends,
      provenance: store.db.provenance,
    });
  })
);

app.get(
  '/api/audits',
  wrap((_req, res) => {
    const creatorMap = new Map(store.db.creators.map((c) => [c.id, c]));
    const audits = store.bundle.audits
      .map((audit) => ({
        audit,
        creator: creatorMap.get(audit.creatorId)!,
      }))
      .sort((a, b) => b.audit.anomalyScore - a.audit.anomalyScore);
    res.json({ audits, provenance: store.db.provenance });
  })
);

app.get(
  '/api/models/performance',
  wrap((_req, res) => {
    res.json({
      activeVersion: store.bundle.version,
      evaluation: store.bundle.evaluation,
      versionHistory: store.db.model_versions,
      provenance: store.db.provenance,
      geminiConfigured: isGeminiConfigured(),
    });
  })
);

app.post(
  '/api/models/retrain',
  wrap((req, res) => {
    const parsed = retrainSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid hyperparameters.', details: parsed.error.flatten() });
      return;
    }
    const result = store.retrainModel(parsed.data);
    res.json({
      activeVersion: result.version,
      evaluation: result.evaluation,
      versionHistory: store.db.model_versions,
    });
  })
);

app.post(
  '/api/models/llm-baseline',
  wrap(async (_req, res) => {
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          'Live Gemini API key is not configured on the server. Demo Mode uses the deterministic heuristic baseline for comparison.',
      });
      return;
    }
    const testPosts = store.db.historical_posts.filter((p) => p.weekNumber >= 20);
    const liveResult = await runLiveGeminiBaselineSample(testPosts);
    if (!liveResult) {
      res.status(502).json({ error: 'Could not obtain structured predictions from Gemini baseline call.' });
      return;
    }
    // Replace or update LLM baseline row with honest sample-size disclosure
    const ev = store.bundle.evaluation;
    const existingIdx = ev.comparisons.findIndex((c) => c.modelType === 'LLM Baseline');
    const newRow = {
      modelName: `Live Gemini Baseline (${liveResult.modelUsed}, n=${liveResult.evaluatedCount})`,
      modelType: 'LLM Baseline' as const,
      maeViews: liveResult.maeViews,
      rmseViews: liveResult.rmseViews,
      r2Views: liveResult.r2Views,
      mapeViewsPct: liveResult.mapeViewsPct,
      maeEngRatePctPts: 0,
      intervalCoverage80Pct: null,
      note: `Live zero-shot Gemini evaluation on first ${liveResult.evaluatedCount} held-out test posts (Weeks 20–26) using identical pre-publication fields.`,
      isSimulatedBaseline: false,
    };
    if (existingIdx >= 0) ev.comparisons[existingIdx] = newRow;
    else ev.comparisons.push(newRow);
    store.persist();
    res.json({ evaluation: ev, liveResult });
  })
);

app.post(
  '/api/reports/export',
  wrap((req, res) => {
    const campaignId = typeof req.body?.campaignId === 'string' ? req.body.campaignId : store.db.campaigns[0]?.id;
    const format = req.body?.format === 'csv' ? 'csv' : 'json';
    const campaign = store.db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }

    if (format === 'csv') {
      const headers = [
        'CreatorID',
        'Category',
        'Tier',
        'Posts',
        'SimulatedFeePerPostINR',
        'TotalSpendINR',
        'ExpectedViewsAdjusted',
        'IntervalLow80',
        'IntervalHigh80',
        'ExpectedEngagements',
        'ExpectedEngRatePct',
        'CPV_INR',
        'AuditRisk',
        'AnomalyScore',
      ];
      const rows = campaign.selectedCreators.map((c) =>
        [
          c.creatorId,
          `"${c.primaryCategory}"`,
          c.tier,
          c.posts,
          c.simulatedFeePerPost,
          c.totalSpend,
          c.expectedViewsOverlapAdjusted,
          c.expectedViewsLow,
          c.expectedViewsHigh,
          c.expectedEngagements,
          (c.expectedEngRate * 100).toFixed(2),
          c.cpvInr,
          c.auditRiskLevel,
          c.anomalyScore,
        ].join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="spendwise-${campaign.id}.csv"`);
      res.send([headers.join(','), ...rows].join('\n'));
      return;
    }

    res.json({
      generatedAt: new Date().toISOString(),
      campaign,
      modelEvaluation: store.bundle.evaluation,
      provenance: store.db.provenance,
    });
  })
);

app.get(
  '/api/settings',
  wrap((_req, res) => {
    store.db.settings.aiIntegrationStatus = isGeminiConfigured()
      ? 'gemini_configured'
      : 'demo_offline';
    res.json({
      settings: store.db.settings,
      provenance: store.db.provenance,
      defaultWeights: DEFAULT_WEIGHTS,
      datasetStats: {
        creators: store.db.creators.length,
        historicalPosts: store.db.historical_posts.length,
        topicSeries: store.bundle.trends.length,
        campaigns: store.db.campaigns.length,
        revisions: store.db.campaign_revisions.length,
        approvals: store.db.approval_records.length,
      },
    });
  })
);

app.patch(
  '/api/settings',
  wrap((req, res) => {
    const patchSchema = z.object({
      workspaceName: z.string().min(2).max(100).optional(),
      organization: z.string().min(2).max(100).optional(),
      managerName: z.string().max(100).optional(),
      managerRole: z.string().min(2).max(100).optional(),
      defaultBudget: z.number().min(50000).max(50000000).optional(),
      defaultWeights: weightsSchema.partial().optional(),
      demoModeNoticeAcknowledged: z.boolean().optional(),
    });
    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings update.', details: parsed.error.flatten() });
      return;
    }
    store.db.settings = {
      ...store.db.settings,
      ...parsed.data,
      defaultWeights: {
        ...store.db.settings.defaultWeights,
        ...(parsed.data.defaultWeights ?? {}),
      },
      aiIntegrationStatus: isGeminiConfigured() ? 'gemini_configured' : 'demo_offline',
    };
    store.persist();
    res.json({ settings: store.db.settings });
  })
);

// Error handler (clean JSON, never leak stack traces)
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[SpendWise Server Error]', err.message);
  res.status(500).json({ error: 'Unexpected server error while processing your request.' });
});

const isVercel = Boolean(process.env.VERCEL);
const isProd = process.env.NODE_ENV === 'production' || isVercel;
const distDir = path.resolve(process.cwd(), 'dist');

if (isProd && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.resolve(distDir, 'index.html'));
  });
}

async function start() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `SpendWise AI server running on http://localhost:${PORT} (Model ${store.bundle.version.id} · Gemini ${isGeminiConfigured() ? 'Configured' : 'Demo Fallback'})`
    );
  });
}

if (!isVercel) {
  start();
}

export default app;
