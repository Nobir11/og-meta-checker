#!/usr/bin/env node
'use strict';

// CLI: og-meta-checker <url> [--json]

const { checkUrl, REQUIRED_TAGS, RECOMMENDED_TAGS } = require('../src/index.js');

function usage() {
  return [
    'Usage: og-meta-checker <url> [--json]',
    '',
    'Checks Open Graph / Twitter Card tags. Pass = all required tags present.',
    `Required:    ${REQUIRED_TAGS.join(', ')}`,
    `Recommended: ${RECOMMENDED_TAGS.join(', ')}`,
  ].join('\n');
}

async function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const url = args.find((a) => !a.startsWith('--'));

  if (!url || args.includes('--help') || args.includes('-h')) {
    console.log(usage());
    process.exit(url ? 0 : 2);
  }

  const result = await checkUrl(url);

  if (json) {
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.error || result.pass === false ? 1 : 0);
  }

  if (result.error) {
    console.error(`Error: ${result.error}`);
    process.exit(1);
  }

  console.log(`${result.pass ? 'PASS' : 'FAIL'}  ${result.url}  (HTTP ${result.status})`);
  console.log(`Title: ${result.title ?? '(none)'}`);
  console.log('');
  console.log('Present:');
  for (const tag of result.present) {
    console.log(`  ✓ ${tag}: ${result.tags[tag]}`);
  }
  if (result.missingRequired.length > 0) {
    console.log('Missing (required):');
    for (const tag of result.missingRequired) {
      console.log(`  ✗ ${tag}`);
    }
  }
  if (result.missingRecommended.length > 0) {
    console.log('Missing (recommended):');
    for (const tag of result.missingRecommended) {
      console.log(`  - ${tag}`);
    }
  }
  process.exit(result.pass ? 0 : 1);
}

main();
