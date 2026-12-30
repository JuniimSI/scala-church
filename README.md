# Escala — PWA de escalas para qualquer equipe

App instalável (PWA) para montar escalas de qualquer tipo — louvor, fotografia,
escolinha, recepção, limpeza, plantão — e compartilhar com a equipe por um código,
sem obrigar ninguém a criar conta.

## Como as coisas se organizam?

```
Unidade  (Igreja Universal — Sede, código ABCD-1234)
 ├─ Grupos    FJU, suporte, EVG…
 ├─ Pessoas   quem pode ser escalado  ← pode estar em vários grupos
 ├─ Tipos     fotografia, louvor, escolinha…  ← pode ficar restrito a um grupo
 ├─ Lugares   templo, sala 2, entrada
 └─ Escalas   "Fotografia · agosto"  ← pertence a um tipo
     └─ Horários   dia + hora + pessoas + lugar
```

A escala é o recipiente: você cria uma por tipo e por período (o mês de
fotografia, por exemplo) e dentro dela lança os horários, cada um com seu dia,
sua hora, seu lugar e as pessoas que servem. A agenda e o calendário mostram
todos os horários de todas as escalas juntos, que é como a equipe enxerga.

## O que já vem pronto

**Entrada pelo código.** A primeira tela é o campo do código da unidade
(`ABCD-1234`). Quem digita o código entra em modo leitura e continua "logado"
no aparelho até sair.

**Organizador (Master).** Cria conta, cria quantas unidades quiser, cadastra
as pessoas da unidade, define os tipos de escala e monta as escalas. Pode
convidar **mantenedores** — outras contas que editam tudo na unidade junto com
ele (Ajustes › Mantenedores); só códigos e exclusão da unidade ficam com o dono.

**O modelo.** Uma unidade tem tipos, pessoas e lugares. Uma **escala** é o
container — "Fotografia · agosto", com tipo, período e capa. Dentro dela ficam
os **horários**: cada um com dia, início, término, lugar, quem serve (quantas
pessoas quiser), situação e observações. A repetição é opcional (toggle no
editor): semanal, quinzenal ou mensal, cria vários horários de uma vez e para
no fim do período.

**Lugares são entidades.** Cadastre "Templo — palco", "Sala 2 — infantil" uma vez
e escolha na hora de montar o horário. Dá para criar um lugar novo sem sair do
editor, e cada tipo pode ter um lugar padrão.

**Grupos.** Equipes dentro da unidade (FJU, suporte, EVG…), gerenciáveis em
Ajustes › Grupos. Cada pessoa pode estar em vários grupos e cada tipo de escala
pode ficar restrito a um grupo: no editor de horário só aparecem as pessoas
daquele grupo. Tipo sem grupo mostra todo mundo; quem já estava no horário
continua visível para poder ser removido.

**Sem choque de horário.** Ao montar uma escala, quem já está ocupado naquele
dia e faixa de horário aparece em vermelho no seletor, um aviso lista o conflito
e o botão de salvar fica bloqueado. A checagem cruza todas as escalas da unidade
e, se você quiser, também as outras unidades do mesmo organizador. Em séries
recorrentes, as datas com conflito são puladas e informadas. Há um interruptor
em Ajustes para liberar sobreposição quando ela for legítima.

**Três visões.** Agenda em lista agrupada por dia; calendário mensal com marcadores
por tipo; e a *trilha do dia* — régua de horários onde as escalas simultâneas
aparecem lado a lado, deixando a ocupação óbvia num relance.

**Ícones próprios nos tipos.** Cada tipo pode usar um dos ícones prontos, um
emoji, ou uma imagem que você envia (reduzida para 96 px, fundo transparente
funciona). O símbolo escolhido aparece na grade de tipos e nos cartões da agenda.

**Tudo no servidor.** O organizador salva no Firestore e a equipe lê o que está
lá **agora**, de qualquer celular, digitando só o código — sem criar conta. Quem
está com o app aberto vê a mudança na hora. O Firebase é obrigatório: o passo a
passo e as regras de segurança estão em **FIREBASE.md**.

**Convite curto.** O organizador compartilha o código (`ABCD-1234`) ou um link
que já o preenche. Nada de anexo nem de reenviar quando a escala muda.

