import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bestPromotion } from '../../shared/pricing';
import { WEEKDAYS, lisbonNow, openState } from '../../shared/time';
import type { Review } from '../../shared/types';
import { ErrorText, Page, useAction } from '../ui/bits';
import { useApp, useNow } from '../ui/store';

export function SpecialDays() {
  const { data } = useApp();
  const today = lisbonNow(useNow()).date;
  const promos = data!.promotions.filter((p) => p.active);
  return (
    <Page title="Dias Especiais">
      {!promos.length && <p>Não há campanhas neste momento. Volte em breve.</p>}
      {promos.map((p) => (
        <article key={p.id} className="promo">
          <h2>{p.title}</h2>
          <p>{p.description}</p>
          <p className="muted">{p.days.length ? p.days.map((d) => WEEKDAYS[d]).join(', ') : 'Todos os dias'}{bestPromotion([p], p.categoryId, today) ? '. Ativa hoje' : ''}</p>
        </article>
      ))}
      <p className="muted">O desconto é aplicado automaticamente de acordo com o dia da recolha.</p>
      <Link className="button" to="/menu">Fazer encomenda</Link>
    </Page>
  );
}

const safeUrl = (url: string) => (/^https:\/\//i.test(url) ? url : '');

export function Place() {
  const { data } = useApp();
  const s = data!.settings;
  const now = useNow();
  const map = safeUrl(s.mapsUrl) || (s.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}` : '');
  const insta = s.instagram.replace(/^@|^https:\/\/(www\.)?instagram\.com\/|\/$/g, '');
  const today = new Date(`${lisbonNow(now).date}T12:00:00Z`).getUTCDay();
  return (
    <Page title="Espaço">
      <p><strong>{openState(s, now).label}</strong></p>
      <p>{s.address || 'A morada será publicada em breve.'}</p>
      <div className="row">
        {map && <a className="button" href={map} target="_blank" rel="noreferrer">Como chegar</a>}
        {s.phone && <a className="button button-quiet" href={`tel:${s.phone}`}>Ligar {s.phone}</a>}
        {insta && <a className="button button-quiet" href={`https://www.instagram.com/${encodeURIComponent(insta)}/`} target="_blank" rel="noreferrer">Instagram</a>}
      </div>
      <h2>Horário</h2>
      <table className="hours">
        <tbody>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <tr key={d} className={d === today ? 'today' : ''}>
              <th scope="row">{WEEKDAYS[d]}</th>
              <td>{s.hours[String(d)]?.length ? s.hours[String(d)].map((w) => `${w.open} às ${w.close}`).join(' e ') : 'Encerrado'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {s.photos.filter(safeUrl).length > 0 && (
        <div className="gallery">{s.photos.filter(safeUrl).map((src) => <img key={src} src={src} alt="Fotografia da pizzaria" loading="lazy" />)}</div>
      )}
    </Page>
  );
}

export function Clients() {
  const { backend } = useApp();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [form, setForm] = useState({ name: '', rating: 5, text: '' });
  const [sent, setSent] = useState(false);
  const action = useAction();
  useEffect(() => backend.watchReviews(false, setReviews, () => setReviews([])), [backend]);
  const approved = reviews.filter((r) => r.approved);
  return (
    <Page title="Clientes">
      {!approved.length && <p>Ainda não há opiniões publicadas. A sua pode ser a primeira.</p>}
      {approved.map((r) => (
        <blockquote key={r.id} className="review">
          <p aria-label={`${r.rating} em 5`} className="stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</p>
          <p>{r.text}</p>
          <footer>{r.name}</footer>
        </blockquote>
      ))}
      <h2>Deixar opinião</h2>
      {sent ? <p className="notice" role="status">Obrigado! A opinião aparece depois de aprovada pela pizzaria.</p> : (
        <form className="stack" onSubmit={(e) => {
          e.preventDefault();
          if (form.name.trim().length < 2 || form.text.trim().length < 5) return action.setError('Escreva o seu nome e uma opinião com pelo menos 5 caracteres.');
          void action.run(async () => { await backend.submitReview({ name: form.name.trim(), rating: form.rating, text: form.text.trim() }); setSent(true); });
        }}>
          <label className="field">Nome a publicar<input maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field">Classificação
            <select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} em 5</option>)}
            </select>
          </label>
          <label className="field">Opinião<textarea maxLength={400} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></label>
          <ErrorText>{action.error}</ErrorText>
          <button className="button" disabled={action.busy}>Enviar opinião</button>
        </form>
      )}
    </Page>
  );
}

export function Privacy() {
  const { data } = useApp();
  return (
    <Page title="Privacidade">
      <p className="notice">Texto provisório, a rever pelo responsável da pizzaria antes do lançamento.</p>
      <p>A {data?.settings.name ?? 'Pizzaria Bel Bel'} recolhe o nome, o telemóvel e, se o indicar, o NIF, apenas para preparar, entregar e faturar a sua encomenda.</p>
      <p>Os dados são guardados nos serviços Firebase (Google). Os pagamentos online são tratados pela Stripe; a pizzaria não recebe os dados do seu cartão.</p>
      <p>Este site guarda no seu dispositivo o carrinho, a sessão e, se escolher, os seus dados de contacto. Não usa cookies de publicidade.</p>
      <p>Pode pedir o acesso, a correção ou a eliminação dos seus dados junto da pizzaria, e apresentar reclamação à Comissão Nacional de Proteção de Dados (CNPD).</p>
    </Page>
  );
}
