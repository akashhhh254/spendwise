import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AuditResult,
  CampaignRecord,
  CreatorPrediction,
  CreatorRecord,
  TrendForecast,
  WorkspaceSettings,
} from '../shared/types';

function requireVerifiedUid(): string {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with a verified Google account to sync with Firestore.');
  }
  return user.uid;
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').slice(0, max);
}

export async function saveWorkspaceToFirestore(settings: WorkspaceSettings): Promise<void> {
  const uid = requireVerifiedUid();
  const path = `workspaces/${uid}`;
  try {
    await setDoc(doc(db, 'workspaces', uid), {
      ownerId: uid,
      workspaceName: clampStr(settings.workspaceName || 'SpendWise Workspace', 120),
      organization: clampStr(settings.organization || 'Brand Team', 120),
      managerRole: clampStr(settings.managerRole || 'Brand Manager', 80),
      defaultBudget: Math.min(50000000, Math.max(50000, settings.defaultBudget)),
      demoModeNoticeAcknowledged: Boolean(settings.demoModeNoticeAcknowledged),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCampaignToFirestore(
  campaign: CampaignRecord,
  audits: Array<{ audit: AuditResult; creator: CreatorRecord }> = []
): Promise<void> {
  const uid = requireVerifiedUid();
  const campaignPath = `campaigns/${campaign.id}`;
  const ref = doc(db, 'campaigns', campaign.id);

  try {
    const snap = await getDoc(ref);
    const payloadBase = {
      id: campaign.id,
      ownerId: uid,
      title: clampStr(campaign.title, 160),
      brandName: clampStr(campaign.brandName, 120),
      status: campaign.status,
      totalBudget: Math.min(50000000, Math.max(50000, campaign.totalBudget)),
      totalSpend: Math.min(campaign.totalBudget, Math.max(0, campaign.totalSpend)),
      remainingBudget: Math.min(campaign.totalBudget, Math.max(0, campaign.remainingBudget)),
      expectedViewsRaw: Math.max(0, campaign.expectedViewsRaw),
      expectedViewsAdjusted: Math.max(0, campaign.expectedViewsAdjusted),
      overlapDiscountPct: Math.min(50, Math.max(0, campaign.overlapDiscountPct)),
      expectedViewsLow: Math.max(0, campaign.expectedViewsLow),
      expectedViewsHigh: Math.max(0, campaign.expectedViewsHigh),
      expectedEngagements: Math.max(0, campaign.expectedEngagements),
      blendedEngagementRate: Math.min(1, Math.max(0, campaign.blendedEngagementRate)),
      blendedCpv: Math.max(0, campaign.blendedCpv),
      blendedCpe: Math.max(0, campaign.blendedCpe),
      modelVersionId: clampStr(campaign.modelVersionId, 64),
      datasetVersion: clampStr(campaign.datasetVersion, 64),
      isDemoMode: Boolean(campaign.isDemoMode),
      overallConfidence: campaign.overallConfidence,
      executiveSummary: clampStr(campaign.executiveSummary, 2000),
      rawBrief: clampStr(campaign.goal.rawBrief, 2500),
      primaryObjective: clampStr(campaign.goal.primaryObjective, 80),
      targetAudience: clampStr(campaign.goal.targetAudience, 200),
      geography: clampStr(campaign.goal.geography, 160),
      productFocus: clampStr(campaign.goal.productFocus, 200),
      selectedCount: campaign.selectedCreators.length,
      updatedAt: serverTimestamp(),
    };

    if (!snap.exists()) {
      await setDoc(ref, { ...payloadBase, createdAt: serverTimestamp() });
    } else if (snap.data()?.status === 'Approved') {
      throw new Error('Approved campaigns are locked in Firestore to preserve audit integrity.');
    } else {
      await updateDoc(ref, payloadBase);
    }

    // Write bounded subcollection batch (allocations, audits, latest revisions/approvals)
    const batch = writeBatch(db);
    for (const item of campaign.selectedCreators.slice(0, 24)) {
      batch.set(doc(db, 'campaigns', campaign.id, 'allocations', item.creatorId), {
        creatorId: item.creatorId,
        ownerId: uid,
        campaignId: campaign.id,
        cohortLabel: clampStr(item.cohortLabel, 160),
        primaryCategory: clampStr(item.primaryCategory, 64),
        tier: item.tier,
        followers: item.followers,
        posts: item.posts,
        simulatedFeePerPost: item.simulatedFeePerPost,
        totalSpend: item.totalSpend,
        budgetSharePct: item.budgetSharePct,
        expectedViewsAdjusted: item.expectedViewsOverlapAdjusted,
        expectedViewsLow: item.expectedViewsLow,
        expectedViewsHigh: item.expectedViewsHigh,
        expectedEngagements: item.expectedEngagements,
        expectedEngRate: Math.min(1, Math.max(0, item.expectedEngRate)),
        cpvInr: item.cpvInr,
        cpeInr: item.cpeInr,
        auditRiskLevel: item.auditRiskLevel,
        anomalyScore: Math.min(1, Math.max(0, item.anomalyScore)),
        trendAlignmentPct: Math.min(100, Math.max(0, item.trendAlignmentPct)),
        decisionConfidence: item.decisionConfidence,
        agentAgreement: clampStr(item.agentAgreement, 64),
        updatedAt: serverTimestamp(),
      });
    }

    for (const { audit } of audits.slice(0, 24)) {
      batch.set(doc(db, 'campaigns', campaign.id, 'audits', audit.creatorId), {
        creatorId: audit.creatorId,
        ownerId: uid,
        campaignId: campaign.id,
        anomalyScore: Math.min(1, Math.max(0, audit.anomalyScore)),
        riskLevel: audit.riskLevel,
        brandSuitabilityScore: Math.min(100, Math.max(0, audit.brandSuitabilityScore)),
        dataCompletenessPct: Math.min(100, Math.max(0, audit.dataCompletenessPct)),
        summary: clampStr(audit.summary, 600),
        humanVerificationRecommended: Boolean(audit.humanVerificationRecommended),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    // Immutable revisions & approvals (create only if absent)
    for (const rev of campaign.revisions.slice(0, 5)) {
      const rRef = doc(db, 'campaigns', campaign.id, 'revisions', rev.id);
      const rSnap = await getDoc(rRef);
      if (!rSnap.exists()) {
        await setDoc(rRef, {
          id: rev.id,
          ownerId: uid,
          campaignId: campaign.id,
          revisionNumber: rev.revisionNumber,
          instruction: clampStr(rev.instruction, 1200),
          interpretedAction: clampStr(rev.interpretedAction, 600),
          previousBudget: rev.previousBudget,
          newBudget: rev.newBudget,
          previousViews: rev.previousViews,
          newViews: rev.newViews,
          previousEngagements: rev.previousEngagements,
          newEngagements: rev.newEngagements,
          narrativeResponse: clampStr(rev.narrativeResponse, 2000),
          modelVersionId: clampStr(rev.modelVersionId, 64),
          createdAt: serverTimestamp(),
        });
      }
    }

    for (const ap of campaign.approvals.slice(0, 5)) {
      const aRef = doc(db, 'campaigns', campaign.id, 'approvals', ap.id);
      const aSnap = await getDoc(aRef);
      if (!aSnap.exists()) {
        await setDoc(aRef, {
          id: ap.id,
          ownerId: uid,
          campaignId: campaign.id,
          approvedBy: clampStr(ap.approvedBy || 'Brand Manager', 120),
          role: clampStr(ap.role || 'Brand Manager', 80),
          decision: ap.decision,
          note: clampStr(ap.note, 800),
          approvedBudget: ap.approvedBudget,
          selectedCreatorCount: ap.selectedCreatorCount,
          modelVersionId: clampStr(ap.modelVersionId, 64),
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('locked in Firestore')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, campaignPath);
  }
}

export async function saveSnapshotsToFirestore(
  creators: Array<{ creator: CreatorRecord; prediction: CreatorPrediction }>,
  trends: TrendForecast[]
): Promise<{ creatorsSaved: number; trendsSaved: number }> {
  const uid = requireVerifiedUid();
  try {
    const batch = writeBatch(db);
    // Bounded explicit sync (<= 24 creators, <= 8 trends)
    for (const { creator, prediction } of creators.slice(0, 24)) {
      const docId = `${uid}_${creator.id}`;
      batch.set(doc(db, 'creators', docId), {
        id: docId,
        ownerId: uid,
        creatorId: creator.id,
        cohortLabel: clampStr(creator.cohortLabel, 160),
        primaryCategory: clampStr(creator.primaryCategory, 64),
        tier: creator.tier,
        region: clampStr(creator.region, 80),
        followers: creator.followers,
        simulatedFeePerPost: creator.simulatedFeePerPost,
        isFeeSimulated: Boolean(creator.isFeeSimulated),
        recentAvgViews: creator.recentAvgViews,
        recentAvgEngagementRate: Math.min(1, Math.max(0, creator.recentAvgEngagementRate)),
        expectedViews: prediction.expectedViews,
        expectedEngagementRate: Math.min(1, Math.max(0, prediction.expectedEngagementRate)),
        expectedViewsLow: prediction.viewsInterval.low,
        expectedViewsHigh: prediction.viewsInterval.high,
        modelVersionId: clampStr(prediction.modelVersionId, 64),
        isSynthetic: Boolean(creator.isSynthetic),
        updatedAt: serverTimestamp(),
      });
    }

    for (const t of trends.slice(0, 12)) {
      const docId = `${uid}_${t.topicId}`;
      batch.set(doc(db, 'trends', docId), {
        id: docId,
        ownerId: uid,
        topicId: t.topicId,
        topicName: clampStr(t.topicName, 120),
        currentIndex: Math.min(100, Math.max(0, t.currentIndex)),
        forecast6WeekIndex: Math.min(100, Math.max(0, t.forecast6WeekIndex)),
        forecastDeltaPct: t.forecastDeltaPct,
        fourWeekGrowthPct: t.fourWeekGrowthPct,
        direction: t.direction,
        confidencePct: Math.min(100, Math.max(0, t.confidencePct)),
        confidenceLabel: t.confidenceLabel,
        isSynthetic: Boolean(t.isSynthetic),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return {
      creatorsSaved: Math.min(24, creators.length),
      trendsSaved: Math.min(12, trends.length),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'creators|trends');
  }
}

export async function listUserCampaignIdsFromFirestore(): Promise<
  Array<{ id: string; title: string; status: string; totalSpend: number; totalBudget: number }>
> {
  const uid = requireVerifiedUid();
  try {
    const q = query(
      collection(db, 'campaigns'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        title: String(data.title ?? ''),
        status: String(data.status ?? 'Draft'),
        totalSpend: Number(data.totalSpend ?? 0),
        totalBudget: Number(data.totalBudget ?? 0),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'campaigns');
  }
}
