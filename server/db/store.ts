import fs from 'node:fs';
import path from 'node:path';
import type {
  ApprovalRecord,
  CampaignRecord,
  CampaignRevision,
  CreatorRecord,
  DataProvenance,
  HistoricalPost,
  ModelEvaluationRecord,
  ModelVersionRecord,
  WorkspaceSettings,
} from '../../src/shared/types.ts';
import { generateSeedDataset, type TopicWeekRow } from '../data/seedDataset.ts';
import { trainAndEvaluatePipeline, type TrainedBundle } from '../ml/engine.ts';
import { DEFAULT_WEIGHTS, orchestrateCampaign } from '../agents/orchestrator.ts';
import { isGeminiConfigured, parseBriefDeterministic } from '../gemini.ts';

interface PersistedDatabase {
  users: Array<{ id: string; name: string; role: string; email: string }>;
  creators: CreatorRecord[];
  historical_posts: HistoricalPost[];
  topic_history: TopicWeekRow[];
  campaigns: CampaignRecord[];
  campaign_revisions: CampaignRevision[];
  approval_records: ApprovalRecord[];
  model_versions: ModelVersionRecord[];
  model_evaluations: ModelEvaluationRecord[];
  settings: WorkspaceSettings;
  provenance: DataProvenance;
}

const DATA_DIR = process.env.VERCEL
  ? path.resolve('/tmp', 'spendwise_data')
  : path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'spendwise_store.json');

export class SpendWiseStore {
  public db: PersistedDatabase;
  public bundle: TrainedBundle;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const seed = generateSeedDataset();
    this.bundle = trainAndEvaluatePipeline(seed.creators, seed.posts, seed.topicHistory);

    if (fs.existsSync(STORE_PATH)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as PersistedDatabase;
        this.db = parsed;
        // Re-train live ML bundle from stored dataset so model object is always genuinely fitted
        this.bundle = trainAndEvaluatePipeline(
          this.db.creators,
          this.db.historical_posts,
          this.db.topic_history,
          {
            versionSuffix: this.db.model_versions[0]?.id?.replace('sw-gbdt-', '') || 'v1.2',
            numTrees: this.db.model_versions[0]?.hyperparameters.numTrees ?? 42,
            maxDepth: this.db.model_versions[0]?.hyperparameters.maxDepth ?? 3,
            learningRate: this.db.model_versions[0]?.hyperparameters.learningRate ?? 0.095,
            ridgeLambda: this.db.model_versions[0]?.hyperparameters.ridgeLambda ?? 1.8,
          }
        );
        // Ensure AI integration status reflects live server env
        this.db.settings.aiIntegrationStatus = isGeminiConfigured()
          ? 'gemini_configured'
          : 'demo_offline';
        return;
      } catch (err) {
        console.warn('[SpendWise Store] Reinitializing store after read issue:', err);
      }
    }

    const demoBrief =
      'We are launching a sunscreen brand targeting college students in India. Our campaign budget is ₹10,00,000. We want maximum reach and engagement. Prioritize skincare creators, emerging influencers and authentic audiences. Avoid creators with suspicious engagement.';
    const goal = parseBriefDeterministic('CMP-2027-01', demoBrief, 1000000);
    const flagship = orchestrateCampaign({
      campaignId: 'CMP-2027-01',
      title: 'SunShield India Campus Launch',
      brandName: 'SunShield Care',
      goal,
      weights: DEFAULT_WEIGHTS,
      creators: seed.creators,
      bundle: this.bundle,
      status: 'In Review',
    });

    const secondaryBrief =
      'Pre-monsoon matte gel SPF awareness drive focused on young urban men and women commuting outdoors. Budget ₹6,00,000. Prioritize engagement over reach and avoid suspicious engagement.';
    const secondaryGoal = parseBriefDeterministic('CMP-2027-02', secondaryBrief, 600000);
    const secondary = orchestrateCampaign({
      campaignId: 'CMP-2027-02',
      title: 'Matte Gel SPF Commuter Burst',
      brandName: 'SunShield Care',
      goal: secondaryGoal,
      weights: {
        ...DEFAULT_WEIGHTS,
        reachWeight: 0.3,
        engagementWeight: 0.7,
        emergingCreatorBoost: 0.7,
      },
      creators: seed.creators,
      bundle: this.bundle,
      status: 'Draft',
    });

    this.db = {
      users: [],
      creators: seed.creators,
      historical_posts: seed.posts,
      topic_history: seed.topicHistory,
      campaigns: [flagship, secondary],
      campaign_revisions: [],
      approval_records: [],
      model_versions: [this.bundle.version],
      model_evaluations: [this.bundle.evaluation],
      settings: {
        workspaceName: 'SunShield India Workspace',
        organization: 'EnCode 2027 Demo Brand',
        managerName: '',
        managerRole: 'Brand Manager',
        defaultCurrency: 'INR',
        defaultBudget: 1000000,
        defaultWeights: DEFAULT_WEIGHTS,
        demoModeNoticeAcknowledged: false,
        aiIntegrationStatus: isGeminiConfigured() ? 'gemini_configured' : 'demo_offline',
        activeModelVersionId: this.bundle.version.id,
        datasetVersion: seed.provenance.datasetVersion,
      },
      provenance: seed.provenance,
    };

    this.persist();
  }

  public persist(): void {
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.db, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  public upsertCampaign(campaign: CampaignRecord): CampaignRecord {
    const idx = this.db.campaigns.findIndex((c) => c.id === campaign.id);
    if (idx >= 0) {
      this.db.campaigns[idx] = campaign;
    } else {
      this.db.campaigns.unshift(campaign);
    }
    this.persist();
    return campaign;
  }

  public retrainModel(params?: {
    numTrees?: number;
    maxDepth?: number;
    learningRate?: number;
    ridgeLambda?: number;
  }): { version: ModelVersionRecord; evaluation: ModelEvaluationRecord } {
    const nextMinor = this.db.model_versions.length + 2;
    const versionSuffix = `v1.${nextMinor}`;
    this.bundle = trainAndEvaluatePipeline(
      this.db.creators,
      this.db.historical_posts,
      this.db.topic_history,
      {
        versionSuffix,
        numTrees: params?.numTrees ?? 42,
        maxDepth: params?.maxDepth ?? 3,
        learningRate: params?.learningRate ?? 0.095,
        ridgeLambda: params?.ridgeLambda ?? 1.8,
      }
    );
    this.db.model_versions.forEach((m) => {
      m.active = false;
    });
    this.db.model_versions.unshift(this.bundle.version);
    this.db.model_evaluations.unshift(this.bundle.evaluation);
    this.db.settings.activeModelVersionId = this.bundle.version.id;
    this.persist();
    return {
      version: this.bundle.version,
      evaluation: this.bundle.evaluation,
    };
  }
}
