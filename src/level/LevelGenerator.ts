/**
 * LevelGenerator - Procedural generation for game levels
 * Creates random maps with balanced gameplay
 */

import { Faction } from '../domain';
import type { LevelSchema, SectorDefinition, ConnectionDefinition } from './LevelLoader';

export interface LevelGeneratorOptions {
    nodeCount: number;
    factionCount: number; // Number of enemy factions
    mapRadius: number;
    connectionDensity: number; // 1.0 = minimum spanning tree, >1.0 = more loops
}

export class LevelGenerator {
    /**
     * Generate a random level based on options
     */
    static generateRandomLevel(options: LevelGeneratorOptions = {
        nodeCount: 60, // Increased to 60
        factionCount: 3,
        mapRadius: 20, // Increased to 20
        connectionDensity: 1.5
    }): LevelSchema {
        const nodes: SectorDefinition[] = [];
        const connections: ConnectionDefinition[] = [];

        // 1. Setup Factions
        // 1. Setup Factions
        const enemyFactions = [Faction.ENEMY, Faction.ENEMY_2, Faction.ENEMY_3];
        // Ensure we don't exceed available factions
        const count = Math.max(1, Math.min(options.factionCount, enemyFactions.length));
        const activeEnemies = enemyFactions.slice(0, count);

        // 2. Generate Hex Grid (BFS Spiral)
        // Helps ensure tight packing starting from center
        const resultCoords: { q: number, r: number }[] = [];
        const visited = new Set<string>();
        const queue: { q: number, r: number }[] = [{ q: 0, r: 0 }];
        visited.add("0,0");

        // Directions for flat-topped hexes (or pointy - consistent with HexUtils)
        const directions = [
            { q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 },
            { q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 }
        ];

        while (resultCoords.length < options.nodeCount && queue.length > 0) {
            const current = queue.shift()!;
            resultCoords.push(current);

            // Add neighbors to queue
            for (const d of directions) {
                const nQ = current.q + d.q;
                const nR = current.r + d.r;
                const key = `${nQ},${nR}`;
                if (!visited.has(key)) {
                    visited.add(key);
                    queue.push({ q: nQ, r: nR });
                }
            }
        }

        // Helper to convert to world
        const HEX_SIZE = 2.0;
        const axialToWorldLocal = (q: number, r: number) => {
            const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
            const z = HEX_SIZE * (3 / 2) * r;
            return { x, z };
        };

        // 3. Assign Roles (Radial Distribution)
        const assignments = new Map<string, Faction>();
        const assignedNodes = new Set<Object>();

        // We treat Player as one of the factions for distribution purposes
        const allFactions = [Faction.PLAYER, ...activeEnemies];
        const totalFactions = allFactions.length;

        // Calculate "Ideal" positions around the circle
        // Start Player at -PI/2 (Top) or PI (Left)? Let's put Player at -PI/2 (North/Top)
        // actually standard "Top" in 2D is -Y, but here Z is Y. 
        // Let's just use simple radial starting from 0.

        allFactions.forEach((faction, index) => {
            // Distribute angles evenly
            const angle = (index / totalFactions) * Math.PI * 2;

            // Target vector (on the rim of the map)
            const tx = Math.cos(angle) * options.mapRadius * 1.5; // * 2.0 to be sure we hit the edge?
            const tz = Math.sin(angle) * options.mapRadius * 1.5;

            // Find closest generated node to this target position
            let bestNode = resultCoords[0];
            let minDst = Infinity;

            for (const coord of resultCoords) {
                if (assignedNodes.has(coord)) continue;

                const pos = axialToWorldLocal(coord.q, coord.r);
                const d = Math.pow(pos.x - tx, 2) + Math.pow(pos.z - tz, 2);
                if (d < minDst) {
                    minDst = d;
                    bestNode = coord;
                }
            }

            assignments.set(`${bestNode.q},${bestNode.r}`, faction);
            assignedNodes.add(bestNode);
        });

        // 4. Create Node Definitions
        resultCoords.forEach((coord) => {
            const pos = axialToWorldLocal(coord.q, coord.r);
            const key = `${coord.q},${coord.r}`;

            let faction: Faction = Faction.NEUTRAL;
            let name = "Sector";
            let units = 10;
            let maxUnits = 50;
            let rate = 0.5;

            if (assignments.has(key)) {
                faction = assignments.get(key)!;
                if (faction === Faction.PLAYER) {
                    name = "Command Center";
                    units = 100;
                    maxUnits = 400; // Increased max
                    rate = 5.0;     // Fast recovery
                } else {
                    name = "Enemy HQ";
                    units = 100;
                    maxUnits = 400; // Increased max
                    rate = 5.0;     // Fast recovery
                }
            } else {
                // Randomize neutrals - Slower recovery
                units = 5 + Math.floor(Math.random() * 20);
                maxUnits = 30 + Math.floor(Math.random() * 30);
                // Rate between 0.1 and 0.4
                rate = Number((0.1 + Math.random() * 0.3).toFixed(2));
            }

            const node = this.createSector(
                `sector_${coord.q}_${coord.r}`,
                name,
                pos,
                faction,
                units,
                maxUnits,
                rate
            );
            nodes.push(node);
        });

        // 5. Generate Connections (Grid Adjacency)
        nodes.forEach(node => {
            const parts = node.id.split('_');
            if (parts.length < 3) return;

            const q = parseInt(parts[1]);
            const r = parseInt(parts[2]);

            directions.forEach(d => {
                const nQ = q + d.q;
                const nR = r + d.r;
                const targetId = `sector_${nQ}_${nR}`;
                const targetNode = nodes.find(n => n.id === targetId);

                if (targetNode) {
                    // Add connection if not exists (undirected check logic)
                    // Since we iterate all nodes, simple id comparison avoids duplicates
                    if (node.id < targetNode.id) {
                        connections.push({ source: node.id, target: targetNode.id });
                    }
                }
            });
        });

        return {
            version: '1.0.0',
            name: 'Hex Grid Map',
            description: 'Procedurally generated hexagonal grid.',
            settings: {
                playerStartSectors: 1,
                enemyStartSectors: activeEnemies.length,
                neutralSectors: options.nodeCount - 1 - activeEnemies.length,
                aiDifficulty: 0.7
            },
            sectors: nodes,
            connections: connections
        };
    }

    // Helper needed for the above block
    private static createSector(id: string, name: string, pos: { x: number, z: number }, faction: Faction, units: number, max: number, rate: number): SectorDefinition {
        return {
            id,
            name,
            position: { x: Number(pos.x.toFixed(2)), z: Number(pos.z.toFixed(2)) },
            faction: faction as any, // Cast to any to satisfy specific string union if needed, or update SectorDefinition
            units,
            maxUnits: max,
            generationRate: Number(rate.toFixed(1)),
            protocol: 'none'
        };
    }


}
