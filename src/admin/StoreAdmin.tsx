import { useEffect, useState } from 'react';
import { WEEKDAYS, toMinutes } from '../../shared/time';
import type { Promotion, Review, StoreSettings, TimeWindow } from '../../shared/types';
import { Choice, ErrorText, useAction } from '../ui/bits';
import { useApp } from '../ui/store';
import { Num, Text, slug } from './fields';

export function PromotionsAdmin() {
  const { data, backend } = useApp();
  const action = useAction();
  const [p, setP] = useState<Promotion>();
  const set = (patch: Partial<Promotion>) => setP((x) => ({ ...x!, ...patch }));

  if (p) {
    return (
      <form className="admin-page stack" onSubmit={async (e) => {
        e.preventDefault();
        if (p.title.trim().length < 2) return action.setError('Dê um título à promoção.');
        if (!(p.percentOff >= 0 && p.percentOff <= 90)) return action.setError('O desconto tem de estar entre 0 e 90%.');
        if (await action.run(() => backend.savePromotion({ ...p, id: p.id || slug(p.title) }))) setP(undefined);
      }}>
        <h1>{p.id ? 'Editar promoção' : 'Nova promoção'}</h1>
        <Text label="Título" value={p.title} onChange={(title) => set({ title })} />
        <Text label="Descrição" value={p.description} onChange={(description) => set({ description })} />
        <Num label="Desconto em % (0 = apenas anúncio)" min={0} max={90} value={p.percentOff} onChange={(percentOff) => set({ percentOff })} />
        <label className="field">Categoria
          <select value={p.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">Todas</option>
            {data!.catalog.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>Dias de recolha (nenhum = todos)</legend>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <Choice key={d} type="checkbox" name={`d${d}`} title={WEEKDAYS[d]} checked={p.days.includes(d)} onChange={(on) => set({ days: on ? [...p.days, d] : p.days.filter((x) => x !== d) })} />)}
        </fieldset>
        <Choice type="checkbox" name="active" title="Promoção ativa" checked={p.active} onChange={(active) => set({ active })} />
        <ErrorText>{action.error}</ErrorText>
        <div className="row">
          <button className="button" disabled={action.busy}>Guardar promoção</button>
          <button type="button" className="button button-quiet" onClick={() => setP(undefined)}>Voltar</button>
          {p.id && <button type="button" className="link danger" onClick={async () => { if (confirm('Eliminar esta promoção?') && await action.run(() => backend.deletePromotion(p.id))) setP(undefined); }}>Eliminar promoção</button>}
        </div>
      </form>
    );
  }
  return (
    <div className="admin-page">
      <div className="row spread"><h1>Promoções</h1><button className="button" onClick={() => setP({ id: '', title: '', description: '', active: true, days: [], categoryId: '', percentOff: 10 })}>Nova promoção</button></div>
      <p className="muted">Quando há várias aplicáveis, vale a de maior desconto; não acumulam.</p>
      <ul className="admin-list">
        {data!.promotions.map((x) => <li key={x.id}><span><strong>{x.title}</strong> <small>{x.active ? `${x.percentOff}%` : 'Inativa'}</small></span><button className="link" onClick={() => setP(x)}>Editar</button></li>)}
      </ul>
    </div>
  );
}

