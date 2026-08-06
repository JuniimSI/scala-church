# Configurar o servidor (Firebase / Firestore)

**Este passo é obrigatório.** O app guarda tudo no Firestore: é assim que você
configura no seu celular e a equipe vê a escala de qualquer aparelho, digitando
só o código. Sem a configuração, o app abre avisando que não foi conectado e não
deixa criar conta.

Leva uns 10 minutos e cabe no plano gratuito (Spark) com folga — uma igreja de
porte médio usa uma fração do limite diário, e no Spark não existe cobrança
possível porque ele não aceita forma de pagamento.

---

## 1. Criar o projeto

1. Acesse **console.firebase.google.com** e clique em **Criar um projeto**.
2. Dê um nome (ex.: `escala-igreja`). Google Analytics é opcional — pode desativar.

## 2. Ativar a autenticação

Menu **Build › Authentication › Get started**, e na aba **Sign-in method**
ative **dois** provedores:

- **E-mail/senha** — para as contas de organizador.
- **Anônimo** — para os convidados. É isso que permite alguém entrar só com o
  código, sem criar conta: o app faz um login invisível para que as regras de
  segurança consigam distinguir "alguém usando o app" de "um robô qualquer".

Se esquecer o Anônimo, a entrada por código falha com
`auth/operation-not-allowed`.

## 3. Criar o banco

Menu **Build › Firestore Database › Criar banco de dados**.
Escolha a região mais perto de você (`southamerica-east1` é São Paulo) e
comece em **modo de produção** — as regras vêm no passo seguinte.

## 4. Colar as regras de segurança

