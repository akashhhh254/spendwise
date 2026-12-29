import type {
  AuditResult,
  CampaignGoal,
  CampaignRecord,
  CampaignRevision,
  CreatorPrediction,
  CreatorRecord,
  DataProvenance,
  HistoricalPost,
  ModelEvaluationRecord,
  ModelVersionRecord,
  OptimizationWeights,
  OverviewPayload,
  TrendForecast,
  WorkspaceSettings,
} from '../shared/types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) msg = errBody.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export interface CreatorBundleItem {
  creator: CreatorRecord;
  prediction: CreatorPrediction;
  audit: AuditResult;
  history: HistoricalPost[];
}

export const api = {
  getOverview: () => requestJson<OverviewPayload>('/api/overview'),
  getCampaigns: () =>
    requestJson<{ campaigns: CampaignRecord[]; provenance: DataProvenance }>('/api/campaigns'),
  getCampaign: (id: string) =>
    requestJson<{ campaign: CampaignRecord; provenance: DataProvenance }>(`/api/campaigns/${id}`),
  createCampaign: (body: { brief: string; budget?: number; title?: string; brandName?: string }) =>
    requestJson<{ campaign: CampaignRecord; provenance: DataProvenance }>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  analyzeBrief: (body: { brief: string; budget?: number }) =>
    requestJson<{ goal: CampaignGoal; provenance: DataProvenance }>('/api/campaigns/analyze', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  optimizeCampaign: (body: {
    campaignId: string;
    budget?: number;
    weights?: Partial<OptimizationWeights>;
    planPreset?: 'recommended' | 'safer_verified' | 'emerging_reach';
  }) =>
    requestJson<{ campaign: CampaignRecord; revision: CampaignRevision }>('/api/campaigns/optimize', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  modifyCampaign: (body: { campaignId: string; instruction: string }) =>
    requestJson<{
      campaign: CampaignRecord;
      revision: CampaignRevision;
      actionType: 'reoptimize' | 'explain';
      answer: string;
    }>('/api/campaigns/modify', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  approveCampaign: (
    campaignId: string,
    body: { decision: 'Approved' | 'Changes Requested'; note?: string; approvedBy?: string }
  ) =>
    requestJson<{ campaign: CampaignRecord }>(`/api/campaigns/${campaignId}/approve`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getCreators: () =>
    requestJson<{
      creators: CreatorBundleItem[];
      provenance: DataProvenance;
      modelVersionId: string;
    }>('/api/creators'),
  getTrends: () =>
    requestJson<{ trends: TrendForecast[]; provenance: DataProvenance }>('/api/trends'),
  getAudits: () =>
    requestJson<{
      audits: Array<{ audit: AuditResult; creator: CreatorRecord }>;
      provenance: DataProvenance;
    }>('/api/audits'),
  getModelPerformance: () =>
    requestJson<{
      activeVersion: ModelVersionRecord;
      evaluation: ModelEvaluationRecord;
      versionHistory: ModelVersionRecord[];
      provenance: DataProvenance;
      geminiConfigured: boolean;
    }>('/api/models/performance'),
  retrainModel: (body?: {
    numTrees?: number;
    maxDepth?: number;
    learningRate?: number;
    ridgeLambda?: number;
  }) =>
    requestJson<{
      activeVersion: ModelVersionRecord;
      evaluation: ModelEvaluationRecord;
      versionHistory: ModelVersionRecord[];
    }>('/api/models/retrain', {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    }),
  runLiveLlmBaseline: () =>
    requestJson<{
      evaluation: ModelEvaluationRecord;
      liveResult: { evaluatedCount: number; maeViews: number; rmseViews: number; r2Views: number };
    }>('/api/models/llm-baseline', { method: 'POST' }),
  exportCsv: async (campaignId: string): Promise<string> => {
    const res = await fetch('/api/reports/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaignId, format: 'csv' }),
    });
    if (!res.ok) throw new Error('Failed to export CSV.');
    return res.text();
  },
  exportJson: (campaignId: string) =>
    requestJson<Record<string, unknown>>('/api/reports/export', {
      method: 'POST',
      body: JSON.stringify({ campaignId, format: 'json' }),
    }),
  getSettings: () =>
    requestJson<{
      settings: WorkspaceSettings;
      provenance: DataProvenance;
      defaultWeights: OptimizationWeights;
      datasetStats: {
        creators: number;
        historicalPosts: number;
        topicSeries: number;
        campaigns: number;
        revisions: number;
        approvals: number;
      };
    }>('/api/settings'),
  updateSettings: (patch: Partial<WorkspaceSettings>) =>
    requestJson<{ settings: WorkspaceSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
};