export function SettingsAdmin() {
  const { data, backend } = useApp();
  const action = useAction();
  const [s, setS] = useState<StoreSettings>(() => structuredClone(data!.settings));
  const [photos, setPhotos] = useState(s.photos.join('\n'));
  const [closed, setClosed] = useState(s.closedDates.join('\n'));
  const [saved, setSaved] = useState(false);
  const set = (patch: Partial<StoreSettings>) => { setSaved(false); setS((x) => ({ ...x, ...patch })); };
  const lines = (v: string) => v.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);

  const setWindow = (day: number, index: number, patch: Partial<TimeWindow>) => {
    const windows = [0, 1].map((i): TimeWindow => ({ ...(s.hours[String(day)]?.[i] ?? { open: '', close: '' }), ...(i === index ? patch : {}) }));
    set({ hours: { ...s.hours, [day]: windows.filter((w) => w.open || w.close) } });
  };

  return (
    <form className="admin-page stack" noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (Object.values(s.hours).flat().some((w) => !(toMinutes(w.open) < toMinutes(w.close)))) return action.setError('Cada turno precisa de abertura e fecho, com o fecho depois da abertura (no mesmo dia).');
      if (lines(closed).some((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d))) return action.setError('Escreva as datas de encerramento no formato AAAA-MM-DD.');
      if (s.slotMinutes < 5 || s.slotCapacity < 1 || s.prepMinutes < 0 || s.daysAhead < 0 || s.daysAhead > 30) return action.setError('Reveja os valores de recolha: intervalo mínimo de 5 minutos, pelo menos 1 encomenda por intervalo, até 30 dias.');
      setSaved(await action.run(() => backend.saveSettings({ ...s, photos: lines(photos), closedDates: lines(closed) })));
    }}>
      <h1>Loja</h1>
      <Choice type="checkbox" name="accepting" title="Aceitar encomendas online" detail="Desligue para fazer uma pausa" checked={s.acceptingOrders} onChange={(acceptingOrders) => set({ acceptingOrders })} />
      <fieldset>
        <legend>Dados públicos</legend>
        <Text label="Nome" value={s.name} onChange={(name) => set({ name })} />
        <Text label="Morada" value={s.address} onChange={(address) => set({ address })} />
        <Text label="Telefone" type="tel" value={s.phone} onChange={(phone) => set({ phone })} />
        <Text label="Instagram (nome de utilizador)" value={s.instagram} onChange={(instagram) => set({ instagram })} />
        <Text label="Ligação do mapa (https, opcional)" value={s.mapsUrl} onChange={(mapsUrl) => set({ mapsUrl })} />
        <label className="field">Fotografias do espaço (um endereço https por linha)<textarea value={photos} onChange={(e) => { setSaved(false); setPhotos(e.target.value); }} /></label>
      </fieldset>
      <fieldset>
        <legend>Horário (deixe vazio para encerrado)</legend>
        {[1, 2, 3, 4, 5, 6, 0].map((day) => (
          <div className="hours-row" key={day}>
            <strong>{WEEKDAYS[day]}</strong>
            {[0, 1].map((i) => (
              <span key={i}>
                <input type="time" aria-label={`${WEEKDAYS[day]}, abertura do turno ${i + 1}`} value={s.hours[String(day)]?.[i]?.open ?? ''} onChange={(e) => setWindow(day, i, { open: e.target.value })} />
                às
                <input type="time" aria-label={`${WEEKDAYS[day]}, fecho do turno ${i + 1}`} value={s.hours[String(day)]?.[i]?.close ?? ''} onChange={(e) => setWindow(day, i, { close: e.target.value })} />
              </span>
            ))}
          </div>
        ))}
        <label className="field">Datas encerradas, AAAA-MM-DD, uma por linha<textarea value={closed} onChange={(e) => { setSaved(false); setClosed(e.target.value); }} /></label>
      </fieldset>
      <fieldset>
        <legend>Recolha</legend>
        <Num label="Intervalo entre horas (minutos)" min={5} max={60} value={s.slotMinutes} onChange={(slotMinutes) => set({ slotMinutes })} />
        <Num label="Tempo mínimo de preparação (minutos)" min={0} max={240} value={s.prepMinutes} onChange={(prepMinutes) => set({ prepMinutes })} />
        <Num label="Máximo de encomendas por intervalo" min={1} max={200} value={s.slotCapacity} onChange={(slotCapacity) => set({ slotCapacity })} />
        <Num label="Dias de antecedência" min={0} max={30} value={s.daysAhead} onChange={(daysAhead) => set({ daysAhead })} />
      </fieldset>
      <fieldset>
        <legend>Pagamento e preços</legend>
        <Choice type="checkbox" name="counter" title="Aceitar pagamento no balcão" checked={s.allowCounterPayment} onChange={(allowCounterPayment) => set({ allowCounterPayment })} />
        <Choice type="checkbox" name="online" title="Aceitar pagamento online" checked={s.allowOnlinePayment} onChange={(allowOnlinePayment) => set({ allowOnlinePayment })} />
        <Num label="Multibanco só com esta antecedência (horas)" min={0} max={720} value={s.multibancoMinHours} onChange={(multibancoMinHours) => set({ multibancoMinHours })} />
        <label className="field">Preço da metade e metade
          <select value={s.halfRule} onChange={(e) => set({ halfRule: e.target.value as StoreSettings['halfRule'] })}>
            <option value="max">Sabor mais caro</option>
            <option value="average">Média dos dois sabores</option>
          </select>
        </label>
      </fieldset>
      <Choice type="checkbox" name="sample" title="Mostrar aviso de dados de exemplo" detail="Desligue quando o menu, os preços e os horários forem os reais" checked={s.sampleData} onChange={(sampleData) => set({ sampleData })} />
      <ErrorText>{action.error}</ErrorText>
      {saved && <p className="notice" role="status">Alterações guardadas.</p>}
      <button className="button" disabled={action.busy}>Guardar alterações</button>
    </form>
  );
}

export function ReviewsAdmin() {
  const { backend } = useApp();
  const action = useAction();
  const [reviews, setReviews] = useState<Review[]>([]);
  useEffect(() => backend.watchReviews(true, setReviews, () => action.setError('Não foi possível carregar as opiniões.')), [backend]);
  return (
    <div className="admin-page">
      <h1>Opiniões</h1>
      <ErrorText>{action.error}</ErrorText>
      {!reviews.length && <p>Ainda não há opiniões.</p>}
      <ul className="admin-list">
        {reviews.map((r) => (
          <li key={r.id}>
            <span><strong>{r.name}, {r.rating} em 5</strong><small>{r.text}</small></span>
            <button className="link" onClick={() => action.run(() => backend.approveReview(r.id, !r.approved))}>{r.approved ? 'Esconder' : 'Publicar'}</button>
            <button className="link danger" onClick={() => confirm('Eliminar esta opinião?') && action.run(() => backend.deleteReview(r.id))}>Eliminar</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
