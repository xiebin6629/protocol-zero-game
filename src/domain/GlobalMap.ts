/**
 * GlobalMap - Graph-based data structure for the sector nebula
 * Manages node connections and map topology for conquest mode
 */

import type { NodeEntityConfig } from './NodeEntity';
import { Faction } from './Faction';
import { ProtocolType } from './Protocol';
import { axialToWorld } from '../utils/HexUtils';

/**
 * Connection between two nodes
 */
export interface NodeConnection {
    sourceId: string;
    targetId: string;
    distance: number;
}

/**
 * Sector definition with position and grid coordinates
 */
export interface SectorNode {
    id: string;
    name: string;
    position: { x: number; y: number; z: number };
    gridPos: { q: number, r: number }; // Hex coordinates
    faction: Faction;
    protocol: ProtocolType;
    units: number;
    maxUnits: number;
    baseGenerationRate: number;
    connectedTo: string[];
}

/**
 * Global map state for persistence
 */
export interface GlobalMapState {
    sectors: SectorNode[];
    connections: NodeConnection[];
    playerFaction: Faction;
    lastSaved: number;
    gameTime: number; // Total game time in seconds
}

/**
 * GlobalMap class - Manages the sector nebula topology
 */
export class GlobalMap {
    private sectors: Map<string, SectorNode>;
    private connections: NodeConnection[];
    private playerFaction: Faction;
    private gameTime: number;

    constructor() {
        this.sectors = new Map();
        this.connections = [];
        this.playerFaction = Faction.PLAYER;
        this.gameTime = 0;
    }

    /**
     * Initialize with default hex grid layout
     */
    public initializeDefault(): void {
        const hexLayout = [
            // Center
            { id: 'sector_center', q: 0, r: 0, faction: Faction.NEUTRAL, name: 'Central Core', units: 40 },

            // Inner Ring
            { id: 'sector_alpha', q: -1, r: 0, faction: Faction.PLAYER, name: 'Alpha Prime', units: 30 },
            { id: 'sector_beta', q: 0, r: -1, faction: Faction.PLAYER, name: 'Beta Station', units: 25 },
            { id: 'sector_neutral_1', q: 1, r: -1, faction: Faction.NEUTRAL, name: 'Nexus Hub', units: 15 },
            { id: 'sector_delta', q: 1, r: 0, faction: Faction.ENEMY, name: 'Delta Fortress', units: 30 },
            { id: 'sector_epsilon', q: 0, r: 1, faction: Faction.ENEMY, name: 'Epsilon Base', units: 25 },
            { id: 'sector_neutral_2', q: -1, r: 1, faction: Faction.NEUTRAL, name: 'Void Gate', units: 15 },

            // Outer extensions
            { id: 'sector_omega', q: 2, r: 0, faction: Faction.ENEMY, name: 'Omega Citadel', units: 50 },
            { id: 'sector_gamma', q: -2, r: 0, faction: Faction.PLAYER, name: 'Gamma Outpost', units: 25 },
        ];

        const defaultSectors: SectorNode[] = hexLayout.map(h => {
            const world = axialToWorld(h.q, h.r);
            return {
                id: h.id,
                name: h.name,
                position: { x: world.x, y: 0.5, z: world.z },
                gridPos: { q: h.q, r: h.r },
                faction: h.faction,
                protocol: ProtocolType.NONE,
                units: h.units || 20,
                maxUnits: 150,
                baseGenerationRate: 1.2,
                connectedTo: [], // Will be auto-populated
            };
        });

        // Add sectors
        defaultSectors.forEach((sector) => {
            this.sectors.set(sector.id, sector);
        });

        // Auto-build connections based on hex adjacency
        this.buildHexConnections();
    }

    private buildHexConnections(): void {
        this.connections = [];
        const sectorsArray = Array.from(this.sectors.values());

        sectorsArray.forEach(source => {
            sectorsArray.forEach(target => {
                if (source.id === target.id) return;

                // Axial distance check
                const dq = Math.abs(source.gridPos.q - target.gridPos.q);
                const dr = Math.abs(source.gridPos.r - target.gridPos.r);
                const ds = Math.abs((source.gridPos.q + source.gridPos.r) - (target.gridPos.q + target.gridPos.r));
                const dist = Math.max(dq, dr, ds);

                if (dist === 1) { // They are neighbors
                    if (!source.connectedTo.includes(target.id)) {
                        source.connectedTo.push(target.id);
                    }

                    // Add connection for rendering
                    if (source.id < target.id) { // Avoid double connections in array
                        this.connections.push({
                            sourceId: source.id,
                            targetId: target.id,
                            distance: 1
                        });
                    }
                }
            });
        });
    }

