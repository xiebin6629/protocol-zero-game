/**
 * PostProcessing - Effect composer with Bloom and visual effects
 * Creates the signature neon digital look
 */

import { EffectComposer, Bloom, Vignette, Scanline } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';

interface PostProcessingProps {
    /** Enable/disable bloom effect */
    bloomEnabled?: boolean;
    /** Bloom intensity */
    bloomIntensity?: number;
    /** Enable scanline effect for retro digital look */
    scanlineEnabled?: boolean;
    /** Enable vignette effect */
    vignetteEnabled?: boolean;
}

/**
 * PostProcessing Component
 * Applies visual effects to create the neon digital aesthetic
 */
export function PostProcessing({
    bloomEnabled = true,
    bloomIntensity = 1.5,
    scanlineEnabled = true,
    vignetteEnabled = true,
}: PostProcessingProps) {
    return (
        <EffectComposer multisampling={0}>
            <Bloom
                intensity={bloomEnabled ? bloomIntensity : 0}
                luminanceThreshold={0.2}
                luminanceSmoothing={0.9}
                mipmapBlur
                radius={0.8}
            />
            <Scanline
                blendFunction={BlendFunction.OVERLAY}
                density={scanlineEnabled ? 1.25 : 0}
                opacity={scanlineEnabled ? 0.1 : 0}
            />
            <Vignette
                offset={vignetteEnabled ? 0.3 : 0}
                darkness={vignetteEnabled ? 0.6 : 0}
                blendFunction={BlendFunction.NORMAL}
            />
        </EffectComposer>
    );
}
