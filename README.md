# og-meta-checker

Fetch a URL and report which Open Graph / Twitter Card tags are present vs
missing, with a pass/fail summary. Pure Node `fetch`, no API key, no
dependencies.

## Install

```sh
npm install -g og-meta-checker
# or use it locally
npm install
```

## Library

```js
const { checkUrl } = require('og-meta-checker');

const result = await checkUrl('https://nobirstrategy.online/');
// {
//   url: 'https://nobirstrategy.online/',
//   status: 200,
//   title: 'Turn Attention Into Clients',
//   tags: { 'og:title': '...', 'og:image': '...', ... },
//   present: ['og:title', 'og:description', ...],
//   missingRequired: [],
//   missingRecommended: ['twitter:image'],
//   pass: true,
// }
```

Network problems never throw — they come back as `{ url, error: '...' }`.

## CLI

```sh
og-meta-checker https://nobirstrategy.online/
```

```text
PASS  https://nobirstrategy.online/  (HTTP 200)
Title: Turn Attention Into Clients

Present:
  ✓ og:title: Turn Attention Into Clients
  ✓ og:description: Content systems that turn attention into trust.
  ✓ og:type: website
  ✓ og:url: https://nobirstrategy.online/
  ✓ og:image: https://nobirstrategy.online/og.png
  ✓ twitter:card: summary_large_image
  ...
```

Exit code is `0` on pass, `1` on fail or error. `--json` prints the full
result object.

## Required vs recommended

| Required (fail without) | Recommended (flagged, still passes) |
| ----------------------- | ----------------------------------- |
| og:title | twitter:title |
| og:description | twitter:description |
| og:type | twitter:image |
| og:url | og:site_name |
| og:image | |
| twitter:card | |

## License

MIT — see [LICENSE](LICENSE).
