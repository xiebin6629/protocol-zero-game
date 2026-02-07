/**
 * DataLink - Represents a unit transfer between two nodes
 * Manages the visual flow of units from Source to Target
 */

import type { NodePosition } from './NodeEntity';
import type { Faction } from './Faction';

export interface DataLinkConfig {
    id: string;
    sourceId: string;
    targetId: string;
    sourcePosition: NodePosition;
    targetPosition: NodePosition;
    unitCount: number;
    faction: Faction;
    speed?: number;
    finalTargetId?: string;
}

/**
 * DataLink Entity
 * Represents units in transit between nodes
 */
export class DataLink {
    public readonly id: string;
    public readonly sourceId: string;
    public readonly targetId: string;
    public readonly sourcePosition: NodePosition;
    public readonly targetPosition: NodePosition;
    public readonly unitCount: number;
    public readonly faction: Faction;
    public readonly speed: number;
    public readonly finalTargetId?: string;

    /** Progress of the transfer (0 = start, 1 = lead arrived) */
    private _progress: number = 0;

    /** Whether the ENTIRE transfer is complete */
    private _isComplete: boolean = false;

    /** Creation timestamp */
    public readonly createdAt: number;

    /** Last time damage was taken (ms timestamp) */
    private _lastDamageTime: number = 0;

    /** Current actual unit count (can be reduced by damage) */
    private _currentUnitCount: number;

    /** Number of units that have already physically reached the target */
    private _unitsProcessed: number = 0;

    /** Shared stagger constant for logic/visual sync */
    public readonly progressStagger: number;

    constructor(config: DataLinkConfig) {
        this.id = config.id;
        this.sourceId = config.sourceId;
        this.targetId = config.targetId;
        this.sourcePosition = { ...config.sourcePosition };
        this.targetPosition = { ...config.targetPosition };
        this.unitCount = config.unitCount;
        this._currentUnitCount = config.unitCount;
        this.faction = config.faction;
        this.speed = config.speed ?? 2; // Units per second for travel
        this.finalTargetId = config.finalTargetId;
        this.createdAt = Date.now();

        // Calculate stagger based on distance to maintain visual consistency
        const distanceStagger = 0.1; // Reduced from 0.4 for tighter 5-wide formation
        this.progressStagger = distanceStagger / this.distance;
    }

    get unitCountActual(): number {
        return this._currentUnitCount;
    }

    get lastDamageTime(): number {
        return this._lastDamageTime;
    }

    get unitsArrivedCount(): number {
        return this._unitsProcessed;
    }

    /**
     * Apply damage to the moving units
     * @returns true if the link is destroyed
     */
    public applyDamage(amount: number): boolean {
        this._currentUnitCount = Math.max(0, this._currentUnitCount - amount);
        this._lastDamageTime = Date.now();
        if (this._currentUnitCount <= 0) {
            this._isComplete = true; // Mark as done so it gets removed
            return true;
        }
        return false;
    }

    get progress(): number {
        return this._progress;
    }

    get isComplete(): boolean {
        return this._isComplete;
    }

    /**
     * Get the current position based on progress with a slight marching curve
     */
    get currentPosition(): NodePosition {
        return this.getPositionAt(this._progress);
    }

    /**
     * Calculates position on the curved path for any given progress (0-1)
     */
    public getPositionAt(p: number): NodePosition {
        const basePos = {
            x: this.sourcePosition.x + (this.targetPosition.x - this.sourcePosition.x) * p,
            y: this.sourcePosition.y + (this.targetPosition.y - this.sourcePosition.y) * p,
            z: this.sourcePosition.z + (this.targetPosition.z - this.sourcePosition.z) * p,
        };

        // Path curve logic
        const arcHeight = 0.4;
        const dx = this.targetPosition.x - this.sourcePosition.x;
        const dz = this.targetPosition.z - this.sourcePosition.z;
        const len = Math.sqrt(dx * dx + dz * dz);

        const perpX = -dz / len;
        const perpZ = dx / len;

        const curve = Math.sin(p * Math.PI) * arcHeight;

        return {
            x: basePos.x + perpX * curve,
            y: basePos.y,
            z: basePos.z + perpZ * curve,
        };
    }

    /**
     * Calculate the total distance between source and target
     */
    get distance(): number {
        const dx = this.targetPosition.x - this.sourcePosition.x;
        const dy = this.targetPosition.y - this.sourcePosition.y;
        const dz = this.targetPosition.z - this.sourcePosition.z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    /**
     * Update the progress based on delta time
     * @param deltaTime - Time elapsed in seconds
     * @returns number of units that just reached the target in this tick
     */
    public update(deltaTime: number): number {
        if (this._isComplete) return 0;

        // Progress increment
        const progressIncrement = (this.speed * deltaTime) / this.distance;
        this._progress += progressIncrement;

        // Calculate how many units should have arrived by now
        // Unit i arrives when _progress - i * progressStagger >= 1
        // So progress >= 1 + i * progressStagger
        let unitsThatShouldBeInside = 0;
        if (this._progress >= 1) {
            unitsThatShouldBeInside = Math.floor((this._progress - 1) / this.progressStagger) + 1;
        }

        // Clamp by actual units remaining
        const targetTotalArrivals = Math.min(Math.ceil(this._currentUnitCount), unitsThatShouldBeInside);

        const newlyArrived = Math.max(0, targetTotalArrivals - this._unitsProcessed);
        this._unitsProcessed += newlyArrived;

        // Link is complete only when ALL remaining units have entered
        if (this._unitsProcessed >= Math.ceil(this._currentUnitCount)) {
            this._isComplete = true;
        }

        return newlyArrived;
    }

    /**
     * Handle collision with an opposing unit
     * Removes the front-most unit visually and logically
     * @returns The position where the collision occurred, or null if no unit available
     */
    public collide(): NodePosition | null {
        // Check if we have units that haven't "arrived" (meaning they are on the path)
        if (this._unitsProcessed >= this._currentUnitCount) {
            return null;
        }

        // Get position of the front-most unit
        const p = this._progress - (this._unitsProcessed * this.progressStagger);

        // If progress is effectively < 0, the unit hasn't really left source? 
        // Collision usually happens when paths cross, so p should be valid.
        const position = this.getPositionAt(Math.max(0, Math.min(1, p)));

        // Increment processed count to "skip" this unit
        this._unitsProcessed++;

        // If all units processed, mark complete
        if (this._unitsProcessed >= Math.ceil(this._currentUnitCount)) {
            this._isComplete = true;
        }

        return position;
    }

    /**
     * Check if there are active units on the path
     */
    get hasUnits(): boolean {
        return !this._isComplete && this._unitsProcessed < this._currentUnitCount;
    }

    /**
     * Get visual progress of the front-most unit
     */
    get frontProgress(): number {
        return this._progress - (this._unitsProcessed * this.progressStagger);
    }

    /**
     * Convert to a plain object for serialization
     */
    public toJSON(): object {
        return {
            id: this.id,
            sourceId: this.sourceId,
            targetId: this.targetId,
            sourcePosition: this.sourcePosition,
            targetPosition: this.targetPosition,
            unitCount: this.unitCount,
            faction: this.faction,
            speed: this.speed,
            progress: this._progress,
            isComplete: this._isComplete,
        };
    }
}