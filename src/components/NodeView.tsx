import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { Mesh, Color, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, Line } from 'three';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import { NodeEntity, FACTION_COLOR_HEX, Faction } from '../domain';
import { getMediator, NODE_EVENTS } from '../core';
import { useGameStore } from '../state';
import { createHexShape, HEX_SIZE } from '../utils/HexUtils';



interface NodeViewProps {
    /** The NodeEntity this view represents */
    nodeEntity: NodeEntity;
}

/**
 * NodeView Component
 * Renders a customized territory plate and a central fortress
 */
export function NodeView({ nodeEntity }: NodeViewProps) {
    const meshRef = useRef<Mesh>(null);
    const fortressRef = useRef<any>(null);
    const [units, setUnits] = useState(nodeEntity.units);
    const [isHovered, setIsHovered] = useState(false);
    const [isSelected, setIsSelected] = useState(false);

    // Default Hex Shape (Flat-topped or Pointy depending on utils)
    // HEX_SIZE in generator is 2.0. We want tight packing.
    // Spacing: 2.0 * 0.92 for clear gap/border
    const shapeToRender = useMemo(() => {
        return createHexShape(HEX_SIZE * 0.92);
    }, []);

    // Store selectors
    const selectedNodeIds = useGameStore((state) => state.selectedNodeIds);
    const isDragging = useGameStore((state) => state.isDragging);
    const dragSourceId = useGameStore((state) => state.dragSourceId);
    const hoveredNodeId = useGameStore((state) => state.hoveredNodeId);

    // Store actions
    const selectNode = useGameStore((state) => state.selectNode);
    const toggleNodeSelection = useGameStore((state) => state.toggleNodeSelection);
    const setHoveredNode = useGameStore((state) => state.setHoveredNode);
    const startDrag = useGameStore((state) => state.startDrag);
    const endDrag = useGameStore((state) => state.endDrag);

    // Check if this node is selected/hovered
    useEffect(() => {
        setIsSelected(selectedNodeIds.includes(nodeEntity.id));
    }, [selectedNodeIds, nodeEntity.id]);

    useEffect(() => {
        setIsHovered(hoveredNodeId === nodeEntity.id);
    }, [hoveredNodeId, nodeEntity.id]);

    // Handle click (select)
    const handleClick = useCallback((e: any) => {
        e.stopPropagation();
        const currentIsDragging = useGameStore.getState().isDragging;
        if (!currentIsDragging) {
            const isMultiSelect = e.shiftKey || e.ctrlKey || e.metaKey;
            if (isMultiSelect) toggleNodeSelection(nodeEntity.id);
            else selectNode(nodeEntity.id);
        }
    }, [nodeEntity.id, selectNode, toggleNodeSelection]);

    // Calculate color based on faction
    const factionColor = FACTION_COLOR_HEX[nodeEntity.faction];

    // Check interaction states
    const isValidDragTarget = isDragging && dragSourceId !== nodeEntity.id;
    const isDragSource = isDragging && dragSourceId === nodeEntity.id;

    // Subscribe to unit changes
    useEffect(() => {
        const subscriptionId = getMediator().subscribe(
            NODE_EVENTS.UNITS_CHANGED,
            (_sender, data) => {
                const eventData = data as { nodeId: string; units: number };
                if (eventData.nodeId === nodeEntity.id) {
                    setUnits(eventData.units);
                }
            }
        );

        const unsubscribeStore = useGameStore.subscribe(
            (state) => state.nodeUnitCounts.get(nodeEntity.id),
            (unitCount) => {
                if (unitCount !== undefined) setUnits(unitCount);
            }
        );

        return () => {
            getMediator().unsubscribe(NODE_EVENTS.UNITS_CHANGED, subscriptionId);
            unsubscribeStore();
        };
    }, [nodeEntity.id]);

    // Animation loop
    useFrame((state) => {
        const time = state.clock.getElapsedTime();
        if (fortressRef.current) {
            // Gentle breathing for the fortress
            const breath = Math.sin(time * 2) * 0.02 + 1;
            let targetScale = 1;

            if (isHovered || isValidDragTarget) targetScale = 1.1;
            if (isSelected) targetScale = 1.05;
            if (isDragSource) targetScale = 0.95; // Use isDragSource

            // Apply breath effect to scale
            targetScale *= breath;

            fortressRef.current.scale.lerp({ x: targetScale, y: targetScale, z: targetScale }, 0.1);

            // Floating slightly
            fortressRef.current.position.y = 0.05 + Math.sin(time) * 0.02;
        }
    });

    // Interaction Handlers
    const handlePointerDown = useCallback((e: { stopPropagation: () => void; button?: number }) => {
        e.stopPropagation();
        if ((e.button === undefined || e.button === 0) && nodeEntity.faction === Faction.PLAYER) {
            startDrag(nodeEntity.id);
        }
    }, [nodeEntity.id, nodeEntity.faction, startDrag]);

    const handlePointerUp = useCallback((e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        if (isDragging && dragSourceId !== nodeEntity.id) {
            endDrag(nodeEntity.id);
        }
    }, [isDragging, dragSourceId, nodeEntity.id, endDrag]);

    const handlePointerOver = useCallback((e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        setHoveredNode(nodeEntity.id);
        document.body.style.cursor = 'pointer';

        // Multi-select Drag Sweep Logic
        // "When dragging a line to a second point... pull out line from that point too"
        const state = useGameStore.getState();
        if (state.isDragging && nodeEntity.faction === Faction.PLAYER) {
            // Add self to selection if dragging and we own this node
            state.addNodeToSelection(nodeEntity.id);
        }

    }, [nodeEntity.id, nodeEntity.faction, setHoveredNode]);

    const handlePointerOut = useCallback(() => {
        setHoveredNode(null);
        document.body.style.cursor = 'auto';
    }, [setHoveredNode]);

    const visibleNodeIds = useGameStore((state) => state.visibleNodeIds);
    const isVisible = visibleNodeIds.includes(nodeEntity.id);

    // Determine emissive intensity
    let emissiveIntensity = 0.1;
    if (isHovered) emissiveIntensity = 0.3;
    if (isSelected) emissiveIntensity = 0.4;
    if (isValidDragTarget) emissiveIntensity = 0.5;

    // Apply Fog Visuals
    const displayColor = isVisible ? factionColor : '#111111'; // Dark if fogged
    const displayEmissive = isVisible ? new Color(factionColor) : new Color('#000000');

    // Scale fortress: Hide details if fogged? 
    // Maybe just show generic shape.
    // Capital check revealed only if visible?
    const isCapital = nodeEntity.maxUnits >= 200;
    const showCapitalVisuals = isVisible && isCapital;

    const posX = nodeEntity.position.x;
    const posZ = nodeEntity.position.z;

    // Extrude settings for territory plate
    const extrudeSettings = useMemo(() => ({
        depth: 0.2,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.05,
        bevelSegments: 2
    }), []);

    return (
        <group position={[posX, 0, posZ]}>
            {/* 1. Territory Plate (Hex) */}
            <mesh
                ref={meshRef}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, -0.1, 0]} // Slightly below 0
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerOver={isVisible ? handlePointerOver : undefined} // Only interact if visible? Or allow scouting by touch? Usually interaction allowed but blind. Let's allow interaction for now, but usually you can't select enemy fogged nodes.
                // Let's Disable interaction if fogged to enforce "Scout First" logic?
                // Actually, if it's a neighbor, it IS visible. So non-visible nodes are non-neighbors.
                // You cannot interact with non-neighbors anyway (except via intermediate).
                // So leaving interaction is fine (it won't trigger anything valid).
                // But visual feedback (hover) should probably be suppressed.
                onPointerOut={handlePointerOut}
                onClick={handleClick}
            >
                <extrudeGeometry args={[shapeToRender, extrudeSettings]} />
                <meshStandardMaterial
                    color={displayColor}
                    roughness={0.9}
                    metalness={0.1}
                    emissive={displayEmissive}
                    emissiveIntensity={isVisible ? emissiveIntensity * 0.2 : 0}
                />
            </mesh>

            {/* Border Outline - Dim if fogged */}
            {useMemo(() => {
                const points = shapeToRender.getPoints();
                const geometry = new BufferGeometry();
                geometry.setAttribute('position', new Float32BufferAttribute(
                    points.flatMap(p => [p.x, p.y, 0]), 3
                ));
                const material = new LineBasicMaterial({
                    color: isVisible ? '#ffffff' : '#444444',
                    opacity: isVisible ? 0.6 : 0.2,
                    transparent: true
                });
                const lineObj = new Line(geometry, material);
                lineObj.position.set(0, 0.11, 0);
                lineObj.rotation.set(-Math.PI / 2, 0, 0);
                return <primitive object={lineObj} />;
            }, [shapeToRender, isVisible])}

            {/* 2. Central Fortress Model */}
            {/* Capital Cities (HQs) are larger and have extra defenses */}
            <group ref={fortressRef} scale={showCapitalVisuals ? 1.0 : 0.7} visible={true}> {/* Always render base mesh for geography? */}
                {/* Main Keep */}
                <mesh position={[0, showCapitalVisuals ? 0.6 : 0.4, 0]} castShadow receiveShadow>
                    <boxGeometry args={[0.5, showCapitalVisuals ? 1.0 : 0.7, 0.5]} />
                    <meshStandardMaterial color={isVisible ? "#444" : "#111"} roughness={0.8} metalness={0.2} />
                </mesh>

                {/* Towers (Corners) */}
                {[[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].map(([dx, dz], i) => (
                    <mesh key={i} position={[dx, showCapitalVisuals ? 0.6 : 0.4, dz]} castShadow>
                        <cylinderGeometry args={[0.12, 0.12, showCapitalVisuals ? 1.2 : 1.0, 6]} />
                        <meshStandardMaterial color={isVisible ? "#333" : "#111"} roughness={0.7} metalness={0.3} />
                    </mesh>
                ))}

                {/* Capital City Wall Ring */}
                {showCapitalVisuals && (
                    <mesh position={[0, 0.2, 0]}>
                        <cylinderGeometry args={[0.6, 0.7, 0.3, 6, 1, true]} />
                        <meshStandardMaterial color="#222" side={2} />
                    </mesh>
                )}

                {/* Faction Banner/Light - Only if visible */}
                {isVisible && (
                    <mesh position={[0, showCapitalVisuals ? 1.4 : 1.0, 0]}>
                        <octahedronGeometry args={[showCapitalVisuals ? 0.25 : 0.15]} />
                        <meshStandardMaterial
                            color={factionColor}
                            emissive={factionColor}
                            emissiveIntensity={3}
                            toneMapped={false}
                        />
                    </mesh>
                )}
            </group>

            {/* 3. Unit Count - HIDDEN IF FOGGED */}
            {isVisible && (
                <Billboard position={[0, 2.0, 0]}>
                    {/* Background plate for number */}
                    <mesh position={[0, 0, -0.05]}>
                        <planeGeometry args={[0.8, 0.5]} />
                        <meshBasicMaterial color="#000000" transparent opacity={0.6} />
                    </mesh>
                    <Text
                        fontSize={0.6}
                        color="#ffffff"
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.08}
                        outlineColor="#000000"
                    >
                        {Math.floor(units)}
                    </Text>
                </Billboard>
            )} {/* Selection Highlight (Ring at base) */}
            {(isSelected || isValidDragTarget) && (
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
                    <ringGeometry args={[0.8, 0.9, 32]} />
                    <meshBasicMaterial
                        color={isValidDragTarget ? "#ffff00" : "#ffffff"}
                        transparent
                        opacity={0.8}
                    />
                </mesh>
            )}
        </group>
    );
}