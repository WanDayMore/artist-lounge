interface Env {
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  COMMISSION_INBOX_EMAIL?: string;
  COMMISSION_FROM_EMAIL?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: Env;
}

type InquiryType = 'commission' | 'general';

interface ValidatedInquiry {
  inquiryType: InquiryType;
  name: string;
  email: string;
  tier?: string;
  addons: string[];
  estimatedRange?: string;
  brief: string;
  referenceUrls: string[];
  turnstileToken: string;
}

interface TurnstileVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
}

const MAX_BODY_BYTES = 16_384;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const MIN_BRIEF_LENGTH = 20;
const MAX_BRIEF_LENGTH = 3000;
const MAX_META_LENGTH = 120;
const MAX_ADDONS = 10;
const MAX_REFERENCE_URLS = 5;
const MAX_URL_LENGTH = 500;
const MAX_TURNSTILE_TOKEN_LENGTH = 2048;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHeaderBreaks(input: string): string {
  return input.replace(/[\r\n]+/g, ' ').trim();
}

function isValidHttpUrl(raw: string): boolean {
  if (raw.length > MAX_URL_LENGTH) return false;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function validatePayload(
  raw: unknown,
): { ok: true; data: ValidatedInquiry } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const body = raw as Record<string, unknown>;

  // Honeypot check: reject any non-empty website field.
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return { ok: false, error: 'Invalid submission.' };
  }
  if (body.website !== undefined && typeof body.website !== 'string') {
    return { ok: false, error: 'Invalid submission.' };
  }

  const inquiryType = body.inquiryType;
  if (inquiryType !== 'commission' && inquiryType !== 'general') {
    return {
      ok: false,
      error: 'inquiryType must be either "commission" or "general".',
    };
  }

  if (typeof body.name !== 'string') {
    return { ok: false, error: 'Name is required.' };
  }
  const name = stripHeaderBreaks(body.name);
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      error: `Name must be between 1 and ${MAX_NAME_LENGTH} characters.`,
    };
  }

  if (typeof body.email !== 'string') {
    return { ok: false, error: 'Email is required.' };
  }
  const email = stripHeaderBreaks(body.email);
  if (
    email.length === 0 ||
    email.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(email)
  ) {
    return { ok: false, error: 'A valid email address is required.' };
  }

  let tier: string | undefined;
  if (body.tier !== undefined && body.tier !== null && body.tier !== '') {
    if (typeof body.tier !== 'string') {
      return { ok: false, error: 'tier must be a string.' };
    }
    const trimmedTier = stripHeaderBreaks(body.tier);
    if (trimmedTier.length > MAX_META_LENGTH) {
      return { ok: false, error: 'tier exceeds maximum allowed length.' };
    }
    tier = trimmedTier || undefined;
  }

  const addons: string[] = [];
  if (body.addons !== undefined && body.addons !== null) {
    if (!Array.isArray(body.addons)) {
      return { ok: false, error: 'addons must be an array of strings.' };
    }
    if (body.addons.length > MAX_ADDONS) {
      return { ok: false, error: `Maximum of ${MAX_ADDONS} add-ons allowed.` };
    }
    for (const item of body.addons) {
      if (typeof item !== 'string') {
        return { ok: false, error: 'Each add-on must be a string.' };
      }
      const trimmed = stripHeaderBreaks(item);
      if (trimmed.length > MAX_META_LENGTH) {
        return { ok: false, error: 'Add-on entry exceeds maximum length.' };
      }
      if (trimmed.length > 0) {
        addons.push(trimmed);
      }
    }
  }

  let estimatedRange: string | undefined;
  if (
    body.estimatedRange !== undefined &&
    body.estimatedRange !== null &&
    body.estimatedRange !== ''
  ) {
    if (typeof body.estimatedRange !== 'string') {
      return { ok: false, error: 'estimatedRange must be a string.' };
    }
    const trimmedEstimate = stripHeaderBreaks(body.estimatedRange);
    if (trimmedEstimate.length > MAX_META_LENGTH) {
      return {
        ok: false,
        error: 'estimatedRange exceeds maximum allowed length.',
      };
    }
    estimatedRange = trimmedEstimate || undefined;
  }

  if (typeof body.brief !== 'string') {
    return { ok: false, error: 'Brief / message is required.' };
  }
  const brief = body.brief.trim();
  if (brief.length < MIN_BRIEF_LENGTH || brief.length > MAX_BRIEF_LENGTH) {
    return {
      ok: false,
      error: `Brief must be between ${MIN_BRIEF_LENGTH} and ${MAX_BRIEF_LENGTH} characters.`,
    };
  }

  const referenceUrls: string[] = [];
  if (body.referenceUrls !== undefined && body.referenceUrls !== null) {
    if (!Array.isArray(body.referenceUrls)) {
      return { ok: false, error: 'referenceUrls must be an array of URLs.' };
    }
    if (body.referenceUrls.length > MAX_REFERENCE_URLS) {
      return {
        ok: false,
        error: `At most ${MAX_REFERENCE_URLS} reference URLs are allowed.`,
      };
    }
    for (const rawUrl of body.referenceUrls) {
      if (typeof rawUrl !== 'string') {
        return { ok: false, error: 'Each reference URL must be a string.' };
      }
      const trimmed = rawUrl.trim();
      if (!trimmed) continue;
      if (!isValidHttpUrl(trimmed)) {
        return {
          ok: false,
          error: 'Every reference URL must be a valid http:// or https:// link.',
        };
      }
      referenceUrls.push(trimmed);
    }
  }

  if (typeof body.turnstileToken !== 'string') {
    return { ok: false, error: 'Bot verification token is required.' };
  }
  const turnstileToken = body.turnstileToken.trim();
  if (
    turnstileToken.length === 0 ||
    turnstileToken.length > MAX_TURNSTILE_TOKEN_LENGTH
  ) {
    return { ok: false, error: 'Bot verification token is invalid.' };
  }

  return {
    ok: true,
    data: {
      inquiryType,
      name,
      email,
      tier,
      addons,
      estimatedRange,
      brief,
      referenceUrls,
      turnstileToken,
    },
  };
}

