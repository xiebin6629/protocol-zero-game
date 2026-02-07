/**
 * NodeEntity - Pure TypeScript class representing a game node
 * This is a domain entity that contains all node logic, independent of React/Three.js
 * 
 * Nodes are the core game elements that generate and store units.
 * They can be captured, upgraded, and equipped with protocols.
 */

import { getMediator } from '../core/GameMediator';
import { NODE_EVENTS } from '../core/events';
import { Faction } from './Faction';
import { ProtocolType, PROTOCOL_CONFIGS } from './Protocol';

export interface NodePosition {
    x: number;
    y: number;
    z: number;
}

export interface NodeEntityConfig {
    id: string;
    position: NodePosition;
    faction?: Faction;
    protocol?: ProtocolType;
    initialUnits?: number;
    maxUnits?: number;
    baseGenerationRate?: number;
}

/**
 * NodeEntity - Core game node logic
 * Handles unit generation, faction ownership, and protocol effects
 */
export class NodeEntity {
    /** Unique identifier for this node */
    public readonly id: string;

    /** 3D position of the node */
    public readonly position: NodePosition;

    /** Current faction controlling this node */
    private _faction: Faction;

    /** Currently active protocol */
    private _protocol: ProtocolType;

    /** Current unit count */
    private _units: number;

    /** Maximum unit capacity */
    private _maxUnits: number;

    /** Base units generated per second */
    private _baseGenerationRate: number;

    /** Whether unit generation is active */
    private _isGenerating: boolean = false;

    /** Timer ID for generation loop */
    private _generationTimerId: ReturnType<typeof setInterval> | null = null;

    /** Last time units were generated (for requestAnimationFrame) */
    private _lastGenerationTime: number = 0;

    /** Animation frame ID for RAF-based generation */
    private _animationFrameId: number | null = null;

    constructor(config: NodeEntityConfig) {
        this.id = config.id;
        this.position = { ...config.position };
        this._faction = config.faction ?? Faction.NEUTRAL;
        this._protocol = config.protocol ?? ProtocolType.NONE;
        this._units = config.initialUnits ?? 0;
        this._maxUnits = config.maxUnits ?? 100;
        this._baseGenerationRate = config.baseGenerationRate ?? 1;
    }

    // Getters for read-only access

    get faction(): Faction {
        return this._faction;
    }

    get protocol(): ProtocolType {
        return this._protocol;
    }

    get units(): number {
        return this._units;
    }

    get maxUnits(): number {
        return this._maxUnits;
    }

    get isGenerating(): boolean {
        return this._isGenerating;
    }

    /**
     * Get the effective generation rate considering protocol effects
     */
    get effectiveGenerationRate(): number {
        const protocolConfig = PROTOCOL_CONFIGS[this._protocol];
        return this._baseGenerationRate * protocolConfig.generationMultiplier;
    }

    /**
     * Set the faction controlling this node
     * Notifies mediator of the change
     */
    public setFaction(faction: Faction): void {
        const previousFaction = this._faction;
        this._faction = faction;

        if (previousFaction !== faction) {
            getMediator().notify(this, NODE_EVENTS.NODE_CAPTURED, {
                nodeId: this.id,
                previousFaction,
                newFaction: faction,
            });
        }
    }

    /**
     * Set the protocol for this node
     */
    public setProtocol(protocol: ProtocolType): void {
        this._protocol = protocol;
    }

    /**
     * Add units to this node (capped at maxUnits)
     */
    public addUnits(count: number): void {
        const previousUnits = this._units;
        this._units = Math.min(this._units + count, this._maxUnits);

        if (previousUnits !== this._units) {
            this.notifyUnitsChanged();
        }
    }

    /**
     * Remove units from this node
     * @returns The actual number of units removed (may be less if not enough units)
     */
    public removeUnits(count: number): number {
        const removed = Math.min(count, this._units);
        const previousUnits = this._units;
        this._units -= removed;

        if (previousUnits !== this._units) {
            this.notifyUnitsChanged();
        }

        return removed;
    }

