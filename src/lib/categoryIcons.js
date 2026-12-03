import {
  IconUsers, IconShoppingCart, IconDumbbell, IconRun, IconBriefcase,
  IconCrown, IconBuilding, IconStar, IconDots,
} from '@tabler/icons-react';

export const CATEGORY_ICONS = {
  users: IconUsers,
  'shopping-cart': IconShoppingCart,
  dumbbell: IconDumbbell,
  whistle: IconRun,
  briefcase: IconBriefcase,
  crown: IconCrown,
  handshake: IconBuilding,
  star: IconStar,
  dots: IconDots,
};

export function categoryIcon(name) {
  return CATEGORY_ICONS[name] || IconDots;
}

export const ICON_OPTIONS = Object.keys(CATEGORY_ICONS);
