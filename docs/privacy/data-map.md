# Personal data map (LGPD)

Living document: every table or log field holding personal data is listed here with purpose and legal basis (LGPD art. 7). Draft for human review; not legal advice.

| Data                                                | Where             | Purpose             | Legal basis                      | Retention                                     | Visible to |
| --------------------------------------------------- | ----------------- | ------------------- | -------------------------------- | --------------------------------------------- | ---------- |
| Request logs (IP, user agent, path, correlation id) | api stdout (JSON) | security, debugging | legitimate interest (art. 7, IX) | rotate ≤ 30 days [to configure on the server] | maintainer |
| Store registry (`stores`)                           | Postgres          | catalog             | — (no personal data)             | —                                             | everyone   |

Planned (Phase 1-3, to be filled when implemented): account (name, e-mail, Google id), sessions, wishlists, reservations, friendships, Pix key, declared contributions.

Never logged: passwords, session cookies, authorization headers, admin token (redacted in `logger.options.ts`).
