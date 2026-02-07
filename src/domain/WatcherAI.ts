/**
 * WatcherAI - Dynamic adversary AI for conquest mode
 * Monitors player-owned nodes and initiates strategic attacks
 */

import { Faction } from './Faction';
import { ProtocolType } from './Protocol';
import type { GlobalMap, SectorNode } from './GlobalMap';

/**
 * AI decision result
 */
export interface AIDecision {
    type: 'attack' | 'reinforce' | 'upgrade' | 'wait';
    sourceId?: string;
    targetId?: string;
    unitCount?: number;
    protocol?: ProtocolType;
    priority: number; // Higher = more urgent
    reason: string;
}

/**
 * AI configuration options
 */
export interface WatcherAIConfig {
    /** Faction this AI controls */
    faction: Faction;
    /** Difficulty level (0-1, affects decision quality) */
    difficulty: number;
    /** Minimum units to keep for defense */
    minDefenseUnits: number;
    /** Attack threshold (only attack if we have this many more units) */
    attackThreshold: number;
    /** Update interval in milliseconds */
    updateInterval: number;
}

/**
 * WatcherAI - Strategic AI that monitors and attacks weak points
 */
export class WatcherAI {
    private config: WatcherAIConfig;
    private lastUpdateTime: number = 0;
    private isActive: boolean = false;
    private pendingDecisions: AIDecision[] = [];

    constructor(config: Partial<WatcherAIConfig> = {}) {
        this.config = {
            faction: Faction.ENEMY,
            difficulty: 0.8, // Slightly harder
            minDefenseUnits: 3,  // Lowered from 5 to allow earlier expansion
            attackThreshold: 0.6, // Evaluation: (AttackerUnits - MinDefense) > TargetUnits * 0.6
            updateInterval: 1000, // Faster updates (1s)
            ...config,
        };
        console.log(`[WatcherAI:${this.config.faction}] Initialized`, this.config);
    }

    /**
     * Start the AI decision loop
     */
    /**
     * Start the AI decision loop
     */
    /**
     * Start the AI decision loop
     */
    public start(globalMap: GlobalMap, nodes: Map<string, any>): void {
        this.isActive = true;
        this.lastUpdateTime = performance.now();
        this.scheduleUpdate(globalMap, nodes);
    }

    /**
     * Stop the AI
     */
    public stop(): void {
        this.isActive = false;
        if (this.updateFrameId !== null) {
            cancelAnimationFrame(this.updateFrameId);
            this.updateFrameId = null;
        }
    }

    /**
     * Get pending decisions and clear them
     */
    public getAndClearDecisions(): AIDecision[] {
        const decisions = [...this.pendingDecisions];
        this.pendingDecisions = [];
        return decisions;
    }

    private updateFrameId: number | null = null;

    /**
     * Run AI decision cycle using requestIdleCallback
     * This ensures AI calculations don't drop frames
     */
    public scheduleUpdate(globalMap: GlobalMap, nodes: Map<string, any>): void {
        if (!this.isActive) return;

        if (this.updateFrameId !== null) {
            cancelAnimationFrame(this.updateFrameId);
        }

        if ('requestIdleCallback' in window) {
            this.updateFrameId = window.requestIdleCallback(
                (deadline) => {
                    this.runDecisionCycle(globalMap, nodes, deadline.timeRemaining());
                },
                { timeout: this.config.updateInterval }
            );
        } else {
            // Fallback for browsers without requestIdleCallback
            this.updateFrameId = requestAnimationFrame(() => {
                this.runDecisionCycle(globalMap, nodes, 16);
            });
        }
    }

    /**
     * Main decision cycle - analyze map and make strategic decisions
     */
    private runDecisionCycle(globalMap: GlobalMap, nodes: Map<string, any>, timeRemaining: number): void {
        if (!this.isActive) return;

        // Sync GlobalMap with current Node state to ensure AI isn't blind
        nodes.forEach((nodeEntity) => {
            const sector = globalMap.getSector(nodeEntity.id);
            if (sector) {
                // Update units and faction from live entity
                if (sector.units !== nodeEntity.units || sector.faction !== nodeEntity.faction) {
                    globalMap.updateSector(nodeEntity.id, {
                        units: nodeEntity.units,
                        faction: nodeEntity.faction
                    });
                }
            }
        });

        if (timeRemaining < 5) {
            this.scheduleUpdate(globalMap, nodes);
            return;
        }

        const now = performance.now();
        // Throttle check
        if (now - this.lastUpdateTime < this.config.updateInterval) {
            this.scheduleUpdate(globalMap, nodes);
            return;
        }

        this.lastUpdateTime = now;

        // Get AI-controlled sectors
        const aiSectors = globalMap.getSectorsByFaction(this.config.faction);

        if (aiSectors.length === 0 && Math.random() < 0.05) {
            console.warn(`[WatcherAI:${this.config.faction}] No sectors found! Active: ${this.isActive}`);
        }

        // Analyze each sector and generate decisions
        const decisions: AIDecision[] = [];

        for (const sector of aiSectors) {
            const sectorDecisions = this.analyzeSector(sector, globalMap);
            decisions.push(...sectorDecisions);
        }

        if (decisions.length > 0) {
            console.log(`[WatcherAI:${this.config.faction}] Generated ${decisions.length} potential actions.`);
        }

        // Sort by priority and pick best decisions
        decisions.sort((a, b) => b.priority - a.priority);

        // Apply difficulty filter - lower difficulty means random chance to skip
        const filteredDecisions = decisions.filter(() => {
            return Math.random() < this.config.difficulty;
        });

        // Take top decisions (limit to prevent spam)
        this.pendingDecisions = filteredDecisions.slice(0, 3);

        // Schedule next update
        this.scheduleUpdate(globalMap, nodes);
    }

