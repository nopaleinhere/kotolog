import { isValidLanguageCode } from '../../../shared/services/storageMigration';
import type { LanguageCode } from '../../../shared/types/immersion';
import { type PublicProfileRecord, sanitizePublicProfile } from './communityStats';

export type SquadLanguageFilter = 'all' | LanguageCode;

export interface StudySquad {
  id: string;
  ownerUid: string;
  name: string;
  inviteCode: string;
  language: SquadLanguageFilter;
  memberUids: string[];
  dailyTargetMinutes: number;
  challengeDays: number;
  createdAt: string;
  updatedAt: string;
  members: PublicProfileRecord[];
}

export interface SquadCollectiveProgress {
  memberCount: number;
  totalTargetMinutes: number;
  totalAchievedMinutes: number;
  percent: number;
  activeMembersCount: number;
  rankedMembers: PublicProfileRecord[];
}

export const SQUAD_DAILY_TARGET_OPTIONS = [15, 20, 30, 45, 60] as const;
export const SQUAD_CHALLENGE_DAYS_OPTIONS = [7, 14, 30, 60] as const;

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE_CODE_REGEX = /^[A-Z0-9]{6}$/;

export function normalizeInviteCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidInviteCode(code: string): boolean {
  return INVITE_CODE_REGEX.test(code.trim().toUpperCase());
}

export function generateInviteCode(rand: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(Math.max(0, Math.min(0.999999, rand())) * INVITE_ALPHABET.length);
    code += INVITE_ALPHABET[idx];
  }
  return code;
}

export function buildCreateSquadPayload(input: {
  name: string;
  language: SquadLanguageFilter;
  dailyTargetMinutes: number;
  challengeDays: number;
  inviteCode?: string;
}) {
  const safeName = (input.name.trim() || 'Study Squad').slice(0, 50);
  const safeLang: SquadLanguageFilter =
    input.language === 'all' || isValidLanguageCode(input.language) ? input.language : 'all';
  const safeDaily = Math.max(5, Math.min(360, Math.round(Number(input.dailyTargetMinutes) || 20)));
  const safeDays = Math.max(7, Math.min(90, Math.round(Number(input.challengeDays) || 30)));
  const normalizedCode = input.inviteCode ? normalizeInviteCode(input.inviteCode) : '';
  const inviteCode = isValidInviteCode(normalizedCode) ? normalizedCode : generateInviteCode();

  return {
    name: safeName,
    language: safeLang,
    dailyTargetMinutes: safeDaily,
    challengeDays: safeDays,
    inviteCode,
  };
}

export function sanitizeStudySquad(raw: unknown): StudySquad | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const id = typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : null;
  const ownerUid =
    typeof obj.ownerUid === 'string' && obj.ownerUid.trim().length > 0
      ? obj.ownerUid.trim()
      : null;
  const name =
    typeof obj.name === 'string' && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 50)
      : null;
  const inviteCode =
    typeof obj.inviteCode === 'string' ? normalizeInviteCode(obj.inviteCode) : '';
  if (!id || !ownerUid || !name || !isValidInviteCode(inviteCode)) return null;

  const language: SquadLanguageFilter =
    obj.language === 'all' || isValidLanguageCode(obj.language) ? obj.language : 'all';
  const memberUids = Array.isArray(obj.memberUids)
    ? obj.memberUids
        .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        .map((u) => u.trim())
        .slice(0, 20)
    : [];
  const uniqueMemberUids = Array.from(new Set(memberUids));
  if (uniqueMemberUids.length === 0) {
    uniqueMemberUids.push(ownerUid);
  }

  const dailyTargetMinutes = Math.max(
    5,
    Math.min(360, Math.round(Number(obj.dailyTargetMinutes) || 20)),
  );
  const challengeDays = Math.max(
    7,
    Math.min(90, Math.round(Number(obj.challengeDays) || 30)),
  );

  const members: PublicProfileRecord[] = [];
  if (Array.isArray(obj.members)) {
    for (const rawMember of obj.members) {
      const sanitized = sanitizePublicProfile(rawMember);
      if (sanitized) members.push(sanitized);
    }
  }

  const nowIso = new Date().toISOString();
  return {
    id,
    ownerUid,
    name,
    inviteCode,
    language,
    memberUids: uniqueMemberUids,
    dailyTargetMinutes,
    challengeDays,
    createdAt:
      typeof obj.createdAt === 'string' && obj.createdAt.trim().length > 0
        ? obj.createdAt.trim()
        : nowIso,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim().length > 0
        ? obj.updatedAt.trim()
        : nowIso,
    members,
  };
}

export function computeSquadCollectiveProgress(squad: StudySquad): SquadCollectiveProgress {
  const memberCount = Math.max(1, squad.memberUids.length);
  const totalTargetMinutes = memberCount * squad.dailyTargetMinutes * squad.challengeDays;
  const totalAchievedMinutes = squad.members.reduce((sum, member) => {
    const mins =
      squad.challengeDays <= 7 ? member.weeklyVerifiedMinutes : member.monthlyVerifiedMinutes;
    return sum + Math.max(0, mins);
  }, 0);
  const percent =
    totalTargetMinutes > 0
      ? Math.min(100, Math.round((totalAchievedMinutes / totalTargetMinutes) * 100))
      : 0;
  const activeMembersCount = squad.members.filter((m) => m.weeklyActiveDays > 0).length;

  const rankedMembers = squad.members.slice().sort((a, b) => {
    if (b.weeklyActiveDays !== a.weeklyActiveDays) {
      return b.weeklyActiveDays - a.weeklyActiveDays;
    }
    if (b.weeklyVerifiedMinutes !== a.weeklyVerifiedMinutes) {
      return b.weeklyVerifiedMinutes - a.weeklyVerifiedMinutes;
    }
    if (b.currentStreak !== a.currentStreak) {
      return b.currentStreak - a.currentStreak;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  return {
    memberCount,
    totalTargetMinutes,
    totalAchievedMinutes,
    percent,
    activeMembersCount,
    rankedMembers,
  };
}
