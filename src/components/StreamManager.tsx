/**
 * StreamManager - Handles the logic for continuous unit streams
 * Checks active streams and dispatches units periodically
 */

import { useEffect } from 'react';
import { useGameStore } from '../state';
import { Faction } from '../domain';

export function StreamManager() {
    const isRunning = useGameStore((state) => state.isRunning);
    const isPaused = useGameStore((state) => state.isPaused);
    const createDataLink = useGameStore((state) => state.createDataLink);
    const updateNodeUnits = useGameStore((state) => state.updateNodeUnits);
    
    // Refs for accessing current state without triggering re-renders
    const STREAM_INTERVAL = 1000; // Check streams every 1 second

    useEffect(() => {
        if (!isRunning || isPaused) return;

        const intervalId = setInterval(() => {
            const state = useGameStore.getState();
            const { streamLinks, nodes, globalMap } = state;

            if (streamLinks.size === 0) return;

            streamLinks.forEach((targetId, sourceId) => {
                const sourceNode = nodes.get(sourceId);
                const targetNode = nodes.get(targetId);

                // Validation checks
                if (!sourceNode || !targetNode) return;
                
                // Only process player streams for now (AI could use this later too)
                if (sourceNode.faction !== Faction.PLAYER) return;

                // Stop stream if source was captured by enemy
                if (sourceNode.faction !== Faction.PLAYER) {
                    state.toggleStreamLink(sourceId, targetId);
                    return;
                }

                // Stream logic: Send units if we have enough
                // Keep a small reserve (e.g., 5 units) for defense
                const reserve = 5;
                if (sourceNode.units > reserve) {
                    // Send a chunk of available units (e.g., 40% of surplus)
                    const surplus = sourceNode.units - reserve;
                    const unitsToSend = Math.max(1, Math.floor(surplus * 0.4));

                    sourceNode.removeUnits(unitsToSend);
                    updateNodeUnits(sourceId, sourceNode.units);
                    
                    // Update global map
                    if (globalMap) {
                        globalMap.updateSector(sourceId, { units: sourceNode.units });
                    }

                    // Create visual data link
                    createDataLink({
                        id: `stream_${Date.now()}_${sourceId}`,
                        sourceId: sourceId,
                        targetId: targetId,
                        sourcePosition: sourceNode.position,
                        targetPosition: targetNode.position,
                        unitCount: unitsToSend,
                        faction: sourceNode.faction,
                        speed: 3, // Standard speed
                    });
                }
            });

        }, STREAM_INTERVAL);

        return () => clearInterval(intervalId);
    }, [isRunning, isPaused, createDataLink, updateNodeUnits]);

    return null; // Logic-only component
}
