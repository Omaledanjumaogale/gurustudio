export type ShortLayoutType = 'stack' | 'face-track' | 'wide' | 'split';

export interface SceneAnalysis {
  id: string;
  start: number;
  end: number;
  speakers: number;
  facesDetected: number;
  framing: "wide" | "medium" | "close";
  hasProduct?: boolean;
  captionText: string;
}

export interface ShortLayout {
  sceneId: string;
  type: ShortLayoutType;
  reason: string;
  captionY: number;
  safeTop: number;
  safeBottom: number;
  crop: { x: number; y: number; width: number; height: number };
  panels: Array<{ x: number; y: number; width: number; height: number; faceIndex: number }>;
}

export function chooseShortLayout(scene: SceneAnalysis): ShortLayout {
  const speakers = Math.max(scene.speakers, scene.facesDetected);
  if (speakers >= 2) {
    return {
      sceneId: scene.id,
      type: "stack",
      reason: "Two people on camera — stack faces instead of shrinking the wide shot.",
      captionY: 50,
      safeTop: 8,
      safeBottom: 8,
      crop: { x: 0, y: 0, width: 100, height: 100 },
      panels: [
        { x: 0, y: 0, width: 100, height: 49, faceIndex: 0 },
        { x: 0, y: 51, width: 100, height: 49, faceIndex: 1 }
      ]
    };
  }
  if (scene.hasProduct && speakers >= 1) {
    return {
      sceneId: scene.id,
      type: "split",
      reason: "Product beat — keep the speaker and the object in separate safe zones.",
      captionY: 62,
      safeTop: 8,
      safeBottom: 10,
      crop: { x: 0, y: 0, width: 100, height: 100 },
      panels: [
        { x: 0, y: 0, width: 64, height: 100, faceIndex: 0 },
        { x: 66, y: 18, width: 34, height: 64, faceIndex: 1 }
      ]
    };
  }
  if (speakers === 1) {
    return {
      sceneId: scene.id,
      type: "face-track",
      reason: "Single speaker — follow the face and keep the eyeline in the upper third.",
      captionY: 77,
      safeTop: 9,
      safeBottom: 12,
      crop: { x: 18, y: 8, width: 64, height: 84 },
      panels: [{ x: 0, y: 0, width: 100, height: 100, faceIndex: 0 }]
    };
  }
  return {
    sceneId: scene.id,
    type: "wide",
    reason: "Wide establishing shot — protect the frame and place captions in the lower safe area.",
    captionY: 80,
    safeTop: 10,
    safeBottom: 10,
    crop: { x: 0, y: 0, width: 100, height: 100 },
    panels: [{ x: 0, y: 0, width: 100, height: 100, faceIndex: 0 }]
  };
}

export function planShortLayouts(scenes: SceneAnalysis[]): ShortLayout[] {
  return scenes.map(chooseShortLayout);
}

export function captionZone(layout: ShortLayout): { top: number; bottom: number; onSeam: boolean } {
  const top = Math.max(layout.safeTop, layout.captionY - 6);
  const bottom = Math.min(100 - layout.safeBottom, layout.captionY + 6);
  return { top, bottom, onSeam: layout.type === "stack" };
}

export function describeLayout(layout: ShortLayout): string {
  if (layout.type === "stack") return "Stacked two-up · captions on seam";
  if (layout.type === "face-track") return "Face-tracked crop";
  if (layout.type === "split") return "Presenter + product split";
  return "Protected wide shot";
}

export function layoutCss(layout: ShortLayout): string {
  if (layout.type === "stack") return "grid-template-rows: 49fr 2fr 49fr;";
  if (layout.type === "face-track") return "grid-template-rows: 1fr;";
  if (layout.type === "split") return "grid-template-columns: 64fr 2fr 34fr;";
  return "grid-template-rows: 1fr;";
}
