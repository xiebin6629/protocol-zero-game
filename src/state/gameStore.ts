/**
 * Game Store - Zustand state management for the game
 * Manages global game state including nodes, data links, selection, and combat
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { NodeEntity, Faction, DataLink, GlobalMap, WatcherAI, GamePersistence, ProtocolType } from '../domain';
import type { NodeEntityConfig, DataLinkConfig, AIDecision } from '../domain';
import { getMediator, COMBAT_EVENTS } from '../core';
import { LevelGenerator } from '../level/LevelGenerator';
import { LevelLoader } from '../level/LevelLoader';

export interface GameState {
    // Game status
    isRunning: boolean;
    isPaused: boolean;

    // Node management
    nodes: Map<string, NodeEntity>;
    selectedNodeId: string | null;
    hoveredNodeId: string | null;

    // Unit display data (for React rendering)
    nodeUnitCounts: Map<string, number>;

    // Drag state for attack
    isDragging: boolean;
    dragSourceId: string | null;
    dragPosition: { x: number; y: number; z: number } | null;

    // Data links (unit transfers in progress)
    dataLinks: Map<string, DataLink>;

    // Radial menu state
    radialMenuOpen: boolean;
    radialMenuPosition: { x: number; y: number } | null;
    radialMenuNodeId: string | null;

    // Conquest mode
    globalMap: GlobalMap | null;
    aiControllers: WatcherAI[];

    // Input state
    isShiftPressed: boolean;
    selectedNodeIds: string[];
    dispatchPercent: number; // 0.3, 0.5, 0.7, 0.9

    // Stream links (SourceId -> TargetId)
    streamLinks: Map<string, string>;

    // UI/Game Flow State
    gameStatus: 'booting' | 'menu' | 'playing' | 'paused' | 'victory' | 'defeat';
    showFPS: boolean;
    gameStats: {
        startTime: number;
        endTime: number | null;
        unitsLost: number;
        unitsDestroyed: number;
        nodesCaptured: number;
    };
}

export interface GameActions {
    // Game control
    setGameStatus: (status: GameState['gameStatus']) => void;
    toggleFPS: (show: boolean) => void;
    recordStat: (stat: keyof GameState['gameStats'], value: number) => void;
    startGame: () => void;
    pauseGame: () => void;
    resumeGame: () => void;
    resetGame: () => void;

    // Node management
    addNode: (config: NodeEntityConfig) => NodeEntity;
    removeNode: (id: string) => void;
    getNode: (id: string) => NodeEntity | undefined;
    selectNode: (id: string | null) => void;
    toggleNodeSelection: (id: string) => void;
    clearSelection: () => void;
    setHoveredNode: (id: string | null) => void;

    // Unit count updates
    updateNodeUnits: (nodeId: string, units: number) => void;

    // Drag-to-attack
    startDrag: (sourceId: string) => void;
    updateDragPosition: (position: { x: number; y: number; z: number }) => void;
    endDrag: (targetId: string | null) => void;
    cancelDrag: () => void;

    // Stream links
    toggleStreamLink: (sourceId: string, targetId: string) => void;

    // Data links / Unit transfers
    createDataLink: (config: DataLinkConfig) => DataLink;
    removeDataLink: (id: string) => void;
    handleDataLinkComplete: (dataLink: DataLink) => void;
    processUnitArrivals: (dataLink: DataLink, arrivedCount: number) => void;
    addNodeToSelection: (id: string, replace?: boolean) => void;

    // Radial menu
    openRadialMenu: (nodeId: string, screenPosition: { x: number; y: number }) => void;
    closeRadialMenu: () => void;

    // Combat
    initiateAttack: (sourceId: string, targetId: string, percent?: number, finalTargetId?: string) => void;

    // Conquest mode
    initializeConquestMode: () => void;
    processAIDecisions: (decisions: AIDecision[]) => void;
    saveGame: () => void;
    loadGame: () => boolean;

    // Input state
    setShiftPressed: (pressed: boolean) => void;
    setDispatchPercent: (percent: number) => void;

    // Initialization
    initializeGame: (nodeConfigs: NodeEntityConfig[]) => void;
    // Fog of War
    visibleNodeIds: string[];
    updateVision: () => void;
}

export type GameStore = GameState & GameActions;

// Helper to generate unique IDs
function generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Create the main game store using Zustand
 */
