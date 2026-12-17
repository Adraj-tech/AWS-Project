const API_URL = import.meta.env.VITE_API_URL ?? '';

export async function checkHealth(): Promise<boolean> {
  if (!API_URL) return false;
  try {
    const res = await fetch(`${API_URL}/health`);
    return res.ok;
  } catch {
    return false;
  }
}