**Conta e senha.** Recuperação por e-mail quando há servidor (link do próprio
Firebase), redefinição no aparelho quando não há, e troca de senha em
Ajustes › Conta.

**Extras.** Exportação `.ics` (Google Agenda, Apple, Outlook), backup `.json`,
impressão limpa da agenda, busca (tecla `/`), tema claro/escuro/automático,
carga de trabalho por pessoa nos próximos 30 dias.

## Do zero ao ar

Umas duas horas contando o cadastro das pessoas, que é a parte demorada. O resto
é rápido. Se você só quer testar sem servidor, pule para o bloco 3 — o app
funciona sozinho, guardando tudo no aparelho.

### Bloco 1 · Firebase (~15 min)

1. Em `console.firebase.google.com`, crie o projeto. Analytics é opcional.
   **Fique no plano Spark, o gratuito. Não faça upgrade para o Blaze** — veja
   "Custos e risco" mais abaixo.
2. **Build › Authentication › Get started.** Na aba Sign-in method ative **dois**
   provedores: **E-mail/senha** e **Anônimo**. Sem o anônimo, a entrada por
   código não funciona.
3. **Build › Firestore Database › Criar banco.** Região `southamerica-east1`
   (São Paulo) — não dá para trocar depois. Comece em modo de produção.
4. Aba **Regras**: apague tudo, cole o bloco do `FIREBASE.md`, clique em
   Publicar. Não pule: o modo de teste expira em 30 dias e derruba o app sozinho.
5. Engrenagem › **Configurações do projeto › Seus apps › Web** (`</>`). Registre
   com qualquer apelido, sem marcar Hosting. Copie o bloco `firebaseConfig`.

### Bloco 2 · Preparar o arquivo (~5 min)

6. Descompacte o pacote e escolha **uma** das duas formas de configurar:

   - **`config.js`**: copie `config.example.js` para `config.js` e preencha. Já
     está no `.gitignore`.
   - **Direto no `index.html`**: abra num editor, ache o bloco
     `window.ESCALA_FIREBASE` lá no começo, substitua pelos seus valores e tire
     as `//`.

7. Opcional: apague `src/` e `app.js` da pasta antes de publicar. São o fonte
   separado; o `index.html` já é autossuficiente.

### Bloco 3 · Publicar (~10 min)

Precisa ser **HTTPS**. Sem isso não instala como app nem o login funciona.

- **Netlify Drop** — `app.netlify.com/drop`, arraste a pasta. Sai um endereço na
  hora, sem conta e sem git. O mais rápido para a primeira vez.
- **GitHub Pages** — suba os arquivos, Settings › Pages › Source: **Deploy from
  a branch**, escolha a branch e a pasta `/ (root)`. Sai em
  `usuario.github.io/nome-do-repo/`. Testado nesse formato de subpasta.
- **Firebase Hosting** — precisa de terminal:

  ```bash
  npm install -g firebase-tools
  firebase login
  firebase init hosting   # público: "."  ·  SPA: não  ·  sobrescrever index.html: NÃO
  firebase deploy
  ```

  Responder "sim" em sobrescrever apaga o app.

8. Volte ao Firebase: **Authentication › Settings › Authorized domains › Add
   domain**. Cole o endereço publicado, sem `https://`. Sem isso o login falha
   com `auth/unauthorized-domain`.

### Bloco 4 · Primeira configuração no app

9. Abra o endereço no celular e **crie sua conta de organizador**. Senha de 6
   caracteres ou mais. Se a tela avisar que não há servidor, o passo 6 não pegou.
10. **Instale**: Android e desktop mostram o botão em Ajustes; no iPhone é
    Compartilhar › Adicionar à Tela de Início.
11. Em **Ajustes › Cadastros**, monte a base:
    - **Tipos** — fotografia, louvor, escolinha. Cada um com cor e símbolo.
    - **Lugares** — templo, sala 2, entrada.
    - **Pessoas** — a equipe.
12. Na aba **Escalas**, crie a primeira: escolha o tipo, dê um nome como
    "Fotografia · agosto", defina o período. Abra e vá lançando os **horários** —
    dia, hora, lugar e quem serve.

### Bloco 5 · Soltar para a equipe

