import { api } from './api';

export async function fetchApiHealth() {
  const { data } = await api.get('/health');
  return data;
}

export async function fetchDatabaseHealth() {
  const { data } = await api.get('/health/db', {
    // Treat 503 as a structured response we can inspect cleanly in the UI.
    validateStatus: (status) => status === 200 || status === 503,
  });
  return data;
}
