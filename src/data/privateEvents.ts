import type { HistoryEvent } from '../engine/types';

export interface PrivateEventDraft {
  id: string;
  year: number;
  minAge: number;
  title: string;
  summary: string;
  choiceALabel: string;
  choiceADetail: string;
  choiceATag: string;
  choiceAWealth: number;
  choiceAKnowledge: number;
  choiceASocial: number;
  choiceBLabel: string;
  choiceBDetail: string;
  choiceBTag: string;
  choiceBWealth: number;
  choiceBKnowledge: number;
  choiceBSocial: number;
}

const STORAGE_KEY = 'life80_private_events_cn_v1';

export function loadPrivateDrafts(): PrivateEventDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePrivateDrafts(list: PrivateEventDraft[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function matchPrivateEvent(year: number, age: number): HistoryEvent | null {
  const drafts = loadPrivateDrafts();
  const hit = drafts.find((d) => {
    const yearOk = d.year > 0 ? d.year === year : true;
    const ageOk = d.minAge >= 0 ? Math.abs(age - d.minAge) <= 1 : true;
    return yearOk && ageOk;
  });
  if (!hit) return null;

  return {
    id: `priv-${hit.id}`,
    year: hit.year > 0 ? hit.year : year,
    countries: ['CN'],
    minAge: Math.max(0, hit.minAge),
    title: hit.title,
    summary: hit.summary,
    baseDelta: {},
    choices: [
      {
        id: 'optA',
        label: hit.choiceALabel || '顺势而为',
        detail: hit.choiceADetail || '沿着内心的判断迈出一步。',
        delta: {
          wealth: hit.choiceAWealth || 0,
          knowledge: hit.choiceAKnowledge || 0,
          social: hit.choiceASocial || 0,
          tags: hit.choiceATag ? [hit.choiceATag] : []
        },
        epilogue: hit.choiceADetail || '这一步成为了人生的重要转折。'
      },
      {
        id: 'optB',
        label: hit.choiceBLabel || '稳健守成',
        detail: hit.choiceBDetail || '蓄力沉淀，静待下一次契机。',
        delta: {
          wealth: hit.choiceBWealth || 0,
          knowledge: hit.choiceBKnowledge || 0,
          social: hit.choiceBSocial || 0,
          tags: hit.choiceBTag ? [hit.choiceBTag] : []
        },
        epilogue: hit.choiceBDetail || '沉稳的选择换来了长久的安宁。'
      }
    ],
    weight: 100,
    category: 'personal'
  } as unknown as HistoryEvent;
}
