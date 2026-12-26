// What a newer server may name that this app does not know. It is dropped where
// the answer arrives, so that no page has to draw a sentence it has no words for.
import type { TeacherCertificateScope, TeacherReason } from '@/models';

const REASONS: Record<TeacherReason['reason'], true> = {
  stuck: true,
  inactive: true,
  not_started: true,
};

const SCOPES: Record<TeacherCertificateScope, true> = {
  level: true,
  grade: true,
  curriculum: true,
};

const has = (known: object, value: unknown) =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(known, value);

/** The reasons the app has words for. */
export const knownReasons = <T extends { reason: string }>(reasons: readonly T[]): T[] =>
  reasons.filter(r => has(REASONS, r?.reason));

/** The certificates whose scope the app has a word for. */
export const knownCertificates = <T extends { scope: string }>(
  certificates: readonly T[],
): T[] => certificates.filter(c => has(SCOPES, c?.scope));