function buildEmailContent(data: ValidatedInquiry): {
  subject: string;
  text: string;
  html: string;
} {
  const isCommission = data.inquiryType === 'commission';
  const subject = isCommission
    ? `[Commission Inquiry] ${data.name}${data.tier ? ` — ${data.tier}` : ''}`
    : `[General Contact] ${data.name}`;

  const textLines: string[] = [
    `Type: ${isCommission ? 'Commission Inquiry' : 'General Contact'}`,
    `Name: ${data.name}`,
    `Email: ${data.email}`,
  ];

  if (isCommission) {
    if (data.tier) textLines.push(`Tier: ${data.tier}`);
    if (data.addons.length > 0) {
      textLines.push(`Add-Ons: ${data.addons.join(', ')}`);
    }
    if (data.estimatedRange) {
      textLines.push(`Estimated Range: ${data.estimatedRange}`);
    }
  }

  textLines.push('', 'Message / Brief:', data.brief);

  if (data.referenceUrls.length > 0) {
    textLines.push('', 'Reference Links:');
    for (const url of data.referenceUrls) {
      textLines.push(`- ${url}`);
    }
  }

  const htmlRows: string[] = [
    `<p><strong>Type:</strong> ${isCommission ? 'Commission Inquiry' : 'General Contact'}</p>`,
    `<p><strong>Name:</strong> ${escapeHtml(data.name)}</p>`,
    `<p><strong>Email:</strong> ${escapeHtml(data.email)}</p>`,
  ];

  if (isCommission) {
    if (data.tier) {
      htmlRows.push(`<p><strong>Tier:</strong> ${escapeHtml(data.tier)}</p>`);
    }
    if (data.addons.length > 0) {
      htmlRows.push(
        `<p><strong>Add-Ons:</strong> ${escapeHtml(data.addons.join(', '))}</p>`,
      );
    }
    if (data.estimatedRange) {
      htmlRows.push(
        `<p><strong>Estimated Range:</strong> ${escapeHtml(data.estimatedRange)}</p>`,
      );
    }
  }

  htmlRows.push(
    `<hr />`,
    `<p><strong>${isCommission ? 'Project Brief' : 'Message'}:</strong></p>`,
    `<p style="white-space:pre-wrap;">${escapeHtml(data.brief)}</p>`,
  );

  if (data.referenceUrls.length > 0) {
    const links = data.referenceUrls
      .map(
        (url) =>
          `<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a></li>`,
      )
      .join('');
    htmlRows.push(`<p><strong>Reference Links:</strong></p><ul>${links}</ul>`);
  }

  return {
    subject,
    text: textLines.join('\n'),
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#111111;">${htmlRows.join('\n')}</div>`,
  };
}

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  const { request, env } = context;

  // 1. Accept POST only.
  if (request.method !== 'POST') {
    return jsonResponse(
      { ok: false, error: 'Method not allowed.' },
      405,
      { Allow: 'POST' },
    );
  }

  // 2. Enforce application/json Content-Type.
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return jsonResponse(
      { ok: false, error: 'Content-Type must be application/json.' },
      400,
    );
  }

  // Guard payload size before parsing.
  const rawText = await request.text();
  if (rawText.length > MAX_BODY_BYTES) {
    return jsonResponse(
      { ok: false, error: 'Request payload is too large.' },
      400,
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload.' }, 400);
  }

  // 3. Validate fields & honeypot server-side.
  const validation = validatePayload(parsedBody);
  if (!validation.ok) {
    return jsonResponse({ ok: false, error: validation.error }, 400);
  }

  const inquiry = validation.data;

  // 4. Verify Cloudflare Turnstile token.
  if (!env.TURNSTILE_SECRET_KEY) {
    console.error('[commission] Missing TURNSTILE_SECRET_KEY');
    return jsonResponse(
      { ok: false, error: 'Failed to send message.' },
      500,
    );
  }

  try {
    const verifyParams = new URLSearchParams();
    verifyParams.set('secret', env.TURNSTILE_SECRET_KEY);
    verifyParams.set('response', inquiry.turnstileToken);

    const remoteIp = request.headers.get('CF-Connecting-IP');
    if (remoteIp) {
      verifyParams.set('remoteip', remoteIp);
    }

    const verifyResponse = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: verifyParams.toString(),
      },
    );

    if (!verifyResponse.ok) {
      console.error(
        `[commission] Turnstile siteverify HTTP ${verifyResponse.status}`,
      );
      return jsonResponse(
        { ok: false, error: 'Bot verification failed.' },
        403,
      );
    }

    const verifyData =
      (await verifyResponse.json()) as TurnstileVerifyResponse;

    if (!verifyData.success) {
      console.warn(
        '[commission] Turnstile verification rejected:',
        verifyData['error-codes'] ?? [],
      );
      return jsonResponse(
        { ok: false, error: 'Bot verification failed.' },
        403,
      );
    }
  } catch (err) {
    console.error('[commission] Turnstile verification error:', err);
    return jsonResponse({ ok: false, error: 'Bot verification failed.' }, 403);
  }

  // 5. Dispatch email via Resend REST API.
  if (
    !env.RESEND_API_KEY ||
    !env.COMMISSION_INBOX_EMAIL ||
    !env.COMMISSION_FROM_EMAIL
  ) {
    console.error(
      '[commission] Missing Resend email configuration environment variables.',
    );
    return jsonResponse(
      { ok: false, error: 'Failed to send message.' },
      500,
    );
  }

  const { subject, text, html } = buildEmailContent(inquiry);

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.COMMISSION_FROM_EMAIL,
        to: [env.COMMISSION_INBOX_EMAIL],
        reply_to: inquiry.email,
        subject,
        text,
        html,
      }),
    });

    if (!resendResponse.ok) {
      const errDetail = await resendResponse.text().catch(() => '');
      console.error(
        `[commission] Resend API HTTP ${resendResponse.status}: ${errDetail}`,
      );
      return jsonResponse(
        { ok: false, error: 'Failed to send message.' },
        500,
      );
    }
  } catch (err) {
    console.error('[commission] Resend API request error:', err);
    return jsonResponse(
      { ok: false, error: 'Failed to send message.' },
      500,
    );
  }

  return jsonResponse({ ok: true, message: 'Inquiry sent.' }, 200);
}
