export interface TakenPlace {
  id: number;
  name: string;
  seenAt: number;
}

type JoinError = 'wrongKey' | 'locked' | 'badName' | 'other';
type JoinResult = { token: string } | { places: TakenPlace[] } | { error: JoinError };

interface JoinRequest {
  name: string;
  key: string;
  look: string;
  replace: number;
}

export async function joinPair(request: JoinRequest): Promise<JoinResult> {
  try {
    const response = await fetch('/api/join', { method: 'POST', body: JSON.stringify(request) });
    const body = await response.json();
    if (response.ok) return { token: body.token };
    if (body.error === 'full') return { places: body.places };
    if (body.error === 'wrongKey' || body.error === 'locked' || body.error === 'badName') return { error: body.error };
  } catch (error) {
    console.warn('No se pudo entrar', error);
  }
  return { error: 'other' };
}
