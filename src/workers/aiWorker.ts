/**
 * AI Worker - Web Worker for offloading AI decision-making
 * Keeps UI thread responsive during complex AI calculations
 */

import type { SectorNode } from '../domain/GlobalMap';
import type { AIDecision } from '../domain/WatcherAI';
import { Faction } from '../domain/Faction';

// Protocol settings (simplified for worker)
const PROTOCOL_SETTINGS: Record<string, { attackMultiplier: number; defenseMultiplier: number }> = {
    none: { attackMultiplier: 1.0, defenseMultiplier: 1.0 },
    accelerator: { attackMultiplier: 0.9, defenseMultiplier: 0.8 },
    shield: { attackMultiplier: 0.8, defenseMultiplier: 1.8 },
    amplifier: { attackMultiplier: 1.6, defenseMultiplier: 0.9 },
};

interface WorkerMessage {
    type: 'analyze';
    sectors: SectorNode[];
    connections: { sourceId: string; targetId: string }[];
    config: {
        faction: string;
        difficulty: number;
        minDefenseUnits: number;
        attackThreshold: number;
    };
}

interface WorkerResponse {
    type: 'decisions';
    decisions: AIDecision[];
}

/**
 * Analyze sectors and generate AI decisions
 */
function analyzeMap(
    sectors: SectorNode[],
    connections: { sourceId: string; targetId: string }[],
    config: WorkerMessage['config']
): AIDecision[] {
    const decisions: AIDecision[] = [];

    // Build connection map
    const connectionMap = new Map<string, string[]>();
    connections.forEach((conn) => {
        if (!connectionMap.has(conn.sourceId)) {
            connectionMap.set(conn.sourceId, []);
        }
        if (!connectionMap.has(conn.targetId)) {
            connectionMap.set(conn.targetId, []);
        }
        connectionMap.get(conn.sourceId)!.push(conn.targetId);
        connectionMap.get(conn.targetId)!.push(conn.sourceId);
    });

    // Get AI sectors
    const aiSectors = sectors.filter((s) => s.faction === config.faction);

    // Analyze each sector
    for (const sector of aiSectors) {
        if (sector.units <= config.minDefenseUnits) continue;

        const connectedIds = connectionMap.get(sector.id) || [];

        for (const connectedId of connectedIds) {
            const target = sectors.find((s) => s.id === connectedId);
            if (!target || target.faction === config.faction) continue;

            // Evaluate attack
            const attackerSettings = PROTOCOL_SETTINGS[sector.protocol] || PROTOCOL_SETTINGS.none;
            const defenderSettings = PROTOCOL_SETTINGS[target.protocol] || PROTOCOL_SETTINGS.none;

            const availableUnits = sector.units - config.minDefenseUnits;
            const effectiveAttack = availableUnits * attackerSettings.attackMultiplier;
            const effectiveDefense = target.units * defenderSettings.defenseMultiplier;

            if (effectiveAttack > effectiveDefense * config.attackThreshold) {
                let priority = 0;

                // Target is player - higher priority
                if (target.faction === Faction.PLAYER) {
                    priority += 30;
                }

                // Target is weak
                priority += Math.max(0, 20 - target.units);

                // Overwhelming force
                priority += Math.min(30, (effectiveAttack / effectiveDefense - 1) * 20);

                const attackRatio = 0.6 + Math.random() * 0.2;
                const unitCount = Math.floor(availableUnits * attackRatio);

                decisions.push({
                    type: 'attack',
                    sourceId: sector.id,
                    targetId: target.id,
                    unitCount,
                    priority,
                    reason: `Attacking ${target.name} with ${unitCount} units`,
                });
            }
        }
    }

    // Sort and filter
    decisions.sort((a, b) => b.priority - a.priority);

    // Apply difficulty filter
    const filteredDecisions = decisions.filter(() => Math.random() < config.difficulty);

    return filteredDecisions.slice(0, 3);
}

// Worker message handler
self.onmessage = (event: MessageEvent<WorkerMessage>) => {
    const { type, sectors, connections, config } = event.data;

    if (type === 'analyze') {
        const decisions = analyzeMap(sectors, connections, config);

        const response: WorkerResponse = {
            type: 'decisions',
            decisions,
        };

        self.postMessage(response);
    }
};

export { };
