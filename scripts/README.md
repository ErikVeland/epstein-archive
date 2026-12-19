# Epstein Archive Scripts

> [!IMPORTANT]
> **SYSTEM SOURCE OF TRUTH** — All operations are consolidated into the `unified_pipeline.ts` and `deploy.sh`.

## Primary Pipelines

### `unified_pipeline.ts` — **The Evidence Orchestrator**

The orchestrator runs one finite pass and exits. Failed passes require an explicit maintenance action.
It does not repeat empty cycles or retry an entire failed pass.
`pipeline_checkpoints/STOPPED` blocks automatic and manual orchestrator starts before database recovery.
Use `--maintenance-pass` for an explicitly requested pass while the stop marker remains in place.
Use `--corpus-pass` to include every registered workload once.
Maintenance passes leave service recovery and the restart watchdog disabled.
Keep the pipeline LaunchAgents disabled and the watchdog cron entry absent during intentional shutdown.
The website and PostgreSQL services run independently.

Media extraction advances by document ID and retains failure metadata.
Use `MEDIA_EXTRACTION_RETRY_FAILED=true` only after fixing the recorded failure.
Use `MEDIA_EXTRACTION_DOCUMENT_ID=<id>` for a targeted maintenance repair.
OCR cleanup and VLM skip recorded failures by default. After fixing the failure,
use `AI_OCR_CLEAN_RETRY_FAILED=true` or `VLM_RETRY_FAILED=true` for an explicit retry.

Processing engine that runs the selected ingestion, intelligence and enrichment stages once.

```bash
npx tsx scripts/unified_pipeline.ts --mode ingest  # New data only
npx tsx scripts/unified_pipeline.ts --mode full    # Full re-scan
npx tsx scripts/unified_pipeline.ts --mode backfill # Provenance, VLM, AI, graph, semantic, analytics
npx tsx scripts/unified_pipeline.ts --list-stages   # Inspect every registered stage
npx tsx scripts/unified_pipeline.ts --mode backfill --stage semantic-embeddings
```

Backfill establishes provenance and image OCR before `ai-enrichment`. Media extraction
then classifies assets before the slow VLM stage. A separate AI OCR cleanup stage runs
only on documents with OCR provenance. It stores validated `ocr-clean-v2` artifacts for
review and never replaces raw or canonical evidence text.
The VLM worker accepts only `probable_photograph` media with a `verified` or
`source_verified` status. It rejects scans, graphics, unknown images, missing files,
and unverified photographs. For targeted catch-up, use one of these runs:

```bash
pnpm pipeline:backfill:enrichment    # summary artifacts only
pnpm pipeline:backfill:text-first    # all non-VLM backfill stages
pnpm pipeline:backfill:vlm-slice     # capped risk-first VLM slice
pnpm pipeline:backfill:ocr-cleanup   # validated, reviewable OCR cleanup artifacts
```

You can also compose controls directly:

```bash
PIPELINE_SKIP_STAGES=vlm-visuals pnpm pipeline:backfill
VLM_BACKFILL_MAX_MEDIA=200 pnpm pipeline:backfill -- --stage vlm-visuals
```

The orchestrator registers every stage in `pipeline_steps`, records aggregate
and document-level stage attempts in `document_stage_runs`, and stores AI
outputs in `document_ai_artifacts` with model, prompt version, provenance,
confidence, and review state. Legacy `documents.metadata_json` markers remain
for compatibility. Backfill safety uses the stage version, input hash, and model identity.

### `deploy.sh` — **Canonical Production Deployer**

Handles pre-flight QA, database migration, code build, and zero-downtime restart.

```bash
cp .env.deploy.example .env.deploy.local
./deploy.sh --with-db    # Full deploy with DB migrations
./deploy.sh --dry-run    # Preview flight
```

`.env.deploy.local` is intentionally ignored. Keep host/user/path/canary
settings there for local deploys; production runtime secrets remain in the
remote `.env` file on the server.

---

## Technical Audit & Hardening

Run the full suite to verify repository health and database performance.

| Script               | Purpose                                                  |
| :------------------- | :------------------------------------------------------- |
| `run_audit_suite.sh` | Orchestrates all audits (Lint, Types, PG, Ingest).       |
| `pg_system_audit.ts` | Checks Postgres extensions, configurations, and health.  |
| `pg_explain.ts`      | Verifies query plan integrity and index utilization.     |
| `stress_check.ts`    | Validates database pool safety and plan regressions.     |
| `ingest_audit.ts`    | Reports on document coverage and OCR quality.            |
| `verify_ops.ts`      | Post-deployment verification for backups and API health. |

