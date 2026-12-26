import { formatDayTime } from '@/i18n/formatDate';

/** When something was fetched: the date and the time, in the interface's language. */
export default function formatFetchedAt(fetchedAt: number, language: string): string {
  return formatDayTime(new Date(fetchedAt), language);
}
