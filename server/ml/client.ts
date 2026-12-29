/**
 * Runtime client for the internal Vercel `ml` Python service.
 *
 * Reads `process.env.ML_URL` at runtime only (injected by Vercel Services
 * binding on the `app` service). Never hardcodes internal URLs and never
 * throws during builds or when running standalone without the binding.
 */

export interface MlServiceHealth {
  bound: boolean;
  reachable: boolean;
  artifactReady: boolean;
  validationStatus: string;
}

export interface MlPredictPayload {
  category: string;
  format: 'Reel' | 'Short Video' | 'Carousel' | 'Static Post';
  is_sponsored: 0 | 1;
  followers_at_post: number;
  prior_avg_views_4: number;
  prior_avg_eng_rate_4: number;
  prior_views_cv_4?: number;
  posting_freq_per_week: number;
  days_since_last_post: number;
  topic_momentum_at_post: number;
}

export interface MlPredictResponse {
  validation_status: string;
  expected_views: number;
  interval_80_low: number;
  interval_80_high: number;
  expected_engagement_rate: number;
  expected_engagements: number;
}

function getBoundMlUrl(): string | null {
  const raw = process.env.ML_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    // Normalize trailing slash so `new URL('health', base)` resolves cleanly.
    return raw.endsWith('/') ? raw : `${raw}/`;
  } catch {
    return null;
  }
}

export async function checkMlServiceHealth(): Promise<MlServiceHealth> {
  const baseUrl = getBoundMlUrl();
  if (!baseUrl) {
    return {
      bound: false,
      reachable: false,
      artifactReady: false,
      validationStatus: 'DEMO / NOT VALIDATED',
    };
  }

  try {
    const res = await fetch(new URL('health', baseUrl), {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      return {
        bound: true,
        reachable: false,
        artifactReady: false,
        validationStatus: 'DEMO / NOT VALIDATED',
      };
    }
    const body = (await res.json()) as {
      artifact_ready?: boolean;
      validation_status?: string;
    };
    return {
      bound: true,
      reachable: true,
      artifactReady: Boolean(body.artifact_ready),
      validationStatus: body.validation_status ?? 'DEMO / NOT VALIDATED',
    };
  } catch {
    return {
      bound: true,
      reachable: false,
      artifactReady: false,
      validationStatus: 'DEMO / NOT VALIDATED',
    };
  }
}

export async function callMlServicePredict(
  payload: MlPredictPayload
): Promise<{ status: number; data?: MlPredictResponse; error?: string }> {
  const baseUrl = getBoundMlUrl();
  if (!baseUrl) {
    return {
      status: 503,
      error:
        'Internal ML service binding (ML_URL) is not configured in this environment. Using built-in in-process synthetic engine (DEMO / NOT VALIDATED).',
    };
  }

  try {
    const res = await fetch(new URL('predict', baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      let detail = `ML service returned status ${res.status}.`;
      try {
        const errBody = (await res.json()) as { detail?: string };
        if (typeof errBody.detail === 'string') detail = errBody.detail;
      } catch {
        // ignore non-JSON error
      }
      return { status: res.status, error: detail };
    }
    const data = (await res.json()) as MlPredictResponse;
    return { status: 200, data };
  } catch {
    return {
      status: 502,
      error: 'Unable to reach internal ML service right now.',
    };
  }
}
