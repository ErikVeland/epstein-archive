/** Explicit revision-bound public-only entity projection. Approval lives in the existing provenance ledger, not document metadata or a general entity array. */
export const reviewedDocumentEntityLinksSql = `
WITH review_events AS MATERIALIZED (
  SELECT p.* FROM document_provenance_events p
  WHERE p.document_id=$1 AND p.event_type='reviewed_public_entity_projection_v1'
    AND p.actor_type='system' AND p.tool_name='Reviewed public entity projection' AND p.tool_version='1'
), current_review AS MATERIALIZED (
  SELECT p.* FROM review_events p JOIN documents d ON d.id=p.document_id
  WHERE p.file_sha256=d.content_sha256 AND p.text_sha256=d.normalized_text_sha256
), revision AS MATERIALIZED (
  SELECT p.document_id,p.file_sha256,p.text_sha256,p.metadata_json,p.output_asset_id,d.content_refined,
         p.metadata_json->>'ingest_run_id' AS ingest_run_id
  FROM current_review p JOIN documents d ON d.id=p.document_id
  JOIN ingest_runs ir ON ir.id=p.metadata_json->>'ingest_run_id'
  JOIN file_assets fa ON fa.id=p.output_asset_id
  JOIN document_assets da ON da.document_id=d.id AND da.asset_id=fa.id AND da.role='primary'
  WHERE (SELECT count(*) FROM current_review)=1 AND d.is_sensitive=true AND COALESCE(d.is_hidden,0)=0
    AND NOT EXISTS (SELECT 1 FROM document_provenance_events revoke WHERE revoke.document_id=d.id
                    AND revoke.event_type='reviewed_public_entity_projection_revoked_v1' AND revoke.file_sha256=p.file_sha256 AND revoke.text_sha256=p.text_sha256)
    AND p.file_sha256 ~ '^[0-9a-f]{64}$' AND p.text_sha256 ~ '^[0-9a-f]{64}$'
    AND p.metadata_json->>'publisher_sha256' ~ '^[0-9a-f]{64}$' AND p.source_url ~ '^https://'
    AND d.content_sha256=p.file_sha256 AND d.normalized_text_sha256=p.text_sha256
    AND d.content=d.content_refined AND encode(sha256(convert_to(d.content_refined,'UTF8')),'hex')=p.text_sha256
    AND d.source_url=p.source_url AND d.metadata_json->>'source_original_sha256'=p.metadata_json->>'publisher_sha256'
    AND d.metadata_json->>'archive_record_kind' IN ('official_report_privacy_screened_reading_copy','official_publisher_privacy_screened_reading_copy')
    AND to_jsonb(d.page_count)=p.metadata_json->'source_page_count'
    AND (NOT (p.metadata_json ? 'partial_source_pages') OR p.metadata_json->'partial_source_pages'=d.metadata_json->'partial_source_pages')
    AND ir.status='completed' AND ir.pipeline_version='privacy-screened-exact-public-entity-v1'
    AND (SELECT jsonb_agg(dp.page_number ORDER BY dp.page_number) FROM document_pages dp WHERE dp.document_id=d.id)=p.metadata_json->'retained_pages'
    AND (SELECT jsonb_agg(jsonb_build_object('page',dp.page_number,'sha256',encode(sha256(convert_to(dp.extracted_text,'UTF8')),'hex')) ORDER BY dp.page_number) FROM document_pages dp WHERE dp.document_id=d.id)=p.metadata_json->'retained_page_hashes'
    AND fa.is_derivative=1 AND fa.is_original=0 AND fa.sha256=p.file_sha256
    AND d.file_path=fa.storage_path
    AND jsonb_typeof(p.metadata_json->'approved_links')='array'
), reviewed_links AS MATERIALIZED (
  SELECT r.*,l.value AS item FROM revision r CROSS JOIN LATERAL jsonb_array_elements(r.metadata_json->'approved_links') l
), eligible AS (
  SELECT e.id::text AS id, e.full_name AS name, item->>'entity_type' AS "entityType", (item->>'expected_mentions')::int AS mentions
  FROM reviewed_links l JOIN entities e ON e.id::text=l.item->>'entity_id' AND e.full_name=l.item->>'canonical_name'
    AND lower(e.entity_type)=lower(l.item->>'entity_type')
    AND COALESCE(e.junk_tier,'clean')='clean' AND COALESCE(e.quarantine_status,0)=0
    AND (e.canonical_id IS NULL OR e.canonical_id=e.id)
  WHERE item->>'entity_type' IN ('Person','Organization','Institution')
    AND item->>'identity_evidence_url' ~ '^https://'
    AND CASE WHEN jsonb_typeof(item->'expected_mentions')='number' AND item->>'expected_mentions' ~ '^[1-9][0-9]{0,7}$'
      THEN (item->>'expected_mentions')::int ELSE NULL END=(SELECT count(*) FROM entity_mentions em
      JOIN document_pages dp ON dp.document_id=em.document_id AND dp.page_number=em.page_number
      WHERE em.document_id=l.document_id AND em.entity_id=e.id AND em.ingest_run_id=l.ingest_run_id
        AND em.mention_type='explicit_text' AND em.mention_context=em.surface_text
        AND em.start_offset>=0 AND em.end_offset>em.start_offset
        AND substring(l.content_refined FROM em.start_offset+1 FOR em.end_offset-em.start_offset)=em.surface_text
        AND strpos(dp.extracted_text,em.surface_text)>0
        AND lower(regexp_replace(em.surface_text,'\\s+',' ','g'))=lower(e.full_name))
), verified AS (
 SELECT r.* FROM revision r WHERE jsonb_array_length(r.metadata_json->'approved_links')=(SELECT count(*) FROM eligible)
 AND (SELECT count(*) FROM eligible)=(SELECT count(DISTINCT id) FROM eligible)
 AND (SELECT coalesce(sum(mentions),0) FROM eligible)=(SELECT count(*) FROM entity_mentions em WHERE em.document_id=r.document_id AND em.ingest_run_id=r.ingest_run_id)
)
SELECT EXISTS(SELECT 1 FROM review_events) AS "explicitReview", EXISTS(SELECT 1 FROM verified) AS reviewed,
CASE WHEN EXISTS(SELECT 1 FROM verified) THEN coalesce((SELECT jsonb_agg(to_jsonb(eligible) ORDER BY mentions DESC,id) FROM eligible),'[]'::jsonb) ELSE '[]'::jsonb END AS links`;
