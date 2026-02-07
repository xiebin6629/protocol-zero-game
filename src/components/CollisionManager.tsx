import { useFrame } from '@react-three/fiber';
import { useGameStore } from '../state';
import { getMediator, COMBAT_EVENTS } from '../core';
import { DataLink } from '../domain';

export function CollisionManager() {
    const dataLinks = useGameStore((state) => state.dataLinks);

    useFrame(() => {
        // Group links by connection (unordered pair of source/target)
        // Key: "minId-maxId"
        const connections = new Map<string, DataLink[]>();

        dataLinks.forEach(link => {
            if (link.isComplete || !link.hasUnits) return;

            const id1 = link.sourceId < link.targetId ? link.sourceId : link.targetId;
            const id2 = link.sourceId < link.targetId ? link.targetId : link.sourceId;
            const key = `${id1}-${id2}`;

            if (!connections.has(key)) {
                connections.set(key, []);
            }
            connections.get(key)!.push(link);
        });

        // Check for collisions in each connection
        connections.forEach(links => {
            if (links.length < 2) return;

            // We only care about opposing links
            // Separate into groups based on direction (Source->Target vs Target->Source)
            // Actually, we just need to find pairs where linkA.source == linkB.target

            // Simple approach: Verify pairs.
            // Since there can be multiple links on same path (e.g. multiple waves), 
            // we should check all vs all opposing.
            // But typically, "front" unit of stream A collides with "front" unit of stream B.

            // Lets separate into two lists: A->B and B->A
            const dirA: DataLink[] = []; // source < target
            const dirB: DataLink[] = []; // target < source

            links.forEach(link => {
                if (link.sourceId < link.targetId) dirA.push(link);
                else dirB.push(link);
            });

            if (dirA.length === 0 || dirB.length === 0) return;

            // Sort by progress desc (so we get the one furthest out)
            // For dirA: progress 1 is at B.
            // For dirB: progress 1 is at A.
            // We want the most advanced units.
            dirA.sort((a, b) => b.frontProgress - a.frontProgress);
            dirB.sort((a, b) => b.frontProgress - a.frontProgress);

            // Check head-to-head collisions
            // We iterate until one queue is empty or no collision
            let idxA = 0;
            let idxB = 0;

            while (idxA < dirA.length && idxB < dirB.length) {
                const linkA = dirA[idxA];
                const linkB = dirB[idxB];

                if (!linkA.hasUnits) { idxA++; continue; }
                if (!linkB.hasUnits) { idxB++; continue; }

                // Check faction hostility
                // If same faction, they pass through (reinforcements)
                if (linkA.faction === linkB.faction) {
                    // Decide if we skip or break. 
                    // Technically allied units pass through. 
                    // We just need to check the next pair? 
                    // But which next pair? 
                    // If A1 and B1 are allies, they don't collide.
                    // But maybe A1 collides with B2?
                    // This creates a complexity O(N*M). 
                    // For now, let's assume we match head-to-head. 
                    // If allies, we can ignore this specific pairing logic?
                    // Or simplified: Just check if *any* units overlap.
                    break; // Assumption: Factions occupy lanes exclusively usually.
                    // If multicolor, we might need better logic.
                    // But let's stick to "If front units meet and are hostile, boom".
                }

                // Check collision condition
                // pA is progress from A to B (0..1)
                // pB is progress from B to A (0..1)
                // Collision point relative to A->B is pA.
                // B's position relative to A->B is (1 - pB).
                // They cross when pA >= (1 - pB) => pA + pB >= 1.0

                // Add a small buffer for visual overlap
                if (linkA.frontProgress + linkB.frontProgress >= 0.95) {
                    // COLLISION!
                    const posA = linkA.collide();
                    const posB = linkB.collide();

                    if (posA && posB) {
                        // Midpoint for VFX
                        const midX = (posA.x + posB.x) * 0.5;
                        const midY = (posA.y + posB.y) * 0.5;
                        const midZ = (posA.z + posB.z) * 0.5;

                        getMediator().notify({}, COMBAT_EVENTS.UNIT_COLLISION, {
                            position: { x: midX, y: midY, z: midZ },
                            linkAId: linkA.id,
                            linkBId: linkB.id
                        });
                    }

                    // After collision, we stay on same indices to see if next units also collide?
                    // Yes, because we incremented unitsProcessed inside collide(), so frontProgress reduced (effectively).
                    // We re-check same links in next loop iteration?
                    // No, `hasUnits` might be false now.
                    // Also `frontProgress` changes.
                    // We should probably rely on `useFrame` loop for next collision to keep FPS high 
                    // and avoid infinite while loops if progress doesn't update fast enough.
                    // So we process ONE collision per pair per frame?
                    // Or maybe a few?
                    // Let's break here to be safe and let next frame handle next collision.
                    // Actually, if we break, we only kill 1 unit per frame. 
                    // At 60 FPS = 60 units/sec. 
                    // Game speed might be higher? 
                    // Generating 2-5 units/sec. 60 is plenty fast.
                    break;
                } else {
                    // Not colliding yet
                    break;
                }
            }
        });
    });

    return null;
}
