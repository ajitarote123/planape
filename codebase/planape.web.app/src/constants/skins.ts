import type { SkinSlug } from '@/types';

export interface SkinDefinition {
  slug: SkinSlug;
  name: string;
  description: string;
  gemCost: number;
  coinCost: number;
  previewBg: string;
  previewAccent: string;
}

export const SKIN_CATALOG: SkinDefinition[] = [
  {
    slug: 'classic-jungle',
    name: 'Classic Jungle',
    description: 'Crisp developer light & dark with emerald and gold accents.',
    gemCost: 0,
    coinCost: 0,
    previewBg: '#1B4332',
    previewAccent: '#10B981',
  },
  {
    slug: 'midnight-hustle',
    name: 'Midnight Hustle',
    description: 'Deep indigo surfaces with neon rose and electric violet energy.',
    gemCost: 10,
    coinCost: 250,
    previewBg: '#090D1F',
    previewAccent: '#F43F5E',
  },
  {
    slug: 'desi-gold',
    name: 'Desi Gold',
    description: 'Forest charcoal paired with warm saffron gold.',
    gemCost: 8,
    coinCost: 200,
    previewBg: '#12100B',
    previewAccent: '#F59E0B',
  },
  {
    slug: 'matrix-terminal',
    name: 'Matrix Terminal',
    description: 'Obsidian dark mode with crisp phosphor green terminal vibes.',
    gemCost: 12,
    coinCost: 300,
    previewBg: '#030804',
    previewAccent: '#22C55E',
  },
];

export const FLASHY_LABELS = [
  { slug: 'ship-it', label: '🚀 SHIP IT', coinCost: 40, colorClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' },
  { slug: 'billable', label: '💰 BILLABLE', coinCost: 50, colorClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30' },
  { slug: 'urgent', label: '⚡ URGENT', coinCost: 40, colorClass: 'bg-rose-500/15 text-rose-500 border-rose-500/30' },
  { slug: 'deep-work', label: '🧠 DEEP WORK', coinCost: 60, colorClass: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30' },
] as const;
