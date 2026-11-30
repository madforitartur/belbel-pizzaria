import { OrderError } from '../../shared/types.js';

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof OrderError) return json({ error: error.message }, error.status);
    console.error(error);
    return json({ error: 'Ocorreu um erro no servidor. Tente novamente.' }, 500);
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (raw.length > 50_000) throw new OrderError('Pedido demasiado grande.', 413);
  try { return JSON.parse(raw); } catch { throw new OrderError('Pedido inválido.'); }
}
