'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { parseMetaTags, checkUrl, REQUIRED_TAGS } = require('../src/index.js');

const FULL_HTML = `<!doctype html><html><head>
<title>Turn Attention Into Clients</title>
<meta property="og:title" content="Turn Attention Into Clients">
<meta property="og:description" content="Content systems that turn attention into trust.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://nobirstrategy.online/">
<meta property="og:image" content="https://nobirstrategy.online/og.png">
<meta property="og:site_name" content="Nobir Strategy">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Turn Attention Into Clients">
<meta name="twitter:description" content="Content systems that turn attention into trust.">
<meta name="twitter:image" content="https://nobirstrategy.online/og.png">
</head><body></body></html>`;

const PARTIAL_HTML = `<!doctype html><html><head>
<title>Plain Page</title>
<meta property="og:title" content="Plain Page">
<meta name="twitter:card" content="summary">
</head><body></body></html>`;

describe('parseMetaTags', () => {
  it('finds every tag in a complete page and passes', () => {
    const result = parseMetaTags(FULL_HTML);
    assert.equal(result.title, 'Turn Attention Into Clients');
    assert.equal(result.tags['og:title'], 'Turn Attention Into Clients');
    assert.equal(result.tags['twitter:card'], 'summary_large_image');
    assert.deepEqual(result.missingRequired, []);
    assert.deepEqual(result.missingRecommended, []);
    assert.equal(result.present.length, REQUIRED_TAGS.length + 4);
  });

  it('reports exactly the missing tags for a partial page', () => {
    const result = parseMetaTags(PARTIAL_HTML);
    assert.deepEqual(result.missingRequired, [
      'og:description', 'og:type', 'og:url', 'og:image',
    ]);
    assert.deepEqual(result.missingRecommended, [
      'twitter:title', 'twitter:description', 'twitter:image', 'og:site_name',
    ]);
    assert.deepEqual(result.present, ['og:title', 'twitter:card']);
  });

  it('returns everything missing for empty HTML', () => {
    const result = parseMetaTags('');
    assert.equal(result.title, null);
    assert.deepEqual(result.tags, {});
    assert.deepEqual(result.missingRequired, REQUIRED_TAGS);
  });

  it('ignores meta tags without content and non-og/twitter tags', () => {
    const html = '<meta property="og:title"><meta name="viewport" content="width=device-width">' +
      '<meta name="og:description" content="Hi">';
    const result = parseMetaTags(html);
    // og:description via name= still counts; og:title without content does not.
    assert.equal(result.tags['og:description'], 'Hi');
    assert.ok(!('og:title' in result.tags));
    assert.ok(!('viewport' in result.tags));
  });

  it('handles property/name in either order and single quotes', () => {
    const html = "<meta content='Hello' property='og:title'>" +
      '<meta content="Desc" property="og:description">';
    const result = parseMetaTags(html);
    assert.equal(result.tags['og:title'], 'Hello');
    assert.equal(result.tags['og:description'], 'Desc');
  });

  it('decodes HTML entities in titles and tag content', () => {
    const html = '<title>Fish &amp; Chips</title>' +
      '<meta property="og:title" content="Tom &amp; Jerry">';
    const result = parseMetaTags(html);
    assert.equal(result.title, 'Fish & Chips');
    assert.equal(result.tags['og:title'], 'Tom & Jerry');
  });

  it('keeps the first occurrence of a duplicated tag', () => {
    const html = '<meta property="og:title" content="First">' +
      '<meta property="og:title" content="Second">';
    assert.equal(parseMetaTags(html).tags['og:title'], 'First');
  });

  it('throws on non-string input', () => {
    assert.throws(() => parseMetaTags(null), /must be a string/);
  });
});

describe('checkUrl', () => {
  let server;
  let base;

  before(async () => {
    server = http.createServer((req, res) => {
      if (req.url === '/full') {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(FULL_HTML);
      } else if (req.url === '/partial') {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(PARTIAL_HTML);
      } else {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('not found');
      }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('passes a complete page over real HTTP', async () => {
    const result = await checkUrl(`${base}/full`);
    assert.equal(result.status, 200);
    assert.equal(result.pass, true);
    assert.equal(result.title, 'Turn Attention Into Clients');
  });

  it('fails a partial page and lists the missing required tags', async () => {
    const result = await checkUrl(`${base}/partial`);
    assert.equal(result.pass, false);
    assert.deepEqual(result.missingRequired, [
      'og:description', 'og:type', 'og:url', 'og:image',
    ]);
  });

  it('returns an error object (not a throw) for HTTP 404', async () => {
    const result = await checkUrl(`${base}/nope`);
    assert.equal(result.status, 404);
    assert.match(result.error, /HTTP 404/);
  });

  it('returns an error object for an unreachable host', async () => {
    const result = await checkUrl('http://127.0.0.1:1/');
    assert.ok(typeof result.error === 'string' && result.error.length > 0);
  });

  it('returns an error object for an invalid URL and a bad protocol', async () => {
    assert.match((await checkUrl('not a url')).error, /invalid URL/);
    assert.match((await checkUrl('ftp://example.com/')).error, /unsupported protocol/);
  });
});
