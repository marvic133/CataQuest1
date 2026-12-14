// Judges a capture with Gemini and awards points server-side. Secrets (set in Supabase, never in the app):
//   GEMINI_API_KEY, GEMINI_MODEL (pick a current Flash / Flash-Lite model from Google AI Studio's list).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type' };
const THRESHOLD = Number(Deno.env.get('MATCH_THRESHOLD') ?? 60), POINTS = 100000, MAX_FAILS = 10;
const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash';
const PROMPT = `Image 1 is a REFERENCE photo of a specific place. Image 2 was just taken by a player trying to find it.
Judge generously and leniently: tolerate ANY rotation, flip, different angle, lighting, time of day and weather.
Consider text and signage, shapes, landmarks, structures, colors and layout. Even if the player photographed it sideways
or upside-down, still compare it fairly. If image 2 looks like a screen or a printed photo of something else, give 0.
Reply with JSON only: {"similarity": 0-100, "matchedFeatures": string[], "reason": string}`;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: { user } } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
  if (!user) return json({ error: 'Sign in first.' }, 401);
  const { spotId, photo, gps } = await req.json();

  const { data: spot } = await db.from('spots').select('reference_url').eq('id', spotId).single();
  if (!spot) return json({ error: 'Unknown spot.' }, 404);
  const { count: won } = await db.from('captures').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('spot_id', spotId).eq('status', 'match');
  if (won) return json({ error: 'Already captured.' }, 409);
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const { count: fails } = await db.from('captures').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('spot_id', spotId).eq('status', 'decline').gte('created_at', today.toISOString());
  if ((fails ?? 0) >= MAX_FAILS) return json({ error: 'No attempts left today.' }, 429);

  const refRes = await fetch(spot.reference_url); // the reference always comes from the server, never from the client
  const ai = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY')!, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT },
        { inline_data: { mime_type: refRes.headers.get('content-type') ?? 'image/jpeg', data: b64(await refRes.arrayBuffer()) } },
        { inline_data: { mime_type: 'image/jpeg', data: photo } }] }],
      generationConfig: { responseMimeType: 'application/json' }
    })
  });
  if (!ai.ok) return json({ error: 'Matching is unavailable right now.' }, 502);
  const out = JSON.parse((await ai.json()).candidates[0].content.parts[0].text);
  const similarity = Math.min(100, Math.max(0, Math.round(out.similarity)));
  const matched = similarity >= THRESHOLD;

  await db.from('captures').insert({ user_id: user.id, spot_id: spotId, similarity, status: matched ? 'match' : 'decline', lng: gps?.[0], lat: gps?.[1] });
  if (matched) await db.rpc('add_points', { uid: user.id, n: POINTS });
  return json({ similarity, matchedFeatures: out.matchedFeatures ?? [], reason: out.reason ?? '', matched });
});
