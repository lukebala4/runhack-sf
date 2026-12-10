const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  // Honeypot: bots often fill hidden fields; pretend it succeeded without storing.
  if (body && typeof body.website === 'string' && body.website.trim() !== '') {
    return Response.json({ ok: true, alreadyRegistered: false });
  }

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const source = typeof body?.source === 'string' && body.source.trim()
    ? body.source.trim().slice(0, 120)
    : 'runninghackathon.com/sign-up';

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return Response.json({ ok: false, error: 'Please enter a valid email address.' }, { status: 400 });
  }

  const webhookUrl = process.env.WAITLIST_WEBHOOK_URL;
  const secret = process.env.WAITLIST_SECRET;

  if (!webhookUrl || !secret) {
    return Response.json(
      { ok: false, error: 'Waitlist is temporarily unavailable. Please email runninghackathon@gmail.com.' },
      { status: 503 }
    );
  }

  try {
    const upstream = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, email, name, source }),
      redirect: 'follow',
    });

    const text = await upstream.text();
    let result;
    try {
      result = JSON.parse(text);
    } catch {
      console.error('waitlist upstream non-JSON response:', upstream.status, text.slice(0, 200));
      return Response.json(
        { ok: false, error: 'Could not save your email right now. Please try again shortly.' },
        { status: 502 }
      );
    }

    if (!upstream.ok || !result?.ok) {
      console.error('waitlist upstream error:', upstream.status, result);
      return Response.json(
        { ok: false, error: result?.error || 'Could not save your email right now. Please try again.' },
        { status: 502 }
      );
    }

    return Response.json({
      ok: true,
      alreadyRegistered: Boolean(result.alreadyRegistered),
    });
  } catch (err) {
    console.error('waitlist fetch failed:', err);
    return Response.json(
      { ok: false, error: 'Could not reach the waitlist service. Please try again shortly.' },
      { status: 502 }
    );
  }
}
