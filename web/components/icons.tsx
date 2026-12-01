import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  BookOpen,
  Boxes,
  Briefcase,
  Building,
  Building2,
  Car,
  CarFront,
  ChartLine,
  CircleDollarSign,
  Coins,
  Cpu,
  Crown,
  ExternalLink,
  Factory,
  Fuel,
  Gem,
  Grape,
  Handshake,
  HeartPulse,
  Home,
  KeyRound,
  Landmark,
  LandPlot,
  Layers,
  Link as LinkIcon,
  MapPin,
  Mountain,
  Newspaper,
  Palette,
  Pickaxe,
  Plane,
  Rocket,
  Sailboat,
  ShoppingBag,
  TreePalm,
  TreePine,
  TrendingUp,
  Trophy,
  Users,
  Vault,
  Watch,
  Wine,
  Zap,
} from "lucide-react";

/** Fallback for unknown keys. */
const DEFAULT_ICON = CircleDollarSign;

const WEALTH_SOURCE_ICONS: Record<string, LucideIcon> = {
  tech: Cpu,
  finance: Landmark,
  real_estate: Building2,
  manufacturing: Factory,
  retail: ShoppingBag,
  healthcare: HeartPulse,
  energy: Zap,
  media: Newspaper,
  commodities: Pickaxe,
  diversified: Layers,
  inheritance: Gem,
  other: CircleDollarSign,
};

export function wealthSourceIcon(source: string): LucideIcon {
  return WEALTH_SOURCE_ICONS[source] ?? DEFAULT_ICON;
}

/** Ordered rules — first matching pattern wins. */
const ASSET_ICON_RULES: Array<[RegExp, LucideIcon]> = [
  [/jet|plane|helicopter|aircraft|aviation/, Plane],
  [/rac(?:e|ing)|formula/, CarFront],
  [/vehicle|car|auto/, Car],
  [/yacht|sail|boat|ship|marine/, Sailboat],
  [/vineyard|winery|grape|orchard|farm/, Grape],
  [/distillery|whisk|spirit|wine/, Wine],
  [/island/, TreePalm],
  [/vacat|cabin|lodge|ski|retreat|chalet/, TreePine],
  [/residence|mansion|home|estate|penthouse|house|apartment/, Home],
  [/rental|rent/, KeyRound],
  [/skyscraper|tower|commercial|office|real_estate/, Building],
  [/art|paint|sculpt|collect|antique|memorabilia/, Palette],
  [/jewel|gem|diamond/, Gem],
  [/watch/, Watch],
  [/sports|team|franchise|league|club|golf/, Trophy],
  [/member/, Crown],
  [/space|rocket/, Rocket],
  [/media|newspaper|publish|broadcast/, Newspaper],
  [/town|community|land|plot|island_group/, LandPlot],
  [/stock|bond|etf|fund|portfolio|invest|equity|holding/, ChartLine],
  [/crypto|bitcoin|coin/, Coins],
  [/mine|mining|quarry|resource/, Mountain],
  [/fuel|oil|gas|pipeline/, Fuel],
  [/vault|collection|storage/, Boxes],
];

export function assetCategoryIcon(category: string): LucideIcon {
  for (const [pattern, icon] of ASSET_ICON_RULES) {
    if (pattern.test(category)) return icon;
  }
  return Vault;
}

const ORGANIZATION_TYPE_ICONS: Record<string, LucideIcon> = {
  space: Rocket,
  media: Newspaper,
  finance: Landmark,
  fund: Coins,
  family_office: Crown,
  club: Trophy,
  estate: LandPlot,
};

export function organizationTypeIcon(type: string): LucideIcon {
  if (/compan|corporat|holdings|conglomerat|enterprise|business/.test(type)) {
    return Building2;
  }
  return ORGANIZATION_TYPE_ICONS[type] ?? Building2;
}

const RELATIONSHIP_ICON_RULES: Array<[RegExp, LucideIcon]> = [
  [/board|director|executive|advisor|counsel|lawyer|banker/, Briefcase],
  [/invest|partner|joint|deal|co_?found/, Handshake],
  [/family|marriage|dynasty|relative|heir/, Users],
  [/member|club/, Users],
];

export function relationshipTypeIcon(type: string): LucideIcon {
  for (const [pattern, icon] of RELATIONSHIP_ICON_RULES) {
    if (pattern.test(type)) return icon;
  }
  return LinkIcon;
}

/** Icons used by detail section headings. */
export const SECTION_ICONS = {
  netWorth: TrendingUp,
  assets: Vault,
  holdings: Briefcase,
  relationships: LinkIcon,
  sources: BookOpen,
  location: MapPin,
  value: Banknote,
  website: ExternalLink,
} as const;

/**
 * Renders a lucide icon that is looked up at runtime (e.g. per category).
 * Passing the component as a prop keeps it outside of render, which the
 * react-hooks/static-components rule requires.
 */
export function DynamicIcon({
  icon: Icon,
  className,
}: {
  icon: LucideIcon;
  className?: string;
}) {
  return <Icon className={className} aria-hidden />;
}
