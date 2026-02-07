/**
 * Math utilities for the game
 * Contains helper functions for 3D calculations and game logic
 */

import type { NodePosition } from '../domain';

/**
 * Calculate the distance between two 3D positions
 */
export function distance3D(a: NodePosition, b: NodePosition): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Linearly interpolate between two values
 */
export function lerp(start: number, end: number, t: number): number {
    return start + (end - start) * Math.max(0, Math.min(1, t));
}

/**
 * Linearly interpolate between two 3D positions
 */
export function lerp3D(a: NodePosition, b: NodePosition, t: number): NodePosition {
    return {
        x: lerp(a.x, b.x, t),
        y: lerp(a.y, b.y, t),
        z: lerp(a.z, b.z, t),
    };
}

/**
 * Clamp a value between min and max
 */
export function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

/**
 * Generate a random number between min and max
 */
export function randomRange(min: number, max: number): number {
    return Math.random() * (max - min) + min;
}

/**
 * Generate a random integer between min and max (inclusive)
 */
export function randomInt(min: number, max: number): number {
    return Math.floor(randomRange(min, max + 1));
}

/**
 * Generate a unique ID
 */
export function generateId(prefix: string = 'id'): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Convert degrees to radians
 */
export function degToRad(degrees: number): number {
    return degrees * (Math.PI / 180);
}

/**
 * Convert radians to degrees
 */
export function radToDeg(radians: number): number {
    return radians * (180 / Math.PI);
}

/**
 * Calculate the angle between two 2D points (ignoring Z)
 */
export function angle2D(from: NodePosition, to: NodePosition): number {
    return Math.atan2(to.y - from.y, to.x - from.x);
}

/**
 * Normalize a 3D vector
 */
export function normalize3D(v: NodePosition): NodePosition {
    const length = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
    if (length === 0) return { x: 0, y: 0, z: 0 };
    return {
        x: v.x / length,
        y: v.y / length,
        z: v.z / length,
    };
}

/**
 * Add two 3D vectors
 */
export function add3D(a: NodePosition, b: NodePosition): NodePosition {
    return {
        x: a.x + b.x,
        y: a.y + b.y,
        z: a.z + b.z,
    };
}

/**
 * Subtract two 3D vectors (a - b)
 */
export function subtract3D(a: NodePosition, b: NodePosition): NodePosition {
    return {
        x: a.x - b.x,
        y: a.y - b.y,
        z: a.z - b.z,
    };
}

/**
 * Scale a 3D vector by a scalar
 */
export function scale3D(v: NodePosition, scalar: number): NodePosition {
    return {
        x: v.x * scalar,
        y: v.y * scalar,
        z: v.z * scalar,
    };
}
