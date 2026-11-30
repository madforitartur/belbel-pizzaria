import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { OrderError } from '../../shared/types.js';

function app() {
  const existing = getApps()[0];
  if (existing) return existing;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new OrderError('O servidor ainda não está ligado ao Firebase.', 503);
  const json = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  return initializeApp({ credential: cert(JSON.parse(json)) });
}

export const db = () => getFirestore(app());

export async function requireUser(request: Request): Promise<string> {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new OrderError('Sessão em falta. Atualize a página.', 401);
  const auth = getAuth(app());
  try {
    return (await auth.verifyIdToken(token)).uid;
  } catch {
    throw new OrderError('A sessão expirou. Atualize a página.', 401);
  }
}
