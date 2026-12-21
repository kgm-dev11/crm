import { useCallback, useEffect, useState } from 'react';
import { fetchApiHealth, fetchDatabaseHealth } from '@/services/healthService';

export function useHealthStatus() {
  const [state, setState] = useState({
    loading: true,
    apiStatus: 'checking',
    dbStatus: 'checking',
    dbInfo: null,
    lastChecked: null,
  });

  const refresh = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));

    try {
      const [apiRes, dbRes] = await Promise.allSettled([
        fetchApiHealth(),
        fetchDatabaseHealth(),
      ]);

      const apiOk = apiRes.status === 'fulfilled' && apiRes.value?.status === 'ok';
      const dbData = dbRes.status === 'fulfilled' ? dbRes.value?.database : null;
      const dbStatus = !apiOk
        ? 'offline'
        : dbData?.connected
          ? 'connected'
          : dbData?.configured === false
            ? 'unconfigured'
            : 'disconnected';

      setState({
        loading: false,
        apiStatus: apiOk ? 'online' : 'offline',
        dbStatus,
        dbInfo: dbData,
        lastChecked: new Date().toISOString(),
      });
    } catch {
      setState({
        loading: false,
        apiStatus: 'offline',
        dbStatus: 'offline',
        dbInfo: null,
        lastChecked: new Date().toISOString(),
      });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}
