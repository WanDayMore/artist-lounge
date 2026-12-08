import rawCommissions from '../data/commissions.json';

export type CommissionStatus = 'open' | 'waitlist' | 'closed';

export interface CommissionSlots {
  open: number | null;
  total: number | null;
  placeholder: string;
}

export interface PaymentPlatform {
  region: string;
  methods: string;
}

export interface CommissionTier {
  id: string;
  name: string;
  description: string;
  baseMin: number | null;
  baseMax: number | null;
  pricePlaceholder: string;
}

export interface CommissionAddon {
  id: string;
  name: string;
  description: string;
  pricingType: 'flat' | 'percent';
  minValue: number | null;
  maxValue: number | null;
  pricePlaceholder: string;
}

export interface CommissionTos {
  payment: string;
  turnaround: string;
  revisions: string;
  rights: string;
}

export interface CommissionsConfig {
  status: CommissionStatus;
  slots: CommissionSlots;
  currency: string;
  turnaround: string;
  paymentPlatforms: PaymentPlatform[];
  tiers: CommissionTier[];
  addons: CommissionAddon[];
  willDraw: string[];
  wontDraw: string[];
  tos: CommissionTos;
}

export const commissionsConfig = rawCommissions as CommissionsConfig;

export function formatSlotAvailability(slots: CommissionSlots): string {
  if (typeof slots.open === 'number' && typeof slots.total === 'number') {
    return `${slots.open} / ${slots.total} Slots Open`;
  }
  return slots.placeholder;
}

function formatMoney(amount: number, currency: string): string {
  const rounded = Math.round(amount);
  return currency === 'USD' ? `$${rounded}` : `${rounded} ${currency}`;
}

export function formatTierPrice(
  tier: CommissionTier,
  currency: string,
): string {
  if (typeof tier.baseMin === 'number') {
    const max = typeof tier.baseMax === 'number' ? tier.baseMax : tier.baseMin;
    if (max > tier.baseMin) {
      return `${formatMoney(tier.baseMin, currency)}–${formatMoney(max, currency)}`;
    }
    return `From ${formatMoney(tier.baseMin, currency)}`;
  }
  return tier.pricePlaceholder;
}

export function formatAddonPrice(
  addon: CommissionAddon,
  currency: string,
): string {
  if (typeof addon.minValue === 'number') {
    const max =
      typeof addon.maxValue === 'number' ? addon.maxValue : addon.minValue;
    if (addon.pricingType === 'percent') {
      return max > addon.minValue
        ? `+${addon.minValue}%–${max}% of base`
        : `+${addon.minValue}% of base`;
    }
    return max > addon.minValue
      ? `+${formatMoney(addon.minValue, currency)}–${formatMoney(max, currency)}`
      : `+${formatMoney(addon.minValue, currency)}`;
  }
  return addon.pricePlaceholder;
}

export interface EstimateResult {
  hasNumericEstimate: boolean;
  displayRange: string;
  note: string | null;
}

export function calculateEstimate(
  tier: CommissionTier,
  selectedAddons: readonly CommissionAddon[],
  currency: string,
): EstimateResult {
  if (typeof tier.baseMin !== 'number') {
    return {
      hasNumericEstimate: false,
      displayRange: 'Quote on inquiry',
      note:
        selectedAddons.length > 0
          ? `${tier.name} + ${selectedAddons.length} add-on${selectedAddons.length === 1 ? '' : 's'} (pricing TBD)`
          : `${tier.name} (base pricing TBD)`,
    };
  }

  const baseMin = tier.baseMin;
  const baseMax = typeof tier.baseMax === 'number' ? tier.baseMax : tier.baseMin;

  let totalMin = baseMin;
  let totalMax = baseMax;
  let hasUnpricedAddon = false;

  for (const addon of selectedAddons) {
    if (typeof addon.minValue !== 'number') {
      hasUnpricedAddon = true;
      continue;
    }

    const maxVal =
      typeof addon.maxValue === 'number' ? addon.maxValue : addon.minValue;

    if (addon.pricingType === 'percent') {
      totalMin += baseMin * (addon.minValue / 100);
      totalMax += baseMax * (maxVal / 100);
    } else {
      totalMin += addon.minValue;
      totalMax += maxVal;
    }
  }

  const rangeStr =
    Math.round(totalMax) > Math.round(totalMin)
      ? `${formatMoney(totalMin, currency)}–${formatMoney(totalMax, currency)} ${currency}`
      : `${formatMoney(totalMin, currency)} ${currency}`;

  return {
    hasNumericEstimate: true,
    displayRange: hasUnpricedAddon ? `${rangeStr} + custom add-on quote` : rangeStr,
    note: hasUnpricedAddon
      ? 'One or more selected add-ons are quoted individually based on brief complexity.'
      : 'Final quote confirmed after reviewing references and brief.',
  };
}
