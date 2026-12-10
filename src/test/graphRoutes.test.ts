import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isExactlyBlockedEntityName } from '../shared/config/entityBlacklist';
import { isJunkEntityName } from '../server/db/entityQuality';

const graph = vi.hoisted(() => ({
  getGlobalGraphNodes: vi.fn(),
  getGlobalGraphEdges: vi.fn(),
  findShortestPath: vi.fn(),
  getGraphPathNodes: vi.fn(),
  getGraphPathEdges: vi.fn(),
  getGraphCommunities: vi.fn(),
  getEdgeEvidenceDocuments: vi.fn(),
  getEdgeRelationship: vi.fn(),
}));
vi.mock('../server/db/healthQueries.js', () => graph);
vi.mock('../server/db/icebergRepository.js', () => ({ icebergRepository: {} }));

const { default: graphRoutes } = await import('../server/routes/graphRoutes.js');
function app() {
  return express().use('/api/graph', graphRoutes);
}

describe('exact OCR fragment in the graph', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('matches case and whitespace without treating New York or longer names as this fragment', () => {
    expect(isExactlyBlockedEntityName(' FLOOR   New\tYork ')).toBe(true);
    expect(isJunkEntityName('Floor New York')).toBe(true);
    expect(isExactlyBlockedEntityName('New York')).toBe(false);
    expect(isExactlyBlockedEntityName('The Floor New York Gallery')).toBe(false);
  });

  it('omits the false node and its edges, while keeping New York and real links', async () => {
    graph.getGlobalGraphNodes.mockResolvedValue([
      { id: 1, label: 'Floor  New York', type: 'location' },
      { id: 2, label: 'New York', type: 'location' },
      { id: 3, label: 'Fixture Location', type: 'location' },
    ]);
    graph.getGlobalGraphEdges.mockResolvedValue([
      { source: 1, target: 2, type: 'flight' },
      { source: 2, target: 3, type: 'flight' },
    ]);
    const response = await request(app()).get('/api/graph/global');
    expect(response.status).toBe(200);
    expect(graph.getGlobalGraphEdges).toHaveBeenCalledWith(
      expect.objectContaining({ canonicalIds: ['2', '3'] }),
    );
    expect(response.body.nodes.map((n: { label: string }) => n.label)).toEqual([
      'New York',
      'Fixture Location',
    ]);
    expect(response.body.edges).toHaveLength(1);
    expect(response.body.edges[0]).toMatchObject({ source: '2', target: '3' });
  });

  it('does not display a broken shortest path through the excluded entity', async () => {
    graph.findShortestPath.mockResolvedValue(['2', '1', '3']);
    graph.getGraphPathNodes.mockResolvedValue([
      { id: 2, label: 'New York' },
      { id: 1, label: 'Floor New York' },
      { id: 3, label: 'Fixture Location' },
    ]);
    const response = await request(app()).get('/api/graph/global?mode=path&sourceId=2&targetId=3');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ nodes: [], edges: [] });
    expect(graph.getGraphPathEdges).not.toHaveBeenCalled();
  });
});
