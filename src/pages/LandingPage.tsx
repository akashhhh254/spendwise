import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileText,
  Layers,
  ShieldCheck,
  Sliders,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCount, formatINR, formatPct } from '../lib/format';
import type { OverviewPayload } from '../shared/types';
import type { PageId } from '../components/Shell';

interface LandingPageProps {
  data: OverviewPayload | null;
  onNavigate: (page: PageId) => void;
  onOpenAuth: () => void;
  darkMode: boolean;
}

export function LandingPage({ data, onNavigate, onOpenAuth, darkMode }: LandingPageProps) {
  const featured = data?.featuredCampaign;
  const previewChart =
    featured?.selectedCreators.slice(0, 6).map((c) => ({
      id: c.creatorId,
      viewsK: Math.round(c.expectedViewsOverlapAdjusted / 1000),
      spendLakh: Number((c.totalSpend / 100000).toFixed(2)),
    })) ?? [
      { id: 'CR-101', viewsK: 112, spendLakh: 0.9 },
      { id: 'CR-102', viewsK: 96, spendLakh: 0.78 },
      { id: 'CR-104', viewsK: 84, spendLakh: 0.65 },
      { id: 'CR-105', viewsK: 76, spendLakh: 0.58 },
      { id: 'CR-109', viewsK: 68, spendLakh: 0.52 },
    ];

  const axisColor = darkMode ? '#A1A1AA' : '#52525B';
  const gridColor = darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(63,63,70,0.1)';

  return (
    <div className="min-h-screen nm-canvas nm-fade-in">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[var(--nm-bg)]/90 border-b nm-divider">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="font-display font-bold text-[19px] tracking-tight nm-heading whitespace-nowrap shrink-0 cursor-pointer"
          >
            SpendWise AI
          </button>

          <nav
            className="hidden md:flex items-center gap-7 text-[13.5px] font-medium nm-body"
            aria-label="Landing navigation"
          >
            <a href="#agents" className="hover:text-[var(--nm-accent-text)] transition-colors whitespace-nowrap shrink-0">
              AI Agents
            </a>
            <a href="#workflow" className="hover:text-[var(--nm-accent-text)] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#capabilities" className="hover:text-[var(--nm-accent-text)] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#analytics" className="hover:text-[var(--nm-accent-text)] transition-colors whitespace-nowrap shrink-0">
              Analytics
            </a>
            <button
              onClick={onOpenAuth}
              className="hover:text-[var(--nm-accent-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <button
            onClick={() => onNavigate('studio')}
            className="nm-btn-primary text-[13px]"
          >
            <span>Start Planning</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-5 sm:px-8">
        {/* Hero Section */}
        <section className="py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-[12.5px] nm-muted mb-4">
              EnCode 2027 · UDGAM 27 · E-Cell IIT Guwahati × Live2.ai
            </p>
            <h1 className="text-[clamp(2.25rem,4.1vw,3.5rem)] font-bold tracking-[-0.025em] leading-[1.08] nm-heading">
              Turn Creator Campaigns Into Smarter Investments.
            </h1>
            <p className="mt-5 text-[16px] leading-[1.65] nm-body max-w-[54ch]">
              Plan, predict and optimize influencer campaigns using AI-powered intelligence.
              Transform a plain-language brief and INR budget into ML-forecasted creator picks,
              anomaly audits, and explainable allocations.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={() => onNavigate('create')}
                className="nm-btn-primary px-6 py-3 text-[14px]"
              >
                <span>Start Planning</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('overview')}
                className="nm-btn px-6 py-3 text-[14px]"
              >
                <span>Explore Platform</span>
              </button>
            </div>

            <div className="mt-8 pt-6 border-t nm-divider flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] nm-muted">
              <span>Spend Smarter. Influence Better.</span>
              <span aria-hidden="true">·</span>
              <span>Default example: ₹10,00,000</span>
              <span aria-hidden="true">·</span>
              <span>Demo Mode clearly labeled</span>
            </div>
          </div>

          {/* Live Dashboard Preview Card */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="nm-card p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-4 border-b nm-divider pb-4">
                <div>
                  <div className="text-[12px] nm-muted">
                    {featured ? featured.id : 'CMP-2027-01'} · Simulated Preview
                  </div>
                  <h2 className="text-[17px] font-semibold nm-heading mt-0.5">
                    {featured ? featured.title : 'India College Sunscreen Launch'}
                  </h2>
                </div>
                <span className="font-mono text-[11.5px] nm-muted whitespace-nowrap">
                  DEMO / NOT VALIDATED
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="nm-inset-sm p-3.5">
                  <div className="text-[11.5px] nm-muted">Budget</div>
                  <div className="font-mono text-[18px] font-semibold nm-heading tabular-nums mt-1">
                    {formatINR(featured?.totalBudget ?? 1000000, true)}
                  </div>
                </div>
                <div className="nm-inset-sm p-3.5">
                  <div className="text-[11.5px] nm-muted">Pred. Reach</div>
                  <div className="font-mono text-[18px] font-semibold nm-accent-text tabular-nums mt-1">
                    {formatCount(featured?.expectedViewsAdjusted ?? 975214, true)}
                  </div>
                </div>
                <div className="nm-inset-sm p-3.5">
                  <div className="text-[11.5px] nm-muted">Eng. Rate</div>
                  <div className="font-mono text-[18px] font-semibold nm-heading tabular-nums mt-1">
                    {formatPct(featured?.blendedEngagementRate ?? 0.068)}
                  </div>
                </div>
              </div>

              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={previewChart} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="id"
                      tick={{ fill: axisColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: axisColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${v}K`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: darkMode ? '#252932' : '#FFFFFF',
                        border: 'none',
                        borderRadius: 14,
                        boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="viewsK"
                      name="Predicted Views (K)"
                      fill="var(--nm-accent)"
                      radius={[8, 8, 0, 0]}
                      barSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>

        {/* Three Specialist AI Agents */}
        <section id="agents" className="py-14 border-t nm-divider">
          <div className="max-w-2xl">
            <p className="text-[12.5px] nm-muted">Multi-Agent Architecture</p>
            <h2 className="text-[28px] sm:text-[32px] font-bold tracking-tight nm-heading mt-1">
              Three specialist agents, one unified campaign plan.
            </h2>
            <p className="mt-2.5 text-[15px] nm-body">
              Rather than relying on a single LLM prompt, SpendWise AI separates trend
              forecasting, ML performance prediction, and anomaly auditing before optimizing INR
              spend.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-7">
            <article className="nm-card nm-card-hover p-7 flex flex-col">
              <div className="w-11 h-11 rounded-2xl nm-icon-blue flex items-center justify-center mb-5">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h3 className="text-[18px] font-semibold nm-heading">01. Trend Scout</h3>
              <p className="text-[13.5px] nm-body mt-2.5 leading-relaxed flex-1">
                Applies 4-week moving averages and Holt linear exponential smoothing across
                26-week topic indices to forecast rising categories with confidence bands.
              </p>
              <button
                onClick={() => onNavigate('trends')}
                className="mt-5 self-start text-[13px] font-semibold nm-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Open Trend Scout</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>

            <article className="nm-card nm-card-hover p-7 flex flex-col">
              <div className="w-11 h-11 rounded-2xl nm-icon-pink flex items-center justify-center mb-5">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-[18px] font-semibold nm-heading">02. Influencer Intel</h3>
              <p className="text-[13.5px] nm-body mt-2.5 leading-relaxed flex-1">
                Predicts future views and engagement strictly from pre-publication features
                using an ensemble regression model with split-conformal 80% intervals.
              </p>
              <button
                onClick={() => onNavigate('creators')}
                className="mt-5 self-start text-[13px] font-semibold nm-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Inspect ML Predictions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>

            <article className="nm-card nm-card-hover p-7 flex flex-col">
              <div className="w-11 h-11 rounded-2xl nm-icon-blue flex items-center justify-center mb-5">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-[18px] font-semibold nm-heading">03. Campaign Auditor</h3>
              <p className="text-[13.5px] nm-body mt-2.5 leading-relaxed flex-1">
                Runs a 64-tree Isolation Forest and suitability rules to surface unusual metric
                spikes for human verification — never accusing creators of fraud.
              </p>
              <button
                onClick={() => onNavigate('auditor')}
                className="mt-5 self-start text-[13px] font-semibold nm-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View Audit Findings</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>
          </div>
        </section>

        {/* How It Works */}
        <section id="workflow" className="py-14 border-t nm-divider">
          <div className="max-w-2xl">
            <p className="text-[12.5px] nm-muted">Campaign Planning Workflow</p>
            <h2 className="text-[28px] sm:text-[32px] font-bold tracking-tight nm-heading mt-1">
              From natural-language brief to approved spend plan.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01',
                title: 'Describe your goal',
                desc: 'Enter audience, product, geography, and INR budget in plain English.',
              },
              {
                num: '02',
                title: 'Run specialist agents',
                desc: 'Trend Scout, Influencer Intel, and Campaign Auditor evaluate every creator.',
              },
              {
                num: '03',
                title: 'Optimize & reconcile',
                desc: 'Constrained marginal-utility allocation balances reach, overlap, and risk.',
              },
              {
                num: '04',
                title: 'Modify & approve',
                desc: 'Adjust budgets conversationally, inspect explanations, and export PDF reports.',
              },
            ].map((step) => (
              <div key={step.num} className="nm-inset p-6">
                <div className="font-mono text-[13px] font-semibold nm-accent-text">
                  {step.num}
                </div>
                <h3 className="text-[16px] font-semibold nm-heading mt-2">{step.title}</h3>
                <p className="text-[13px] nm-body mt-2 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Asymmetric Capabilities Bento */}
        <section id="capabilities" className="py-14 border-t nm-divider">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
            <div className="lg:col-span-7 nm-card p-8 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl nm-icon-pink flex items-center justify-center mb-4">
                  <Sliders className="w-5 h-5" />
                </div>
                <h3 className="text-[22px] font-bold nm-heading">
                  Constrained INR Budget Optimization
                </h3>
                <p className="text-[14px] nm-body mt-2.5 max-w-[58ch] leading-relaxed">
                  Adjust campaign budget from ₹6 lakh to ₹10 lakh, ₹12 lakh, or custom amounts.
                  The optimizer models diminishing returns per repeat post, applies category
                  audience overlap haircuts, and shows alternative safer or emerging plans.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button onClick={() => onNavigate('optimizer')} className="nm-btn">
                  Open Budget Optimizer
                </button>
                <button onClick={() => onNavigate('discovery')} className="nm-btn">
                  Browse Creator Discovery
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 gap-7">
              <div className="nm-card p-6">
                <div className="w-10 h-10 rounded-xl nm-icon-blue flex items-center justify-center mb-3.5">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="text-[17px] font-semibold nm-heading">
                  Transparent Agent Disagreement Resolution
                </h3>
                <p className="text-[13px] nm-body mt-1.5 leading-relaxed">
                  High forecast views never silently override an audit warning. Every trade-off
                  is documented in plain language for the manager.
                </p>
              </div>

              <div className="nm-card p-6">
                <div className="w-10 h-10 rounded-xl nm-icon-pink flex items-center justify-center mb-3.5">
                  <FileText className="w-5 h-5" />
                </div>
                <h3 className="text-[17px] font-semibold nm-heading">
                  Executive Reports & Cloud History
                </h3>
                <p className="text-[13px] nm-body mt-1.5 leading-relaxed">
                  Export A4 print-ready PDF, CSV, or JSON briefs and optionally sync plans to
                  your personal Firebase Firestore workspace via Google Sign-In.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits & Live Analytics Summary */}
        <section id="analytics" className="py-14 border-t nm-divider">
          <div className="nm-card p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 text-[12.5px] nm-muted mb-2">
                <BarChart3 className="w-4 h-4 nm-accent-text" />
                <span>Benefits for Brands, Agencies & D2C Teams</span>
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-bold nm-heading">
                Decide with measurable uncertainty, not guesswork.
              </h2>
              <ul className="mt-5 space-y-3 text-[14px] nm-body">
                {[
                  'Compare predictions against creator recent average and an LLM baseline.',
                  'Inspect 80% split-conformal prediction ranges before committing spend.',
                  'Switch between Demo Mode and real Google Sign-In Firestore persistence.',
                  'Keep every creator anonymized for privacy and hackathon compliance.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 nm-accent-text shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 nm-inset p-6 space-y-4">
              <div className="text-[12.5px] nm-muted">
                Active Synthetic Benchmark Summary
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[11.5px] nm-muted">Creators Indexed</div>
                  <div className="font-mono text-[22px] font-semibold nm-heading tabular-nums">
                    {data?.summary.creatorsIndexed ?? 24}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] nm-muted">Flagged for Review</div>
                  <div className="font-mono text-[22px] font-semibold nm-heading tabular-nums">
                    {data?.summary.flaggedForReview ?? 3}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] nm-muted">Synth R² (Demo)</div>
                  <div className="font-mono text-[22px] font-semibold nm-accent-text tabular-nums">
                    {(data?.summary.modelR2 ?? 0.728).toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] nm-muted">80% PI Coverage</div>
                  <div className="font-mono text-[22px] font-semibold nm-heading tabular-nums">
                    {data?.summary.intervalCoverage80Pct ?? 76.7}%
                  </div>
                </div>
              </div>
              <div className="pt-3 border-t nm-divider flex items-center justify-between gap-3">
                <button onClick={() => onNavigate('models')} className="nm-btn text-[12.5px]">
                  Inspect Evaluation
                </button>
                <button onClick={() => onNavigate('overview')} className="nm-btn-primary text-[12.5px]">
                  Enter Dashboard
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="mt-8 border-t nm-divider py-10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-[13px] nm-muted">
          <div>
            <div className="font-display font-semibold text-[15px] nm-heading">SpendWise AI</div>
            <div className="mt-1">
              Spend Smarter. Influence Better. · EnCode 2027 (UDGAM 27, E-Cell IIT Guwahati × Live2.ai)
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button onClick={() => onNavigate('overview')} className="hover:text-[var(--nm-accent-text)] cursor-pointer">
              Dashboard
            </button>
            <button onClick={() => onNavigate('studio')} className="hover:text-[var(--nm-accent-text)] cursor-pointer">
              Campaign Planner
            </button>
            <button onClick={() => onNavigate('models')} className="hover:text-[var(--nm-accent-text)] cursor-pointer">
              ML Model Card
            </button>
            <button onClick={() => onNavigate('reports')} className="hover:text-[var(--nm-accent-text)] cursor-pointer">
              Reports
            </button>
            <button onClick={onOpenAuth} className="hover:text-[var(--nm-accent-text)] cursor-pointer">
              Google Sign-In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
