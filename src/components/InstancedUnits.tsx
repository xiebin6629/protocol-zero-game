import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { InstancedMesh, Object3D, Color, CylinderGeometry, MeshStandardMaterial } from 'three';
import { useGameStore } from '../state';
import { FACTION_COLOR_HEX, Faction } from '../domain';

const MAX_INSTANCES = 5000;
const UNIT_SIZE = 0.1; // Reverted to original per request

/**
 * InstancedUnits Component
 * Renders individual circular units with spaced formations and VFX
 */
export function InstancedUnits() {
    const dataLinks = useGameStore((state) => state.dataLinks);
    const handleDataLinkComplete = useGameStore((state) => state.handleDataLinkComplete);
    const processUnitArrivals = useGameStore((state) => state.processUnitArrivals);

    // Refs for each faction's mesh
    const meshRefs = useRef<Record<string, InstancedMesh>>({});
    const dummy = useMemo(() => new Object3D(), []);

    // Create materials for all factions
    const materials = useMemo(() => {
        const mats: Record<string, MeshStandardMaterial> = {};
        Object.values(Faction).forEach(faction => {
            // Base material should be WHITE so instanceColor takes full effect
            // Multiplicative blending: White * InstanceColor = InstanceColor
            mats[faction] = new MeshStandardMaterial({
                color: 0xffffff,
                emissive: 0xffffff,
                emissiveIntensity: 0.2, // Lower intensity for base, higher in instance color if supported? No, standard material emissive is per-mesh.
                metalness: 0.7,
                roughness: 0.3
            });
        });
        return mats;
    }, []);

    // Circular Geometry (Cylinder)
    const geometry = useMemo(() => new CylinderGeometry(UNIT_SIZE, UNIT_SIZE, 0.3, 12), []);

    useFrame((state, delta) => {
        const links = Array.from(dataLinks.values());
        const time = state.clock.getElapsedTime();
        const nowMs = Date.now();

        // Track instance count per faction
        const indices: Record<string, number> = {};
        Object.values(Faction).forEach(f => indices[f] = 0);

        links.forEach((link) => {
            if (link.isComplete) return;

            // Step 1: Process logical arrivals (tick-based)
            const newlyArrived = link.update(delta);
            if (newlyArrived > 0) {
                processUnitArrivals(link, newlyArrived);
            }

            // Step 2: Check for completion
            if (link.isComplete) {
                handleDataLinkComplete(link);
                return;
            }

            const faction = link.faction;
            const mesh = meshRefs.current[faction];

            // Hit effect logic
            const timeSinceHit = nowMs - link.lastDamageTime;
            const isHit = timeSinceHit < 400;

            // Pre-calculate perpendicular vector for formation
            const dx = link.targetPosition.x - link.sourcePosition.x;
            const dz = link.targetPosition.z - link.sourcePosition.z;
            const len = Math.sqrt(dx * dx + dz * dz);
            const perpX = -dz / len;
            const perpZ = dx / len;

            // Formation Settings
            const UNITS_PER_ROW = 5;
            const ROW_SPACING = 0.4; // Lateral spacing between units

            // VISIBILITY CHECK (Fog of War)
            // Only render units if the path is connected to a visible node
            const visibleNodeIds = useGameStore.getState().visibleNodeIds;
            const isVisible = visibleNodeIds.includes(link.sourceId) || visibleNodeIds.includes(link.targetId);

            if (!isVisible) return;

            // Step 3: Render only units that haven't arrived yet
            const currentUnits = Math.ceil(link.unitCountActual);
            // Stagger rows instead of individual units to keep density high
            // We use link.progressStagger * UNITS_PER_ROW to maintain the same flow Rate roughly
            const rowProgressStagger = link.progressStagger * UNITS_PER_ROW;

            for (let i = 0; i < currentUnits; i++) {
                // Important: units 0 to (link.unitsArrivedCount - 1) have already arrived
                if (i < link.unitsArrivedCount) continue;

                const rowIndex = Math.floor(i / UNITS_PER_ROW);
                const colIndex = i % UNITS_PER_ROW;

                // Calculate individual progress for remaining units
                // Units in the same row share the same progress
                const individualProgress = link.progress - (rowIndex * rowProgressStagger);

                // Only render if the unit has "left the city"
                if (individualProgress <= 0) continue;
                // If individualProgress >= 1, it technically "hit" the city this frame or previously
                // We skip rendering here to let the logical arrival handle it
                if (individualProgress >= 1) continue;

                const index = indices[faction]++;
                if (!mesh || index >= MAX_INSTANCES) break;

                const unitPos = link.getPositionAt(individualProgress);

                // Formation Offset
                // Center the column: -2, -1, 0, 1, 2 for 5 units
                const centerOffset = (UNITS_PER_ROW - 1) / 2;
                const offsetMagnitude = (colIndex - centerOffset) * ROW_SPACING;

                // Apply offset perpendicular to path
                unitPos.x += perpX * offsetMagnitude;
                unitPos.z += perpZ * offsetMagnitude;

                const bobbing = Math.abs(Math.sin(time * 8 + i * 0.5)) * 0.05;

                dummy.position.set(unitPos.x, 0.25 + bobbing, unitPos.z);

                // Rotation based on movement direction
                const nextPos = link.getPositionAt(Math.min(1, individualProgress + 0.01));
                const angle = Math.atan2(nextPos.x - unitPos.x, nextPos.z - unitPos.z);
                dummy.rotation.set(0, angle, 0);

                dummy.scale.set(1.5, 1.5, 1.5);
                dummy.updateMatrix();
                mesh.setMatrixAt(index, dummy.matrix);

                // Flash Red on hit logic - simplified: if hit, flash white/bright? or keep standard color?
                // Actually, standard behavior for "Hit" usually means flashing White or Red.
                // Since units are already colored, flashing White (0xFFFFFF) is better for visibility.
                // Flash White on hit - ONLY for the front row (soldiers taking damage)
                // i=0 is the front-most unit. We flash the first 5 units (one row).
                if (isHit && i < 5 && Math.sin(timeSinceHit * 0.05) > 0) {
                    mesh.setColorAt(index, new Color(0xffffff));
                } else {
                    // Reset to base faction color
                    // Use the hex directly since material is white
                    mesh.setColorAt(index, new Color(FACTION_COLOR_HEX[faction as Faction]));
                }
            }
        });

        // Update all meshes
        Object.values(Faction).forEach(faction => {
            const mesh = meshRefs.current[faction];
            if (mesh) {
                const count = indices[faction] || 0;
                // Hide unused instances
                for (let i = count; i < MAX_INSTANCES; i++) {
                    dummy.position.set(0, -100, 0);
                    dummy.updateMatrix();
                    mesh.setMatrixAt(i, dummy.matrix);
                }
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            }
        });
    });

    useEffect(() => {
        return () => {
            geometry.dispose();
            Object.values(materials).forEach(m => m.dispose());
        };
    }, [geometry, materials]);

    return (
        <>
            {Object.values(Faction).map(faction => (
                <instancedMesh
                    key={faction}
                    ref={el => meshRefs.current[faction] = el!}
                    args={[geometry, materials[faction], MAX_INSTANCES]}
                    frustumCulled={false}
                >
                    <instancedBufferAttribute attach="instanceColor" args={[new Float32Array(MAX_INSTANCES * 3), 3]} />
                </instancedMesh>
            ))}
        </>
    );
}