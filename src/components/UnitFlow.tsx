/**
 * UnitFlow - Visual representation of units traveling between nodes
 * Animated dots moving along the data link path (2D top-down view)
 */

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Mesh } from 'three';
import { DataLink, FACTION_COLOR_HEX } from '../domain';

interface UnitFlowProps {
    /** The DataLink entity representing this transfer */
    dataLink: DataLink;
    /** Callback when the transfer completes */
    onComplete?: (dataLink: DataLink) => void;
}

/**
 * UnitFlow Component
 * Visualizes units traveling between nodes with animated dots (2D view)
 */
export function UnitFlow({ dataLink, onComplete }: UnitFlowProps) {
    const meshRef = useRef<Mesh>(null);
    const trailMeshRef = useRef<Mesh>(null);

    const color = FACTION_COLOR_HEX[dataLink.faction];

    // Update position and check for completion
    useFrame((_, delta) => {
        // Update the data link progress
        const justCompleted = dataLink.update(delta);

        if (justCompleted && onComplete) {
            onComplete(dataLink);
            return;
        }

        // Get current position (2D: x and z)
        const currentPos = dataLink.currentPosition;

        if (meshRef.current) {
            meshRef.current.position.set(currentPos.x, 0.08, currentPos.z);

            // Pulsing scale
            const pulse = 1 + Math.sin(Date.now() * 0.01) * 0.2;
            const size = 0.08 + (dataLink.unitCount / 100) * 0.1;
            meshRef.current.scale.set(size * pulse, size * pulse, 1);
        }

        // Trail effect - slightly behind
        if (trailMeshRef.current) {
            const trailProgress = Math.max(0, dataLink.progress - 0.1);
            const trailPos = {
                x: dataLink.sourcePosition.x + (dataLink.targetPosition.x - dataLink.sourcePosition.x) * trailProgress,
                z: dataLink.sourcePosition.z + (dataLink.targetPosition.z - dataLink.sourcePosition.z) * trailProgress,
            };
            trailMeshRef.current.position.set(trailPos.x, 0.06, trailPos.z);
        }
    });

    // Don't render if complete
    if (dataLink.isComplete) {
        return null;
    }

    const startPos = dataLink.currentPosition;

    return (
        <group>
            {/* Trail mesh (slightly behind) */}
            <mesh
                ref={trailMeshRef}
                position={[startPos.x, 0.06, startPos.z]}
                rotation={[-Math.PI / 2, 0, 0]}
            >
                <circleGeometry args={[0.06, 12]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.4}
                />
            </mesh>

            {/* Main unit indicator */}
            <mesh
                ref={meshRef}
                position={[startPos.x, 0.08, startPos.z]}
                rotation={[-Math.PI / 2, 0, 0]}
            >
                <circleGeometry args={[0.1, 16]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.9}
                />
            </mesh>

            {/* Unit count label */}
            <mesh
                position={[startPos.x, 0.12, startPos.z]}
                rotation={[-Math.PI / 2, 0, 0]}
            >
                <ringGeometry args={[0.12, 0.15, 16]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.5}
                />
            </mesh>
        </group>
    );
}
