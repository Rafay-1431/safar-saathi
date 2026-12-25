import { useCallback, useEffect, useState } from 'react';
import { getHazards, toHazardViewModel } from '../services/mobility';
import { isMockMode, socket } from '../services/api';

function upsertHazard(current, hazard) {
  const normalized = toHazardViewModel(hazard);
  if (normalized.status !== 'active') {
    return current.filter((item) => item.id !== normalized.id);
  }
  return [normalized, ...current.filter((item) => item.id !== normalized.id)].slice(0, 100);
}

export function useHazards() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getHazards({ status: 'active', limit: 100 });
      setItems(response.items);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not load hazard reports. Check that the API is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    if (isMockMode) return undefined;

    const onCreated = (hazard) => setItems((current) => upsertHazard(current, hazard));
    const onUpdated = (hazard) => setItems((current) => upsertHazard(current, hazard));
    socket.on('hazard:created', onCreated);
    socket.on('hazard:updated', onUpdated);
    return () => {
      socket.off('hazard:created', onCreated);
      socket.off('hazard:updated', onUpdated);
    };
  }, [refresh]);

  return { items, loading, error, refresh };
}
