import QRCode from "qrcode";
import { jsPDF } from "jspdf";

export type BookingTicketPdfInput = {
  bookingId: string;
  eventId: string | number;
  eventTitle: string;
  eventLocation: string;
  visitDateDisplay: string;
  visitDateIso?: string;
  eventTime?: string;
  duration?: string;
  adultCount: number;
  childCount: number;
  seniorCount: number;
  ticketBreakdown?: Array<{ type: string; qty: number }>;
  totalAmount: number;
  purchaserName: string;
  purchaserEmail: string;
  purchaserPhone: string;
  scanUrl: string;
};

function rupeesLabel(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export async function downloadBookingTicketPdf(data: BookingTicketPdfInput): Promise<void> {
  const breakdown =
    Array.isArray(data.ticketBreakdown) && data.ticketBreakdown.length > 0
      ? data.ticketBreakdown.filter((r) => r && Number(r.qty) > 0)
      : [
          { type: "Adult", qty: data.adultCount },
          { type: "Child", qty: data.childCount },
          { type: "Senior", qty: data.seniorCount },
        ].filter((r) => Number(r.qty) > 0);
  const totalTickets = breakdown.reduce((s, r) => s + Number(r.qty || 0), 0);
  const qrDataUrl = await QRCode.toDataURL(String(data.scanUrl || ""), {
    margin: 1,
    width: 240,
    errorCorrectionLevel: "M",
  });

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 16;
  let y = margin;

  doc.setFillColor(109, 40, 217);
  doc.rect(0, 0, pageW, 10, "F");
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.text("Go Gather Hub", margin, 7);

  doc.setTextColor(20, 20, 20);
  y = 20;
  doc.setFontSize(18);
  doc.text("Event ticket", margin, y);
  y += 9;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text(`Booking ID: ${data.bookingId}`, margin, y);
  y += 6.5;
  doc.setFont("helvetica", "normal");
  doc.text(`Event: ${data.eventTitle}`, margin, y, { maxWidth: pageW - margin * 2 });
  y += 6.5;
  doc.text(`Location: ${data.eventLocation}`, margin, y, { maxWidth: pageW - margin * 2 });
  y += 6.5;
  doc.text(`Visit date: ${data.visitDateDisplay}`, margin, y);
  y += 6.5;
  if (data.eventTime && String(data.eventTime).trim() !== "") {
    doc.text(`Time: ${data.eventTime}`, margin, y);
    y += 6.5;
  }
  if (data.duration && String(data.duration).trim() !== "") {
    doc.text(`Duration: ${data.duration}`, margin, y);
    y += 6.5;
  }

  const ticketsLabel =
    breakdown.length > 0
      ? `Tickets — ${breakdown
          .map((r) => `${r.type}: ${r.qty}`)
          .join(", ")} (Total ${totalTickets})`
      : `Tickets — Total ${totalTickets}`;
  doc.text(ticketsLabel, margin, y, { maxWidth: pageW - margin * 2 });
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.text(`Total paid: ${rupeesLabel(data.totalAmount)}`, margin, y);
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.text(`Guest: ${data.purchaserName}`, margin, y);
  y += 6.5;
  doc.text(`Email: ${data.purchaserEmail}`, margin, y);
  y += 6.5;
  doc.text(`Phone: ${data.purchaserPhone}`, margin, y);
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.text("Show this QR at the venue", margin, y);
  y += 5;
  const qrMm = 52;
  doc.addImage(qrDataUrl, "PNG", margin, y, qrMm, qrMm);
  y += qrMm + 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  doc.text(
    "This ticket is issued electronically. Present a valid ID if requested. Do not share this QR publicly.",
    margin,
    y,
    { maxWidth: pageW - margin * 2 },
  );

  const safeId = String(data.bookingId || "ticket").replace(/[^\w.-]+/g, "_");
  doc.save(`ticket-${safeId}.pdf`);
}
