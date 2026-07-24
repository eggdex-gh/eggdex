import type { SubmitPricePayload } from '../types/eggdex'
import { isSupabaseConfigured } from './supabase'

const functionsUrl = import.meta.env.VITE_SUPABASE_URL
  ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/submit-price`
  : ''

export async function submitPrice(
  payload: SubmitPricePayload,
): Promise<{ ok: true; message: string; lat?: number; lng?: number } | { ok: false; error: string }> {
  if (!isSupabaseConfigured || !functionsUrl) {
    return { ok: false, error: 'Supabase is not configured' }
  }

  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string

  try {
    const res = await fetch(functionsUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anon}`,
        apikey: anon,
      },
      body: JSON.stringify(payload),
    })

    const data = await res.json()
    if (!res.ok) {
      return { ok: false, error: data.error || 'Submission failed' }
    }
    return {
      ok: true,
      message: data.message || 'Submitted',
      lat: data.lat,
      lng: data.lng,
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' }
  }
}
