# Publishing the Android app on Google Play

Everything the repository can prepare is done; the steps below need Dan's accounts and decisions.
Facts about Play were checked on 2026-12-24 against Play Console Help; re-check before acting.

## 1. Decisions and costs (Dan)

| Item                      | What                                                                                                                                                  | Cost                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Play developer account    | Personal account, identity verification                                                                                                               | one-time registration fee (about US$ 25) [Provável] |
| Closed test before launch | Personal accounts created after 2023-11-13 need **12 testers opted in for 14 consecutive days** before applying for production (Help answer 14151465) | free; needs 12 friends with Android                 |
| `applicationId`           | `br.com.wish2friends`, the reversed site domain (ADR-0033). It can never change after the first upload                                                | —                                                   |
| Site domain               | The app and the policy pages need the final `https://` address                                                                                        | already pending                                     |

## 2. Upload key (once, on your PC)

Play App Signing keeps the real signing key; you keep only an **upload key**. If you lose it, Play
support can reset it, but keep it safe anyway.

```bash
keytool -genkeypair -v -keystore w2f-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 9125
base64 -w0 w2f-upload.jks > w2f-upload.jks.b64      # PowerShell: [Convert]::ToBase64String([IO.File]::ReadAllBytes("w2f-upload.jks"))
```

Store `w2f-upload.jks` and both passwords in your password manager. Never commit them.

In GitHub: Settings > Secrets and variables > Actions > New repository secret, four times (ADR-0044):

| Secret                         | Value                            |
| ------------------------------ | -------------------------------- |
| `W2F_UPLOAD_KEYSTORE_BASE64`   | contents of `w2f-upload.jks.b64` |
| `W2F_UPLOAD_KEYSTORE_PASSWORD` | keystore password                |
| `W2F_UPLOAD_KEY_ALIAS`         | `upload`                         |
| `W2F_UPLOAD_KEY_PASSWORD`      | key password                     |

## 3. Build the bundle

GitHub > Actions > **Android release** > Run workflow, with the site address
(`https://wish2friends.com.br/`). Download the `wish2friends-release-aab` artifact; it holds the `.aab`.
`versionCode` is the workflow run number, so every run can be uploaded.

Every pull request already builds an unsigned release bundle, so R8 shrinking problems show up in CI
before a release.

## 4. Play Console: App content

| Section                      | Answer                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| Privacy policy               | `https://wish2friends.com.br/privacidade`                                                               |
| App access                   | Sign-in required: a demo account on the live site, with a sample list and a friend whose list has items |
| Ads                          | No ads                                                                                                  |
| Content rating (IARC)        | Users interact and share content with friends; no violence, gambling, location sharing or purchases     |
| Target audience              | 18 and over only (terms of use § 2)                                                                     |
| Data safety                  | Copy from [docs/privacy/play-data-safety.md](../privacy/play-data-safety.md)                            |
| Account deletion URL         | `https://wish2friends.com.br/excluir-conta`                                                             |
| Financial features           | "My app doesn't provide any financial features": pools are off in the app (ADR-0044)                    |
| Advertising ID               | No                                                                                                      |
| Government app, news, health | No                                                                                                      |

## 5. Store listing (pt-BR)

- **App name** (≤ 30): `Wish2Friends: lista de desejos`
- **Short description** (≤ 80): `Monte listas de desejos e reserve presentes sem estragar a surpresa.`
- **Full description** (≤ 4000):

```text
Ganhe o presente certo, sem estragar a surpresa.

Com o Wish2Friends você monta suas listas de desejos, compartilha com os amigos e cada um reserva o que vai dar. Ninguém compra presente repetido, e você não fica sabendo quem reservou o quê.

COMO FUNCIONA
• Crie uma lista para o aniversário, o casamento, o chá de casa nova ou só para guardar ideias.
• Adicione itens pelo nome, colando o link de uma loja ou usando "Compartilhar" no app da loja. Quando a loja permite, nome e preço já vêm preenchidos.
• Convide os amigos por link. Você aprova cada pedido de amizade.
• Veja as listas dos seus amigos e reserve o presente que vai dar.

TAMBÉM TEM
• Outras lojas: viu o mesmo produto em outro lugar? Sugira o link para quem também vai presentear.
• Descrição pessoal: para o que não tem link, escreva do seu jeito. O texto só aparece na sua lista.
• Consulta sem internet: as listas que você já abriu continuam disponíveis.

PRIVACIDADE
• Você escolhe se cada lista é privada, para amigos ou para quem tiver o link.
• Dá para denunciar listas e links, bloquear pessoas e desfazer amizades direto no app.
• Você pode excluir sua conta quando quiser.

O Wish2Friends é gratuito e não tem anúncios. A conta é criada no site wish2friends.com.br e o uso é para maiores de 18 anos.
```

- **Category**: Lifestyle (Estilo de vida). **Contact e-mail**: `contato@wish2friends.com.br`.
- **Graphics**: in [play-assets/](play-assets/): icon 512 × 512, feature graphic 1024 × 500 and phone
  screenshots 1080 × 1920. `node docs/release/play-assets/render.mjs` rebuilds them from the brand mark
  and from the `play_*.png` pictures that `PlayListingScreenshotTest` renders from the real screens.

## 6. Release path

1. Internal testing track: upload the `.aab`, install from the Play link on your phone.
2. Closed testing track with 12+ testers for 14 consecutive days (see section 1). A tester who is still in
   the internal test does not receive the closed one: leave the internal test first.
3. Apply for production access; then promote the same bundle.
4. After the first upload, Play Console > App integrity shows the certificate of the **app signing key**. Its
   SHA-1 goes into the Android OAuth client (Google sign-in, deploy guide § 8) and its SHA-256 into the site's
   `assetlinks.json` (links that open the app).
