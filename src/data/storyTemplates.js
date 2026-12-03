// Shared story-card template definitions: consumed by the server (rendering)
// and the frontend (picker + dialog). All positions are fractions of the
// 1086x1448 template canvas; sizes are px at that canvas size.
//
// Every template has a "جناب آقای / سرکار خانم" pill with an empty ruled line
// on its left. The name is written on that line: `x` is the line's centre and
// `y` is the text baseline (the line sits ~4px below the baseline).
// `maxWidth` is the usable line width so long names shrink instead of spilling.
//
// The t1 template also has two white slot boxes (code + percent); they are
// repainted white before the values are drawn in brand red.

export const TEMPLATE_W = 1086;
export const TEMPLATE_H = 1448;

export const STORY_TEMPLATES = [
  {
    id: 't1',
    title: 'کد تخفیف ویژه',
    kind: 'discount',
    fields: { name: true, percent: true, code: true },
    // Measured from the template pixels: x 285..606 and 674..877, y 813..889.
    whiteBoxes: [
      { x: 0.2624, y: 0.5615, w: 0.2956, h: 0.0532 }, // big box: the code
      { x: 0.6206, y: 0.5615, w: 0.1869, h: 0.0532 }, // small pill: the percent
    ],
    overlay: {
      name: { x: 0.3554, y: 0.2942, size: 46, color: '#ffffff', maxWidth: 0.276 },
      code: { x: 0.4102, y: 0.6026, size: 60, color: '#e31b32', maxWidth: 0.281 },
      percent: { x: 0.7141, y: 0.5998, size: 50, color: '#e31b32', maxWidth: 0.168 },
    },
  },
  {
    id: 't2',
    title: 'کارت انرژی',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.4093, y: 0.3570, size: 46, color: '#ffffff', maxWidth: 0.315 },
    },
  },
  {
    id: 't3',
    title: 'کارت آتشین',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.4038, y: 0.3453, size: 46, color: '#ffffff', maxWidth: 0.336 },
    },
  },
  {
    id: 't4',
    title: 'کارت درخشش',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.3642, y: 0.2914, size: 46, color: '#ffffff', maxWidth: 0.310 },
    },
  },
  {
    id: 't5',
    title: 'کارت قهرمان',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.3573, y: 0.3557, size: 46, color: '#ffffff', maxWidth: 0.283 },
    },
  },
  {
    id: 't6',
    title: 'کارت بنفش',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.4314, y: 0.3543, size: 46, color: '#ffffff', maxWidth: 0.364 },
    },
  },
  {
    id: 't7',
    title: 'کارت ویژه',
    kind: 'general',
    fields: { name: true },
    overlay: {
      name: { x: 0.4116, y: 0.2818, size: 46, color: '#ffffff', maxWidth: 0.379 },
    },
  },
  {
    id: 't8',
    title: 'سپاس از خرید',
    kind: 'thanks',
    fields: { name: true },
    overlay: {
      name: { x: 0.3582, y: 0.3349, size: 46, color: '#ffffff', maxWidth: 0.267 },
    },
  },
];

export function getTemplate(id) {
  return STORY_TEMPLATES.find((t) => t.id === id) || null;
}
