import type { ComponentType, SVGProps } from "react";
import { FlowerIcon, PaletteIcon, PotIcon, ShoppingBagIcon, SparkleIcon } from "./icons";

/**
 * The five primary storefront destinations, shared by the desktop header
 * navigation and the mobile bottom bar. One definition keeps icons, labels,
 * order and routes identical across breakpoints. Routes are the existing
 * catalogue destinations — do not invent new ones here.
 */
export type NavigationItem = {
  key: string;
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
};

export const PRIMARY_NAVIGATION: NavigationItem[] = [
  { key: "amity", label: "Amity", href: "/categories/amity", icon: FlowerIcon },
  { key: "sparkle", label: "Sparkle", href: "/categories/sparkle", icon: SparkleIcon },
  { key: "shop", label: "Shop", href: "/shop", icon: ShoppingBagIcon },
  { key: "kitchenware", label: "Kitchenware", href: "/categories/shein-kitchenware", icon: PotIcon },
  { key: "designing", label: "Designing", href: "/design-services", icon: PaletteIcon },
];

/** True when `href` names the current location (exact or a parent route). */
export function isNavigationActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
