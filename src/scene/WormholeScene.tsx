import { useFrame } from "@react-three/fiber";
import { Points, PointMaterial } from "@react-three/drei";
import * as THREE from "three";
import { useMemo, useRef } from "react";

type Props = { mode: "dark" | "light" };

function makeStars(count: number, radius: number, depth: number) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const r = radius * Math.pow(Math.random(), 0.35);
    const a = Math.random() * Math.PI * 2;
    positions[i3 + 0] = Math.cos(a) * r;
    positions[i3 + 1] = (Math.random() - 0.5) * radius * 0.7;
    positions[i3 + 2] = -Math.random() * depth;
  }
  return positions;
}

function Tunnel({ mode }: Props) {
  const mesh = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => {
    const uniforms = {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(mode === "dark" ? "#67e8f9" : "#1d4ed8") },
      uTint2: { value: new THREE.Color(mode === "dark" ? "#a78bfa" : "#0ea5e9") },
    };
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPos;
        void main(){
          vUv = uv;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vPos;
        uniform float uTime;
        uniform vec3 uTint;
        uniform vec3 uTint2;

        float hash(vec2 p){return fract(sin(dot(p, vec2(41.0, 289.0))) * 45758.5453);}
        float noise(vec2 p){
          vec2 i=floor(p);
          vec2 f=fract(p);
          float a=hash(i);
          float b=hash(i+vec2(1,0));
          float c=hash(i+vec2(0,1));
          float d=hash(i+vec2(1,1));
          vec2 u=f*f*(3.0-2.0*f);
          return mix(a,b,u.x) + (c-a)*u.y*(1.0-u.x) + (d-b)*u.x*u.y;
        }
        float fbm(vec2 p){
          float v=0.0;
          float a=0.55;
          for(int i=0;i<5;i++){
            v += a*noise(p);
            p *= 2.02;
            a *= 0.55;
          }
          return v;
        }

        void main(){
          float t = uTime;
          // Spiral coordinate + speed into the tunnel
          vec2 uv = vUv;
          float z = -vPos.z;
          float twist = z*0.06 + t*0.7;
          float radial = abs(uv.y-0.5);

          vec2 p = vec2(uv.x*2.0 + twist, uv.y*2.0 - twist*0.35);
          float n = fbm(p*2.5 + vec2(t*0.15, -t*0.10));
          float streak = smoothstep(0.55, 0.05, radial) * (0.35 + 0.9*n);

          float ring = smoothstep(0.06, 0.0, abs(fract(z*0.08 - t*1.6)-0.5));
          float glow = streak*0.85 + ring*0.55;

          vec3 col = mix(uTint, uTint2, clamp(n,0.0,1.0));
          col *= 1.2 + 0.8*ring;

          float alpha = glow;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    return material;
  }, [mode]);

  useFrame((_, dt) => {
    (mat.uniforms.uTime.value as number) += dt;
    if (mesh.current) mesh.current.rotation.z += dt * 0.12;
  });

  return (
    <mesh ref={mesh} position={[0, 0, -26]}>
      <cylinderGeometry args={[6.5, 6.5, 120, 64, 1, true]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
}

function BlackHole({ mode }: Props) {
  const disk = useRef<THREE.Mesh>(null!);
  useFrame((_, dt) => {
    if (disk.current) disk.current.rotation.z -= dt * 0.65;
  });

  return (
    <group position={[0, 0, -6.5]}>
      <mesh>
        <sphereGeometry args={[0.85, 48, 48]} />
        <meshStandardMaterial color={"#05060b"} metalness={0.2} roughness={0.6} emissive={"#000"} />
      </mesh>
      <mesh ref={disk} rotation={[Math.PI / 2.4, 0, 0]}>
        <ringGeometry args={[1.1, 3.1, 96]} />
        <meshBasicMaterial
          color={mode === "dark" ? "#f472b6" : "#2563eb"}
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <pointLight intensity={mode === "dark" ? 2.2 : 1.4} color={mode === "dark" ? "#67e8f9" : "#60a5fa"} distance={20} />
    </group>
  );
}

export default function WormholeScene({ mode }: Props) {
  const stars = useMemo(() => makeStars(9000, 14, 160), []);
  const group = useRef<THREE.Group>(null!);

  useFrame(({ camera, mouse }, dt) => {
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, 7.0, 0.03);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, mouse.x * 1.1, 0.05);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, mouse.y * 0.7, 0.05);
    camera.lookAt(0, 0, -20);
    if (group.current) group.current.rotation.y += dt * 0.025;
  });

  return (
    <group ref={group}>
      <Tunnel mode={mode} />
      <BlackHole mode={mode} />

      <Points positions={stars} stride={3} frustumCulled={false}>
        <PointMaterial transparent color={mode === "dark" ? "#e2e8f0" : "#1e293b"} size={0.015} sizeAttenuation depthWrite={false} />
      </Points>

      <ambientLight intensity={mode === "dark" ? 0.12 : 0.35} />
    </group>
  );
}
