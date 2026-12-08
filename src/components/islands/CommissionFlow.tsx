import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import {
  buildCloudinarySrcSet,
  buildCloudinaryUrl,
} from '../../lib/cloudinary';
import type {
  CommissionsConfig,
  ResolvedCommissionTier,
} from '../../lib/commissions';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

type InquiryType = 'commission' | 'general';

interface CommissionFlowProps {
  config: CommissionsConfig;
  tiers: ResolvedCommissionTier[];
  turnstileSiteKey: string;
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-api-script';
const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const MAX_REFERENCE_URLS = 5;
const MIN_BRIEF_LENGTH = 20;
const MAX_BRIEF_LENGTH = 3000;

function ensureTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(
      TURNSTILE_SCRIPT_ID,
    ) as HTMLScriptElement | null;

    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load Cloudflare Turnstile script.')),
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener(
      'error',
      () => reject(new Error('Failed to load Cloudflare Turnstile script.')),
      { once: true },
    );
    document.head.appendChild(script);
  });
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function CommissionFlow({
  config,
  tiers,
  turnstileSiteKey,
}: CommissionFlowProps) {
  const defaultTierId = tiers[0]?.id ?? '';

  // Tier & add-on selector state
  const [selectedTierId, setSelectedTierId] = useState<string>(defaultTierId);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [selectionApplied, setSelectionApplied] = useState(false);

  // Inquiry form state
  const [inquiryType, setInquiryType] = useState<InquiryType>('commission');
  const [formTierType, setFormTierType] = useState<string>(
    tiers[0]?.type ?? '',
  );
  const [formAddons, setFormAddons] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [brief, setBrief] = useState('');
  const [referenceUrls, setReferenceUrls] = useState<string[]>(['']);
  const [website, setWebsite] = useState(''); // Honeypot

  // Turnstile & submission state
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'success'; message: string }
    | { kind: 'error'; message: string }
  >({ kind: 'idle' });

  const formSectionRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  const selectedTier = useMemo(
    () => tiers.find((tier) => tier.id === selectedTierId) ?? tiers[0],
    [tiers, selectedTierId],
  );

  const selectedAddons = useMemo(
    () => config.addons.filter((addon) => selectedAddonIds.includes(addon.id)),
    [config.addons, selectedAddonIds],
  );

  const selectTier = (tierId: string) => {
    setSelectedTierId(tierId);
    setSelectionApplied(false);
  };

  const toggleAddon = (addonId: string) => {
    setSelectionApplied(false);
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId],
    );
  };

  const handleApplySelection = () => {
    if (!selectedTier) return;
    setInquiryType('commission');
    setFormTierType(selectedTier.type);
    setFormAddons(selectedAddons.map((addon) => addon.name));
    setSelectionApplied(true);
    setSubmitStatus({ kind: 'idle' });

    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 250);
  };

  // Safe Cloudflare Turnstile mount / re-init across Astro ClientRouter transitions.
  const mountTurnstile = useCallback(async () => {
    const container = turnstileContainerRef.current;
    if (!container || !turnstileSiteKey) return;

    try {
      await ensureTurnstileScript();
      if (!window.turnstile || !turnstileContainerRef.current) return;

      if (turnstileWidgetIdRef.current) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // Widget was already removed during navigation swap.
        }
        turnstileWidgetIdRef.current = null;
      }

      turnstileContainerRef.current.innerHTML = '';
      setTurnstileError(null);

      turnstileWidgetIdRef.current = window.turnstile.render(
        turnstileContainerRef.current,
        {
          sitekey: turnstileSiteKey,
          theme: 'light',
          callback: (token: string) => {
            setTurnstileToken(token);
            setTurnstileError(null);
          },
          'expired-callback': () => {
            setTurnstileToken('');
          },
          'error-callback': () => {
            setTurnstileToken('');
            setTurnstileError(
              'Bot verification could not load. Please reload the page and try again.',
            );
          },
        },
      );
    } catch {
      setTurnstileError(
        'Could not load Cloudflare Turnstile. Check your network connection and retry.',
      );
    }
  }, [turnstileSiteKey]);

  useEffect(() => {
    let active = true;

    const init = () => {
      if (active) {
        void mountTurnstile();
      }
    };

    const cleanupWidget = () => {
      if (turnstileWidgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // Ignore cleanup errors during transition swaps.
        }
        turnstileWidgetIdRef.current = null;
      }
    };

    init();
    document.addEventListener('astro:page-load', init);
    document.addEventListener('astro:before-swap', cleanupWidget);

    return () => {
      active = false;
      document.removeEventListener('astro:page-load', init);
      document.removeEventListener('astro:before-swap', cleanupWidget);
      cleanupWidget();
    };
  }, [mountTurnstile]);

  const updateReferenceUrl = (index: number, value: string) => {
    setReferenceUrls((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const addReferenceUrlField = () => {
    setReferenceUrls((prev) =>
      prev.length < MAX_REFERENCE_URLS ? [...prev, ''] : prev,
    );
  };

  const removeReferenceUrlField = (index: number) => {
    setReferenceUrls((prev) => {
      if (prev.length <= 1) return [''];
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitStatus({ kind: 'idle' });

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedBrief = brief.trim();
    const cleanedRefs =
      inquiryType === 'commission'
        ? referenceUrls.map((u) => u.trim()).filter(Boolean)
        : [];

    if (!trimmedName || trimmedName.length > 100) {
      setSubmitStatus({
        kind: 'error',
        message: 'Please enter your name (1–100 characters).',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSubmitStatus({
        kind: 'error',
        message: 'Please enter a valid email address.',
      });
      return;
    }

    if (
      trimmedBrief.length < MIN_BRIEF_LENGTH ||
      trimmedBrief.length > MAX_BRIEF_LENGTH
    ) {
      setSubmitStatus({
        kind: 'error',
        message: `Please provide between ${MIN_BRIEF_LENGTH} and ${MAX_BRIEF_LENGTH} characters in your message.`,
      });
      return;
    }

    for (const url of cleanedRefs) {
      if (!isValidHttpUrl(url)) {
        setSubmitStatus({
          kind: 'error',
          message: `Reference link must be a valid http:// or https:// URL: ${url}`,
        });
        return;
      }
    }

    if (!turnstileToken) {
      setSubmitStatus({
        kind: 'error',
        message: 'Please complete the bot verification check before sending.',
      });
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/commission', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inquiryType,
          name: trimmedName,
          email: trimmedEmail,
          tier: inquiryType === 'commission' ? formTierType || undefined : undefined,
          addons: inquiryType === 'commission' ? formAddons : [],
          brief: trimmedBrief,
          referenceUrls: cleanedRefs,
          turnstileToken,
          website,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string; error?: string }
        | null;

      if (!response.ok || !payload?.ok) {
        setSubmitStatus({
          kind: 'error',
          message:
            payload?.error ??
            'Something went wrong while sending your inquiry. Please try again.',
        });
        if (turnstileWidgetIdRef.current && window.turnstile) {
          window.turnstile.reset(turnstileWidgetIdRef.current);
          setTurnstileToken('');
        }
        return;
      }

      setSubmitStatus({
        kind: 'success',
        message:
          payload.message ??
          'Inquiry sent. Thank you—I will get back to you via email.',
      });
      setName('');
      setEmail('');
      setBrief('');
      setReferenceUrls(['']);
      setWebsite('');
      if (turnstileWidgetIdRef.current && window.turnstile) {
        window.turnstile.reset(turnstileWidgetIdRef.current);
        setTurnstileToken('');
      }
    } catch {
      setSubmitStatus({
        kind: 'error',
        message:
          'Network error while sending your inquiry. Please try again in a moment.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* Interactive Commission Tier Selector with Sample Artwork Galleries */}
      <section
        aria-labelledby="tier-selector-heading"
        className="rounded-lg border border-border bg-surface p-6 sm:p-8"
      >
        <div className="max-w-2xl">
          <h2
            id="tier-selector-heading"
            className="text-xl font-semibold tracking-tight text-ink sm:text-2xl"
          >
            Commission Types &amp; Samples
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            Select a commission type to compare scope and sample artworks, add
            any optional extras, then pre-fill the inquiry form below.
          </p>
        </div>

        {/* Selectable Tier Cards */}
        <fieldset className="mt-6">
          <legend className="text-xs font-medium tracking-wider text-ink-muted uppercase">
            1. Select Commission Type
          </legend>

          <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {tiers.map((tier) => {
              const selected = tier.id === selectedTier?.id;
              return (
                <div
                  key={tier.id}
                  onClick={() => selectTier(tier.id)}
                  className={`flex cursor-pointer flex-col justify-between rounded-lg border p-5 transition-all ${
                    selected
                      ? 'border-accent bg-canvas ring-2 ring-accent'
                      : 'border-border bg-surface hover:border-ink-muted'
                  }`}
                >
                  <div>
                    {/* Header + Clear Selected Marker */}
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-semibold tracking-tight text-ink">
                        {tier.type}
                      </h3>

                      <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={
                          selected
                            ? `${tier.type} selected`
                            : `Select ${tier.type}`
                        }
                        onClick={(event) => {
                          event.stopPropagation();
                          selectTier(tier.id);
                        }}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'bg-accent text-accent-foreground'
                            : 'border border-border bg-surface text-ink-muted hover:border-ink-muted hover:text-ink'
                        }`}
                      >
                        {selected ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Selected</span>
                          </>
                        ) : (
                          <span>Select</span>
                        )}
                      </button>
                    </div>

                    {/* Commission Description */}
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {tier.description}
                    </p>
                  </div>

                  {/* Per-Tier Sample Artworks Gallery */}
                  <div className="mt-5 border-t border-border pt-4">
                    <p className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                      Sample Artworks ({tier.samples.length})
                    </p>

                    {tier.samples.length > 0 ? (
                      <ul
                        className={`mt-2.5 grid gap-2 ${
                          tier.samples.length === 1
                            ? 'grid-cols-1'
                            : 'grid-cols-2'
                        }`}
                      >
                        {tier.samples.map((sample) => (
                          <li key={sample.slug}>
                            <a
                              href={`/work/${sample.slug}`}
                              onClick={(event) => event.stopPropagation()}
                              aria-label={`View sample artwork: ${sample.title}`}
                              className="group relative block aspect-[4/3] w-full overflow-hidden rounded-md border border-border bg-surface"
                            >
                              <img
                                src={buildCloudinaryUrl(sample.cloudinaryId, 400)}
                                srcSet={buildCloudinarySrcSet(sample.cloudinaryId)}
                                sizes="(min-width: 1024px) 160px, 45vw"
                                width={sample.width}
                                height={sample.height}
                                alt={sample.alt}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                              />
                              <span className="pointer-events-none absolute right-1.5 bottom-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink/80 text-surface opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                                <ArrowUpRight
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-ink-muted">
                        Samples coming soon.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>

        {/* Optional Add-Ons */}
        <fieldset className="mt-6">
          <legend className="text-xs font-medium tracking-wider text-ink-muted uppercase">
            2. Optional Add-Ons
          </legend>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {config.addons.map((addon) => {
              const checked = selectedAddonIds.includes(addon.id);
              return (
                <button
                  key={addon.id}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => toggleAddon(addon.id)}
                  className={`flex flex-col justify-between rounded-lg border p-4 text-left transition-colors ${
                    checked
                      ? 'border-accent bg-canvas ring-1 ring-accent'
                      : 'border-border bg-surface hover:border-ink-muted'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium text-ink">
                        {addon.name}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-accent bg-accent text-accent-foreground'
                            : 'border-border'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                      {addon.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Selection Summary Bar & Use Selection CTA */}
        <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-canvas p-4 sm:flex-row sm:items-center sm:p-5">
          <div aria-live="polite">
            <p className="text-xs font-medium tracking-wider text-ink-muted uppercase">
              Current Selection
            </p>
            <p className="mt-1 text-base font-semibold text-ink sm:text-lg">
              {selectedTier?.type ?? 'None selected'}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {selectedAddons.length > 0
                ? `Add-ons: ${selectedAddons.map((a) => a.name).join(', ')}`
                : 'No add-ons selected — final quote confirmed upon brief review.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleApplySelection}
            className="inline-flex shrink-0 items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            {selectionApplied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Selection Applied</span>
              </>
            ) : (
              <span>Use This Selection</span>
            )}
          </button>
        </div>
      </section>

      {/* Dual-Mode Contact & Commission Inquiry Form */}
      <div
        id="inquiry-form"
        ref={formSectionRef}
        className="scroll-mt-24 rounded-lg border border-border bg-surface p-6 sm:p-8"
      >
        <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Send an Inquiry
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              No payment is taken on this site. Quotes and invoicing are
              arranged directly after reviewing your brief.
            </p>
          </div>

          <div
            role="group"
            aria-label="Inquiry type"
            className="inline-flex rounded-lg border border-border bg-canvas p-1"
          >
            <button
              type="button"
              aria-pressed={inquiryType === 'commission'}
              onClick={() => {
                setInquiryType('commission');
                setSubmitStatus({ kind: 'idle' });
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                inquiryType === 'commission'
                  ? 'bg-accent text-accent-foreground'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Commission Inquiry
            </button>
            <button
              type="button"
              aria-pressed={inquiryType === 'general'}
              onClick={() => {
                setInquiryType('general');
                setSubmitStatus({ kind: 'idle' });
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                inquiryType === 'general'
                  ? 'bg-accent text-accent-foreground'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              General Contact
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          {/* Honeypot field — hidden from humans, traps automated spam bots */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
          >
            <label htmlFor="contact-website">Website</label>
            <input
              id="contact-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>

          {/* Pre-filled Commission Selection Summary */}
          {inquiryType === 'commission' && (
            <div className="rounded-md border border-border bg-canvas p-4">
              <div>
                <label
                  htmlFor="commission-tier"
                  className="block text-xs font-medium text-ink-muted"
                >
                  Selected Commission Type
                </label>
                <select
                  id="commission-tier"
                  value={formTierType}
                  onChange={(event) => setFormTierType(event.target.value)}
                  className="mt-1.5 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink sm:max-w-md"
                >
                  {tiers.map((tier) => (
                    <option key={tier.id} value={tier.type}>
                      {tier.type}
                    </option>
                  ))}
                </select>
              </div>

              {formAddons.length > 0 && (
                <div className="mt-3">
                  <span className="block text-xs font-medium text-ink-muted">
                    Selected Add-Ons
                  </span>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {formAddons.map((addonName) => (
                      <li
                        key={addonName}
                        className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-ink"
                      >
                        {addonName}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Name & Email */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inquiry-name"
                className="block text-sm font-medium text-ink"
              >
                Name <span className="text-ink-muted">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="inquiry-name"
                name="name"
                type="text"
                required
                maxLength={100}
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name or handle"
                className="mt-1.5 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted/60"
              />
            </div>

            <div>
              <label
                htmlFor="inquiry-email"
                className="block text-sm font-medium text-ink"
              >
                Email <span className="text-ink-muted">*</span>
              </label>
              <input
                id="inquiry-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted/60"
              />
            </div>
          </div>

          {/* Brief / Message */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="inquiry-brief"
                className="block text-sm font-medium text-ink"
              >
                {inquiryType === 'commission' ? 'Project Brief' : 'Message'}{' '}
                <span className="text-ink-muted">*</span>
              </label>
              <span className="font-mono text-xs text-ink-muted">
                {brief.trim().length} / {MAX_BRIEF_LENGTH}
              </span>
            </div>
            <textarea
              id="inquiry-brief"
              name="brief"
              required
              rows={5}
              minLength={MIN_BRIEF_LENGTH}
              maxLength={MAX_BRIEF_LENGTH}
              value={brief}
              onChange={(event) => setBrief(event.target.value)}
              placeholder={
                inquiryType === 'commission'
                  ? 'Describe your character, outfit/props, mood, pose ideas, and whether this is for personal or commercial use (min. 20 characters).'
                  : 'Write your message here (min. 20 characters).'
              }
              className="mt-1.5 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-muted/60"
            />
          </div>

          {/* Reference URLs (Commission mode only, max 5) */}
          {inquiryType === 'commission' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="block text-sm font-medium text-ink">
                  Reference Links{' '}
                  <span className="text-xs font-normal text-ink-muted">
                    (optional, up to {MAX_REFERENCE_URLS})
                  </span>
                </span>
                {referenceUrls.length < MAX_REFERENCE_URLS && (
                  <button
                    type="button"
                    onClick={addReferenceUrlField}
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink underline-offset-4 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add link</span>
                  </button>
                )}
              </div>

              <div className="mt-2 space-y-2">
                {referenceUrls.map((urlValue, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="url"
                      aria-label={`Reference URL ${index + 1}`}
                      value={urlValue}
                      onChange={(event) =>
                        updateReferenceUrl(index, event.target.value)
                      }
                      placeholder="https://drive.google.com/... or image reference link"
                      className="w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted/60"
                    />
                    {referenceUrls.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeReferenceUrlField(index)}
                        aria-label={`Remove reference link ${index + 1}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink-muted transition-colors hover:border-ink-muted hover:text-ink"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cloudflare Turnstile Bot Protection */}
          <div className="pt-1">
            <div ref={turnstileContainerRef} className="min-h-[65px]" />
            {turnstileError && (
              <p className="mt-1.5 text-xs text-feedback-warning">
                {turnstileError}
              </p>
            )}
          </div>

          {/* Inline Feedback Banner */}
          {submitStatus.kind !== 'idle' && (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-start gap-2.5 rounded-md border px-4 py-3 text-sm ${
                submitStatus.kind === 'success'
                  ? 'border-feedback-success/30 bg-feedback-success/5 text-ink'
                  : 'border-feedback-warning/40 bg-feedback-warning/5 text-ink'
              }`}
            >
              {submitStatus.kind === 'success' ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-feedback-success"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-feedback-warning"
                  aria-hidden="true"
                />
              )}
              <span>{submitStatus.message}</span>
            </div>
          )}

          {/* Submit */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs text-ink-muted">
              Protected by Cloudflare Turnstile. Direct email:{' '}
              <a
                href="mailto:illumitree.business@gmail.com"
                className="underline-offset-4 hover:underline"
              >
                illumitree.business@gmail.com
              </a>
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {inquiryType === 'commission'
                      ? 'Send Commission Inquiry'
                      : 'Send Message'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
