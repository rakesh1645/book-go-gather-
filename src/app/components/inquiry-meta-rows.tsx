export function InquiryMetaRows({
  vendorName,
  eventTitle,
  eventId,
  packageName,
  inquiryType,
  bookingDate,
}: {
  vendorName?: string;
  eventTitle?: string;
  eventId?: number;
  packageName?: string;
  inquiryType?: string;
  bookingDate?: string;
}) {
  const eventLabel =
    eventTitle && eventId
      ? `${eventTitle} (#${eventId})`
      : eventTitle || "—";
  const packageLabel =
    inquiryType === "package" && packageName ? packageName : "—";

  return (
    <div className="mt-2 space-y-1.5 rounded-lg bg-secondary/30 border border-border/50 px-3 py-2.5 text-[0.75rem]">
      <p>
        <span className="text-muted-foreground uppercase tracking-wide" style={{ fontWeight: 700 }}>
          Vendor
        </span>
        <span className="text-muted-foreground mx-1.5">:</span>
        <span className="text-foreground" style={{ fontWeight: 600 }}>
          {vendorName?.trim() || "—"}
        </span>
      </p>
      <p>
        <span className="text-muted-foreground uppercase tracking-wide" style={{ fontWeight: 700 }}>
          Event
        </span>
        <span className="text-muted-foreground mx-1.5">:</span>
        <span className="text-foreground" style={{ fontWeight: 600 }}>
          {eventLabel}
        </span>
      </p>
      <p>
        <span className="text-muted-foreground uppercase tracking-wide" style={{ fontWeight: 700 }}>
          Package
        </span>
        <span className="text-muted-foreground mx-1.5">:</span>
        <span className="text-foreground" style={{ fontWeight: 600 }}>
          {packageLabel}
        </span>
      </p>
      {bookingDate ? (
        <p>
          <span className="text-muted-foreground uppercase tracking-wide" style={{ fontWeight: 700 }}>
            Booking date
          </span>
          <span className="text-muted-foreground mx-1.5">:</span>
          <span className="text-foreground" style={{ fontWeight: 600 }}>
            {bookingDate}
          </span>
        </p>
      ) : null}
    </div>
  );
}
