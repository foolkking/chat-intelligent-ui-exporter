# Reader distribution documentation

Scoped inventory for the 0.3.24 distribution contract; historical feature receipts remain unchanged.

| Entry | Role / authority |
|---|---|
| [Reader README](../reader/README.md) | Client boundaries, instance-specific installation and explicit reload; no automatic-update promise |
| [Release contract](reader-release.md) | Stable neutral assets, tag/run/attempt proof, token-free public metadata verification, draft/retry policy |
| [Development](DEVELOPMENT.md#separate-reader-client) | Full local commands and browser-isolation preconditions |
| [0.3.24 verification](evidence/reader-release-0.3.24/README.md) | Dated local candidate results, retained failures, artifact digest and remaining limits; not live CI authority |

Current implementation: `scripts/package-reader.cjs`, `scripts/verify-reader-distribution.cjs`,
`.github/workflows/reader-contract.yml`, `reader/client.js`, `reader/panel.js`,
and the instance-scoped worker/host/center call paths. Generated manifest and ZIP bytes are authoritative.
