/**
 * ConnectionLines - Renders the connections between nodes in conquest mode
 * Shows which nodes can attack/reinforce each other (2D top-down view)
 */

import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { useGameStore } from '../state';
import { Faction } from '../domain';

/**
 * ConnectionLines Component
 * Renders lines between connected nodes based on the global map
 */
export function ConnectionLines() {
    const globalMap = useGameStore((state) => state.globalMap);
    const nodes = useGameStore((state) => state.nodes);

    // Build connection data
    const connections = useMemo(() => {
        if (!globalMap) return [];

        return globalMap.getConnections().map((connection) => {
            const sourceNode = nodes.get(connection.sourceId);
            const targetNode = nodes.get(connection.targetId);

            if (!sourceNode || !targetNode) return null;

            // Determine line color based on factions
            let color = 0x333344; // Default neutral

            if (sourceNode.faction === targetNode.faction) {
                // Same faction - use earthy road color
                color = 0x887766;
            } else if (
                sourceNode.faction === Faction.NEUTRAL ||
                targetNode.faction === Faction.NEUTRAL
            ) {
                // One is neutral - dusty road
                color = 0x776655;
            } else {
                // Contested - worn road
                color = 0x665544;
            }

            // 2D top-down: use x and z, y is fixed at ground level
            return {
                id: `${connection.sourceId}_${connection.targetId}`,
                points: [
                    [sourceNode.position.x, 0.12, sourceNode.position.z] as [number, number, number],
                    [targetNode.position.x, 0.12, targetNode.position.z] as [number, number, number],
                ],
                color: color,
                sameFaction: sourceNode.faction === targetNode.faction,
            };
        }).filter(Boolean);
    }, [globalMap, nodes]);

    if (!globalMap) return null;

    // User requested to hide lines
    return null;

    return (
        <group>
            {connections.map((conn) => conn && (
                <group key={conn.id}>
                    {/* Road base */}
                    <Line
                        points={conn.points}
                        color={conn.color}
                        lineWidth={12} // Slightly wider for Hex grid
                        transparent
                        opacity={0.5}
                    />

                    {/* Road texture/detail */}
                    <Line
                        points={conn.points}
                        color={0x443322}
                        lineWidth={2}
                        transparent
                        opacity={0.2}
                        dashed
                        dashSize={0.5}
                        gapSize={0.5}
                    />
                </group>
            ))}
        </group>
    );
}
