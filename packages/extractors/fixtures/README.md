# Extractor fixtures

Synthetic pages reproducing the markup patterns seen on retail sites (JSON-LD in `@graph`,
AggregateOffer, ProductGroup with variants, Open Graph only, broken JSON-LD, hostile markup).
They contain no personal data.

TODO (tracked in the phase summary): add trimmed copies of real store pages (head + JSON-LD only),
captured once by hand. The CI sandbox used to build Phase 1 had no internet egress to stores.
Tests must never fetch from the internet.
