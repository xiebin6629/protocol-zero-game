/**
 * DragLine - Visual indicator showing the drag path from source node to cursor
 * Renders a glowing line during drag-to-attack interaction (2D top-down view)
 */

import { useRef } from 'react';
import { Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { NodePosition } from '../domain';
import { FACTION_COLOR_HEX } from '../domain';
import type { Faction } from '../domain';

interface DragLineProps {
    /** Starting position (source node) */
    startPosition: NodePosition;
    /** End position (current pointer or target node) */
    endPosition: NodePosition;
    /** Faction color to use */
    faction: Faction;
    /** Whether currently dragging over a valid target */
    isValidTarget?: boolean;
}

/**
 * DragLine Component
 * Renders a visually appealing line during drag interactions (2D view)
 */
export function DragLine({
    startPosition,
    endPosition,
    faction,
    isValidTarget = false
}: DragLineProps) {
    const pulseRef = useRef(0);

    // Animate the line
    useFrame((_, delta) => {
        pulseRef.current += delta * 5;
    });

    const color = FACTION_COLOR_HEX[faction];

    // 2D top-down: use x and z, y is fixed
    const points: [number, number, number][] = [
        [startPosition.x, 0.05, startPosition.z],
        [endPosition.x, 0.05, endPosition.z],
    ];

    // Calculate dash properties for animation effect
    const dashScale = isValidTarget ? 1.5 : 1;

    return (
        <group>
            {/* Main drag line */}
            <Line
                points={points}
                color={color}
                lineWidth={isValidTarget ? 4 : 2}
                dashed
                dashScale={dashScale}
                dashSize={0.3}
                gapSize={0.1}
                transparent
                opacity={isValidTarget ? 1 : 0.8}
            />

            {/* Glow effect line (wider, more transparent) */}
            <Line
                points={points}
                color={color}
                lineWidth={isValidTarget ? 8 : 4}
                transparent
                opacity={0.2}
            />

            {/* End point indicator (flat disc) */}
            <mesh
                position={[endPosition.x, 0.02, endPosition.z]}
                rotation={[-Math.PI / 2, 0, 0]}
            >
                <circleGeometry args={[0.15, 16]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={isValidTarget ? 1 : 0.6}
                />
            </mesh>
        </group>
    );
}
