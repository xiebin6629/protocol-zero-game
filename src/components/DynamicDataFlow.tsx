/**
 * DynamicDataFlow - Moving neon pulse effect on connection lines
 * Pulse speed correlates with transfer speed multiplier
 */

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { useGameStore } from '../state';
import { FACTION_COLOR_HEX, Faction, PROTOCOL_SETTINGS } from '../domain';

interface PulseParticle {
    progress: number;
    speed: number;
    sourceId: string;
    targetId: string;
}

/**
 * DynamicDataFlow Component
 * Renders animated pulses along connection lines
 */
export function DynamicDataFlow() {
    const globalMap = useGameStore((state) => state.globalMap);
    const nodes = useGameStore((state) => state.nodes);
    const isRunning = useGameStore((state) => state.isRunning);

    const pulsesRef = useRef<PulseParticle[]>([]);
    const timeRef = useRef(0);

    // Build connection data with pulse positions
    const connections = useMemo(() => {
        if (!globalMap) return [];

        return globalMap.getConnections().map((connection) => {
            const sourceNode = nodes.get(connection.sourceId);
            const targetNode = nodes.get(connection.targetId);

            if (!sourceNode || !targetNode) return null;

            // Determine if this is an active connection (same faction, not neutral)
            const isActive =
                sourceNode.faction === targetNode.faction &&
                sourceNode.faction !== Faction.NEUTRAL;

            // Get speed multiplier based on protocol
            const speedMult = isActive
                ? PROTOCOL_SETTINGS[sourceNode.protocol].speedMultiplier
                : 0.5;

            return {
                id: `${connection.sourceId}_${connection.targetId}`,
                source: { x: sourceNode.position.x, z: sourceNode.position.z },
                target: { x: targetNode.position.x, z: targetNode.position.z },
                color: isActive ? FACTION_COLOR_HEX[sourceNode.faction] : 0x333344,
                isActive,
                speedMult,
                faction: sourceNode.faction,
            };
        }).filter(Boolean);
    }, [globalMap, nodes]);

    // Update pulse positions
    useFrame((_, delta) => {
        if (!isRunning) return;

        timeRef.current += delta;

        // Spawn new pulses periodically for active connections
        connections.forEach((conn) => {
            if (!conn || !conn.isActive) return;

            // Check if we should spawn a pulse (every 2-4 seconds based on speed)
            const spawnInterval = 3 / conn.speedMult;
            const shouldSpawn = Math.random() < delta / spawnInterval;

            if (shouldSpawn && pulsesRef.current.filter(p => p.sourceId === conn.id).length < 3) {
                pulsesRef.current.push({
                    progress: 0,
                    speed: 0.3 * conn.speedMult,
                    sourceId: conn.id,
                    targetId: conn.id,
                });
            }
        });

        // Update existing pulses
        pulsesRef.current = pulsesRef.current.filter((pulse) => {
            pulse.progress += delta * pulse.speed;
            return pulse.progress < 1;
        });
    });

    if (!globalMap) return null;

    return (
        <group>
            {/* Base connection lines */}
            {connections.map((conn) => conn && (
                <Line
                    key={conn.id}
                    points={[
                        [conn.source.x, -0.05, conn.source.z] as [number, number, number],
                        [conn.target.x, -0.05, conn.target.z] as [number, number, number],
                    ]}
                    color={conn.color}
                    lineWidth={conn.isActive ? 1.5 : 1}
                    transparent
                    opacity={conn.isActive ? 0.4 : 0.2}
                />
            ))}

            {/* Animated pulse particles */}
            <PulseParticles pulses={pulsesRef.current} connections={connections} />
        </group>
    );
}

/**
 * PulseParticles - Renders the moving pulse dots
 */
function PulseParticles({
    pulses,
    connections
}: {
    pulses: PulseParticle[];
    connections: Array<{
        id: string;
        source: { x: number; z: number };
        target: { x: number; z: number };
        color: number;
        isActive: boolean;
    } | null>;
}) {
    return (
        <>
            {pulses.map((pulse, index) => {
                const conn = connections.find(c => c?.id === pulse.sourceId);
                if (!conn) return null;

                // Calculate current position
                const x = conn.source.x + (conn.target.x - conn.source.x) * pulse.progress;
                const z = conn.source.z + (conn.target.z - conn.source.z) * pulse.progress;

                // Fade out at edges
                const opacity = Math.sin(pulse.progress * Math.PI);

                return (
                    <mesh
                        key={`${pulse.sourceId}_${index}`}
                        position={[x, 0.02, z]}
                        rotation={[-Math.PI / 2, 0, 0]}
                    >
                        <circleGeometry args={[0.08, 8]} />
                        <meshBasicMaterial
                            color={conn.color}
                            transparent
                            opacity={opacity * 0.8}
                        />
                    </mesh>
                );
            })}
        </>
    );
}