export const useGameStore = create<GameStore>()(
    subscribeWithSelector((set, get) => ({
        // Initial state
        isRunning: false,
        isPaused: false,
        nodes: new Map(),
        selectedNodeId: null,
        hoveredNodeId: null,
        nodeUnitCounts: new Map(),
        isDragging: false,
        dragSourceId: null,
        dragPosition: null,
        dataLinks: new Map(),
        radialMenuOpen: false,
        radialMenuPosition: null,
        radialMenuNodeId: null,
        globalMap: null,
        aiControllers: [],
        isShiftPressed: false,
        selectedNodeIds: [],
        dispatchPercent: 0.5, // Default to 50%
        streamLinks: new Map(),
        visibleNodeIds: [],

        gameStatus: 'booting',
        showFPS: true,
        gameStats: {
            startTime: Date.now(),
            endTime: null,
            unitsLost: 0,
            unitsDestroyed: 0,
            nodesCaptured: 0,
        },

        // Fog of War
        updateVision: () => {
            const { nodes, globalMap } = get();
            if (!globalMap) {
                // Fallback if no map: all visible? Or none?
                // Let's assume all for safety or just empty.
                // If we don't have map, we just see owned nodes?
                // But usually map exists.
                return;
            }

            const visibleSet = new Set<string>();
            const playerNodes: NodeEntity[] = [];

            nodes.forEach(node => {
                if (node.faction === Faction.PLAYER) {
                    playerNodes.push(node);
                    visibleSet.add(node.id);
                }
            });

            // Add neighbors
            playerNodes.forEach(node => {
                const sector = globalMap.getSector(node.id);
                if (sector) {
                    sector.connectedTo.forEach(targetId => {
                        visibleSet.add(targetId);
                    });
                }
            });

            // Add active scouting missions (DataLinks)
            // If we have units traveling to a node, we can see the destination
            const { dataLinks } = get();
            dataLinks.forEach(link => {
                if (link.faction === Faction.PLAYER && !link.isComplete) {
                    visibleSet.add(link.targetId);
                }
            });

            set({ visibleNodeIds: Array.from(visibleSet) });
        },

        // Game control actions
        setGameStatus: (status) => set({ gameStatus: status }),
        toggleFPS: (show) => set({ showFPS: show }),
        // ... rest of file

        recordStat: (stat, value) => {
            set((state) => ({
                gameStats: {
                    ...state.gameStats,
                    [stat]: (state.gameStats[stat] as number) + value
                }
            }));
        },
        startGame: () => {
            const { nodes } = get();

            // Start unit generation for all nodes
            nodes.forEach((node) => {
                node.startGenerationRAF();
            });

            // Start AI
            const { aiControllers, globalMap } = get();
            if (globalMap && aiControllers.length > 0) {
                aiControllers.forEach(ai => ai.start(globalMap, get().nodes));
            }

            set({ isRunning: true, isPaused: false });
            console.log('[GameStore] Game started');
        },

        pauseGame: () => {
            const { nodes, aiControllers } = get();

            nodes.forEach((node) => {
                node.stopGeneration();
            });

            aiControllers.forEach(ai => ai.stop());

            set({ isPaused: true });
            console.log('[GameStore] Game paused');
        },

        resumeGame: () => {
            const { nodes, isRunning, aiControllers, globalMap } = get();

            if (!isRunning) return;

            nodes.forEach((node) => {
                node.startGenerationRAF();
            });

            // Start AI
            if (globalMap && aiControllers.length > 0) {
                aiControllers.forEach(ai => ai.start(globalMap, nodes));
            }

            set({ isPaused: false });
            console.log('[GameStore] Game resumed');
        },

        resetGame: () => {
            const { nodes, aiControllers } = get();

            nodes.forEach((node) => {
                node.dispose();
            });

            aiControllers.forEach(ai => ai.stop());

            set({
                isRunning: false,
                isPaused: false,
                nodes: new Map(),
                selectedNodeId: null,
                hoveredNodeId: null,
                nodeUnitCounts: new Map(),
                isDragging: false,
                dragSourceId: null,
                dragPosition: null,
                dataLinks: new Map(),
                radialMenuOpen: false,
                radialMenuPosition: null,
                radialMenuNodeId: null,
                streamLinks: new Map(),
                aiControllers: [], // Clear AIs
                gameStats: {
                    startTime: Date.now(),
                    endTime: null,
                    unitsLost: 0,
                    unitsDestroyed: 0,
                    nodesCaptured: 0,
                }
            });

            console.log('[GameStore] Game reset');
        },

        // Node management
        addNode: (config: NodeEntityConfig) => {
            const node = new NodeEntity(config);
            const { nodes, nodeUnitCounts } = get();

            const newNodes = new Map(nodes);
            newNodes.set(node.id, node);

            const newUnitCounts = new Map(nodeUnitCounts);
            newUnitCounts.set(node.id, node.units);

            set({ nodes: newNodes, nodeUnitCounts: newUnitCounts });
            return node;
        },

        removeNode: (id: string) => {
            const { nodes, nodeUnitCounts, selectedNodeIds, streamLinks } = get();
            const currentSelectedId = get().selectedNodeId;
            const node = nodes.get(id);

            if (node) {
                node.dispose();

                const newNodes = new Map(nodes);
                newNodes.delete(id);

                const newUnitCounts = new Map(nodeUnitCounts);
                newUnitCounts.delete(id);

                // Clean up streams
                const newStreamLinks = new Map(streamLinks);
                newStreamLinks.delete(id); // Remove output stream
                // Remove input streams
                for (const [source, target] of newStreamLinks.entries()) {
                    if (target === id) {
                        newStreamLinks.delete(source);
                    }
                }

                set({
                    nodes: newNodes,
                    nodeUnitCounts: newUnitCounts,
                    selectedNodeId: currentSelectedId === id ? null : currentSelectedId,
                    selectedNodeIds: selectedNodeIds.filter((nid) => nid !== id),
                    streamLinks: newStreamLinks,
                });
            }
        },

        getNode: (id: string) => {
            return get().nodes.get(id);
        },

        selectNode: (id: string | null) => {
            // Also update array for consistency, although selectNode is mostly for "primary" selection
            set({
                selectedNodeId: id,
                selectedNodeIds: id ? [id] : [],
            });
        },

        toggleNodeSelection: (id: string) => {
            const { selectedNodeIds } = get();
            const index = selectedNodeIds.indexOf(id);

            let newSelection: string[];
            if (index >= 0) {
                // Remove
                newSelection = [...selectedNodeIds];
                newSelection.splice(index, 1);
            } else {
                // Add
                newSelection = [...selectedNodeIds, id];
            }

            // Update primary selection to the last selected one, or null
            const newPrimary = newSelection.length > 0 ? newSelection[newSelection.length - 1] : null;

            set({
                selectedNodeIds: newSelection,
                selectedNodeId: newPrimary
            });
        },

        clearSelection: () => {
            set({
                selectedNodeIds: [],
                selectedNodeId: null
            });
        },

        setHoveredNode: (id: string | null) => {
            set({ hoveredNodeId: id });
        },

        updateNodeUnits: (nodeId: string, units: number) => {
            const { nodeUnitCounts } = get();
            const newUnitCounts = new Map(nodeUnitCounts);
            newUnitCounts.set(nodeId, units);
            set({ nodeUnitCounts: newUnitCounts });
        },

        // New action: Add node to current selection (for drag sweep)
        addNodeToSelection: (id: string, replace: boolean = false) => {
            const { selectedNodeIds, nodes } = get();
            const node = nodes.get(id);

            // Only player nodes can be selected
            if (!node || node.faction !== Faction.PLAYER) return;

            if (replace) {
                set({ selectedNodeIds: [id], selectedNodeId: id });
            } else {
                if (!selectedNodeIds.includes(id)) {
                    set({ selectedNodeIds: [...selectedNodeIds, id] });
                }
            }
        },

        // Drag-to-attack
        startDrag: (sourceId: string) => {
            const node = get().nodes.get(sourceId);
            if (node && node.faction === Faction.PLAYER && node.units > 1) {
                const { selectedNodeIds, isShiftPressed, selectNode } = get();

                let newSelection = selectedNodeIds;

                // Logic: If shift is NOT pressed, and we start dragging an unselected node,
                // we clear selection and start with just this one. 
                // This allows the "sweep" to build a new selection chain.
                if (!isShiftPressed && !selectedNodeIds.includes(sourceId)) {
                    newSelection = [sourceId];
                    selectNode(sourceId);
                }
                // If it IS included, we might be dragging a group. 
                // But generally for the "line to second point" request, we assume starting fresh often.

                set({
                    isDragging: true,
                    dragSourceId: sourceId,
                    selectedNodeIds: newSelection
                });
            }
        },

        updateDragPosition: (position: { x: number; y: number; z: number }) => {
            if (get().isDragging) {
                set({ dragPosition: position });
            }
        },

        endDrag: (targetId: string | null) => {
            const { dragSourceId, nodes, isDragging, isShiftPressed, selectedNodeIds } = get();

            if (!isDragging || !dragSourceId) {
                set({ isDragging: false, dragSourceId: null, dragPosition: null });
                return;
            }

            // Check if valid target
            if (targetId && targetId !== dragSourceId) {
                const targetNode = nodes.get(targetId);

                if (targetNode) {

                    // SHIFT + DRAG = Stream Link
                    if (isShiftPressed) {
                        get().toggleStreamLink(dragSourceId, targetId);
                        // Also apply to other selected nodes if they are player nodes
                        if (selectedNodeIds.includes(dragSourceId)) {
                            selectedNodeIds.forEach(sourceId => {
                                if (sourceId !== dragSourceId && sourceId !== targetId) {
                                    const sourceNode = nodes.get(sourceId);
                                    if (sourceNode && sourceNode.faction === Faction.PLAYER) {
                                        get().toggleStreamLink(sourceId, targetId);
                                    }
                                }
                            });
                        }
                    } else {
                        // Regular Drag = Attack
                        const percent = get().dispatchPercent;

                        // Group Attack Logic
                        // If the dragged node was part of the selection, attack with ALL selected nodes
                        if (selectedNodeIds.includes(dragSourceId)) {
                            selectedNodeIds.forEach(sourceId => {
                                const sourceNode = nodes.get(sourceId);
                                if (!sourceNode || sourceNode.id === targetId || sourceNode.faction !== Faction.PLAYER) return;

                                // Free attack - no connection check needed
                                get().initiateAttack(sourceId, targetId, percent, targetId);
                            });
                        } else {
                            // Single attack
                            get().initiateAttack(dragSourceId, targetId, percent);
                        }

                        // Auto-deselect after attack (if not shifting for multi-commands)
                        if (!isShiftPressed) {
                            get().clearSelection();
                        }
                    }
                }
            }

            set({ isDragging: false, dragSourceId: null, dragPosition: null });
        },

        cancelDrag: () => {
            set({ isDragging: false, dragSourceId: null, dragPosition: null });
        },

        // Stream links
        toggleStreamLink: (sourceId: string, targetId: string) => {
            const { streamLinks } = get();

            const newLinks = new Map(streamLinks);

            // Check if link exists
            const currentTarget = newLinks.get(sourceId);

            if (currentTarget === targetId) {
                // Remove existing link
                newLinks.delete(sourceId);
                console.log(`[Game] Stream disconnected: ${sourceId} -> ${targetId}`);
            } else {
                // Create/Update link
                newLinks.set(sourceId, targetId);
                console.log(`[Game] Stream connected: ${sourceId} -> ${targetId}`);
            }

            set({ streamLinks: newLinks });
        },

        // Data links
        createDataLink: (config: DataLinkConfig) => {
            const dataLink = new DataLink(config);
            const { dataLinks } = get();

            const newDataLinks = new Map(dataLinks);
            newDataLinks.set(dataLink.id, dataLink);

            set({ dataLinks: newDataLinks });

            getMediator().notify(dataLink, COMBAT_EVENTS.UNITS_DISPATCHED, {
                linkId: dataLink.id,
                sourceId: dataLink.sourceId,
                targetId: dataLink.targetId,
                unitCount: dataLink.unitCount,
            });

            return dataLink;
        },

        removeDataLink: (id: string) => {
            const { dataLinks } = get();
            const newDataLinks = new Map(dataLinks);
            newDataLinks.delete(id);
            set({ dataLinks: newDataLinks });
        },

        handleDataLinkComplete: (dataLink: DataLink) => {
            // This is now just a cleanup called when link.isComplete is true
            const { removeDataLink } = get();
            removeDataLink(dataLink.id);
        },

        // New action to handle incremental arrivals
        processUnitArrivals: (dataLink: DataLink, arrivedCount: number) => {
            if (arrivedCount <= 0) return;

            const { nodes, updateNodeUnits, globalMap } = get();
            const targetNode = nodes.get(dataLink.targetId);

            if (!targetNode) return;

            for (let i = 0; i < arrivedCount; i++) {
                // Same faction = reinforce
                if (targetNode.faction === dataLink.faction) {
                    targetNode.addUnits(1);
                } else {
                    // Different faction = damage
                    // Simple 1-for-1 trade for now
                    if (targetNode.units > 0) {
                        targetNode.removeUnits(1);
                    } else {
                        // Node is empty, capture it!
                        targetNode.setFaction(dataLink.faction);
                        targetNode.setUnits(1);

                        if (dataLink.faction !== Faction.NEUTRAL) {
                            targetNode.startGenerationRAF();
                        }

                        if (globalMap) {
                            globalMap.updateSector(targetNode.id, {
                                faction: dataLink.faction,
                                units: 1,
                            });
                        }

                        // Update vision if player captured something or lost something
                        // Simplest is to just update on any capture event
                        get().updateVision();

                        console.log(`[Combat] Sector ${targetNode.id} CAPTURED by ${dataLink.faction}`);
                    }
                }
            }

            updateNodeUnits(targetNode.id, targetNode.units);
            if (globalMap) {
                globalMap.updateSector(targetNode.id, { units: targetNode.units });
            }
        },

        // Radial menu
        openRadialMenu: (nodeId: string, screenPosition: { x: number; y: number }) => {
            const node = get().nodes.get(nodeId);
            if (node && node.faction === Faction.PLAYER) {
                set({
                    radialMenuOpen: true,
                    radialMenuPosition: screenPosition,
                    radialMenuNodeId: nodeId,
                });
            }
        },

        closeRadialMenu: () => {
            set({
                radialMenuOpen: false,
                radialMenuPosition: null,
                radialMenuNodeId: null,
            });
        },

        // Combat
        initiateAttack: (sourceId: string, targetId: string, percent: number = 0.5, finalTargetId?: string) => {
            const { nodes, createDataLink, updateNodeUnits, globalMap } = get();
            const sourceNode = nodes.get(sourceId);
            const targetNode = nodes.get(targetId);

            if (!sourceNode || !targetNode) return;

            // Calculate units to send
            const unitsToSend = Math.floor(sourceNode.units * percent);
            if (unitsToSend < 1) return;

            // Remove units from source
            sourceNode.removeUnits(unitsToSend);
            updateNodeUnits(sourceId, sourceNode.units);

            // Update global map
            if (globalMap) {
                globalMap.updateSector(sourceId, { units: sourceNode.units });
            }

            // Create data link
            createDataLink({
                id: generateId('link'),
                sourceId: sourceId,
                targetId: targetId,
                sourcePosition: sourceNode.position,
                targetPosition: targetNode.position,
                unitCount: unitsToSend,
                faction: sourceNode.faction,
                speed: 3,
                finalTargetId: finalTargetId
            });
        },

        // Conquest mode
        initializeConquestMode: () => {
            const { resetGame, addNode } = get();

            resetGame();

            // Generate Random Level
            // Generate Random Level
            const level = LevelGenerator.generateRandomLevel({
                nodeCount: 60,
                factionCount: 3,
                mapRadius: 20,
                connectionDensity: 1.5
            });

            // Create global map from level
            const globalMap = new GlobalMap();
            // We need to manually populate GlobalMap because it doesn't have a fromLevel method yet, 
            // but we can use importState if we convert level to state, or just set it up.
            // Actually LevelLoader.applyLevel does this logic but uses store actions.
            // Let's manually reconstruct for now to ensure we have the objects.

            // 1. Add nodes to store
            const nodeConfigs = LevelLoader.toNodeConfigs(level);
            nodeConfigs.forEach((config) => {
                addNode(config);
            });

            // 2. Setup GlobalMap (logical layer)
            // GlobalMap needs to know about sectors and connections
            // We can use a helper or just initialize it blank and let it sync? 
            // No, ai needs globalMap.
            // Let's use internal methods of GlobalMap if available, or just use the available public methods.
            // GlobalMap has importState. Let's construct a state object from level.
            // Or easier: generate the level, then build GlobalMap from the nodes we just added?
            // GlobalMap usually manages the "Sector" data which is separate from NodeEntity (View/GameLogic).
            // Actually NodeEntity IS the game logic. GlobalMap might be a higher level abstraction or for AI?
            // Looking at code: WatcherAI uses globalMap.analyzeSector. 

            // Let's Initialize Globalmap with data from Level
            level.sectors.forEach(s => {
                globalMap.addSector({
                    id: s.id,
                    name: s.name,
                    position: { x: s.position.x, y: 0, z: s.position.z },
                    gridPos: { q: 0, r: 0 }, // Random map doesn't generate hex grid coords currently
                    faction: s.faction as Faction,
                    protocol: (s.protocol as ProtocolType) || ProtocolType.NONE,
                    units: s.units,
                    maxUnits: s.maxUnits,
                    baseGenerationRate: s.generationRate,
                    connectedTo: []
                });
            });

            level.connections.forEach(c => {
                globalMap.addConnection(c.source, c.target);
            });

            // Create AI Controllers for each enemy faction present
            const aiControllers: WatcherAI[] = [];
            const factions = new Set(level.sectors.map(s => s.faction));

            console.log(`[GameStore] Active factions on map: ${Array.from(factions).join(', ')}`);

            if (factions.has(Faction.ENEMY)) {
                aiControllers.push(new WatcherAI({ faction: Faction.ENEMY, difficulty: 0.7 }));
            }
            if (factions.has(Faction.ENEMY_2)) {
                aiControllers.push(new WatcherAI({ faction: Faction.ENEMY_2 as any, difficulty: 0.7 }));
            }
            if (factions.has(Faction.ENEMY_3)) {
                aiControllers.push(new WatcherAI({ faction: Faction.ENEMY_3 as any, difficulty: 0.7 }));
            }

            console.log(`[GameStore] Created ${aiControllers.length} AI controllers.`);
            set({ globalMap, aiControllers });

            console.log('[GameStore] Random Conquest mode initialized');

            // Auto-start the game
            get().startGame();
        },

        processAIDecisions: (decisions: AIDecision[]) => {
            const { nodes, globalMap } = get();

            for (const decision of decisions) {
                if (decision.type === 'attack' || decision.type === 'reinforce') {
                    if (decision.sourceId && decision.targetId && decision.unitCount) {
                        const sourceNode = nodes.get(decision.sourceId);
                        const targetNode = nodes.get(decision.targetId); // Get target node reference

                        if (sourceNode && targetNode && sourceNode.faction !== Faction.PLAYER && sourceNode.faction !== Faction.NEUTRAL) {
                            // Ensure valid move
                            const actualUnits = Math.min(decision.unitCount, sourceNode.units - 5);
                            if (actualUnits <= 0) continue;

                            // Execute attack/reinforce
                            get().createDataLink({
                                id: generateId('ai_link'),
                                sourceId: decision.sourceId,
                                targetId: decision.targetId,
                                sourcePosition: sourceNode.position,
                                targetPosition: targetNode.position,
                                unitCount: actualUnits,
                                faction: sourceNode.faction,
                                speed: 2.5,
                            });

                            // Remove units from source
                            sourceNode.removeUnits(actualUnits);
                            get().updateNodeUnits(decision.sourceId, sourceNode.units);

                            if (globalMap) {
                                globalMap.updateSector(decision.sourceId, { units: sourceNode.units });
                            }

                            console.log(`[AI] ${decision.reason} (${actualUnits} units)`);
                        }
                    }
                }
            }
        },

        saveGame: () => {
            const { globalMap } = get();
            if (globalMap) {
                const state = globalMap.exportState();
                GamePersistence.save(state);
            }
        },

        loadGame: () => {
            const savedData = GamePersistence.load();
            if (!savedData) return false;

            const { resetGame, addNode } = get();
            resetGame();

            const globalMap = new GlobalMap();
            globalMap.importState(savedData.mapState);

            const aiControllers: WatcherAI[] = [];
            // Detect factions in loaded map
            const sectors = globalMap.getSectors();
            const presentFactions = new Set(sectors.map(s => s.faction));

            [Faction.ENEMY, Faction.ENEMY_2, Faction.ENEMY_3].forEach(faction => {
                if (presentFactions.has(faction)) {
                    aiControllers.push(new WatcherAI({
                        faction: faction,
                        difficulty: savedData.settings.aiDifficulty,
                    }));
                }
            });

            set({ globalMap, aiControllers });

            console.log('[GameStore] Game loaded from save');

            // Auto-start the game
            get().startGame();

            return true;
        },

        setShiftPressed: (pressed: boolean) => set({ isShiftPressed: pressed }),
        setDispatchPercent: (percent: number) => set({ dispatchPercent: percent }),

        // Initialize game with multiple nodes
        initializeGame: (nodeConfigs: NodeEntityConfig[]) => {
            const { resetGame, addNode } = get();

            resetGame();

            nodeConfigs.forEach((config) => {
                addNode(config);
            });

            console.log(`[GameStore] Game initialized with ${nodeConfigs.length} nodes`);
        },
    }))
);

// Export selector hooks
export const useNodes = () => useGameStore((state) => state.nodes);
export const useNodeUnitCounts = () => useGameStore((state) => state.nodeUnitCounts);
export const useSelectedNodeId = () => useGameStore((state) => state.selectedNodeId);
export const useIsGameRunning = () => useGameStore((state) => state.isRunning);
export const useIsGamePaused = () => useGameStore((state) => state.isPaused);
export const useDataLinks = () => useGameStore((state) => state.dataLinks);
export const useIsDragging = () => useGameStore((state) => state.isDragging);

// For object selectors, use individual state pieces to avoid infinite loops
export const useDragSourceId = () => useGameStore((state) => state.dragSourceId);
export const useDragPosition = () => useGameStore((state) => state.dragPosition);
export const useIsShiftPressed = () => useGameStore((state) => state.isShiftPressed);
export const useSelectedNodeIds = () => useGameStore((state) => state.selectedNodeIds);
