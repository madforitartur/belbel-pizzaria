import { ErrorText, useAction } from '../ui/bits';
import { prepareImage } from '../ui/image';
import { ProductImage } from '../ui/ProductImage';

export function ImageField({ src, pending, illustrative, onSelect, onBusy, onRemove, onUseExample }: {
  src: string;
  pending: boolean;
  illustrative: boolean;
  onSelect(dataUrl: string): void;
  onBusy(busy: boolean): void;
  onRemove(): void;
  onUseExample?: () => void;
}) {
  const action = useAction();

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ''; // permite voltar a escolher o mesmo ficheiro
    if (!file) return;
    onBusy(true);
    await action.run(async () => onSelect(await prepareImage(file)));
    onBusy(false);
  }

  return (
    <fieldset className="image-field">
      <legend>Fotografia</legend>
      {src ? <ProductImage src={src} alt="Pré-visualização da fotografia" /> : <div className="no-image">Sem imagem</div>}
      <p className="muted" role="status">
        {action.busy ? 'A preparar a fotografia…'
          : pending ? 'Pré-visualização. Carregue em «Guardar produto» para publicar.'
          : illustrative ? 'Está a ser usada a ilustração de exemplo.'
          : 'A fotografia é recortada ao centro, em formato horizontal.'}
      </p>
      <div className="row">
        <label className="button button-quiet file-button">
          {src ? 'Trocar fotografia' : 'Carregar fotografia'}
          <input type="file" accept="image/*" disabled={action.busy} onChange={(e) => choose(e.target)} />
        </label>
        {src && <button type="button" className="link danger" onClick={onRemove}>Remover imagem</button>}
        {onUseExample && <button type="button" className="link" onClick={onUseExample}>Usar ilustração de exemplo</button>}
      </div>
      <ErrorText>{action.error}</ErrorText>
    </fieldset>
  );
}
