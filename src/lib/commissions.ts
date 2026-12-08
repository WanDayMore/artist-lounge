import rawCommissions from '../data/commissions.json';

export interface PaymentPlatform {
  region: string;
  methods: string;
}

export interface CommissionTier {
  id: string;
  type: string;
  description: string;
  sampleSlugs: string[];
}

export interface TierSampleArtwork {
  slug: string;
  title: string;
  cloudinaryId: string;
  width: number;
  height: number;
  alt: string;
}

export interface ResolvedCommissionTier extends CommissionTier {
  samples: TierSampleArtwork[];
}

export interface CommissionAddon {
  id: string;
  name: string;
  description: string;
}

export interface CommissionTos {
  payment: string;
  turnaround: string;
  revisions: string;
  rights: string;
}

export interface CommissionsConfig {
  turnaround: string;
  paymentPlatforms: PaymentPlatform[];
  tiers: CommissionTier[];
  addons: CommissionAddon[];
  willDraw: string[];
  wontDraw: string[];
  tos: CommissionTos;
}

export const commissionsConfig = rawCommissions as CommissionsConfig;
