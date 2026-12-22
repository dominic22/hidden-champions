import type { KeyboardControlsEntry } from "@react-three/drei";

export const keymap: KeyboardControlsEntry[] = [
  { name: "forward", keys: ["ArrowUp", "KeyW"] },
  { name: "backward", keys: ["ArrowDown", "KeyS"] },
  { name: "leftward", keys: ["ArrowLeft", "KeyA"] },
  { name: "rightward", keys: ["ArrowRight", "KeyD"] },
  { name: "jump", keys: ["Space"] },
  { name: "run", keys: ["ShiftLeft", "ShiftRight"] },
  { name: "glide", keys: ["KeyF"] },
  { name: "menu", keys: ["Escape"] },
];
