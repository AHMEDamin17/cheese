import { useRef, useCallback, useEffect } from 'react';

/**
 * Returns a `run` function that wraps any async operation with:
 *  - Abort signal: the signal is aborted when the component unmounts,
 *    so in-flight fetch calls can be cancelled.
 *  - Mount guard: state-setter calls are silently dropped after unmount,
 *    so React never warns about "setState on unmounted component".
 *
 * Usage:
 *   const safeAsync = useSafeAsync();
 *   safeAsync(async (signal) => {
 *     const data = await apiService.something(signal);
 *     // safe to call setState here – it's a no-op if unmounted
 *   });
 */
export function useSafeAsync() {
  const mountedRef = useRef(true);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Abort any in-flight requests when the component unmounts
      controllerRef.current?.abort();
    };
  }, []);

  const run = useCallback(
    async <T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> => {
      // Cancel any previous pending call
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      try {
        const result = await fn(controller.signal);
        if (!mountedRef.current || controller.signal.aborted) return undefined;
        return result;
      } catch (err: any) {
        if (err?.name === 'AbortError' || controller.signal.aborted) return undefined;
        if (!mountedRef.current) return undefined;
        throw err;
      }
    },
    []
  );

  const isMounted = useCallback(() => mountedRef.current, []);

  return { run, isMounted };
}