    /**
     * Analyze a single sector and generate possible decisions
     */
    private analyzeSector(sector: SectorNode, globalMap: GlobalMap): AIDecision[] {
        const decisions: AIDecision[] = [];
        const allSectors = globalMap.getSectors();

        // Skip if sector has too few units
        if (sector.units <= this.config.minDefenseUnits) {
            return decisions;
        }

        // Analyze neighbors for attack opportunities (AI Vision Restraint)
        // Instead of scanning the whole map, we only look at what we can touch.
        // This simulates Fog of War for the AI.
        for (const neighborId of sector.connectedTo) {
            const otherSector = globalMap.getSector(neighborId);
            // Verify neighbor exists and isn't self (shouldn't be)
            if (!otherSector || otherSector.id === sector.id) continue;

            // Check if it's an enemy or neutral sector
            if (otherSector.faction !== this.config.faction) {
                const attackDecision = this.evaluateAttack(sector, otherSector);
                if (attackDecision) {
                    // Penalty for distance (though neighbors are usually close, still good for choosing *which* neighbor)
                    const dist = calculateDistance(sector.position, otherSector.position);
                    attackDecision.priority -= dist * 2;
                    decisions.push(attackDecision);
                }
            } else {
                // Consider reinforcing weak allied sectors
                const reinforceDecision = this.evaluateReinforceTo(sector, otherSector);
                if (reinforceDecision) {
                    const dist = calculateDistance(sector.position, otherSector.position);
                    reinforceDecision.priority -= dist;
                    decisions.push(reinforceDecision);
                }
            }
        }

        return decisions;
    }

    /**
     * Evaluate an attack opportunity
     */
    private evaluateAttack(attacker: SectorNode, defender: SectorNode): AIDecision | null {
        // Effective power simplified since protocols are default
        const defensePower = defender.units;

        // Check if we have enough advantage
        const availableUnits = attacker.units - this.config.minDefenseUnits;
        const effectiveAttackPower = availableUnits;

        if (effectiveAttackPower <= defensePower * this.config.attackThreshold) {
            return null; // Not enough advantage
        }

        // Calculate priority
        let priority = 0;

        // FFA Priority Logic:
        // 1. Weakness: Higher priority for weaker targets
        priority += Math.max(0, 30 - defender.units);

        // 2. Faction Bias (Optional): Maybe prefer Player slightly, but not exclusively
        if (defender.faction === Faction.PLAYER) {
            priority += 10; // Reduced from 40 to 10
        }

        // 3. Expansion: Prefer Neutrals if they are very weak (free real estate)
        if (defender.faction === Faction.NEUTRAL && defender.units < 10) {
            priority += 20;
        }

        // Calculate optimal attack force
        const attackRatio = 0.5 + Math.random() * 0.3;
        const unitCount = Math.floor(availableUnits * attackRatio);

        return {
            type: 'attack',
            sourceId: attacker.id,
            targetId: defender.id,
            unitCount: unitCount,
            priority: priority,
            reason: `Attacking ${defender.name} (${defender.faction})`,
        };
    }

    /**
     * Evaluate reinforcement to a specific ally
     */
    private evaluateReinforceTo(source: SectorNode, ally: SectorNode): AIDecision | null {
        if (source.units < this.config.minDefenseUnits * 3) return null;
        if (ally.units >= source.units * 0.5) return null;

        const reinforceCount = Math.floor((source.units - this.config.minDefenseUnits) * 0.3);

        return {
            type: 'reinforce',
            sourceId: source.id,
            targetId: ally.id,
            unitCount: reinforceCount,
            priority: 10 + (this.config.minDefenseUnits - ally.units),
            reason: `Reinforcing ${ally.name}`,
        };
    }

    // Helper removed as evaluateReinforceTo replaces its logic

    /**
     * Check if the AI is currently active
     */
    public isRunning(): boolean {
        return this.isActive;
    }

    /**
     * Update difficulty
     */
    public setDifficulty(difficulty: number): void {
        this.config.difficulty = Math.max(0, Math.min(1, difficulty));
    }
}

function calculateDistance(a: { x: number, y: number, z: number }, b: { x: number, y: number, z: number }): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
