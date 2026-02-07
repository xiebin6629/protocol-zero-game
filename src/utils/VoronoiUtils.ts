/**
 * VoronoiUtils - Utilities for generating Voronoi diagrams
 * Used to calculate adaptive territory boundaries for nodes
 */

import { Shape } from 'three';

// Define the map bounds - slightly larger to ensure coverage
const MAP_BOUNDS = {
    minX: -15,
    maxX: 15,
    minZ: -10,
    maxZ: 10
};

interface Point {
    x: number;
    y: number;
}

interface SimpleVector3 {
    x: number;
    y: number;
    z: number;
}

/**
 * Computes the Voronoi cell for a specific seed point given a list of all seeds
 * Uses the half-plane intersection method (Sutherland-Hodgman clipping)
 */
export function computeVoronoiCell(seedId: string, allSeeds: { id: string, position: SimpleVector3 }[]): Shape {
    const seed = allSeeds.find(s => s.id === seedId);
    if (!seed) return new Shape();

    // Start with a circular "continent" shape instead of a box
    // This creates a nice organic world border
    let polygon: Point[] = createCircularPolygon(22, 32); // Radius 22, 32 segments

    const center = { x: seed.position.x, y: seed.position.z };

    // Clip the polygon against the bisector of every other seed
    for (const other of allSeeds) {
        if (other.id === seedId) continue;

        const otherPos = { x: other.position.x, y: other.position.z };

        const midX = (center.x + otherPos.x) / 2;
        const midY = (center.y + otherPos.y) / 2;

        const normalX = otherPos.x - center.x;
        const normalY = otherPos.y - center.y;

        // Clip
        polygon = clipPolygon(polygon, midX, midY, normalX, normalY);
    }

    // No shrinkage (0.0) to ensure perfect puzzle-like fit as requested
    // We rely on the border stroke in NodeView for visual separation
    // polygon = shrinkPolygon(polygon, center, 0.0);

    // Convert to Three.js Shape
    const shape = new Shape();
    if (polygon.length > 0) {
        // Transform to local coordinates relative to the seed center
        shape.moveTo(polygon[0].x - center.x, polygon[0].y - center.y);
        for (let i = 1; i < polygon.length; i++) {
            shape.lineTo(polygon[i].x - center.x, polygon[i].y - center.y);
        }
        shape.closePath();
    }

    return shape;
}

/**
 * Creates a circular polygon to act as the map boundary
 */
function createCircularPolygon(radius: number, segments: number): Point[] {
    const points: Point[] = [];
    for (let i = 0; i < segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        points.push({
            x: Math.cos(theta) * radius,
            y: Math.sin(theta) * radius
        });
    }
    return points;
}

/**
 * Clips a polygon against a line defined by point (px, py) and normal (nx, ny)
 * Keeps the side of the line where dot(pos - p, n) < 0
 */
function clipPolygon(subjectPoly: Point[], px: number, py: number, nx: number, ny: number): Point[] {
    const newPoly: Point[] = [];

    if (subjectPoly.length === 0) return newPoly;

    // Helper to check which side a point is on
    // Returns true if point is on the 'inside' (keep) side
    const isInside = (p: Point) => {
        return (p.x - px) * nx + (p.y - py) * ny < 0;
    };

    // Compute intersection of line segment (p1, p2) with clipping line
    const computeIntersection = (p1: Point, p2: Point): Point => {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;

        const dot1 = (p1.x - px) * nx + (p1.y - py) * ny;
        const dot2 = (p2.x - px) * nx + (p2.y - py) * ny;

        // Avoid division by zero if parallel
        if (Math.abs(dot1 - dot2) < 0.0001) return p1;

        const t = dot1 / (dot1 - dot2);

        return {
            x: p1.x + t * dx,
            y: p1.y + t * dy
        };
    };

    let p1 = subjectPoly[subjectPoly.length - 1];

    for (const p2 of subjectPoly) {
        const p1Inside = isInside(p1);
        const p2Inside = isInside(p2);

        if (p2Inside) {
            if (!p1Inside) {
                newPoly.push(computeIntersection(p1, p2));
            }
            newPoly.push(p2);
        } else if (p1Inside) {
            newPoly.push(computeIntersection(p1, p2));
        }

        p1 = p2;
    }

    return newPoly;
}

// Unused but kept for reference
function shrinkPolygon(poly: Point[], center: Point, amount: number): Point[] {
    return poly.map(p => ({
        x: p.x + (center.x - p.x) * amount,
        y: p.y + (center.y - p.y) * amount
    }));
}
