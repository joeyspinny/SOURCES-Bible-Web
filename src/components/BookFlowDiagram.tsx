import React, { useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import type { BookAnalysis, FlowLink, FlowNode, Manuscript } from '../types/bible';
import { getTraditionColor, getTraditionLabel } from '../constants/traditions';
import { assetUrl } from '../utils/assetUrl';

export interface BookFlowDiagramProps {
  book: BookAnalysis;
  manuscriptsById: Record<string, Manuscript>;
  onSelectManuscript: (manuscriptId: string) => void;
}

interface PositionedNode {
  node: FlowNode;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

interface PositionedLink {
  link: FlowLink;
  sourceNode: PositionedNode;
  targetNode: PositionedNode;
  sy0: number;
  sy1: number;
  ty0: number;
  ty1: number;
  color: string;
}

const STAGE_HEADERS: Array<{ stage: 1 | 2 | 3 | 4; title: string; subtitle: string }> = [
  { stage: 1, title: '1. Ancient Scrolls & Codices', subtitle: 'Extant physical witnesses' },
  { stage: 2, title: '2. Critical Text & Assumptions', subtitle: 'Consolidated base & variants' },
  { stage: 3, title: '3. Translation Lineage', subtitle: 'English transmission chain' },
  { stage: 4, title: '4. ESV English Text', subtitle: 'Published rendering & notes' },
];

const SVG_WIDTH = 1060;
const HEADER_HEIGHT = 56;
const BOTTOM_PAD = 24;
const NODE_WIDTH = 186;
const STAGE_X: Record<1 | 2 | 3 | 4, number> = {
  1: 24,
  2: 298,
  3: 572,
  4: 848,
};

function buildAdjacency(links: FlowLink[]): {
  forward: Record<string, string[]>;
  backward: Record<string, string[]>;
} {
  const forward: Record<string, string[]> = {};
  const backward: Record<string, string[]> = {};
  for (const link of links) {
    if (!forward[link.source]) forward[link.source] = [];
    forward[link.source].push(link.target);
    if (!backward[link.target]) backward[link.target] = [];
    backward[link.target].push(link.source);
  }
  return { forward, backward };
}

function collectConnectedNodes(
  startId: string,
  forward: Record<string, string[]>,
  backward: Record<string, string[]>
): Set<string> {
  const visited = new Set<string>([startId]);
  const walk = (id: string, adj: Record<string, string[]>) => {
    for (const next of adj[id] ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        walk(next, adj);
      }
    }
  };
  walk(startId, forward);
  walk(startId, backward);
  return visited;
}

export const BookFlowDiagram: React.FC<BookFlowDiagramProps> = ({
  book,
  manuscriptsById,
  onSelectManuscript,
}) => {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredLinkKey, setHoveredLinkKey] = useState<string | null>(null);

  const layout = useMemo(() => {
    const rawNodes = book.flowDiagram.nodes;
    const rawLinks = book.flowDiagram.links;

    const nodesByStage: Record<1 | 2 | 3 | 4, FlowNode[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
    };
    for (const node of rawNodes) {
      nodesByStage[node.stage].push(node);
    }

    const stageGap = 14;
    const computeNodeHeight = (node: FlowNode, stageCount: number): number => {
      const baseScale = stageCount <= 2 ? 1.55 : stageCount <= 4 ? 1.05 : 0.72;
      const weighted = 34 + Math.min(72, Math.max(0, node.weight) * 0.75) * baseScale;
      return Math.round(Math.max(42, Math.min(118, weighted)));
    };

    const columnHeights: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    const nodeHeights = new Map<string, number>();

    ([1, 2, 3, 4] as const).forEach((stage) => {
      const list = nodesByStage[stage];
      let total = 0;
      list.forEach((node, idx) => {
        const h = computeNodeHeight(node, list.length);
        nodeHeights.set(node.id, h);
        total += h + (idx > 0 ? stageGap : 0);
      });
      columnHeights[stage] = total;
    });

    const maxColHeight = Math.max(240, ...Object.values(columnHeights));
    const svgHeight = HEADER_HEIGHT + maxColHeight + BOTTOM_PAD;

    const positionedById: Record<string, PositionedNode> = {};
    const positionedNodes: PositionedNode[] = [];

    ([1, 2, 3, 4] as const).forEach((stage) => {
      const list = nodesByStage[stage];
      const colHeight = columnHeights[stage];
      let currentY = HEADER_HEIGHT + Math.max(0, (maxColHeight - colHeight) / 2);

      for (const node of list) {
        const height = nodeHeights.get(node.id) ?? 48;
        const color = node.isAssumption
          ? '#B34B3A'
          : getTraditionColor(node.tradition);
        const placed: PositionedNode = {
          node,
          x: STAGE_X[stage],
          y: currentY,
          width: NODE_WIDTH,
          height,
          color,
        };
        positionedById[node.id] = placed;
        positionedNodes.push(placed);
        currentY += height + stageGap;
      }
    });

    // Compute outgoing and incoming sums per node for clean Sankey stacking
    const outgoingSum: Record<string, number> = {};
    const incomingSum: Record<string, number> = {};
    for (const link of rawLinks) {
      const w = Math.max(1, link.value);
      outgoingSum[link.source] = (outgoingSum[link.source] ?? 0) + w;
      incomingSum[link.target] = (incomingSum[link.target] ?? 0) + w;
    }

    const outOffset: Record<string, number> = {};
    const inOffset: Record<string, number> = {};

    // Sort links by target Y then source Y to minimize ribbon crossings
    const sortedLinks = [...rawLinks].sort((a, b) => {
      const sa = positionedById[a.source];
      const sb = positionedById[b.source];
      const ta = positionedById[a.target];
      const tb = positionedById[b.target];
      return (sa?.y ?? 0) - (sb?.y ?? 0) || (ta?.y ?? 0) - (tb?.y ?? 0);
    });

    const positionedLinks: PositionedLink[] = [];
    for (const link of sortedLinks) {
      const sourceNode = positionedById[link.source];
      const targetNode = positionedById[link.target];
      if (!sourceNode || !targetNode) continue;

      const w = Math.max(1, link.value);
      const srcTotal = Math.max(1, outgoingSum[link.source] ?? w);
      const tgtTotal = Math.max(1, incomingSum[link.target] ?? w);

      const srcBandPadding = Math.min(8, sourceNode.height * 0.14);
      const tgtBandPadding = Math.min(8, targetNode.height * 0.14);

      const srcUsable = Math.max(12, sourceNode.height - srcBandPadding * 2);
      const tgtUsable = Math.max(12, targetNode.height - tgtBandPadding * 2);

      const srcThickness = Math.max(3, (w / srcTotal) * srcUsable);
      const tgtThickness = Math.max(3, (w / tgtTotal) * tgtUsable);

      const sStart = sourceNode.y + srcBandPadding + (outOffset[link.source] ?? 0);
      const tStart = targetNode.y + tgtBandPadding + (inOffset[link.target] ?? 0);

      outOffset[link.source] = (outOffset[link.source] ?? 0) + srcThickness;
      inOffset[link.target] = (inOffset[link.target] ?? 0) + tgtThickness;

      const color =
        link.isAssumption || sourceNode.node.isAssumption || targetNode.node.isAssumption
          ? '#B34B3A'
          : sourceNode.color;

      positionedLinks.push({
        link,
        sourceNode,
        targetNode,
        sy0: sStart,
        sy1: Math.min(sourceNode.y + sourceNode.height - 2, sStart + srcThickness),
        ty0: tStart,
        ty1: Math.min(targetNode.y + targetNode.height - 2, tStart + tgtThickness),
        color,
      });
    }

    const adjacency = buildAdjacency(rawLinks);

    return {
      svgHeight,
      positionedNodes,
      positionedLinks,
      positionedById,
      adjacency,
    };
  }, [book.flowDiagram.links, book.flowDiagram.nodes]);

  const highlightedNodeIds = useMemo(() => {
    if (hoveredNodeId) {
      return collectConnectedNodes(
        hoveredNodeId,
        layout.adjacency.forward,
        layout.adjacency.backward
      );
    }
    if (hoveredLinkKey) {
      const match = layout.positionedLinks.find(
        (pl, idx) => `${pl.link.source}->${pl.link.target}-${idx}` === hoveredLinkKey
      );
      if (match) {
        return new Set([match.link.source, match.link.target]);
      }
    }
    return null;
  }, [hoveredLinkKey, hoveredNodeId, layout.adjacency, layout.positionedLinks]);

  const activeNodeInfo = hoveredNodeId ? layout.positionedById[hoveredNodeId]?.node ?? null : null;
  const activeLinkInfo = useMemo(() => {
    if (!hoveredLinkKey) return null;
    return (
      layout.positionedLinks.find(
        (pl, idx) => `${pl.link.source}->${pl.link.target}-${idx}` === hoveredLinkKey
      ) ?? null
    );
  }, [hoveredLinkKey, layout.positionedLinks]);

  const witnessThumbnails = useMemo(() => {
    const witnesses = book.manuscriptIds
      .map((id) => manuscriptsById[id])
      .filter((ms): ms is Manuscript => Boolean(ms));
    // Prioritize manuscripts with actual local plates first, preserving chronological/list order within each group
    const withImages = witnesses.filter((m) => Boolean(m.imagePath));
    const withoutImages = witnesses.filter((m) => !m.imagePath);
    return [...withImages, ...withoutImages].slice(0, 8);
  }, [book.manuscriptIds, manuscriptsById]);

  const truncate = (text: string, max: number) =>
    text.length > max ? `${text.slice(0, max - 1)}…` : text;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        style={{
          background: 'var(--bg-parchment)',
          border: '1px solid var(--rule-hairline)',
          borderRadius: 'var(--radius-md)',
          overflowX: 'auto',
        }}
      >
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${layout.svgHeight}`}
          style={{ width: '100%', minWidth: 780, height: 'auto', display: 'block' }}
          role="img"
          aria-label={`Four-stage manuscript and translation provenance flow for ${book.name}`}
        >
          {/* Stage column guide rules & headers */}
          {STAGE_HEADERS.map((col) => {
            const x = STAGE_X[col.stage];
            return (
              <g key={col.stage}>
                {col.stage > 1 && (
                  <line
                    x1={x - 42}
                    y1={14}
                    x2={x - 42}
                    y2={layout.svgHeight - 14}
                    stroke="#E5DDD0"
                    strokeWidth={1}
                    strokeDasharray="3 4"
                  />
                )}
                <text
                  x={x}
                  y={24}
                  fill="#1E1B18"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                  letterSpacing="0.03em"
                >
                  {col.title}
                </text>
                <text
                  x={x}
                  y={40}
                  fill="#6B6054"
                  fontSize="10.5"
                  fontFamily="Inter, sans-serif"
                >
                  {col.subtitle}
                </text>
              </g>
            );
          })}

          {/* Sankey Ribbons */}
          <g>
            {layout.positionedLinks.map((pl, idx) => {
              const linkKey = `${pl.link.source}->${pl.link.target}-${idx}`;
              const sx = pl.sourceNode.x + pl.sourceNode.width;
              const tx = pl.targetNode.x;
              const cx = (sx + tx) / 2;

              const pathD = [
                `M ${sx} ${pl.sy0}`,
                `C ${cx} ${pl.sy0}, ${cx} ${pl.ty0}, ${tx} ${pl.ty0}`,
                `L ${tx} ${pl.ty1}`,
                `C ${cx} ${pl.ty1}, ${cx} ${pl.sy1}, ${sx} ${pl.sy1}`,
                'Z',
              ].join(' ');

              const isExactLinkHovered = hoveredLinkKey === linkKey;
              const isConnected =
                isExactLinkHovered ||
                (highlightedNodeIds !== null &&
                  highlightedNodeIds.has(pl.link.source) &&
                  highlightedNodeIds.has(pl.link.target));
              const isDimmed =
                (hoveredNodeId !== null || hoveredLinkKey !== null) && !isConnected;

              const fillOpacity = isConnected ? 0.52 : isDimmed ? 0.06 : 0.22;

              return (
                <path
                  key={linkKey}
                  d={pathD}
                  fill={pl.color}
                  fillOpacity={fillOpacity}
                  stroke={pl.link.isAssumption ? '#B34B3A' : pl.color}
                  strokeOpacity={isConnected ? 0.72 : pl.link.isAssumption ? 0.45 : 0.14}
                  strokeWidth={pl.link.isAssumption ? 1.25 : 0.6}
                  strokeDasharray={pl.link.isAssumption ? '4 3' : undefined}
                  style={{ transition: 'fill-opacity 150ms ease, stroke-opacity 150ms ease', cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredLinkKey(linkKey)}
                  onMouseLeave={() => setHoveredLinkKey(null)}
                />
              );
            })}
          </g>

          {/* Stage Nodes */}
          <g>
            {layout.positionedNodes.map((pn) => {
              const { node } = pn;
              const ms = node.manuscriptId ? manuscriptsById[node.manuscriptId] : undefined;
              const isHighlighted =
                highlightedNodeIds === null || highlightedNodeIds.has(node.id);
              const isActive = hoveredNodeId === node.id;

              return (
                <g
                  key={node.id}
                  style={{
                    cursor: ms ? 'pointer' : 'default',
                    opacity: isHighlighted ? 1 : 0.34,
                    transition: 'opacity 150ms ease',
                  }}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  onClick={() => {
                    if (ms) onSelectManuscript(ms.id);
                  }}
                >
                  <rect
                    x={pn.x}
                    y={pn.y}
                    width={pn.width}
                    height={pn.height}
                    rx={5}
                    fill="#FCFAF6"
                    stroke={isActive ? '#1E1B18' : node.isAssumption ? '#B34B3A' : '#D5CCB9'}
                    strokeWidth={isActive ? 1.5 : 1}
                    strokeDasharray={node.isAssumption ? '4 2.5' : undefined}
                  />
                  <rect
                    x={pn.x}
                    y={pn.y}
                    width={4}
                    height={pn.height}
                    rx={2}
                    fill={pn.color}
                  />
                  <text
                    x={pn.x + 11}
                    y={pn.y + 18}
                    fill="#1E1B18"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="Inter, sans-serif"
                  >
                    {truncate(node.label, 24)}
                  </text>
                  {node.sublabel && (
                    <text
                      x={pn.x + 11}
                      y={pn.y + 33}
                      fill="#6B6054"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {truncate(node.sublabel, 27)}
                    </text>
                  )}
                  {ms && pn.height >= 48 && (
                    <text
                      x={pn.x + 11}
                      y={pn.y + pn.height - 8}
                      fill="#2F4F6F"
                      fontSize="9.5"
                      fontWeight="500"
                      fontFamily="Inter, sans-serif"
                    >
                      Inspect {ms.siglum} →
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Steady Archival Caption / Path Inspector Bar */}
      <div
        style={{
          padding: '11px 14px',
          background: 'var(--bg-parchment)',
          border: '1px solid var(--rule-hairline)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.84rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          minHeight: 44,
        }}
      >
        {activeNodeInfo ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span
                className="legend-swatch"
                style={{
                  backgroundColor: activeNodeInfo.isAssumption
                    ? '#B34B3A'
                    : getTraditionColor(activeNodeInfo.tradition),
                }}
              />
              <strong>{activeNodeInfo.label}</strong>
              {activeNodeInfo.sublabel && (
                <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                  {activeNodeInfo.sublabel}
                </span>
              )}
              {activeNodeInfo.detail && (
                <span style={{ color: 'var(--ink-secondary)' }}>— {activeNodeInfo.detail}</span>
              )}
              {activeNodeInfo.isAssumption && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: 'var(--accent-assumption)',
                    fontWeight: 500,
                  }}
                >
                  <AlertTriangle size={13} /> Editorial assumption / variant choice
                </span>
              )}
            </div>
            <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              Flow weight: {activeNodeInfo.weight}%
              {activeNodeInfo.manuscriptId && manuscriptsById[activeNodeInfo.manuscriptId]
                ? ' · Click node to view plate'
                : ''}
            </span>
          </>
        ) : activeLinkInfo ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                className="legend-swatch"
                style={{ backgroundColor: activeLinkInfo.color }}
              />
              <strong>
                {activeLinkInfo.sourceNode.node.label} → {activeLinkInfo.targetNode.node.label}
              </strong>
              {activeLinkInfo.link.label && (
                <span style={{ color: 'var(--ink-secondary)' }}>({activeLinkInfo.link.label})</span>
              )}
            </div>
            <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              Share: {activeLinkInfo.link.value}%
            </span>
          </>
        ) : (
          <div style={{ color: 'var(--ink-secondary)', display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
            <span>
              Hover any stage block or ribbon to trace its connected transmission lineage. Dashed crimson paths indicate editorial assumptions or variant departures.
            </span>
            <span className="font-mono" style={{ fontSize: '0.76rem' }}>
              {book.flowDiagram.nodes.length} nodes · {book.flowDiagram.links.length} pathways
            </span>
          </div>
        )}
      </div>

      {/* Example Historical Plates Strip */}
      {witnessThumbnails.length > 0 && (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: 10,
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span className="eyebrow">
              Historical Plates Connected to {book.name} ({witnessThumbnails.length})
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              Click any witness to open full manuscript plate &amp; archive link
            </span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
              gap: 12,
            }}
          >
            {witnessThumbnails.map((ms) => (
              <button
                key={ms.id}
                type="button"
                className="manuscript-card"
                onClick={() => onSelectManuscript(ms.id)}
              >
                {ms.imagePath ? (
                  <img
                    src={assetUrl(ms.imagePath)}
                    alt={`${ms.name} (${ms.siglum})`}
                    className="manuscript-thumb"
                    style={{ aspectRatio: '16 / 10' }}
                    loading="lazy"
                  />
                ) : (
                  <div
                    className="manuscript-thumb-placeholder"
                    style={{ aspectRatio: '16 / 10', padding: 10 }}
                  >
                    <span className="siglum" style={{ fontSize: '0.74rem' }}>
                      {ms.siglum}
                    </span>
                    <span style={{ fontSize: '0.72rem', marginTop: 4 }}>{ms.dateDisplay}</span>
                  </div>
                )}
                <div className="manuscript-card-body" style={{ padding: '9px 11px 11px', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span
                      className="eyebrow"
                      style={{ fontSize: '0.64rem', color: getTraditionColor(ms.tradition) }}
                    >
                      {getTraditionLabel(ms.tradition)}
                    </span>
                    <ExternalLink size={11} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                  </div>
                  <div className="font-serif" style={{ fontSize: '1.02rem', fontWeight: 600, lineHeight: 1.2 }}>
                    {ms.name}
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)' }}>
                    {ms.siglum} · {ms.dateDisplay}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
