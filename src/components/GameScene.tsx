/**
 * GameScene - Main 3D scene component (2D top-down view)
 * Contains all game objects and handles scene-level interactions
 */

import { useRef, useCallback, useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Raycaster, Vector3, Plane as ThreePlane, Vector2, Shape } from 'three';
import { computeVoronoiCell } from '../utils/VoronoiUtils';
import { Environment } from '@react-three/drei';
import { useGameStore, useIsDragging, useDragSourceId, useDragPosition } from '../state';
import { NodeView } from './NodeView';
import { DragLine } from './DragLine';
import { ConnectionLines } from './ConnectionLines';
import { StreamManager } from './StreamManager';
import { InstancedUnits } from './InstancedUnits';
import { InterceptionManager } from './InterceptionManager';
import { CollisionManager } from './CollisionManager';
import { CombatVFX } from './CombatVFX';

/**
 * GameScene Component
 * Manages all 2D game objects and interactions (top-down view)
 */
export function GameScene() {
    const { camera, gl } = useThree();
    const raycaster = useRef(new Raycaster());
    // Ground plane at y=0 for 2D picking
    const groundPlane = useRef(new ThreePlane(new Vector3(0, 1, 0), 0));
    const mouseVec = useRef(new Vector2());

    // Enable shadows
    useEffect(() => {
        gl.shadowMap.enabled = true;
    }, [gl]);

    // Store state - use individual selectors to avoid infinite loops
    const nodes = useGameStore((state) => state.nodes);
    const globalMap = useGameStore((state) => state.globalMap);
    const isRunning = useGameStore((state) => state.isRunning);

    // Use individual drag selectors
    const isDragging = useIsDragging();
    const dragSourceId = useDragSourceId();
    const dragPosition = useDragPosition();

    // Store actions
    const updateDragPosition = useGameStore((state) => state.updateDragPosition);
    const endDrag = useGameStore((state) => state.endDrag);
    const cancelDrag = useGameStore((state) => state.cancelDrag);
    const processAIDecisions = useGameStore((state) => state.processAIDecisions);
    const setShiftPressed = useGameStore((state) => state.setShiftPressed);

    // Get source node for drag


    // Handle inputs
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                cancelDrag();
            }
            if (event.key === 'Shift') {
                setShiftPressed(true);
            }
        };

        const handleKeyUp = (event: KeyboardEvent) => {
            if (event.key === 'Shift') {
                setShiftPressed(false);
            }
        };

        const handleMouseMove = (event: MouseEvent) => {
            if (!isDragging) return;

            const rect = gl.domElement.getBoundingClientRect();
            const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

            mouseVec.current.set(x, y);
            raycaster.current.setFromCamera(mouseVec.current, camera);

            const intersectPoint = new Vector3();
            if (raycaster.current.ray.intersectPlane(groundPlane.current, intersectPoint)) {
                updateDragPosition({
                    x: intersectPoint.x,
                    y: 0,
                    z: intersectPoint.z,
                });
            }
        };

        const handleMouseUp = () => {
            if (isDragging) {
                // Get the current hovered node from state to ensure we attack it
                const currentHovered = useGameStore.getState().hoveredNodeId;
                endDrag(currentHovered);
            }
        };

        const handleBlur = () => {
            setShiftPressed(false);
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        window.addEventListener('blur', handleBlur);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            window.removeEventListener('blur', handleBlur);
        };
    }, [isDragging, camera, gl, updateDragPosition, endDrag, cancelDrag, setShiftPressed]);

    // Process AI every frame (AI schedules itself with requestIdleCallback)
    useEffect(() => {
        if (!isRunning || !globalMap) return;
        const aiControllers = useGameStore.getState().aiControllers;
        if (!aiControllers || aiControllers.length === 0) return;

        // Start AI decision loop for all controllers
        aiControllers.forEach(ai => ai.scheduleUpdate(globalMap, nodes));

        // Process decisions periodically
        const interval = setInterval(() => {
            const allDecisions: any[] = [];
            aiControllers.forEach(ai => {
                const decisions = ai.getAndClearDecisions();
                allDecisions.push(...decisions);
            });

            if (allDecisions.length > 0) {
                processAIDecisions(allDecisions);
            }
        }, 1000);

        return () => {
            clearInterval(interval);
        };
    }, [isRunning, globalMap, nodes, processAIDecisions]);

    // Convert nodes Map to array for rendering
    const nodeArray = useMemo(() => Array.from(nodes.values()), [nodes]);

    // Compute Voronoi shapes for all nodes
    // Memoize this heavily as it's computationally intensive
    const nodeShapes = useMemo(() => {
        const seeds = nodeArray.map(n => ({ id: n.id, position: n.position }));
        const shapes = new Map<string, Shape>();

        seeds.forEach(seed => {
            shapes.set(seed.id, computeVoronoiCell(seed.id, seeds));
        });

        return shapes;
    }, [nodeArray]);

    // Store clearSelection action
    const clearSelection = useGameStore((state) => state.clearSelection);

    // Handle ground click to clear selection
    const handleGroundClick = useCallback((e: any) => {
        // Only clear if not dragging and if it's a left click
        if (!useGameStore.getState().isDragging && (e.button === undefined || e.button === 0)) {
            clearSelection();
        }
    }, [clearSelection]);

    const hoveredNodeId = useGameStore((state) => state.hoveredNodeId);
    // const isDragValid = isDragging && hoveredNodeId !== null && hoveredNodeId !== dragSourceId;

    return (
        <group>
            {/* PBR Lighting Setup */}
            <ambientLight intensity={0.4} />
            <directionalLight
                position={[10, 20, 10]}
                intensity={1.5}
                castShadow
                shadow-mapSize={[2048, 2048]}
            />
            <Environment preset="sunset" />

            {/* Main roads between nodes */}
            <ConnectionLines />

            {/* Logic managers */}
            <StreamManager />
            <InterceptionManager />
            <CollisionManager />

            {/* Invisible ground plane for mouse picking & Visual Base */}
            <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, -0.15, 0]}
                receiveShadow
                onPointerDown={handleGroundClick}
            >
                <planeGeometry args={[100, 100]} />
                <meshStandardMaterial color="#0a0a0a" roughness={0.9} transparent opacity={0.3} />
            </mesh>

            {/* Nodes */}
            {nodeArray.map((node) => (
                <NodeView
                    key={node.id}
                    nodeEntity={node}
                />
            ))}

            {/* ... (rest of render) */}

            {/* Drag lines for Multi-Selection */}
            {isDragging && dragPosition && (
                (() => {
                    // Gather all source nodes: functionality + visual
                    // If we have a selection, use it. Otherwise fall back to dragSourceId (though startDrag ensures selection is set)
                    const activeIds = useGameStore.getState().selectedNodeIds;
                    const sources = activeIds.length > 0 ? activeIds : (dragSourceId ? [dragSourceId] : []);

                    return sources.map(sourceId => {
                        const sourceNode = nodes.get(sourceId);
                        if (!sourceNode) return null;

                        // Valid target logic needs to check specific node constraints if any (but typically global rule applies)
                        const isValid = hoveredNodeId !== null && hoveredNodeId !== sourceId;

                        return (
                            <DragLine
                                key={sourceId}
                                startPosition={sourceNode.position}
                                endPosition={dragPosition}
                                faction={sourceNode.faction}
                                isValidTarget={isValid}
                            />
                        );
                    });
                })()
            )}

            {/* Instanced Units (Performance Optimized) */}
            <InstancedUnits />

            {/* Combat Effects (Projectiles/Beams) */}
            <CombatVFX />
        </group>
    );
}
