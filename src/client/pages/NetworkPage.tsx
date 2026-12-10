import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { NetworkGraph } from '@client/components/visualizations/NetworkGraph';
import ScopedErrorBoundary from '@client/components/common/ScopedErrorBoundary';
import { Button, NativeSelect, SearchField, Skeleton, Surface } from '@client/design-system/lib';
import { apiClient } from '@client/services/apiClient';
import {
  getNetworkRoleGroup,
  getNetworkRoleProfiles,
  NETWORK_ROLE_GROUPS,
  NETWORK_ROLE_SOURCES,
  type NetworkRoleGroup,
} from '@client/features/connections/networkRoleGroups';
import type {
  EntityConnection,
  GlobalGraphResponse,
  GraphNode,
  GraphRelationship,
} from '@client/types/api';
import { analyticsEvidenceSchema } from '@shared/contracts/analyticsCoverage';
import { isExactlyBlockedEntityName } from '@shared/config/entityBlacklist';
import styles from './NetworkPage.module.css';

const NODE_LIMIT = 150;
const VISIBLE_PAIR_LIMIT = 24;

const SIGNALS = {
  financial: 'Financial',
  flight: 'Flights',
  communication: 'Communications',
  document: 'Shared mentions',
  relationship: 'Relationships',
  inferred: 'Inferred',
} as const;

type Signal = keyof typeof SIGNALS;
type SignalFilter = Signal | 'all';

interface Pair {
  key: string;
  source: GraphNode;
  target: GraphNode;
  edges: GraphRelationship[];
}

function pairKey(source: string | number, target: string | number) {
  return [String(source), String(target)].sort().join(':');
}

function getSignal(edge: GraphRelationship): Signal {
  const type = (edge.type ?? '').toLowerCase().replace(/[ -]/g, '_');
  if (
    /(?:co_?mention|co_?occurrence|shared_document)/.test(type) ||
    edge.signalType === 'document'
  ) {
    return 'document';
  }
  if (edge.signalType === 'financial' || /financial|transaction/.test(type)) return 'financial';
  if (edge.signalType === 'flight' || /flight|travel/.test(type)) return 'flight';
  if (edge.signalType === 'communication' || /communication|email/.test(type))
    return 'communication';
  return edge.signalType === 'inferred' || type.includes('infer') ? 'inferred' : 'relationship';
}

function isInferred(edge: GraphRelationship) {
  return edge.classification === 'INFERRED' || getSignal(edge) === 'inferred';
}

function matchesSignal(edge: GraphRelationship, signal: SignalFilter) {
  return (
    signal === 'all' || getSignal(edge) === signal || (signal === 'inferred' && isInferred(edge))
  );
}

function groupPairs(graph: GlobalGraphResponse) {
  const nodes = new Map(
    graph.nodes
      .filter((node) => /^[1-9]\d*$/.test(node.id) && !isExactlyBlockedEntityName(node.label))
      .map((node) => [node.id, node]),
  );
  const pairs = new Map<string, Pair>();
  for (const edge of graph.edges) {
    const source = nodes.get(edge.source);
    const target = nodes.get(edge.target);
    if (!source || !target || source.id === target.id) continue;
    const key = pairKey(source.id, target.id);
    const existing = pairs.get(key);
    if (existing) {
      existing.edges.push(edge);
    } else {
      pairs.set(key, { key, source, target, edges: [edge] });
    }
  }
  return { nodes, pairs: [...pairs.values()] };
}

interface ArchiveEntity {
  id: string;
  name: string;
}

async function findEntities(term: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ q: term, limit: '6' });
  const response = await apiClient.get<{ results: ArchiveEntity[] }>('/entities/search?' + params, {
    signal,
  });
  return response.results.filter((entity) => !isExactlyBlockedEntityName(entity.name));
}

