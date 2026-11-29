import type { ComponentType, SVGProps } from "react";
import { BubblesIcon, DropIcon, PenIcon, PotIcon, SparkleIcon } from "./icons";

/** Category slug → icon, shared by the home page, rail and category headers. */
export const CATEGORY_ICONS: Record<string, ComponentType<SVGProps<SVGSVGElement> & { size?: number }>> = {
  amity: DropIcon,
  sparkle: BubblesIcon,
  "shein-kitchenware": PotIcon,
  "design-services": PenIcon,
};

export function categoryIconFor(slug: string) {
  return CATEGORY_ICONS[slug] ?? SparkleIcon;
}