13. **Guarde a senha.** Existe "Esqueci minha senha" na tela de entrada: com
    servidor, o Firebase manda um link por e-mail; sem servidor, a redefinição é
    feita no próprio aparelho. Em Ajustes › Conta você também troca a senha a
    qualquer momento.
14. **Teste em outro celular antes de anunciar.** Abra o endereço, digite o
    código. Apareceu a escala? Está valendo. `permission-denied` significa que as
    regras do passo 4 não foram publicadas.
15. Faça um backup em **Ajustes › Exportar backup**.
16. Mande o código no grupo. "Enviar convite da unidade" já monta a mensagem.

Guarde para depois: quando alguém sair da equipe, **Ajustes › Unidade › Trocar o
código de convite** derruba todos os convites antigos de uma vez.

## Custos e risco

**No plano Spark você não pode ser cobrado.** Ele não aceita forma de pagamento —
não existe cartão para debitar. Ao estourar a cota diária o serviço simplesmente
para até a virada do dia (por volta das 4h da manhã no horário de Brasília) e
volta sozinho. É chato, não é caro.

Cotas gratuitas do Firestore em 2026: **50.000 leituras, 20.000 escritas e 20.000
exclusões por dia**, 1 GiB armazenado e 10 GiB de tráfego por mês. Autenticação
por e-mail é gratuita até 50.000 usuários ativos por mês. Uma igreja usa uma
fração disso: cada pessoa que abre o app consome algumas dezenas de leituras.

**O que evitar:** não faça upgrade para o plano Blaze. Ele é pago por uso e
**não tem teto de gasto** — alerta de orçamento só avisa, não interrompe. É de
lá que vêm as histórias de conta alta. Este app não precisa do Blaze: Firestore,
Authentication e Hosting cabem no Spark. Se algum recurso pedir upgrade, é sinal
de que você ativou algo que o app não usa — Cloud Storage, por exemplo, que
passou a exigir Blaze em fevereiro de 2026. As imagens daqui vão embutidas no
próprio banco, então não precisamos dele.

**Pode alguém torrar minha cota?** Em tese sim: a chave do Firebase é pública
por natureza (vai no JavaScript de qualquer site que usa Firebase). Alguém que a
encontre não vê nada seu — as regras garantem —, mas poderia gastar leituras.
O prejuízo máximo é o app parar até o dia seguinte. Duas defesas fecham isso:

- **Restrinja a chave ao seu domínio.** Google Cloud Console › APIs e serviços ›
  Credenciais › "Browser key (auto created by Firebase)" › Restrições de
  aplicativo › **Sites** › adicione só o seu endereço.
- **Ative o App Check** (Build › App Check, provedor reCAPTCHA). Comece em
  monitoramento e depois exija.

Detalhes e o modelo de ameaça completo estão no `FIREBASE.md`.

## Testar localmente

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

Não há build: são arquivos estáticos. Depois de aberto, o app oferece "Instalar"
(Android/desktop) ou, no iPhone, Compartilhar › Adicionar à Tela de Início. O
service worker guarda tudo em cache, então ele abre e funciona offline.

## Incorporar via iframe

```html
<iframe src="https://SEU-ENDERECO/?embed=1#/app/agenda"
        style="width:100%;height:760px;border:0;border-radius:20px"
        title="Escala" loading="lazy"></iframe>
```

Em `?embed=1` o app não oferece instalação e envia a própria altura para a
página hospedeira via `postMessage` (`{type:"escala:height", height}`), caso
você queira redimensionar o quadro automaticamente. A navegação usa hash,
então nada vaza para a URL do site que hospeda.

Deep links úteis: `#/app/agenda`, `#/app/calendar`, `#/app/people`,
`#/join?c=ABCD-1234`.

## Notificações

Cada pessoa liga em **Ajustes › Receber avisos neste aparelho**; quem organiza manda em
**Ajustes › Enviar aviso**, para todos ou só para quem serve em uma escala. No iPhone é
preciso instalar o app na Tela de Início antes.

**Lembrete automático.** Quem ligou os avisos e disse quem é recebe um lembrete às 7h do dia em
que serve. Se o horário começa antes das 9h, o lembrete sai às 19h da véspera. Horário criado ou
remarcado em cima da hora é avisado na hora cheia seguinte. A regra fica em `worker/lembrete.js`.

