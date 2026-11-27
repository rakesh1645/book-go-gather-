import { Link } from "react-router";
import { Star, MapPin, BadgeCheck, Clock, Heart, Tag } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import type { Event } from "../data";
import { buildEventDetailPath } from "../utils/eventsPath";

export function EventCard({ event }: { event: Event }) {
  const [liked, setLiked] = useState(false);
  const discount = event.originalPrice
    ? Math.round(((event.originalPrice - event.price) / event.originalPrice) * 100)
    : 0;

  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <Link
        to={buildEventDetailPath({ id: event.id, category: event.category, city: event.city, title: event.title })}
        className="group block bg-card rounded-xl overflow-hidden border border-border hover:border-primary/20 shadow-sm hover:shadow-xl hover:shadow-primary/8 transition-all duration-500"
      >
        {/* Image */}
        <div className="relative overflow-hidden aspect-[16/10]">
          <img
            src={event.image}
            alt={event.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />

          {/* Badges */}
          <div className="absolute top-3.5 left-3.5 flex flex-col gap-1.5">
            <div className="flex gap-1.5">
              {event.trending && (
                <span className="px-2.5 py-1 bg-gradient-to-r from-primary to-purple-glow text-white rounded-md text-[0.6875rem] shadow-md shadow-primary/30" style={{ fontWeight: 700, letterSpacing: "0.04em" }}>
                  TRENDING
                </span>
              )}
              {discount > 0 && (
                <span className="px-2.5 py-1 bg-purple-glow text-white rounded-md text-[0.6875rem] shadow-md shadow-purple-glow/30" style={{ fontWeight: 700 }}>
                  {discount}% OFF
                </span>
              )}
            </div>
          </div>

          {/* Like */}
          <button
            onClick={(e) => { e.preventDefault(); setLiked(!liked); }}
            className="absolute top-3.5 right-3.5 w-9 h-9 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center hover:bg-white/40 transition-all duration-200 border border-white/20"
          >
            <Heart className={`w-4 h-4 ${liked ? "fill-primary text-primary" : "text-white"}`} />
          </button>

          {/* Bottom info overlay */}
          <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center gap-2">
            <div className="flex items-center gap-1 bg-white/15 backdrop-blur-md rounded-md px-2.5 py-1.5 border border-white/10">
              <Star className="w-3 h-3 fill-purple-glow text-purple-glow" />
              <span className="text-[0.6875rem] text-white" style={{ fontWeight: 600 }}>{event.rating}</span>
            </div>
            <div className="flex items-center gap-1 bg-white/15 backdrop-blur-md rounded-md px-2.5 py-1.5 border border-white/10">
              <Clock className="w-3 h-3 text-white/80" />
              <span className="text-[0.6875rem] text-white">{event.duration}</span>
            </div>
          </div>
        </div>

        {/* Content - improved spacing */}
        <div className="p-5">
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <h3 className="text-[0.9375rem] text-card-foreground line-clamp-1" style={{ fontWeight: 600 }}>
              {event.title}
            </h3>
            {event.verified && <BadgeCheck className="w-4.5 h-4.5 text-primary flex-shrink-0 mt-0.5" />}
          </div>

          <div className="flex items-center gap-1.5 mb-4 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="text-[0.8125rem] text-muted-foreground line-clamp-1 min-w-0">{event.location}</span>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-border">
            <div className="flex items-baseline gap-2">
              <span className="text-[1.0625rem] text-card-foreground" style={{ fontWeight: 700 }}>
                ₹{event.price.toLocaleString()}
              </span>
              {event.originalPrice && (
                <span className="text-[0.75rem] text-muted-foreground line-through">
                  ₹{event.originalPrice.toLocaleString()}
                </span>
              )}
            </div>
            <span className="text-[0.6875rem] text-primary bg-primary/8 border border-primary/15 px-3 py-1.5 rounded-md group-hover:bg-primary group-hover:text-white transition-all duration-300" style={{ fontWeight: 600, letterSpacing: "0.02em" }}>
              Book Now
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}