---

## Specialized Processing

| Script                             | Category     | Purpose                                                               |
| :--------------------------------- | :----------- | :-------------------------------------------------------------------- |
| `ingest_pipeline.ts`               | Ingestion    | Phase 1: OCR, Text Extraction, and Parsing.                           |
| `ingest_intelligence.ts`           | Intelligence | Phase 2: Entity Resolution and Relationship Mapping.                  |
| `unredact.py`                      | Forensic     | Removes standard redaction layers from complex PDFs.                  |
| `scan_faces_deepface.py`           | Forensic     | Extracts local DeepFace embeddings for image evidence.                |
| `cluster_faces.py`                 | Forensic     | Migrates face embeddings into `faces` and assigns generated clusters. |
| `generate_face_crops.py`           | Forensic     | Creates cropped face thumbnails used by media and people views.       |
| `backfill_thumbnails.ts`           | Assets       | Generates standard-res previews for all visual evidence.              |
| `backfill_semantic_embeddings.ts`  | Semantic     | Backfills pgvector document/entity embeddings.                        |
| `refresh_analytics_views.ts`       | Analytics    | Refreshes materialized views and planner stats after stage writes.    |
| `backfill_image_ocr.ts`            | OCR          | Backfills image text extraction gaps.                                 |
| `backfill_ai_ocr_cleanup.ts`       | OCR          | Generates validated EXO cleanup artifacts from OCR-backed documents.  |
| `backfill_image_media.ts`          | Media        | Backfills image media records and album bindings.                     |
| `backfill_email_headers_pg.ts`     | Email        | Backfills structured email metadata.                                  |
| `backfill_extracted_date.ts`       | Dates        | Backfills normalized extracted document dates.                        |
| `extract_media_from_docs.ts`       | Media        | Extracts embedded media from documents.                               |
| `ingest_faces.ts`                  | Forensic     | Ingests face-cluster intelligence.                                    |
| `compute_document_significance.ts` | Intelligence | Recomputes document significance signals.                             |
| `recalculate_entity_risk.ts`       | Intelligence | Recomputes entity risk from graph/evidence signals.                   |

---

## Database Operations

- `pg_migrate.ts`: Executes Postgres migrations in `src/server/db/postgres/migrations/`.
- `pg_schema_hash.ts`: Verifies production schema matches local expectation.
- `pg_analyze_after_migrate.ts`: Refreshes query planner statistics.
- `pg_fix_mentions.ts`: Corrects overlapping entity mention spans.

### Release coverage reconciliation

The local ledger compares separately captured lists of EFTA identifiers within **one release**:

```bash
pnpm exec tsx scripts/reconcile-release-coverage.ts /path/to/release-snapshot.json
```

The JSON takes a `release` label and `expected`, `stored`, `catalogued` and `pageSearchable`
snapshots. Each snapshot has `ids` (an array of EFTA identifiers or PDF filenames) and `complete`
(a boolean). Use `expected: null` unless you have the complete official release manifest. Set
`complete: false` when collection was partial or a source was unavailable. Count a document as
page-searchable only after confirming the relevant public, mapped page text is in the page index.

A repeated ID counts once within a release. Compare release occurrences separately. This report
does not hash source bytes, determine rights or publish the output. Supply only files whose
identity and release you have already verified. An empty scope or failed check is not evidence of
100% coverage. The output distinguishes missing from both sources, stored but uncatalogued,
catalogued with no local source match, and catalogued but not page-searchable.

### Evidence passage backfill

`pnpm passages:backfill` materializes at most 250 passages by default. Use the returned
`resumeAfterId` value with `--after-id` for the next bounded run. A bounded run reports
`complete: true` only when an exhaustion check finds no later eligible sentence.

```bash
pnpm passages:backfill -- --dry-run --limit 250
pnpm passages:backfill -- --limit 1000 --after-id 123456
pnpm passages:backfill -- --all
```

Only the explicit `--all` form removes the row limit. The passage table keeps source SHA-256
values separate from the deterministic document revision hash used to build citations.

---
