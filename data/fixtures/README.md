Files here are **raw responses captured from real runs** with `npm run ingest -- <connector> --save-fixture`. Never write or edit one by hand.

Each file holds `connector`, `captured_at`, `queries` and `payloads`, where `payloads[i]` answers `queries[i]`.
There is none for `sec-edgar`, because that connector has not been run (it needs `AEIA_SEC_USER_AGENT`).
