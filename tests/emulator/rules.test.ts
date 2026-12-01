import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { afterAll, beforeAll, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const user = (uid: string, provider: 'password' | 'anonymous' = 'password') =>
  env.authenticatedContext(uid, { firebase: { sign_in_provider: provider, identities: {} } }).firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-belbel', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'staff/chefe'), {});
    await setDoc(doc(db, 'orders/o1'), { ownerUid: 'ana', pickupSlot: '2026-12-02 19:00' });
    await setDoc(doc(db, 'products/agua'), { price: 100 });
  });
});
afterAll(() => env?.cleanup());

const review = (uid: string) => ({ id: uid, ownerUid: uid, name: 'Ana', rating: 5, text: 'Muito boa', approved: false, createdAt: 1 });

describe('regras do Firestore', () => {
  it('menu público, escrita só da equipa', async () => {
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'products/agua')));
    await assertFails(setDoc(doc(user('ana'), 'products/agua'), { price: 1 }));
    await assertSucceeds(setDoc(doc(user('chefe'), 'products/agua'), { price: 120 }));
  });
  it('cada cliente só vê as suas encomendas e ninguém as escreve', async () => {
    await assertSucceeds(getDoc(doc(user('ana', 'anonymous'), 'orders/o1')));
    await assertSucceeds(getDocs(query(collection(user('ana'), 'orders'), where('ownerUid', '==', 'ana'))));
    await assertFails(getDoc(doc(user('rui'), 'orders/o1')));
    await assertFails(getDocs(collection(user('rui'), 'orders')));
    await assertSucceeds(getDocs(query(collection(user('chefe'), 'orders'), where('pickupSlot', '>=', '2026'))));
    await assertFails(updateDoc(doc(user('chefe'), 'orders/o1'), { status: 'ready' }));
  });
  it('ninguém se torna equipa pela aplicação', async () => {
    await assertFails(setDoc(doc(user('rui'), 'staff/rui'), {}));
    await assertFails(setDoc(doc(user('chefe', 'anonymous'), 'products/agua'), { price: 1 }));
  });
  it('fotografias: leitura pública, envio só pela equipa e com limites', async () => {
    const photo = (data: string) => ({ data, createdAt: 1 });
    const valid = `data:image/webp;base64,${'A'.repeat(200_000)}`;
    await assertFails(setDoc(doc(user('ana'), 'images/a'), photo(valid)));
    await assertSucceeds(setDoc(doc(user('chefe'), 'images/a'), photo(valid)));
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'images/a')));
    await assertFails(getDocs(collection(user('ana'), 'images')));
    await assertFails(updateDoc(doc(user('chefe'), 'images/a'), { data: valid }));
    await assertFails(setDoc(doc(user('chefe'), 'images/b'), photo(`data:image/svg+xml;base64,AAAA`)));
    await assertFails(setDoc(doc(user('chefe'), 'images/c'), photo(`data:image/jpeg;base64,${'A'.repeat(260_000)}`)));
    await assertSucceeds(deleteDoc(doc(user('chefe'), 'images/a')));
  });
  it('opiniões entram por aprovar', async () => {
    await assertFails(setDoc(doc(user('ana'), 'reviews/ana'), { ...review('ana'), approved: true }));
    await assertSucceeds(setDoc(doc(user('ana'), 'reviews/ana'), review('ana')));
    await assertFails(getDoc(doc(user('rui'), 'reviews/ana')));
    await assertFails(updateDoc(doc(user('ana'), 'reviews/ana'), { approved: true }));
    await assertSucceeds(updateDoc(doc(user('chefe'), 'reviews/ana'), { approved: true }));
    await assertSucceeds(getDocs(query(collection(user('rui'), 'reviews'), where('approved', '==', true))));
  });
});
