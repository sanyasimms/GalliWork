import React from "react";
import {
  Shirt, Scissors, Wrench, Zap, Sparkles, Hammer, Snowflake, Droplets,
  Cog, Footprints, Layers, ChefHat, Paintbrush, Smartphone,
} from "lucide-react";

const ICONS = {
  shirt: Shirt, scissors: Scissors, wrench: Wrench, zap: Zap, sparkles: Sparkles,
  hammer: Hammer, snowflake: Snowflake, droplets: Droplets, cog: Cog,
  footprints: Footprints, layers: Layers, "chef-hat": ChefHat,
  paintbrush: Paintbrush, smartphone: Smartphone,
};

export default function CategoryIcon({ icon, size = 20 }) {
  const C = ICONS[icon] || Sparkles;
  return <C size={size} />;
}
