import { Link } from "react-router";
import { motion } from "motion/react";
import {
  Waves, Gamepad2, Music, Baby, Mountain, UtensilsCrossed, Heart, Palette,
  Footprints, Compass, UsersRound,
} from "lucide-react";
import type { Category } from "../data";
import { getApiOrigin } from "../utils/poolEvents";
import { buildEventsCategoryPathFromStoredCity } from "../utils/eventsPath";

const iconMap: Record<string, React.ElementType> = {
  Waves, Gamepad2, Music, Baby, Mountain, UtensilsCrossed, Heart, Palette,
  Footprints, Compass, UsersRound,
};

export function CategoryCard({
  category,
  hideCount = false,
}: {
  category: Category;
  hideCount?: boolean;
}) {
  const Icon = iconMap[category.icon] || Waves;
  const apiOrigin = getApiOrigin();
  const isImageIcon =
    category.icon.includes("/") ||
    category.icon.startsWith("http") ||
    /\.(png|jpe?g|gif|webp|svg)$/i.test(category.icon);
  const iconUrl = isImageIcon
    ? category.icon.startsWith("http")
      ? category.icon
      : `${apiOrigin}${category.icon}`
    : "";

  return (
    <motion.div whileHover={{ y: -5, scale: 1.03 }} transition={{ duration: 0.2 }}>
      <Link
        to={buildEventsCategoryPathFromStoredCity(category.id)}
        className="group flex flex-col items-center gap-3 p-5 bg-card rounded-xl border border-border hover:border-primary/25 hover:shadow-lg hover:shadow-primary/8 transition-all duration-400"
      >
        <div
          className="w-14 h-14 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300 overflow-hidden"
          style={{ backgroundColor: `${category.color}12`, border: `1px solid ${category.color}25` }}
        >
          {isImageIcon ? (
            <img
              src={iconUrl}
              alt={`${category.name} icon`}
              loading="lazy"
              className="w-8 h-8 object-contain"
            />
          ) : (
            <Icon className="w-6 h-6" style={{ color: category.color }} />
          )}
        </div>
        <div className="text-center">
          <h4 className="text-[0.8125rem] text-card-foreground" style={{ fontWeight: 600 }}>{category.name}</h4>
          {!hideCount && (
            <p className="text-[0.6875rem] text-muted-foreground mt-0.5">
              {category.count} experiences
            </p>
          )}
        </div>
      </Link>
    </motion.div>
  );
}