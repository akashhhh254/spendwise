import { useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';
import type { CampaignRecord } from '../shared/types';

interface CreateCampaignPageProps {
  onCreated: (campaign: CampaignRecord) => void;
  onCancel: () => void;
}

const BUDGET_PRESETS = [600000, 1000000, 1200000, 1500000];
const OBJECTIVES = [
  'Balanced Reach & Engagement',
  'Maximum Reach',
  'Maximum Engagement',
] as const;

export function CreateCampaignPage({ onCreated, onCancel }: CreateCampaignPageProps) {
  const [title, setTitle] = useState('');
  const [brandName, setBrandName] = useState('');
  const [budget, setBudget] = useState(1000000);
  const [customBudget, setCustomBudget] = useState('1000000');
  const [audience, setAudience] = useState('College students aged 18–25 in India');
  const [geography, setGeography] = useState('India (Tier 1 & 2 metros)');
  const [objective, setObjective] = useState<(typeof OBJECTIVES)[number]>(
    'Balanced Reach & Engagement'
  );
  const [brief, setBrief] = useState(
    'We are launching a sunscreen brand for college students. Our target audience is 18–25 years old, and our campaign budget is ₹10 lakh. Prioritize authentic skincare creators and emerging influencers. Maximize reach and engagement in India while avoiding suspicious engagement.'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBudgetPick = (value: number) => {
    setBudget(value);
    setCustomBudget(String(value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericBudget = Number(customBudget);
    if (!brief.trim() || brief.trim().length < 10) {
      setError('Please enter a short campaign brief (at least 10 characters).');
      return;
    }
    if (!Number.isFinite(numericBudget) || numericBudget < 100000) {
      setError('Please enter a valid INR budget of at least ₹1,00,000.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const composedBrief = `${brief.trim()} Objective: ${objective}. Target audience: ${audience}. Geography: ${geography}.`;
      const res = await api.createCampaign({
        brief: composedBrief,
        budget: numericBudget,
        title: title.trim() || undefined,
        brandName: brandName.trim() || undefined,
      });
      onCreated(res.campaign);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create campaign plan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 nm-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b nm-divider pb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight nm-heading">Create Campaign</h1>
          <p className="text-[13.5px] nm-body mt-1">
            Generate a multi-agent plan across Trend Scout, Influencer Intel, and Campaign Auditor.
          </p>
        </div>
        <button onClick={onCancel} className="nm-btn self-start sm:self-auto">
          Back to Planner
        </button>
      </div>

      {error && (
        <div className="nm-inset-sm px-4 py-3 text-[13px] text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="nm-card p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label htmlFor="cmp-title" className="block text-[12.5px] font-semibold nm-heading">
              Campaign Title (Optional)
            </label>
            <input
              id="cmp-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Summer SPF 50 Campus Launch"
              className="nm-input"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cmp-brand" className="block text-[12.5px] font-semibold nm-heading">
              Brand Name (Optional)
            </label>
            <input
              id="cmp-brand"
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="e.g. ClearDew Skincare"
              className="nm-input"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="cmp-budget" className="text-[12.5px] font-semibold nm-heading">
              Campaign Budget (INR)
            </label>
            <span className="font-mono text-[13px] font-semibold nm-accent-text tabular-nums">
              {formatINR(Number(customBudget) || budget)}
            </span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {BUDGET_PRESETS.map((val) => {
              const active = Number(customBudget) === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleBudgetPick(val)}
                  className={`nm-btn text-[12.5px] px-4 py-1.5 ${active ? 'nm-btn-active' : ''}`}
                >
                  {formatINR(val, true)}
                </button>
              );
            })}
          </div>
          <input
            id="cmp-budget"
            type="number"
            min={100000}
            step={25000}
            value={customBudget}
            onChange={(e) => {
              setCustomBudget(e.target.value);
              const n = Number(e.target.value);
              if (Number.isFinite(n)) setBudget(n);
            }}
            className="nm-input font-mono tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label htmlFor="cmp-audience" className="block text-[12.5px] font-semibold nm-heading">
              Target Audience
            </label>
            <input
              id="cmp-audience"
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="nm-input"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cmp-geo" className="block text-[12.5px] font-semibold nm-heading">
              Geography
            </label>
            <input
              id="cmp-geo"
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              className="nm-input"
            />
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-[12.5px] font-semibold nm-heading">Primary Objective</span>
          <div className="flex flex-wrap gap-2.5">
            {OBJECTIVES.map((obj) => (
              <button
                key={obj}
                type="button"
                onClick={() => setObjective(obj)}
                className={`nm-btn text-[12.5px] ${objective === obj ? 'nm-btn-active' : ''}`}
              >
                {obj}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cmp-brief" className="block text-[12.5px] font-semibold nm-heading">
            Campaign Brief & Constraints
          </label>
          <textarea
            id="cmp-brief"
            rows={4}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            className="nm-input leading-relaxed"
            placeholder="Describe your product, tone, creator preferences, and risk constraints..."
          />
          <p className="text-[12px] nm-muted">
            Tip: You can modify this plan conversationally inside the AI Campaign Planner after
            generation.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onCancel} className="nm-btn">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="nm-btn-primary px-6">
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating Plan...</span>
              </>
            ) : (
              <>
                <span>Generate Campaign Plan</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