    /**
     * Set units directly (for initialization or special situations)
     */
    public setUnits(count: number): void {
        const previousUnits = this._units;
        this._units = Math.max(0, Math.min(count, this._maxUnits));

        if (previousUnits !== this._units) {
            this.notifyUnitsChanged();
        }
    }

    /**
     * Start unit generation using setInterval
     * Neutral nodes do not generate units
     */
    /**
     * Start unit generation using setInterval
     * Neutral nodes regenerate at 30% speed
     */
    public startGeneration(): void {
        if (this._isGenerating) {
            return;
        }

        this._isGenerating = true;

        let rate = this.effectiveGenerationRate;
        if (this._faction === Faction.NEUTRAL) {
            rate *= 0.5;
        }

        const intervalMs = 1000 / rate;

        this._generationTimerId = setInterval(() => {
            if (this._units < this._maxUnits) {
                this.addUnits(1);
            }
        }, intervalMs);

        getMediator().notify(this, NODE_EVENTS.GENERATION_STARTED, { nodeId: this.id });
    }

    /**
     * Start unit generation using requestAnimationFrame
     * This provides smoother updates synchronized with the render loop
     */
    public startGenerationRAF(): void {
        if (this._isGenerating) {
            return;
        }

        console.log(`[NodeEntity] Starting generation for ${this.id} (${this.faction}). Rate: ${this.effectiveGenerationRate}`);

        this._isGenerating = true;
        this._lastGenerationTime = performance.now();

        const generateUnits = (currentTime: number) => {
            if (!this._isGenerating) return;

            const deltaTime = (currentTime - this._lastGenerationTime) / 1000;

            // Neutral regenerates slowly
            let rate = this.effectiveGenerationRate;
            if (this._faction === Faction.NEUTRAL) {
                rate *= 0.5;
            }

            const unitsToAdd = deltaTime * rate;

            // Log sparingly (e.g. only when adding) or if it's been a while? 
            // Too much log spam if we log every frame.

            if (unitsToAdd >= 1 && this._units < this._maxUnits) {
                const amount = Math.floor(unitsToAdd);
                console.log(`[NodeEntity] ${this.id} generated ${amount} units. Total: ${this._units + amount}`);
                this.addUnits(amount);
                this._lastGenerationTime = currentTime;
            } else if (this._units >= this._maxUnits) {
                // Determine if we should log full? Maybe once.
                this._lastGenerationTime = currentTime; // Keep time moving even if full so we don't burst when units dropped
            }

            this._animationFrameId = requestAnimationFrame(generateUnits);
        };

        this._animationFrameId = requestAnimationFrame(generateUnits);
        getMediator().notify(this, NODE_EVENTS.GENERATION_STARTED, { nodeId: this.id });
    }

    /**
     * Stop unit generation
     */
    public stopGeneration(): void {
        if (!this._isGenerating) return;

        this._isGenerating = false;

        if (this._generationTimerId !== null) {
            clearInterval(this._generationTimerId);
            this._generationTimerId = null;
        }

        if (this._animationFrameId !== null) {
            cancelAnimationFrame(this._animationFrameId);
            this._animationFrameId = null;
        }

        getMediator().notify(this, NODE_EVENTS.GENERATION_STOPPED, { nodeId: this.id });
    }

    /**
     * Cleanup method - should be called when the node is removed
     */
    public dispose(): void {
        this.stopGeneration();
    }

    /**
     * Notify the mediator that units have changed
     */
    private notifyUnitsChanged(): void {
        getMediator().notify(this, NODE_EVENTS.UNITS_CHANGED, {
            nodeId: this.id,
            units: this._units,
            maxUnits: this._maxUnits,
        });
    }

    /**
     * Convert to a plain object for serialization
     */
    public toJSON(): object {
        return {
            id: this.id,
            position: this.position,
            faction: this._faction,
            protocol: this._protocol,
            units: this._units,
            maxUnits: this._maxUnits,
            baseGenerationRate: this._baseGenerationRate,
        };
    }
}
