// Shared story-card template definitions: consumed by the server (rendering)
// and the frontend (picker + dialog). All positions are fractions of the
// 1086x1448 template canvas; sizes are px at that canvas size.
//
// Positions were measured from the template pixels (text bands, empty bands
// and white-box segmentation). Adjust here if a template needs fine-tuning.

export const TEMPLATE_W = 1086;
export const TEMPLATE_H = 1448;

export const STORY_TEMPLATES = [
  {
    id: 't1',
    title: 'کد تخفیف ویژه',
    kind: 'discount',
    fields: { name: true, percent: true, code: true },
    // Two white slot boxes baked into the design; repaint them white (clearing
    // the placeholder) and write the values in brand red, centered exactly.
    whiteBoxes: [
      { x: 0.263, y: 0.561, w: 0.296, h: 0.053 }, // big box: the code
      { x: 0.623, y: 0.588, w: 0.184, h: 0.027 }, // small pill: the percent
    ],
    overlay: {
      name: { x: 0.5, y: 0.475, size: 60, color: '#ffffff' },
      code: { x: 0.411, y: 0.588, size: 60, color: '#e31b32', maxWidth: 0.296, stroke: 'none' },
      percent: { x: 0.715, y: 0.601, size: 32, color: '#e31b32', maxWidth: 0.184, stroke: 'none' },
    },
  },
  {
    id: 't2',
    title: 'کارت انرژی',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.5, y: 0.53, size: 66, color: '#ffffff' },
    },
  },
  {
    id: 't3',
    title: 'کارت آتشین',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.5, y: 0.5, size: 66, color: '#ffffff' },
    },
  },
  {
    id: 't4',
    title: 'کارت درخشش',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.5, y: 0.45, size: 66, color: '#ffffff' },
    },
  },
  {
    id: 't5',
    title: 'کارت قهرمان',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.5, y: 0.395, size: 62, color: '#ffffff' },
    },
  },
  {
    id: 't6',
    title: 'کارت بنفش',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.5, y: 0.31, size: 70, color: '#ffffff' },
    },
  },
  {
    id: 't7',
    title: 'کارت ویژه',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.5, y: 0.46, size: 66, color: '#ffffff' },
    },
  },
  {
    id: 't8',
    title: 'سپاس از خرید',
    kind: 'thanks',
    fields: { name: true },
    overlay: {
      name: { x: 0.5, y: 0.52, size: 68, color: '#ffffff' },
    },
  },
];

export function getTemplate(id) {
  return STORY_TEMPLATES.find((t) => t.id === id) || null;
}
