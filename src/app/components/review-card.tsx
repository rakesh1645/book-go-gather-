import { BadgeCheck, Star, Quote } from "lucide-react";
import type { Review } from "../data";
import { resolvePoolMediaUrl } from "../utils/poolEvents";

function vendorInitials(label: string) {
  return label
    .split(/\s+/)
    .map((part) => part[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase() || "V";
}

export function ReviewCard({ review }: { review: Review }) {
  const vendorLabel = String(review.vendorName ?? "").trim();
  const vendorImgRaw = String(review.vendorImage ?? "").trim();
  const vendorImgSrc = vendorImgRaw ? resolvePoolMediaUrl(vendorImgRaw) : "";
  const showVendor = Boolean(vendorLabel || vendorImgRaw);

  return (
    <div className="bg-card rounded-xl border border-border p-6 hover:border-primary/20 hover:shadow-lg hover:shadow-primary/5 transition-all duration-400 relative">
      <Quote className="w-8 h-8 text-primary/8 absolute top-5 right-5" />
      {showVendor ? (
        <div className="flex items-center gap-3 mb-4 pb-4 border-b border-border/80">
          {vendorImgSrc ? (
            <img
              src={vendorImgSrc}
              alt=""
              loading="lazy"
              decoding="async"
              className="w-10 h-10 rounded-full object-cover border border-border shrink-0 bg-muted"
            />
          ) : (
            <div
              className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-purple-glow flex items-center justify-center text-white text-[0.75rem] shrink-0"
              style={{ fontWeight: 700 }}
            >
              {vendorInitials(vendorLabel || "Vendor")}
            </div>
          )}
          <div className="min-w-0 flex items-center gap-1.5">
            <h4 className="text-[0.8125rem] text-card-foreground truncate" style={{ fontWeight: 600 }}>
              {vendorLabel || "Vendor"}
            </h4>
            {review.vendorBadgeVerified ? (
              <BadgeCheck
                className="w-4 h-4 text-emerald-600 shrink-0"
                aria-label="Verified vendor"
              />
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 mb-4">
          <div
            className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-purple-glow flex items-center justify-center text-white text-[0.75rem] shrink-0"
            style={{ fontWeight: 700 }}
          >
            {review.avatar}
          </div>
          <div>
            <h4 className="text-[0.8125rem] text-card-foreground" style={{ fontWeight: 600 }}>
              {review.name}
            </h4>
            <p className="text-[0.6875rem] text-muted-foreground">{review.date}</p>
          </div>
        </div>
      )}

      {showVendor ? (
        <div className="mb-3">
          <h4 className="text-[0.8125rem] text-card-foreground" style={{ fontWeight: 600 }}>
            {review.name}
          </h4>
          <p className="text-[0.6875rem] text-muted-foreground">{review.date}</p>
        </div>
      ) : null}
      <div className="flex gap-0.5 mb-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`w-3.5 h-3.5 ${i < review.rating ? "fill-purple-glow text-purple-glow" : "text-border"}`}
          />
        ))}
      </div>
      <p className="text-[0.8125rem] text-muted-foreground leading-relaxed">{review.comment}</p>
    </div>
  );
}