Aba **Regras**, apague tudo e cole isto, depois **Publicar**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() {
      return request.auth != null;
    }
    function unitData(unitId) {
      return get(/databases/$(database)/documents/units/$(unitId)).data;
    }
    function isOwner(unitId) {
      return signedIn() && unitData(unitId).masterId == request.auth.uid;
    }
    // mantenedor: convidado pelo dono, edita o conteúdo da unidade
    function isEditor(unitId) {
      return signedIn() && request.auth.uid in unitData(unitId).get('editors', []);
    }
    function canManage(unitId) {
      return isOwner(unitId) || isEditor(unitId);
    }

    // Tabela de códigos: só quem sabe o código consegue ler o documento dele.
    // Listar a coleção inteira é proibido, então não há como varrer os códigos.
    match /codes/{code} {
      allow get: if signedIn();
      allow list: if false;
      allow create: if signedIn() && request.resource.data.masterId == request.auth.uid;
      allow update, delete: if signedIn() && resource.data.masterId == request.auth.uid;
    }

    match /units/{unitId} {
      // leitura por id (quem chegou pelo código); listagem das próprias unidades
      // e das unidades onde sou mantenedor
      allow get: if signedIn();
      allow list: if signedIn() && (resource.data.masterId == request.auth.uid
        || request.auth.uid in resource.data.get('editors', []));

      allow create: if signedIn() && request.resource.data.masterId == request.auth.uid;
      allow delete: if signedIn() && resource.data.masterId == request.auth.uid;

      // dono: atualiza tudo. Mantenedor: atualiza o conteúdo, mas não muda o
      // dono nem o código, e só mexe na lista de mantenedores para ENTRAR nela
      // (com a prova criada em /editors/{uid}, validada pelo código).
      allow update: if signedIn() && (
        resource.data.masterId == request.auth.uid
        || (
          request.resource.data.masterId == resource.data.masterId
          && request.resource.data.code == resource.data.code
          && (
            (request.auth.uid in resource.data.get('editors', [])
              && request.resource.data.get('editors', []) == resource.data.get('editors', []))
            || (exists(/databases/$(database)/documents/units/$(unitId)/editors/$(request.auth.uid))
              && request.resource.data.get('editors', []).toSet()
                 == resource.data.get('editors', []).toSet().union([request.auth.uid].toSet()))
          )
        )
      );

      // prova de entrada do mantenedor: criada por ele mesmo, apresentando um
      // código com role "editor". Só o dono e o próprio mantenedor leem
      // (o documento guarda o código usado).
      match /editors/{eid} {
        allow get: if signedIn() && (request.auth.uid == eid || isOwner(unitId));
        allow list: if isOwner(unitId);
        allow create: if signedIn() && request.auth.uid == eid
          && request.resource.data.uid == request.auth.uid
          && get(/databases/$(database)/documents/codes/$(request.resource.data.code)).data.unitId == unitId
          && get(/databases/$(database)/documents/codes/$(request.resource.data.code)).data.get('role', '') == 'editor';
        allow update: if false;
        allow delete: if signedIn() && (request.auth.uid == eid || isOwner(unitId));
      }

      // metadados que só o dono vê (guarda o código de mantenedor)
      match /private/{docId} {
        allow read, write: if isOwner(unitId);
      }

      // escalas (os containers) e turnos (os horários dentro delas)
      match /escalas/{docId} {
        allow read: if signedIn();
        allow write: if canManage(unitId);
      }
      match /turnos/{docId} {
        allow read: if signedIn();
        allow write: if canManage(unitId);
      }
    }
  }
}
```

**O que essas regras garantem**

- Só o dono da unidade e os mantenedores que ele convidou escrevem nela.
  Ninguém mais, nem outro organizador com conta no mesmo projeto.
- Convidados (login anônimo) só leem — não conseguem alterar nada.
- O código de mantenedor é validado no servidor: virar mantenedor exige
  apresentar um código com `role: "editor"` daquela unidade. Não dá para se
  promover editando a lista na mão.
- Mantenedor não muda o dono, não troca códigos, não convida outros
  mantenedores e não apaga a unidade — isso é só do dono.
- Ninguém consegue listar a coleção de códigos nem a de unidades alheias.
  Para ler uma unidade é preciso saber o código, e o código é o que você
  escolhe compartilhar.

> **Já usava o app?** Estas regras substituem as antigas — cole por cima e
> publique. Nada muda para quem já está na equipe; só passa a existir o
> conceito de mantenedor.

### Uma conta enxerga a outra?

Não, para o que importa. Com essas regras, dentro de um mesmo projeto Firebase:

- **Escrita:** só o dono escreve na unidade dele. Outro organizador com conta no
  mesmo projeto não consegue alterar, apagar nem criar nada nas suas unidades.
- **Listagem:** cada organizador só consegue listar as próprias unidades. Não
  existe "ver todas" — a regra `list` exige que o `masterId` seja o seu.
- **Leitura:** aqui a proteção é diferente e vale entender. Para o convidado
  entrar só com o código, qualquer usuário autenticado pode ler uma unidade
  **se souber o identificador dela**. Esse identificador tem 96 bits de
  aleatoriedade criptográfica e só é obtido através do código de convite. Na
  prática funciona como um link secreto: quem não tem o código não chega lá, e
  não há como varrer a base procurando.

Se alguém sair da equipe e você quiser cortar o acesso, use
**Ajustes › Unidade › Trocar o código de convite**. Isso gera um código novo e
apaga o antigo do banco, derrubando todos os convites já distribuídos.

**Limitação honesta:** o código é a senha. Quem tiver o código lê a escala —
nomes, telefones e e-mails que você cadastrar nas pessoas. Trate o código como
algo do grupo, não algo público, e evite cadastrar dado sensível que você não
mostraria no mural da igreja.

## 5. Pegar a configuração

**Configurações do projeto** (a engrenagem) **› Seus apps › Web** (ícone `</>`).
Registre um app com qualquer apelido — **não** marque Firebase Hosting se não
quiser. O console mostra um bloco assim:

```js
const firebaseConfig = {
  apiKey: "AIzaSy…",
  authDomain: "escala-igreja.firebaseapp.com",
  projectId: "escala-igreja",
  storageBucket: "escala-igreja.firebasestorage.app",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

Copie o bloco inteiro.

## 6. Colar no arquivo do app

Abra o `index.html` num editor de texto. Logo no começo, antes do
`<div id="app">`, tem este bloco:

```js
window.ESCALA_FIREBASE = {
  // apiKey: "AIzaSy…",
  // authDomain: "seu-projeto.firebaseapp.com",
  // projectId: "seu-projeto",
  // ...
};
```

Substitua pelos seus valores, tirando as `//` do começo das linhas:

```js
window.ESCALA_FIREBASE = {
  apiKey: "AIzaSy…",
  authDomain: "escala-igreja.firebaseapp.com",
  projectId: "escala-igreja",
  storageBucket: "escala-igreja.firebasestorage.app",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

Salve e publique. É só isso — a equipe nunca vê tela de configuração nenhuma,
e o app já abre conectado.

Essas chaves são públicas por natureza: elas ficam visíveis no código-fonte de
qualquer site que usa Firebase. Quem protege os dados são as regras do passo 4,
não o segredo da chave.

**Não consegue editar o arquivo?** Dá para configurar pela interface: na tela de
criar conta de organizador há o link "Sou eu quem instala: configurar servidor".
Só que aí a configuração fica guardada em um aparelho só — cada pessoa que fosse
organizar teria de repetir. Editar o arquivo é o caminho certo.

## 6b. "Mas o repositório do GitHub Pages é público"

Vale entender uma coisa antes de tentar resolver o problema errado: **essa
configuração não é um segredo, e não dá para escondê-la.** Ela é entregue ao
navegador de todo mundo que abre o app. Mesmo com o repositório privado,
qualquer pessoa abre o código-fonte do site publicado e lê a chave. A própria
documentação do Firebase diz que essas chaves podem ficar em código e em
arquivos versionados, e que a segurança vem das Regras (passo 4) e do App Check
— não do sigilo da chave.

O que alguém consegue fazer só com a sua configuração: entrar como anônimo e
criar uma conta de organizador no *seu* projeto. Ela não vê nada seu — as regras
garantem isso — mas consome um pedaço da sua cota. Duas defesas reais:

**Restrinja a chave ao seu domínio.** No Google Cloud Console › APIs e serviços ›
Credenciais, abra a chave "Browser key (auto created by Firebase)" e em
Restrições de aplicativo escolha **Sites**, adicionando só o seu endereço
(`seu-site.github.io/*`). Isso bloqueia o uso da chave a partir de outros sites.

**Ative o App Check.** Build › App Check, provedor reCAPTCHA Enterprise. É o
mecanismo que o Firebase oferece para garantir que as requisições vêm mesmo do
seu app. Comece em modo de monitoramento e só depois exija.

E ligue um alerta de orçamento no Google Cloud, por precaução.

## 6c. Tirar a configuração do repositório (opcional)

Se ainda assim você quiser que a chave não fique versionada — por organização,
ou para trocar de projeto sem commit — o pacote já vem com um workflow que
injeta a configuração na hora de publicar. O arquivo continua público depois de
publicado (não tem como não ser), mas nada fica no repositório.

1. No repositório: Settings › Secrets and variables › Actions › **New repository
   secret**. Nome: `FIREBASE_CONFIG`. Valor: o config em **JSON**, assim:

   ```json
   {"apiKey":"AIzaSy…","authDomain":"escala-igreja.firebaseapp.com","projectId":"escala-igreja","storageBucket":"escala-igreja.firebasestorage.app","messagingSenderId":"123456789","appId":"1:123456789:web:abc123"}
   ```

2. Em Settings › Pages, mude **Source** para **GitHub Actions**.
3. Suba os arquivos, incluindo a pasta `.github/`. A cada push na `main` o
   workflow substitui o bloco `window.ESCALA_FIREBASE` pelo secret e publica.

O `index.html` do repositório fica com o bloco vazio. Se o secret não existir, o
workflow avisa e publica o app em modo local, em vez de quebrar.

### Sem GitHub Actions: o arquivo `config.js`

Se você publica arrastando a pasta (Netlify Drop, por exemplo) e mesmo assim
quer a configuração fora do repositório, copie `config.example.js` para
`config.js`, preencha, e publique esse arquivo junto com o resto. O `.gitignore`
já ignora `config.js`, então ele não é versionado.

O `index.html` carrega esse arquivo se ele existir. Se não existir, o navegador
registra um 404 no console e o app segue normalmente — é esperado.

**Ordem de precedência**, se houver mais de um: o secret do GitHub Actions vence
o `config.js`, que vence o bloco escrito no `index.html`.

## 6d. Personalizar o e-mail de recuperação (opcional)

O "Esqueci minha senha" usa o envio do próprio Firebase. Funciona sem
configurar nada, mas o e-mail chega com o remetente padrão
`noreply@seu-projeto.firebaseapp.com` e em inglês, o que costuma cair no spam.

Em **Authentication › Templates › Redefinição de senha** dá para trocar o
idioma para português, ajustar o texto e o nome do remetente. Se quiser enviar
do seu próprio domínio, a mesma tela tem a opção de SMTP personalizado.

## 7. Autorizar o domínio

Em **Authentication › Settings › Authorized domains**, adicione o endereço onde
você publicou o app (ex.: `escala-igreja.netlify.app`). `localhost` já vem
autorizado. Sem isso o login falha com `auth/unauthorized-domain`.

---

## Usando no dia a dia

1. **Organizador**: crie sua conta no app (e-mail e senha, mínimo 6 caracteres).
   Cadastre as pessoas, os tipos e as escalas. Tudo vai para o Firestore na hora.
2. **Equipe**: cada pessoa abre o app, digita o código da unidade e vê a escala.
   Nenhuma conta, nenhuma senha. Ela escolhe o nome dela uma vez e passa a ter
   a aba "Minhas" com só as escalas dela.
2b. **Mantenedores** (opcional): para não organizar sozinho, use
   **Ajustes › Mantenedores › Convidar mantenedor**. Sai um código separado do
   código de leitura. A pessoa cria a própria conta de organizador no app e usa
   **Ajustes › Conta › Tenho um código de mantenedor**. A partir daí ela edita
   tudo na unidade — menos códigos e exclusão, que ficam com você.
3. Quando você muda algo, o celular de quem está com o app aberto atualiza na
   hora. Quem estiver com o app fechado vê a versão nova ao abrir.

## Já tinha dados só no aparelho?

Ligue a sincronização, crie sua conta e vá em **Ajustes › Sincronização ›
Publicar esta unidade na nuvem**. Pessoas, tipos e escalas sobem de uma vez,
mantendo o mesmo código.

## Offline

O Firestore guarda um cache local persistente. O app abre e mostra a escala sem
internet; o que você editar offline entra na fila e sobe quando a conexão volta.
O service worker guarda o próprio app e o SDK, então até a primeira tela funciona
offline depois da primeira visita.

## Custos

O plano gratuito dá 50.000 leituras, 20.000 escritas e 1 GiB de armazenamento
por dia. O app escuta a unidade e as escalas, então uma pessoa abrindo o app
consome poucas dezenas de leituras. Para dar problema você precisaria de
centenas de pessoas recarregando o dia inteiro.

## Erros comuns

| Mensagem | Causa |
|---|---|
| `auth/operation-not-allowed` | Faltou ativar E-mail/senha ou Anônimo no Authentication |
| `auth/unauthorized-domain` | Domínio não autorizado (passo 7) |
| `permission-denied` ao salvar | Regras não publicadas, ou você não é o dono daquela unidade |
| `permission-denied` ao entrar por código | Login anônimo desativado |
| Código não encontrado | A unidade não foi publicada na nuvem (Ajustes › Publicar) |
| E-mail de recuperação não chega | Olhe o spam; o remetente é `noreply@seu-projeto.firebaseapp.com` |
