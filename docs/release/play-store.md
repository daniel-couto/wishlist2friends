# Publishing the Android app on Google Play

Everything the repository can prepare is done; the steps below need Dan's accounts and decisions.
Facts about Play were checked on 2026-12-05 against Play Console Help; re-check before acting.

## 1. Decisions and costs (Dan)

| Item                      | What                                                                                                                                                  | Cost                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Play developer account    | Personal account, identity verification                                                                                                               | one-time registration fee (about US$ 25) [Provável] |
| Closed test before launch | Personal accounts created after 2023-11-13 need **12 testers opted in for 14 consecutive days** before applying for production (Help answer 14151465) | free; needs 12 friends with Android                 |
| `applicationId`           | Currently `app.wishlist2friends`. It can never change after the first upload. Use a domain you own, reversed (e.g. `br.com.seudominio.wishlist`)      | —                                                   |
| Site domain               | The app and the policy pages need the final `https://` address                                                                                        | already pending                                     |

## 2. Upload key (once, on your PC)

Play App Signing keeps the real signing key; you keep only an **upload key**. If you lose it, Play
support can reset it, but keep it safe anyway.

```bash
keytool -genkeypair -v -keystore w2f-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 9125
base64 -w0 w2f-upload.jks > w2f-upload.jks.b64      # PowerShell: [Convert]::ToBase64String([IO.File]::ReadAllBytes("w2f-upload.jks"))
```

Store `w2f-upload.jks` and both passwords in your password manager. Never commit them.

In GitHub: Settings > Environments > New environment `play-release` (optionally with yourself as
required reviewer), then add these environment secrets:

| Secret                         | Value                            |
| ------------------------------ | -------------------------------- |
| `W2F_UPLOAD_KEYSTORE_BASE64`   | contents of `w2f-upload.jks.b64` |
| `W2F_UPLOAD_KEYSTORE_PASSWORD` | keystore password                |
| `W2F_UPLOAD_KEY_ALIAS`         | `upload`                         |
| `W2F_UPLOAD_KEY_PASSWORD`      | key password                     |

## 3. Build the bundle

GitHub > Actions > **Android release** > Run workflow, with the site address
(`https://your-domain/`). Download the `wishlist2friends-release-aab` artifact; it holds the `.aab`.
`versionCode` is the workflow run number, so every run can be uploaded.

Every pull request already builds an unsigned release bundle, so R8 shrinking problems show up in CI
before a release.

## 4. Play Console: App content

| Section                      | Answer                                                                                                                                                               |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Privacy policy               | `https://your-domain/privacidade`                                                                                                                                    |
| App access                   | Sign-in required: create a demo account on the live site and give its e-mail and password                                                                            |
| Ads                          | No ads                                                                                                                                                               |
| Content rating (IARC)        | Fill in the questionnaire: users share lists with friends; no violence, no gambling, no purchases                                                                    |
| Target audience              | 18 and over only (terms of use § 2)                                                                                                                                  |
| Data safety                  | Copy from [docs/privacy/play-data-safety.md](../privacy/play-data-safety.md)                                                                                         |
| Account deletion URL         | `https://your-domain/excluir-conta`                                                                                                                                  |
| Financial features           | [Chute] "My app doesn't provide financial features": it shows a Pix code and records what friends declare, but moves no money. Read Play's options before answering. |
| Government app, news, health | No                                                                                                                                                                   |

## 5. Store listing (pt-BR)

- **App name** (≤ 30): `Wishlist2Friends`
- **Short description** (≤ 80): `Listas de desejos para amigos, com reservas em segredo e vaquinha por Pix.`
- **Full description** (≤ 4000):

```text
Ganhe o presente certo, sem estragar a surpresa.

Monte suas listas de desejos colando o link do produto de qualquer loja, ou compartilhando direto do app da loja. Nome, foto e preço são preenchidos para você.

• Reservas em segredo: seus amigos marcam o que vão dar e ninguém compra presente repetido. Você não fica sabendo quem reservou o quê.
• Vaquinha por Pix: para presentes maiores, os amigos pagam direto para você por Pix e avisam no app. O Wishlist2Friends não recebe nem guarda dinheiro.
• Alertas de preço: receba um e-mail quando um item da sua lista ficar mais barato.
• Funciona sem conexão: as listas que você já abriu continuam disponíveis.

Gratuito, sem anúncios e sem comissão das lojas.
```

- **Category**: Lifestyle (Estilo de vida). **Contact e-mail**: the same `CONTACT_EMAIL` as the site.
- **Graphics still to produce**: app icon 512 × 512 (use `apps/web/public/icons/icon-512.png` from the PWA work), feature graphic 1024 × 500, and at least 2 phone screenshots. The Roborazzi images are 1233 × 2673 (ratio above 2:1, which Play rejects), so take screenshots on an emulator or phone instead.

## 6. Release path

1. Internal testing track: upload the `.aab`, install from the Play link on your phone.
2. Closed testing track with 12+ testers for 14 consecutive days (see section 1).
3. Apply for production access; then promote the same bundle.
