// Puts 3D things into a real place: a 360 degree picture that lies on the ground, the light of that place, and its sun.
import { useThree } from "@react-three/fiber";
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { GroundedSkybox } from "three/examples/jsm/objects/GroundedSkybox.js";

export type Place = { sky: THREE.Texture; light: THREE.Texture };

/** Loads pictures and light before the first frame is drawn. */
export const usePlaces = <K extends string>(names: readonly K[]): Record<K, Place> | null => {
  const [all, set] = useState<Record<K, Place> | null>(null);
  const [wait] = useState(() => delayRender("places", { timeoutInMilliseconds: 90000 }));
  useEffect(() => {
    Promise.all(names.map(async (n) => {
      const [sky, light] = await Promise.all([new THREE.TextureLoader().loadAsync(staticFile(`places/${n}.jpg`)), new HDRLoader().loadAsync(staticFile(`places/${n}.hdr`))]);
      sky.colorSpace = THREE.SRGBColorSpace;
      sky.anisotropy = 16;
      light.mapping = THREE.EquirectangularReflectionMapping;
      return [n, { sky, light }] as const;
    })).then((x) => set(Object.fromEntries(x) as unknown as Record<K, Place>)).catch(cancelRender);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (all) continueRender(wait);
  }, [all, wait]);
  return all;
};

/** `ahead` is the part of the picture (0 to 1, from left to right) that lies straight in front. `eye` is how high the photographer stood. `tint` makes evening out of day. */
export const Ground: React.FC<{ place: Place; ahead: number; eye?: number; far?: number; power?: number; tint?: THREE.ColorRepresentation }> = ({ place, ahead, eye = 1.7, far = 90, power = 1, tint = "#fff" }) => {
  const { gl, scene } = useThree();
  const turn = (ahead - 0.25) * Math.PI * 2;
  const box = useMemo(() => {
    const b = new GroundedSkybox(place.sky, eye, far, 128), m = b.material as THREE.MeshBasicMaterial;
    m.toneMapped = false;
    m.fog = false;
    b.position.y = eye - 0.01;
    return b;
  }, [place, eye, far]);
  const light = useMemo(() => new THREE.PMREMGenerator(gl).fromEquirectangular(place.light).texture, [gl, place]);
  (box.material as THREE.MeshBasicMaterial).color.set(tint);
  box.rotation.y = turn;
  scene.environment = light;
  scene.environmentRotation.set(0, turn, 0);
  scene.environmentIntensity = power;
  return <primitive object={box} />;
};
