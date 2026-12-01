# Pizzaria Bel Bel — encomendas para recolha

PWA para encomendar antes de chegar e levantar no balcão, com área de gestão para a pizzaria.

- **Cliente:** menu, pizzas personalizadas (tamanho, massa, ingredientes, extras, metade/metade), promoções por dia, carrinho, recolha imediata ou agendada, pagamento online ou no balcão, acompanhamento e repetição de pedidos.
- **Pizzaria** (`/gestao`): encomendas em tempo real com alerta sonoro e talão, produtos, preços e fotografias, promoções, horários e capacidade, opiniões.
- **Tecnologia:** React, TypeScript, Vite, Firebase (Auth e Firestore), funções do Vercel e Stripe Checkout.

> Sem configuração, a aplicação arranca em **modo de demonstração**: os dados ficam no navegador e as encomendas **não chegam** à pizzaria.
> O menu, os preços, os alergénios, a promoção e os horários incluídos são **exemplos fictícios**.

## Correr no computador

```bash
npm install
npm run dev            # http://localhost:5173 (modo de demonstração)
npm test               # testes das regras de negócio e do servidor
npm run test:emulator  # regras de segurança (precisa de Java)
npm run build
```

`npm run dev` não executa a pasta `api/`. Para testar com Firebase localmente use `npx vercel dev`.

## Colocar em funcionamento

### 1. Firebase
1. Em [console.firebase.google.com](https://console.firebase.google.com) crie um projeto.
2. **Authentication > Método de início de sessão:** ative *Anónimo*, *Email/palavra-passe* e *Google*.
3. **Firestore Database:** crie a base de dados em modo de produção, numa região europeia.
4. **Regras:** copie o conteúdo de `firestore.rules` para o separador *Regras* e publique (ou `npx firebase-tools deploy --only firestore --project O_SEU_PROJETO`).
5. **Definições do projeto > As suas apps > Web:** registe a app e guarde `apiKey`, `projectId`, `appId` e `authDomain`.
6. **Definições do projeto > Contas de serviço:** gere uma chave privada (ficheiro JSON). É secreta: não a envie por mensagem nem a coloque no Git.

### 2. Vercel
1. Em [vercel.com/new](https://vercel.com/new) importe este repositório. O Vite é detetado automaticamente.
2. Em **Settings > Environment Variables** preencha as variáveis de `.env.example`.
3. Faça o deploy (ou *Redeploy* depois de alterar variáveis).
4. No Firebase, em **Authentication > Definições > Domínios autorizados**, junte o domínio do Vercel.

O plano gratuito (Hobby) do Vercel destina-se a uso não comercial. Para a pizzaria em funcionamento é necessário um plano Pro.

### 3. Primeiro acesso da equipa
1. Abra `/gestao` e crie a conta da pizzaria.
2. A página mostra um identificador (UID). No Firestore, crie a coleção `staff` e um documento com esse identificador (pode ficar sem campos).
3. Carregue em *Verificar novamente* e depois em *Carregar menu de exemplo*.
4. Substitua os dados de exemplo e desligue o aviso em **Loja**.

### 4. Stripe (modo de teste)
1. Crie conta em [stripe.com](https://stripe.com) e mantenha o modo de teste.
2. Em **Payment methods** ative cartões, MB WAY, Multibanco, Apple Pay e Google Pay (a disponibilidade depende da conta).
3. Em **Developers > Webhooks** crie o destino `https://O_SEU_DOMINIO/api/stripe-webhook` com os eventos:
   `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`.
4. No Vercel defina `STRIPE_SECRET_KEY` (`sk_test_…`), `STRIPE_WEBHOOK_SECRET` (`whsec_…`) e `APP_URL`; faça *Redeploy*.

## Fotografias do menu

- Em **Gestão > Menu > Editar**, use *Carregar fotografia* (no telemóvel pode usar a câmara ou a galeria) e depois *Guardar produto*.
- A fotografia é recortada ao centro em 4:3 e reduzida no próprio dispositivo (até cerca de 180 KB).
- É guardada na coleção `images` do Firestore, por isso **não é preciso o Firebase Storage** (que exige o plano Blaze). Cada fotografia conta para o espaço e para as leituras do Firestore.
- Os 12 artigos de exemplo trazem ilustrações geradas por `scripts/gerar_imagens.py`, assinaladas como *imagem ilustrativa*. Substitua-as por fotografias reais antes de abrir ao público.
- Depois de atualizar o código, **publique novamente** `firestore.rules` no Firebase.

## Como funciona

| Pasta | Conteúdo |
|---|---|
| `shared/` | Preços, horários, estados e validações, usados pela aplicação e pelo servidor |
| `api/` | Funções do Vercel: criar encomenda, mudar estado, aviso da Stripe |
| `src/` | Aplicação (cliente em `pages/`, pizzaria em `admin/`) |
| `firestore.rules` | Permissões da base de dados |

- Os preços são recalculados no servidor; o valor enviado pelo telemóvel só serve para detetar alterações.
- As encomendas são escritas apenas pelo servidor, numa transação que controla a capacidade de cada hora.
- Uma encomenda paga online só chega à cozinha depois da confirmação da Stripe.

## Regras assumidas (confirmar com a pizzaria)

- Metade/metade paga o sabor mais caro (configurável para a média); um extra numa metade custa metade.
- Promoções não acumulam e contam pelo dia da recolha.
- Capacidade medida em encomendas por intervalo, não em número de pizzas.
- Máximo de 3 encomendas em curso por pessoa e 30 artigos por encomenda.
- Multibanco só é oferecido para recolhas com pelo menos 24 horas de antecedência.

## Antes de abrir ao público

- [ ] Menu, preços, fotografias, **alergénios**, morada, telefone e horários reais
- [ ] Rever o texto de privacidade (RGPD) e acrescentar identificação legal, condições de venda e Livro de Reclamações eletrónico
- [ ] Definir a faturação: a aplicação **não emite faturas** nem se liga ao sistema atual
- [ ] Ativar o [Firebase App Check](https://firebase.google.com/docs/app-check) e limitar pedidos para travar encomendas falsas (o pagamento no balcão não as impede)
- [ ] Reembolsos: são feitos manualmente no painel da Stripe (a gestão assinala quando é preciso)
- [ ] Testar um ciclo completo com pagamento de teste, no iPhone e em Android
- [ ] Só depois, trocar as chaves da Stripe para produção

## Limitações desta versão

- O aviso «encomenda pronta» só funciona com a aplicação aberta (sem notificações push).
- Sem integração com POS, impressora de cozinha automática ou entregas ao domicílio.
- As fotografias do separador *Espaço* ainda são indicadas por endereço `https`.
- `npm audit` assinala `@grpc/grpc-js` através do SDK Firebase; esse código não é incluído na versão de navegador.
