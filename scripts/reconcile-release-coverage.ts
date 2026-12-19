#!/usr/bin/env tsx
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { reconcileReleaseCoverage } from '../src/shared/corpusCoverageLedger.js';

const snapshot = z.object({ complete: z.boolean(), ids: z.array(z.string()) }).strict();
const releaseCoverageInput = z
  .object({
    release: z.string().min(1),
    expected: snapshot.nullable(),
    stored: snapshot,
    catalogued: snapshot,
    pageSearchable: snapshot,
  })
  .strict();

const inputPath = process.argv[2];
if (!inputPath || process.argv.length !== 3) {
  process.stderr.write(
    'Usage: pnpm exec tsx scripts/reconcile-release-coverage.ts <snapshot.json>\n',
  );
  process.exitCode = 2;
} else {
  try {
    const input = releaseCoverageInput.parse(JSON.parse(readFileSync(inputPath, 'utf8')));
    console.log(JSON.stringify(reconcileReleaseCoverage(input), null, 2));
  } catch {
    process.stderr.write(
      'Invalid release snapshot or EFTA identifier. No coverage was calculated.\n',
    );
    process.exitCode = 1;
  }
}
