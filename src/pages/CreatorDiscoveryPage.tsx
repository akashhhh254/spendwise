import { useMemo, useState } from 'react';
import { ArrowRight, CheckSquare, Search, Square, X } from 'lucide-react';
import type { CreatorBundleItem } from '../lib/api';
import { formatCount, formatINR, formatPct } from '../lib/format';
import type { PageId } from '../components/Shell';

interface CreatorDiscoveryPageProps {
  items: CreatorBundleItem[];
  loading: boolean;
  onNavigate: (page: PageId) => void;
}

export function CreatorDiscoveryPage({
  items,
  loading,
  onNavigate,
}: CreatorDiscoveryPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [tier, setTier] = useState('All');
  const [format, setFormat] = useState('All');
  const [region, setRegion] = useState('All');
  const [minEngPct, setMinEngPct] = useState(0);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(items.map((i) => i.creator.primaryCategory)))],
    [items]
  );
  const tiers = useMemo(
    () => ['All', ...Array.from(new Set(items.map((i) => i.creator.tier)))],
    [items]
  );
  const formats = useMemo(
    () => ['All', ...Array.from(new Set(items.map((i) => i.creator.preferredFormat)))],
    [items]
  );
  const regions = useMemo(
    () => ['All', ...Array.from(new Set(items.map((i) => i.creator.region)))],
    [items]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(({ creator, prediction }) => {
      if (category !== 'All' && creator.primaryCategory !== category) return false;
      if (tier !== 'All' && creator.tier !== tier) return false;
      if (format !== 'All' && creator.preferredFormat !== format) return false;
      if (region !== 'All' && creator.region !== region) return false;
      if (prediction.expectedEngagementRate * 100 < minEngPct) return false;
      if (!q) return true;
      return (
        creator.id.toLowerCase().includes(q) ||
        creator.cohortLabel.toLowerCase().includes(q) ||
        creator.primaryCategory.toLowerCase().includes(q) ||
        creator.region.toLowerCase().includes(q)
      );
    });
  }, [items, query, category, tier, format, region, minEngPct]);

  const compareItems = useMemo(
    () => items.filter((i) => compareIds.includes(i.creator.id)),
    [items, compareIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-12 nm-card-sm w-1/2" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-52 nm-card" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 nm-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b nm-divider pb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight nm-heading">Creator Discovery</h1>
          <p className="text-[13.5px] nm-body mt-1">
            Anonymized synthetic creator pool ({filtered.length} of {items.length} shown) · Compare
            up to 3 profiles side by side
          </p>
        </div>
        <button onClick={() => onNavigate('creators')} className="nm-btn self-start md:self-auto">
          <span>Open Influencer Intel</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Filters */}
      <div className="nm-card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 nm-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, niche, or region..."
              aria-label="Search creators"
              className="nm-input pl-10"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="nm-input cursor-pointer"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                Category: {c}
              </option>
            ))}
          </select>

          <select
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            aria-label="Filter by follower tier"
            className="nm-input cursor-pointer"
          >
            {tiers.map((t) => (
              <option key={t} value={t}>
                Tier: {t}
              </option>
            ))}
          </select>

          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            aria-label="Filter by location"
            className="nm-input cursor-pointer"
          >
            {regions.map((r) => (
              <option key={r} value={r}>
                Region: {r}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 text-[12.5px]">
          <div className="flex flex-wrap items-center gap-2">
            {formats.map((f) => (
              <button
                key={f}
                onClick={() => setFormat(f)}
                className={`nm-btn text-[12px] px-3.5 py-1.5 ${format === f ? 'nm-btn-active' : ''}`}
              >
                {f}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2.5 nm-body whitespace-nowrap">
            <span>Min Engagement:</span>
            <input
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={minEngPct}
              onChange={(e) => setMinEngPct(Number(e.target.value))}
              className="w-24 accent-[var(--nm-accent)] cursor-pointer"
            />
            <span className="font-mono tabular-nums font-semibold nm-heading w-10">
              {minEngPct.toFixed(1)}%
            </span>
          </label>
        </div>
      </div>

      {/* Side-by-Side Comparison Tray */}
      {compareItems.length > 0 && (
        <section className="nm-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b nm-divider pb-3">
            <h2 className="text-[15.5px] font-semibold nm-heading">
              Side-by-Side Comparison ({compareItems.length}/3)
            </h2>
            <button
              onClick={() => setCompareIds([])}
              className="nm-btn text-[12px] px-3 py-1"
            >
              <X className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b nm-divider nm-muted text-[12px]">
                  <th className="py-2 pr-4">Metric</th>
                  {compareItems.map(({ creator }) => (
                    <th key={creator.id} className="py-2 px-3 font-mono nm-heading">
                      {creator.id}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y nm-divider">
                <tr>
                  <td className="py-2 pr-4 nm-muted">Niche / Tier</td>
                  {compareItems.map(({ creator }) => (
                    <td key={creator.id} className="py-2 px-3 nm-body">
                      {creator.primaryCategory} · {creator.tier}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 nm-muted">Followers</td>
                  {compareItems.map(({ creator }) => (
                    <td key={creator.id} className="py-2 px-3 font-mono tabular-nums">
                      {formatCount(creator.followers, true)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 nm-muted">Recent Avg Views</td>
                  {compareItems.map(({ creator }) => (
                    <td key={creator.id} className="py-2 px-3 font-mono tabular-nums">
                      {formatCount(creator.recentAvgViews, true)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 nm-muted">ML Predicted Views</td>
                  {compareItems.map(({ creator, prediction }) => (
                    <td key={creator.id} className="py-2 px-3 font-mono tabular-nums nm-accent-text font-semibold">
                      {formatCount(prediction.expectedViews, true)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 nm-muted">Simulated Fee / Post</td>
                  {compareItems.map(({ creator }) => (
                    <td key={creator.id} className="py-2 px-3 font-mono tabular-nums">
                      {formatINR(creator.simulatedFeePerPost)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 nm-muted">Audit Risk</td>
                  {compareItems.map(({ creator, audit }) => (
                    <td key={creator.id} className="py-2 px-3">
                      {audit.riskLevel} (score {audit.anomalyScore.toFixed(2)})
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Creator Cards Grid */}
      {filtered.length === 0 ? (
        <div className="nm-card p-10 text-center space-y-3">
          <div className="text-[15px] font-semibold nm-heading">No matching creators</div>
          <p className="text-[13px] nm-body">
            Adjust search terms or clear filters to explore all {items.length} anonymized profiles.
          </p>
          <button
            onClick={() => {
              setQuery('');
              setCategory('All');
              setTier('All');
              setFormat('All');
              setRegion('All');
              setMinEngPct(0);
            }}
            className="nm-btn"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(({ creator, prediction, audit }) => {
            const selected = compareIds.includes(creator.id);
            const iconClass =
              creator.tier === 'Emerging' ? 'nm-icon-blue' : 'nm-icon-pink';
            return (
              <article key={creator.id} className="nm-card nm-card-hover p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl ${iconClass} flex items-center justify-center font-mono text-[12px] font-bold shrink-0`}
                    >
                      {creator.id.replace('CR-', '')}
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-[14.5px] nm-heading">
                        {creator.id}
                      </div>
                      <div className="text-[12px] nm-muted truncate">
                        {creator.primaryCategory} · {creator.tier}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleCompare(creator.id)}
                    aria-label={selected ? `Remove ${creator.id} from comparison` : `Compare ${creator.id}`}
                    className="nm-btn px-2.5 py-1.5 text-[11.5px]"
                  >
                    {selected ? (
                      <CheckSquare className="w-3.5 h-3.5 nm-accent-text" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                    <span>{selected ? 'Added' : 'Compare'}</span>
                  </button>
                </div>

                <div className="text-[12px] nm-muted">
                  Instagram/Reels-style · {creator.preferredFormat} · {creator.region} ·{' '}
                  {creator.language}
                </div>

                <div className="grid grid-cols-2 gap-3 nm-inset-sm p-3.5">
                  <div>
                    <div className="text-[11px] nm-muted">Followers</div>
                    <div className="font-mono text-[14px] font-semibold nm-heading tabular-nums">
                      {formatCount(creator.followers, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] nm-muted">Avg Views</div>
                    <div className="font-mono text-[14px] font-semibold nm-heading tabular-nums">
                      {formatCount(creator.recentAvgViews, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] nm-muted">ML Pred. Views</div>
                    <div className="font-mono text-[14px] font-semibold nm-accent-text tabular-nums">
                      {formatCount(prediction.expectedViews, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] nm-muted">Pred. Eng. Rate</div>
                    <div className="font-mono text-[14px] font-semibold nm-heading tabular-nums">
                      {formatPct(prediction.expectedEngagementRate)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[12px] pt-1 mt-auto">
                  <span className="font-mono tabular-nums nm-body">
                    Est. {formatINR(creator.simulatedFeePerPost)} (sim.)
                  </span>
                  <span
                    className={`font-medium ${
                      audit.riskLevel === 'Elevated'
                        ? 'text-rose-700 dark:text-rose-300'
                        : audit.riskLevel === 'Moderate'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-teal-700 dark:text-teal-300'
                    }`}
                  >
                    Audit: {audit.riskLevel}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