    /**
     * Get all sectors as an array
     */
    public getSectors(): SectorNode[] {
        return Array.from(this.sectors.values());
    }

    /**
     * Get all connections
     */
    public getConnections(): NodeConnection[] {
        return this.connections;
    }

    /**
     * Get a specific sector
     */
    public getSector(id: string): SectorNode | undefined {
        return this.sectors.get(id);
    }

    /**
     * Update sector state
     */
    public updateSector(id: string, updates: Partial<SectorNode>): void {
        const sector = this.sectors.get(id);
        if (sector) {
            this.sectors.set(id, { ...sector, ...updates });
        }
    }

    /**
     * Add a new sector to the map
     */
    public addSector(sector: SectorNode): void {
        this.sectors.set(sector.id, sector);
    }

    /**
     * Add a connection between two sectors
     */
    public addConnection(sourceId: string, targetId: string, distance: number = 1): void {
        const exists = this.connections.some(c =>
            (c.sourceId === sourceId && c.targetId === targetId) ||
            (c.sourceId === targetId && c.targetId === sourceId)
        );

        if (!exists) {
            // Add connection (undirected graph effectively, but stored as directed edge)
            // We usually store one object or two? 
            // In buildHexConnections we store one where source < target.
            // But let's follow the pattern in buildHexConnections.

            // Should we update connectedTo arrays? Yes.
            const source = this.sectors.get(sourceId);
            const target = this.sectors.get(targetId);

            if (source && target) {
                if (!source.connectedTo.includes(targetId)) source.connectedTo.push(targetId);
                if (!target.connectedTo.includes(sourceId)) target.connectedTo.push(sourceId);
            }

            this.connections.push({
                sourceId,
                targetId,
                distance
            });
        }
    }

    /**
     * Get connected sector IDs for a given sector
     */
    public getConnectedSectors(sectorId: string): string[] {
        const sector = this.sectors.get(sectorId);
        return sector ? sector.connectedTo : [];
    }

    /**
     * Check if two sectors are connected
     */
    public areConnected(sectorA: string, sectorB: string): boolean {
        const sector = this.sectors.get(sectorA);
        return sector ? sector.connectedTo.includes(sectorB) : false;
    }

    /**
     * Convert sectors to NodeEntityConfig for game initialization
     */
    public toNodeConfigs(): NodeEntityConfig[] {
        return this.getSectors().map((sector) => ({
            id: sector.id,
            position: sector.position,
            faction: sector.faction,
            protocol: sector.protocol,
            initialUnits: sector.units,
            maxUnits: sector.maxUnits,
            baseGenerationRate: sector.baseGenerationRate,
        }));
    }

    /**
     * Export state for persistence
     */
    public exportState(): GlobalMapState {
        return {
            sectors: this.getSectors(),
            connections: this.connections,
            playerFaction: this.playerFaction,
            lastSaved: Date.now(),
            gameTime: this.gameTime,
        };
    }

    /**
     * Import state from persistence
     */
    public importState(state: GlobalMapState): void {
        this.sectors.clear();
        state.sectors.forEach((sector) => {
            this.sectors.set(sector.id, sector);
        });
        this.connections = state.connections;
        this.playerFaction = state.playerFaction;
        this.gameTime = state.gameTime;
    }

    /**
     * Get sectors by faction
     */
    public getSectorsByFaction(faction: Faction): SectorNode[] {
        return this.getSectors().filter((s) => s.faction === faction);
    }

    /**
     * Update game time
     */
    public updateGameTime(deltaSeconds: number): void {
        this.gameTime += deltaSeconds;
    }

    /**
     * Find the next hop in the shortest path from start to end
     * Returns null if no path exists
     */
    public findNextHop(startId: string, endId: string): string | null {
        if (startId === endId) return null;
        if (this.areConnected(startId, endId)) return endId;

        // BFS to find path
        const queue: string[] = [startId];
        const visited = new Set<string>([startId]);
        const parent = new Map<string, string>(); // child -> parent

        while (queue.length > 0) {
            const current = queue.shift()!;

            if (current === endId) break;

            const neighbors = this.getConnectedSectors(current);
            for (const neighbor of neighbors) {
                if (!visited.has(neighbor)) {
                    visited.add(neighbor);
                    parent.set(neighbor, current);
                    queue.push(neighbor);
                }
            }
        }

        if (!parent.has(endId)) return null; // No path

        // Backtrack to find the first step after startId
        let curr = endId;
        while (parent.get(curr) !== startId) {
            curr = parent.get(curr)!;
        }

        return curr;
    }
}
