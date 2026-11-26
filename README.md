# Casa em Dia

Controle compartilhado das finanças da casa, em português brasileiro. Interface React + TypeScript + Vite + Tailwind; gráficos Recharts; banco, autenticação e sincronização Supabase. Hospedado na Vercel.

## De onde veio a ideia

O projeto surgiu ao ver meu pai anotando as contas da casa em uma planilha no computador. A proposta é facilitar o registro pelo celular e tornar os gastos mais fáceis de visualizar, permitindo que outras pessoas da casa também participem. Desenvolvido com apoio de IA.

**[Acessar o Casa em dia](https://casa-em-dia-nine-gamma.vercel.app/)** — escolha **Explorar demonstração** para conhecer com dados fictícios.

![Visão geral com dados fictícios](docs/images/03-visao-geral.png)

## Funcionalidades

- Registro de despesas, receitas e reservas por categoria.
- Gráficos mensais e histórico de seis meses.
- Metas de economia e saldo disponível.
- Casas compartilhadas por convite, com contas individuais.
- Políticas RLS para isolar os dados de cada casa.
- Interface responsiva com tema grafite e destaque âmbar.

<details>
<summary>Mais imagens do projeto</summary>

![Registro de gasto](docs/images/05-registrar-gasto.png)
![Economia e metas](docs/images/08-economia.png)
<img src="docs/images/12-celular-visao-geral.png" alt="Versão no celular" width="320" />

</details>

## Executar no computador

Requisito: Node.js 24 LTS (ou versão compatível a partir de 22.12).

```powershell
npm ci
npm run dev
```

Abra o endereço exibido no terminal e escolha **Explorar demonstração**. Os valores são fictícios; as alterações desta demonstração ficam em `localStorage`, exclusivamente neste navegador. Ela não sincroniza entre pessoas e não envia os dados ao Supabase. A cada recarga, é preciso entrar novamente na demonstração; os lançamentos salvos permanecem. Limpar os dados do site apaga a demonstração.

## Conectar seu Supabase

1. Crie um projeto novo em https://supabase.com/dashboard. Guarde a senha do banco com você; o aplicativo não precisa dela.
2. Abra o **SQL Editor** e execute **supabase/schema.sql** uma vez. Esse script cria tabelas, permissões, funções de convite e habilita os eventos de sincronização. Para uma base já existente, revise nomes e faça uma migração; não reaplique esse script cegamente.
3. Copie `.env.example` para `.env.local` e preencha:

```dotenv
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

A URL e a chave **publishable** são públicas por definição; o acesso aos dados é controlado por login e políticas RLS. Nunca coloque a senha do banco, uma secret key ou `service_role` em variáveis `VITE_*`, em arquivos versionados ou no chat.

4. Em **Authentication → Sign In / Providers**, habilite e-mail e senha. Mantenha confirmação de e-mail. Para cadastrar os moradores com envio de e-mail em produção, configure um provedor SMTP próprio conforme o guia oficial: https://supabase.com/docs/guides/auth/auth-smtp . O remetente padrão tem restrições e não deve ser considerado um serviço de e-mail de produção.
5. Em **Authentication → URL Configuration**, configure o **Site URL** com a URL final e autorize os redirects de confirmação. Durante desenvolvimento inclua `http://localhost:5173` e `http://127.0.0.1:5173`; se usar outra porta, inclua-a também.
6. Reinicie `npm run dev` ao mudar as variáveis. O formulário de conta real aparecerá automaticamente.
7. Crie e confirme sua conta, crie a casa e informe seu nome. Em **Nossa casa**, gere um convite; envie o código por um canal privado. O outro morador cria e confirma sua conta, escolhe **Tenho um convite** e cola o código. Cada código expira em 48 horas, é de uso único e é invalidado ao gerar outro.

## Publicar gratuitamente na Vercel

1. Crie um repositório no GitHub com o conteúdo desta pasta, sem `node_modules`, `dist` ou `.env.local`.
2. Na Vercel, importe esse repositório. Framework: **Vite**; build: `npm run build`; saída: `dist`. Use Node.js 24. Se este aplicativo estiver dentro de outro repositório, ajuste **Root Directory** para a pasta do aplicativo.
3. Cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` em **Settings → Environment Variables**, no ambiente Production e nos Previews que você quiser testar.
4. Publique e adicione o endereço `https://seu-projeto.vercel.app` às URLs autorizadas do Supabase. Alterações nas variáveis `VITE_*` exigem novo build/deploy.
5. Abra a URL pelo celular de cada participante. Somente usuários autenticados e membros da casa conseguem consultar os dados reais. A página de entrada é pública.

Não é preciso comprar domínio ou manter um servidor próprio. O plano gratuito tem limites: o Supabase pode pausar projetos com pouca atividade após sete dias; a Vercel Hobby se destina a uso pessoal/não comercial. Consulte as condições atuais em https://supabase.com/pricing e https://vercel.com/docs/plans/hobby . Custos e limites podem mudar.

## Uso e regras

- Uma casa por conta nesta versão. A casa e o nome do morador são definidos na criação/entrada.
- Todos os moradores veem as rendas, os gastos e o dinheiro guardado da casa.
- Cada pessoa pode editar e excluir apenas seus lançamentos. O responsável configura a meta e gera convites.
- Saldo disponível = renda − gastos − reservas. A meta é apenas um objetivo; não movimenta saldo.
- Uma reserva é dinheiro efetivamente separado. Faça o registro após guardar o dinheiro; o app não movimenta contas bancárias. Retiradas de reservas e saldo acumulado entre meses não são modelados nesta primeira versão. Você pode corrigir um registro equivocado por edição/exclusão.
- Valores em centavos inteiros; entrada no padrão brasileiro (`1.234,56`). Limite por lançamento: R$ 9.999.999,99. Datas entre 2000 e 2100, sem conversão indevida por fuso horário.
- Realtime atualiza os dados recebidos; também há reconciliação a cada 30 segundos, ao voltar à aba e ao recuperar conexão. Eventos de exclusão podem depender dessa reconciliação. O indicador mostra a conexão com o canal, não uma garantia de entrega de toda alteração.
- Internet é necessária para ler/salvar dados reais. Em caso de erro de gravação, o formulário permanece aberto; não há fila offline.
- Não inclui integração bancária, anexos, recorrência, edição do nome da casa, remoção de moradores, múltiplas casas por pessoa ou recuperação de senha na interface. A recuperação de senha é uma melhoria pendente; ainda não há tela para solicitar o link ou definir uma nova senha.

## Verificações

```powershell
npm test
npm run build
npm run test:e2e
```

Os testes financeiros cobrem valores brasileiros, centavos, limites, meses vazios, virada de ano, déficit e reservas. O teste de banco executa o schema e `supabase/tests/access.sql` em PostgreSQL embarcado (PGlite), com papéis e identidade de teste: isolamento entre casas, escrita negada para não membro, proteção de autor/casa, edição exclusiva do autor, metas e convites usados/expirados.

O Playwright testa o build servido em `127.0.0.1:5173`, com Edge instalado. Se o Edge não estiver disponível, instale o Chromium com `npx playwright install chromium` e remova `channel: 'msedge'` dos projetos em `playwright.config.ts`. Execute o build antes dos testes de navegador. Há projetos desktop e celular; são verificadas inclusão, edição, exclusão, persistência, renda/reserva/meta, erro de formulário, navegação e ausência de transbordamento horizontal.

**Validação de cada instalação:** entrega de confirmação de e-mail, criação de duas contas, resgate de convite em outro celular, sincronização de inserções/edições/exclusões, reconexão e isolamento com o JWT real. Os testes locais não substituem a validação do serviço Supabase hospedado. A aplicação publicada está disponível no link acima. A entrega de e-mails e os fluxos entre usuários reais devem ser validados no ambiente de cada instalação.

As gravações confirmadas pelo servidor são aplicadas à tela antes de atualizar os outros dados. Uma falha nessa atualização exibe aviso sem pedir novo salvamento, evitando duplicação nesse cenário. Se a própria requisição de escrita perder a resposta na rede, confira os lançamentos após reconectar antes de repetir a operação.

## Arquivos principais

- `src/App.tsx`: navegação e composição das telas.
- `src/components/`: painel, formulários, autenticação, moradores e modal.
- `src/lib/finance.ts`: validação e cálculos financeiros.
- `src/lib/useHousehold.ts`: sessão, consultas, CRUD e sincronização.
- `supabase/schema.sql`: instalação do banco e políticas.
- `supabase/tests/access.sql`: testes transacionais das permissões.
- `vercel.json`: configuração da hospedagem.

## Demonstração alternativa de cores

Abra /?tema=grafite para visualizar a paleta grafite com destaque âmbar. A URL / usa grafite com âmbar como padrão escolhido. Para comparar com a paleta clara original, use /?tema=claro. A demonstração modifica apenas cores; os dados e os componentes são os mesmos.


Outras prévias sobre a mesma base grafite: /?tema=azul-aco (azul aço #7CA5D9), /?tema=coral-suave (coral #E58B82) e /?tema=rosa-queimado (rosa #D798B1). Todas preservam a estrutura e os dados; o parâmetro escolhe somente a paleta.
