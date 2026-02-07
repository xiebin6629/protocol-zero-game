/**
 * HexUtils - Standard hexagon math for grid alignment and adjacency
 * Using Pointy-topped hex layout
 */

import { Shape } from 'three';

export const HEX_SIZE = 2.0; // Radius from center to corner

/**
 * Converts axial coordinates (q, r) to 3D world position (x, z)
 */
export function axialToWorld(q: number, r: number): { x: number, z: number } {
    const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
    const z = HEX_SIZE * (3 / 2) * r;
    return { x, z };
}

/**
 * Converts world position (x, z) to the nearest axial hex coordinates (q, r)
 */
export function worldToAxial(x: number, z: number): { q: number, r: number } {
    const q = (Math.sqrt(3) / 3 * x - 1 / 3 * z) / HEX_SIZE;
    const r = (2 / 3 * z) / HEX_SIZE;
    return hexRound(q, r);
}

/**
 * Rounds fractional axial coordinates to the nearest integer hex
 */
function hexRound(fq: number, fr: number): { q: number, r: number } {
    let q = Math.round(fq);
    let r = Math.round(fr);
    let s = Math.round(-fq - fr);

    const qDiff = Math.abs(q - fq);
    const rDiff = Math.abs(r - fr);
    const sDiff = Math.abs(s - (-fq - fr));

    if (qDiff > rDiff && qDiff > sDiff) {
        q = -r - s;
    } else if (rDiff > sDiff) {
        r = -q - s;
    }
    
    return { q, r };
}

/**
 * Generates a regular hexagon shape for Three.js
 */
export function createHexShape(size: number): Shape {
    const shape = new Shape();
    const angleStep = Math.PI / 3;
    const startAngle = Math.PI / 6; // Offset for pointy-topped

    for (let i = 0; i < 6; i++) {
        const angle = startAngle + i * angleStep;
        const x = size * Math.cos(angle);
        const y = size * Math.sin(angle);
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();
    return shape;
}

/**
 * Get neighbors for an axial coordinate
 */
export function getHexNeighbors(q: number, r: number): { q: number, r: number }[] {
    const directions = [
        { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
        { q: -1, r: 0 }, { q: -1, r: -1 }, { q: 0, r: 1 }
    ];
    return directions.map(d => ({ q: q + d.q, r: r + d.r }));
}
