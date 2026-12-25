import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from '../api/ApiContext';
import { useAppSelector } from '@/redux';
import { getProfile, getStudentCertificates } from '@/redux/slices';
import { fetchAndStoreCertificates } from '../certificates';
import { shouldFocusFetch } from '@/screens/MyProgress/certificates/certificatesLogic';
import { useRecognition } from '../recognition';

/**
 * The learner's certificates for My progress, cached in the persisted
 * `certificates` slice so the last-known list shows offline. Fetched whenever
 * the screen gains focus (so a certificate issued meanwhile appears on return);
 * a failed fetch keeps the cache and only flags it stale.
 *
 * With a design that has no certificates (services/recognition) the hook does
 * nothing. `unsupported` is true when the learning server has no certificates route (404): the section
 * then hides quietly and nothing retries. `onlyIfMissing` (the detail screen)
 * fetches only when nothing is cached yet.
 */
export default function useCertificatesOverview(
  options: { onlyIfMissing?: boolean } = {},
) {
  const api = useApi();
  const recognition = useRecognition();
  const profile = useAppSelector(getProfile);
  const studentId = profile?.studentid;
  const entry = useAppSelector(getStudentCertificates(studentId));
  const overview = entry?.overview;
  const enabled = recognition && !!studentId;

  const [loading, setLoading] = useState(() => enabled && !overview);
  const [error, setError] = useState(false);
  const [isStale, setIsStale] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled) {
      ++requestIdRef.current;
      setLoading(false);
      setError(false);
      setIsStale(false);
      return;
    }
    const requestId = ++requestIdRef.current;
    const isCurrent = () =>
      requestIdRef.current === requestId && mountedRef.current;
    setLoading(true);
    setError(false);
    setIsStale(false);
    const outcome = await fetchAndStoreCertificates(api);
    if (!isCurrent()) return;
    setUnsupported(outcome === 'unsupported');
    // Unsupported is not an error: no message, no Retry.
    setError(outcome === 'failed');
    setIsStale(outcome === 'failed');
    setLoading(false);
  }, [api, enabled, studentId]);

  // The focus callback is memoised; read the latest cache through a ref.
  const overviewRef = useRef(overview);
  overviewRef.current = overview;
  useFocusEffect(
    useCallback(() => {
      if (options.onlyIfMissing && overviewRef.current) {
        setLoading(false);
        return;
      }
      // A fresh cache (under 30 s) is not refetched on every focus; Retry still is.
      if (!shouldFocusFetch(overviewRef.current, Date.now())) {
        setLoading(false);
        return;
      }
      refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [studentId, enabled]),
  );

  // A saved copy stays in the store, but is not given out while the design is
  // off the list.
  return {
    overview: recognition ? overview : undefined,
    seenCertificateIds: (recognition ? entry?.seenCertificateIds : null) ?? null,
    loading,
    error,
    unsupported,
    isStale: recognition && isStale && !!overview,
    refresh,
  };
}
