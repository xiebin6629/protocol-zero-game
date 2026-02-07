/**
 * WireframeMaterial - Custom GLSL shader material for neon wireframe effect
 * Creates a glowing digital appearance with pulsing animation
 */

import { shaderMaterial } from '@react-three/drei';
import { extend } from '@react-three/fiber';
import { Color } from 'three';

/**
 * Custom wireframe shader with neon glow effect
 */
const WireframeMaterialImpl = shaderMaterial(
    // Uniforms
    {
        uTime: 0,
        uPulse: 0,
        uColor: new Color(0x00ff88),
        uEmissiveIntensity: 0.5,
        uWireframeThickness: 1.0,
        uOpacity: 1.0,
    },
    // Vertex Shader
    `
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    
    void main() {
      vPosition = position;
      vNormal = normalize(normalMatrix * normal);
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
    // Fragment Shader
    `
    uniform float uTime;
    uniform float uPulse;
    uniform vec3 uColor;
    uniform float uEmissiveIntensity;
    uniform float uWireframeThickness;
    uniform float uOpacity;
    
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    
    void main() {
      // Calculate edge detection using position derivatives
      vec3 dx = dFdx(vPosition);
      vec3 dy = dFdy(vPosition);
      vec3 normal = normalize(cross(dx, dy));
      
      // Fresnel effect for edge glow
      float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
      
      // Pulsing animation
      float pulse = sin(uTime * 2.0 + uPulse) * 0.5 + 0.5;
      
      // Grid pattern for digital effect
      float gridX = step(0.95, fract(vUv.x * 10.0));
      float gridY = step(0.95, fract(vUv.y * 10.0));
      float grid = max(gridX, gridY);
      
      // Combine effects
      float edgeIntensity = fresnel + grid * 0.3;
      float glowIntensity = (uEmissiveIntensity + pulse * 0.3) * edgeIntensity;
      
      // Final color with glow
      vec3 finalColor = uColor * (1.0 + glowIntensity);
      float alpha = (0.3 + edgeIntensity * 0.7) * uOpacity;
      
      gl_FragColor = vec4(finalColor, alpha);
    }
  `
);

// Extend Three.js with our custom material
extend({ WireframeMaterial: WireframeMaterialImpl });

// TypeScript declaration for the custom material
declare global {
    namespace JSX {
        interface IntrinsicElements {
            wireframeMaterial: {
                uTime?: number;
                uPulse?: number;
                uColor?: Color;
                uEmissiveIntensity?: number;
                uWireframeThickness?: number;
                uOpacity?: number;
                transparent?: boolean;
                side?: number;
                depthWrite?: boolean;
            };
        }
    }
}

export { WireframeMaterialImpl as WireframeMaterial };