async function resolvePathEntity(input: string) {
  const term = input.trim();
  if (/^[1-9]\d*$/.test(term)) return term;
  const matches = (await findEntities(term)).filter(
    (entity) => entity.name.toLowerCase() === term.toLowerCase(),
  );
  return matches.length === 1 ? String(matches[0].id) : null;
}

function focusedGraph(focus: GraphNode, connections: EntityConnection[]): GlobalGraphResponse {
  const nodes = [focus];
  const edges: GraphRelationship[] = [];
  for (const connection of connections) {
    const { entityId, entityName, entityType, signals } = connection;
    nodes.push({ id: entityId, label: entityName, type: entityType });
    for (const [signalType, count] of [
      ['financial', signals.financial.count],
      ['flight', signals.flights.count],
      ['communication', signals.communications.count],
      ['document', signals.documents.count],
    ] as const) {
      if (count > 0) edges.push({ source: focus.id, target: entityId, signalType });
    }
    if (signals.relationship.type) {
      edges.push({
        source: focus.id,
        target: entityId,
        type: signals.relationship.type,
        signalType: 'relationship',
      });
    }
  }
  return { nodes, edges };
}

function PairEvidence({ pair, onFocus }: { pair: Pair; onFocus: (id: string) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [pair.key]);
  const params = new URLSearchParams({ sourceId: pair.source.id, targetId: pair.target.id });
  const dossierParams = new URLSearchParams({ a: pair.source.id, b: pair.target.id });
  const evidence = useQuery({
    queryKey: ['connection-map-evidence', pair.key],
    queryFn: async ({ signal }) => {
      const { documents } = analyticsEvidenceSchema.parse(
        await apiClient.get('/graph/edge-evidence?' + params, { signal }),
      );
      return [...new Map(documents.map((document) => [document.documentId, document])).values()];
    },
    staleTime: 60_000,
  });
  const documents = evidence.data ?? [];
  const types = new Set(pair.edges.map(getSignal));

  return (
    <div className={styles.evidence}>
      <h3 ref={heading} tabIndex={-1}>
        {pair.source.label} and {pair.target.label}
      </h3>
      <ul className={styles.signalList} aria-label="Connection types">
        {[...types].map((type) => (
          <li key={type}>{SIGNALS[type]}</li>
        ))}
      </ul>
      {pair.edges.some(isInferred) && (
        <p className={styles.muted}>This connection includes an inference.</p>
      )}
      <div className={styles.profileLinks}>
        {[pair.source, pair.target].map((node) => (
          <span key={node.id}>
            <Link to={'/entity/' + node.id}>{node.label} profile</Link>
            <Button size="sm" variant="ghost" onClick={() => onFocus(node.id)}>
              Map {node.label}
            </Button>
          </span>
        ))}
      </div>

      <h4>Records that mention both</h4>
      {evidence.isPending ? (
        <p role="status">Loading shared records…</p>
      ) : evidence.isError ? (
        <div role="alert">
          <p>Could not load shared records.</p>
          <Button size="sm" variant="secondary" onClick={() => void evidence.refetch()}>
            Retry records
          </Button>
        </div>
      ) : documents.length ? (
        <ul className={styles.records}>
          {documents.map((document) => (
            <li key={document.documentId}>
              <Link to={'/documents?id=' + document.documentId}>{document.title}</Link>
              {document.snippet && document.snippet !== 'No snippet available' && (
                <p className={styles.snippet}>{document.snippet}</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>The archive returned no shared documents for this pair.</p>
      )}
      <Link to={'/connections?' + dossierParams}>Open connection dossier</Link>
    </div>
  );
}

interface ConnectionPath {
  id: string;
  label: string;
}

function PathFinder({ onPath }: { onPath: (ids: string[]) => void }) {
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [path, setPath] = useState<ConnectionPath[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function findPath() {
    setPending(true);
    setError(null);
    setPath(null);
    onPath([]);
    try {
      const [sourceId, targetId] = await Promise.all([
        resolvePathEntity(source),
        resolvePathEntity(target),
      ]);
      if (!sourceId || !targetId) {
        setError('Enter an exact archive name or entity ID for each end of the path.');
        return;
      }
      const params = new URLSearchParams({ source: sourceId, target: targetId });
      const result = await apiClient.get<{ path?: ConnectionPath[] }>(
        '/relationships/path?' + params,
      );
      const path = result.path ?? [];
      const nodes = path.some((node) => isExactlyBlockedEntityName(node.label)) ? [] : path;
      setPath(nodes);
      onPath(nodes.map((node) => String(node.id)));
    } catch {
      setError('Could not load the path. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <details className={styles.pathFinder}>
      <summary>Find a connection path</summary>
      <form
        className={styles.pathForm}
        onSubmit={(event) => {
          event.preventDefault();
          void findPath();
        }}
      >
        <SearchField
          aria-label="Starting entity"
          placeholder="Starting entity"
          value={source}
          onChange={(event) => setSource(event.target.value)}
          disabled={pending}
        />
        <SearchField
          aria-label="Target entity"
          placeholder="Target entity"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          disabled={pending}
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={pending || !source.trim() || !target.trim()}
        >
          {pending ? 'Finding path…' : 'Find path'}
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {path?.length === 0 && <p role="status">The archive returned no path between these names.</p>}
      {!!path?.length && (
        <ol className={styles.pathResults}>
          {path.map((node) => (
            <li key={node.id}>
              <Link to={'/entity/' + node.id}>{node.label}</Link>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

function ConnectionMap() {
  const [params, setParams] = useSearchParams();
  const groupByRole = params.get('layout') === 'roles';
  const roleParam = params.get('role') ?? '';
  const activeRole =
    groupByRole && Object.hasOwn(NETWORK_ROLE_GROUPS, roleParam)
      ? (roleParam as NetworkRoleGroup)
      : null;
  const focusParam = params.get('focus') ?? '';
  const focusId = /^[1-9]\d*$/.test(focusParam) ? focusParam : null;
  const [search, setSearch] = useState('');
  const [archiveTerm, setArchiveTerm] = useState('');
  const [signal, setSignal] = useState<SignalFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [pathIds, setPathIds] = useState<string[]>([]);
  const graph = useQuery({
    queryKey: ['globalNetwork'],
    queryFn: () => apiClient.get<GlobalGraphResponse>('/graph/global?limit=' + NODE_LIMIT),
    staleTime: 120_000,
  });
  const overview = useMemo(() => groupPairs(graph.data ?? { nodes: [], edges: [] }), [graph.data]);
  const knownFocus = focusId ? overview.nodes.get(focusId) : undefined;
  const focusEntity = useQuery({
    queryKey: ['connection-map-entity', focusId],
    queryFn: () => apiClient.getEntity(focusId!),
    enabled: !!focusId && !knownFocus,
    staleTime: 120_000,
  });
  const connectionQuery = useQuery({
    queryKey: ['connection-map-focus', focusId],
    queryFn: () => apiClient.getEntityConnections(focusId!, { limit: 100 }),
    enabled: !!focusId,
    staleTime: 120_000,
  });
  const focus = useMemo(() => {
    if (knownFocus) return knownFocus;
    if (!focusId || !focusEntity.data) return undefined;
    return {
      id: focusId,
      label: focusEntity.data.fullName || focusEntity.data.name,
      type:
        focusEntity.data.primaryRole === 'Unknown'
          ? focusEntity.data.entityType
          : focusEntity.data.primaryRole,
    };
  }, [knownFocus, focusEntity.data, focusId]);

  useEffect(() => {
    const timeout = setTimeout(() => setArchiveTerm(search.trim()), 250);
    return () => clearTimeout(timeout);
  }, [search]);
  const archiveSearch = useQuery({
    queryKey: ['connection-map-archive-search', archiveTerm],
    queryFn: ({ signal }) => findEntities(archiveTerm, signal),
    enabled: archiveTerm.length >= 2 && archiveTerm === search.trim(),
    staleTime: 60_000,
  });

  const availablePairs = useMemo(() => {
    if (!focusId) return overview.pairs;
    const nearby = overview.pairs.filter(
      ({ source, target }) => source.id === focusId || target.id === focusId,
    );
    if (!focus || !connectionQuery.data?.connections.length) return nearby;
    const extra = focusedGraph(focus, connectionQuery.data.connections);
    return groupPairs({
      nodes: [...extra.nodes, ...overview.nodes.values()],
      edges: [...extra.edges, ...nearby.flatMap(({ edges }) => edges)],
    }).pairs;
  }, [overview, focusId, focus, connectionQuery.data]);

  const matches = useMemo(() => {
    const term = search.trim().toLowerCase();
    return availablePairs.filter(
      ({ source, target, edges }) =>
        (!term ||
          [source.label, target.label].some((label) => label.toLowerCase().includes(term))) &&
        edges.some((edge) => matchesSignal(edge, signal)) &&
        (!activeRole || [source, target].some((node) => getNetworkRoleGroup(node) === activeRole)),
    );
  }, [availablePairs, search, signal, activeRole]);

  const lastPage = Math.max(0, Math.ceil(matches.length / VISIBLE_PAIR_LIMIT) - 1);
  const currentPage = Math.min(page, lastPage);
  const offset = currentPage * VISIBLE_PAIR_LIMIT;
  const pairs = useMemo(
    () => matches.slice(offset, offset + VISIBLE_PAIR_LIMIT),
    [matches, offset],
  );
  const selected = pairs.find((pair) => pair.key === selectedKey);
  const plotted = useMemo(() => {
    const visibleNodes = new Map<string, GraphNode>();
    const relationships = pairs.map((pair) => {
      visibleNodes.set(pair.source.id, pair.source);
      visibleNodes.set(pair.target.id, pair.target);
      const edge =
        (signal === 'all'
          ? pair.edges.find(
              (candidate) => getSignal(candidate) !== 'document' && !isInferred(candidate),
            )
          : pair.edges.find((candidate) => matchesSignal(candidate, signal))) ?? pair.edges[0];
      const kind = getSignal(edge);
      return {
        sourceId: pair.source.id,
        targetId: pair.target.id,
        source: pair.source.id,
        target: pair.target.id,
        type: edge.type,
        signalType: kind,
        weight: edge.weight,
        classification: isInferred(edge) ? ('INFERRED' as const) : undefined,
      };
    });
    return {
      entities: [...visibleNodes.values()].map((node) => ({
        id: node.id,
        name: node.label,
        type: node.type,
        roleGroup: groupByRole ? NETWORK_ROLE_GROUPS[getNetworkRoleGroup(node)] : undefined,
        connectionCount: node.connectionCount ?? 0,
      })),
      relationships,
    };
  }, [pairs, signal, groupByRole]);

  const highlightedIds = useMemo(() => {
    if (selected) return [selected.source.id, selected.target.id];
    return pathIds.filter((id) => plotted.entities.some((entity) => entity.id === id));
  }, [selected, pathIds, plotted]);

  function setFocus(id: string | null) {
    setSelectedKey(null);
    setPage(0);
    setSearch('');
    setPathIds([]);
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (id) next.set('focus', id);
      else next.delete('focus');
      return next;
    });
  }

  function setRoleLayout(enabled: boolean, group?: string) {
    setSelectedKey(null);
    setPage(0);
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (enabled) next.set('layout', 'roles');
      else next.delete('layout');
      if (enabled && group) next.set('role', group);
      else next.delete('role');
      return next;
    });
  }

  const roleProfiles = activeRole ? getNetworkRoleProfiles(activeRole) : [];
  const roleSource = activeRole ? NETWORK_ROLE_SOURCES[activeRole] : null;
  const pairSections = new Map<string, Pair[]>();
  for (const pair of pairs) {
    const sourceGroup = getNetworkRoleGroup(pair.source);
    const targetGroup = getNetworkRoleGroup(pair.target);
    const otherGroup = pair.target.id === focusId ? sourceGroup : targetGroup;
    const overviewGroup =
      sourceGroup === 'unclassified' ||
      (targetGroup !== 'unclassified' &&
        (pair.source.connectionCount ?? 0) > (pair.target.connectionCount ?? 0))
        ? targetGroup
        : sourceGroup;
    const group = activeRole ?? (focusId ? otherGroup : overviewGroup);
    const section = groupByRole ? NETWORK_ROLE_GROUPS[group] : '';
    const sectionPairs = pairSections.get(section);
    if (sectionPairs) sectionPairs.push(pair);
    else pairSections.set(section, [pair]);
  }

  const loading = focusId
    ? connectionQuery.isPending || (!focus && focusEntity.isPending)
    : graph.isPending;
  const failed = focusId
    ? (connectionQuery.isError && !availablePairs.length) || (!focus && focusEntity.isError)
    : graph.isError;

  function retryMap() {
    if (!focusId) void graph.refetch();
    else {
      if (!focus) void focusEntity.refetch();
      void connectionQuery.refetch();
    }
  }

  return (
    <section aria-label="Connection map" className={styles.root}>
      <header className={styles.header}>
        <div>
          <h2>{focus ? 'Connections for ' + focus.label : 'Connection map'}</h2>
          <p className={styles.muted}>
            Select a connection to see shared records. Select a name to focus the map.
          </p>
        </div>
        <div className={styles.layoutControls}>
          <Button
            size="sm"
            variant={groupByRole ? 'secondary' : 'ghost'}
            aria-pressed={groupByRole}
            onClick={() => setRoleLayout(!groupByRole)}
          >
            Group by role
          </Button>
          {focusId && (
            <Button size="sm" variant="secondary" onClick={() => setFocus(null)}>
              Back to overview
            </Button>
          )}
        </div>
      </header>
      <div className={styles.toolbar}>
        <SearchField
          aria-label="Search entities"
          rootClassName={styles.search}
          placeholder="Search entities..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setSelectedKey(null);
            setPage(0);
          }}
        />
        <div className={styles.filters} role="group" aria-label="Connection type">
          {(['all', ...Object.keys(SIGNALS)] as SignalFilter[]).map((filter) => (
            <Button
              key={filter}
              size="sm"
              className={styles.signalButton}
              variant={signal === filter ? 'secondary' : 'ghost'}
              aria-pressed={signal === filter}
              onClick={() => {
                setSignal(filter);
                setSelectedKey(null);
                setPage(0);
              }}
            >
              {filter === 'all' ? 'All signals' : SIGNALS[filter]}
            </Button>
          ))}
        </div>
      </div>
      {groupByRole && (
        <div className={styles.roleControls}>
          <NativeSelect
            aria-label="Role group"
            value={activeRole ?? ''}
            onChange={(event) => setRoleLayout(true, event.target.value)}
          >
            <option value="">All role groups</option>
            {Object.entries(NETWORK_ROLE_GROUPS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <p className={styles.muted}>
            Groups use archive roles and selected public records. Categories adapted from{' '}
            <a href="https://epstein.theleahfiles.com/">The Leah Files</a>.
          </p>
          {!!roleProfiles.length && (
            <div className={styles.archiveMatches} aria-label="Profiles in this group">
              {roleProfiles.map((profile) => (
                <Button
                  key={profile.id}
                  size="sm"
                  variant="secondary"
                  onClick={() => setFocus(profile.id)}
                >
                  Map {profile.name}
                </Button>
              ))}
              {roleSource && <a href={roleSource}>Role sources</a>}
            </div>
          )}
        </div>
      )}
      {archiveTerm.length >= 2 && archiveTerm === search.trim() && (
        <div className={styles.archiveMatches} aria-label="Archive search results">
          {archiveSearch.isPending ? (
            <p role="status" className={styles.muted}>
              Searching archive profiles…
            </p>
          ) : archiveSearch.isError ? (
            <p role="alert" className={styles.muted}>
              Could not search archive profiles.
            </p>
          ) : archiveSearch.data?.length ? (
            archiveSearch.data.map((entity) => (
              <Button
                key={entity.id}
                size="sm"
                variant="secondary"
                onClick={() => setFocus(String(entity.id))}
              >
                Map {entity.name}
              </Button>
            ))
          ) : (
            <p role="status" className={styles.muted}>
              No archive profiles match this name.
            </p>
          )}
        </div>
      )}
      <p className={styles.muted}>
        {focus
          ? 'This view shows a selection of linked entities.'
          : 'The overview samples up to ' + NODE_LIMIT + ' archive entities.'}{' '}
        Dashed lines mark shared mentions or inferences. A shared mention alone cannot establish
        contact.
      </p>

      {loading ? (
        <div role="status" aria-label="Loading connection map">
          <Skeleton height={440} />
        </div>
      ) : failed ? (
        <Surface className={styles.empty} role="alert">
          <p>Could not load the connection map.</p>
          <Button size="sm" variant="secondary" onClick={retryMap}>
            Retry map
          </Button>
        </Surface>
      ) : !pairs.length ? (
        <Surface className={styles.empty} role="status">
          <p>
            {availablePairs.length
              ? 'No connections match this view.'
              : 'The archive returned no connections.'}
          </p>
          {search || signal !== 'all' || activeRole ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setSearch('');
                setSignal('all');
                setRoleLayout(groupByRole);
              }}
            >
              Clear filters
            </Button>
          ) : null}
        </Surface>
      ) : (
        <div className={styles.layout}>
          <div className={styles.canvas}>
            <NetworkGraph
              entities={plotted.entities}
              relationships={plotted.relationships}
              highlightedNodeIds={highlightedIds}
              evidenceMode
              evidenceFocusId={focusId ?? undefined}
              onEntityClick={(node) => setFocus(String(node.id))}
              onEdgeClick={(edge) => setSelectedKey(pairKey(edge.sourceId, edge.targetId))}
            />
          </div>
          <Surface as="aside" className={styles.sidebar} aria-label="Connection records">
            {selected ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => setSelectedKey(null)}>
                  Back to pairs
                </Button>
                <PairEvidence pair={selected} onFocus={setFocus} />
              </>
            ) : (
              <>
                <h3>Connections shown</h3>
                <p className={styles.muted} role="status">
                  Showing {offset + 1}–{offset + pairs.length} of {matches.length.toLocaleString()}{' '}
                  matching pairs
                </p>
                {[...pairSections].map(([section, sectionPairs]) => (
                  <div key={section} className={styles.pairSection}>
                    {section && <h4>{section}</h4>}
                    <ul className={styles.pairs}>
                      {sectionPairs.map((pair) => (
                        <li key={pair.key}>
                          <Button
                            className={styles.pairButton}
                            variant="ghost"
                            onClick={() => setSelectedKey(pair.key)}
                          >
                            <span>
                              <strong>{pair.source.label}</strong> and{' '}
                              <strong>{pair.target.label}</strong>
                            </span>
                            <small>
                              {[
                                ...new Set(pair.edges.map((edge) => SIGNALS[getSignal(edge)])),
                              ].join(' · ')}
                            </small>
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {lastPage > 0 && (
                  <div className={styles.pairPaging} role="group" aria-label="Connection pages">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={currentPage === 0}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={currentPage === lastPage}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            )}
          </Surface>
        </div>
      )}
      <PathFinder onPath={setPathIds} />
    </section>
  );
}

export function NetworkPage() {
  return (
    <ScopedErrorBoundary>
      <ConnectionMap />
    </ScopedErrorBoundary>
  );
}

export default NetworkPage;