O envio passa por um Worker da Cloudflare (`worker/`), no plano gratuito, que também atende
o app publicado no GitHub Pages. O Firebase continua no Spark. A chave de assinatura é
criada pelo próprio Worker no primeiro uso e fica no banco dele. Se esse banco for apagado,
todos precisam ligar os avisos de novo. Teste da cifra: `node worker/webpush.test.mjs`.

## Onde os dados ficam

**No Firestore**, e é de lá que vem a verdade. O organizador escreve; convidados
leem por código, em tempo real, de qualquer aparelho.

Cada aparelho guarda um **cache local** do que já viu. Ele existe por dois
motivos: o app abre instantaneamente sem esperar a rede, e continua mostrando a
escala quando você está sem sinal. O Firestore mantém o próprio cache
persistente e envia as mudanças feitas offline assim que a conexão volta.

Se o app for aberto sem configuração de servidor, ele **avisa** em vez de fingir
que funciona: não deixa criar conta nem entrar, e explica que quem instalou
precisa preencher a configuração. A única coisa que roda sem servidor é o botão
de demonstração, com dados de exemplo que não são salvos em lugar nenhum.

Em **Ajustes › Exportar backup** você gera um `.json` com tudo, como cópia de
segurança. Se você criou uma unidade antes de conectar o servidor, use
**Ajustes › Unidade › Enviar esta unidade ao servidor**.

## Estrutura do código

`index.html` é autossuficiente: CSS e JavaScript embutidos, sem build. As únicas
dependências externas são as fontes do Google e — só se você ligar a
sincronização — o SDK do Firebase 12.17.1, carregado sob demanda do CDN. O
service worker guarda os dois em cache, então o app funciona offline. O fonte
separado por módulos fica em `src/` e é concatenado em `app.js`:

| arquivo | conteúdo |
|---|---|
| `src/0-version.js` | `APP_VERSION` — atualizada pelo hook `post-commit`, não edite na mão |
| `src/1-core.js` | utilidades, datas, ícones, armazenamento, sheets, roteador |
| `src/2-domain.js` | conflitos, recorrência, `.ics`, empacotamento do convite |
| `src/2b-cloud.js` | Firebase: auth, Firestore, escuta em tempo real, configuração |
| `config.example.js` | modelo do `config.js` (que fica fora do repositório) |
| `hooks/pre-commit` | roda `build.py` antes de todo commit (ative com `git config core.hooksPath hooks`) |
| `hooks/post-commit` | incrementa a versão (semver) conforme a mensagem do commit e corrige o commit com `--amend` |
| `src/3-entry.js` | capa, código, login, cadastro, "quem é você" |
| `src/4-app.js` | casca, lista de escalas, detalhe, agenda, calendário |
| `src/5-manage.js` | pessoas, tipos, grupos, lugares, editores de escala e horário |
| `src/6-settings.js` | ajustes, convite, backup, tema, PWA, boot |

Para reconstruir depois de editar `src/` (a ordem alfabética dos arquivos é a
ordem correta de carregamento):

```bash
py -3 build.py        # Windows
python3 build.py      # Linux/Mac
```

O script concatena `src/*.js` em `app.js` e substitui o último bloco
`<script>` inline do `index.html` (o do app), preservando o bloco de
configuração do Firebase.

Para não esquecer: o hook `hooks/pre-commit` roda o build sozinho a cada
commit e inclui o `index.html` regenerado. Ative uma vez por clone:

```bash
git config core.hooksPath hooks
```

## Versão do app

A versão aparece ao lado do nome **Escala** no topo do app e vem de
`src/0-version.js` (`APP_VERSION`). O hook `hooks/post-commit` incrementa a
versão a cada commit, seguindo a mensagem (Conventional Commits):

| mensagem | bump |
|---|---|
| `BREAKING CHANGE` no corpo ou `tipo!:` no título | **major** |
| `feat: …` | **minor** |
| qualquer outra (`fix:`, `docs:`, `chore:`…) | **patch** |

O bump entra no próprio commit via `--amend`. Merges, `fixup!`/`squash!` e
commits no meio de rebase/cherry-pick não incrementam; se o commit já alterou
`src/0-version.js` (bump manual), o hook respeita e não mexe.
