export type InquiryMessageRow = {
  id: number;
  inquiryId: number;
  senderRole: "customer" | "vendor" | "admin" | string;
  senderName: string;
  subject: string;
  message: string;
  createdAt: string;
};

function formatMessageTime(raw: string) {
  if (!raw) return "—";
  const when = new Date(raw);
  if (Number.isNaN(when.getTime())) return raw;
  return when.toLocaleString();
}

function roleLabel(role: string) {
  if (role === "admin") return "Admin";
  if (role === "vendor") return "Vendor";
  return "Customer";
}

export function InquiryEmailHistoryPanel({
  open,
  onClose,
  customerName,
  eventTitle,
  messages,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  customerName: string;
  eventTitle: string;
  messages: InquiryMessageRow[];
  loading: boolean;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute right-0 top-0 h-full w-full max-w-lg bg-background border-l border-border/60 shadow-2xl flex flex-col">
        <div className="p-4 border-b border-border/60 flex items-start justify-between gap-3">
          <div>
            <p className="text-[0.75rem] text-primary" style={{ fontWeight: 700 }}>
              Email history
            </p>
            <h4 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
              {customerName}
            </h4>
            <p className="text-[0.75rem] text-muted-foreground">{eventTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-md border border-border/60 text-[0.75rem] hover:bg-secondary transition-colors"
            style={{ fontWeight: 600 }}
          >
            Close
          </button>
        </div>

        <div className="flex-1 p-4 overflow-y-auto space-y-3">
          {loading ? (
            <p className="text-[0.8125rem] text-muted-foreground">Loading email history…</p>
          ) : messages.length === 0 ? (
            <p className="text-[0.8125rem] text-muted-foreground">No messages yet.</p>
          ) : (
            messages.map((msg) => {
              const isCustomer = msg.senderRole === "customer";
              const isAdmin = msg.senderRole === "admin";
              return (
                <div
                  key={`${msg.id}-${msg.createdAt}`}
                  className={`rounded-xl border p-3 ${
                    isCustomer
                      ? "border-border/60 bg-secondary/20"
                      : isAdmin
                        ? "border-purple-500/25 bg-purple-500/5 ml-4"
                        : "border-primary/25 bg-primary/5 ml-4"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <p className="text-[0.75rem] text-foreground" style={{ fontWeight: 700 }}>
                      {msg.senderName || roleLabel(msg.senderRole)}
                    </p>
                    <span
                      className={`text-[0.625rem] px-1.5 py-0.5 rounded uppercase ${
                        isCustomer
                          ? "bg-secondary text-muted-foreground"
                          : isAdmin
                            ? "bg-purple-500/10 text-purple-700"
                            : "bg-primary/10 text-primary"
                      }`}
                      style={{ fontWeight: 700 }}
                    >
                      {roleLabel(msg.senderRole)}
                    </span>
                  </div>
                  {msg.subject ? (
                    <p className="text-[0.6875rem] text-muted-foreground mb-1">
                      Subject: {msg.subject}
                    </p>
                  ) : null}
                  <p className="text-[0.8125rem] text-foreground whitespace-pre-wrap">
                    {msg.message}
                  </p>
                  <p className="text-[0.625rem] text-muted-foreground mt-2">
                    {formatMessageTime(String(msg.createdAt))}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function InquiryReplyPanel({
  open,
  onClose,
  customerName,
  eventTitle,
  customerEmail,
  originalDescription,
  subject,
  onSubjectChange,
  description,
  onDescriptionChange,
  onSend,
  sending,
  senderLabel = "Reply to inquiry",
}: {
  open: boolean;
  onClose: () => void;
  customerName: string;
  eventTitle: string;
  customerEmail?: string;
  originalDescription: string;
  subject: string;
  onSubjectChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  onSend: () => void;
  sending: boolean;
  senderLabel?: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute right-0 top-0 h-full w-full max-w-lg bg-background border-l border-border/60 shadow-2xl flex flex-col">
        <div className="p-4 border-b border-border/60 flex items-start justify-between gap-3">
          <div>
            <p className="text-[0.75rem] text-primary" style={{ fontWeight: 700 }}>
              {senderLabel}
            </p>
            <h4 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
              {customerName}
            </h4>
            <p className="text-[0.75rem] text-muted-foreground">{eventTitle}</p>
            {customerEmail ? (
              <p className="text-[0.6875rem] text-muted-foreground mt-1">
                Email will be sent to customer ({customerEmail})
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-md border border-border/60 text-[0.75rem] hover:bg-secondary transition-colors"
            style={{ fontWeight: 600 }}
          >
            Close
          </button>
        </div>

        <div className="flex-1 p-4 overflow-y-auto space-y-4">
          <div>
            <label
              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
              style={{ fontWeight: 600 }}
            >
              Original inquiry
            </label>
            <div className="rounded-lg border border-border/60 bg-secondary/20 p-3 text-[0.8125rem] text-foreground whitespace-pre-wrap">
              {originalDescription}
            </div>
          </div>

          <div>
            <label
              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
              style={{ fontWeight: 600 }}
            >
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => onSubjectChange(e.target.value)}
              placeholder="Email subject"
              className="w-full px-3 py-2 border border-border/60 rounded-lg bg-background text-[0.8125rem] outline-none focus:border-primary/50"
            />
          </div>

          <div>
            <label
              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
              style={{ fontWeight: 600 }}
            >
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              rows={8}
              placeholder="Write your reply to the customer..."
              className="w-full px-3 py-2 border border-border/60 rounded-lg bg-background text-[0.8125rem] outline-none focus:border-primary/50 resize-y min-h-[10rem]"
            />
          </div>
        </div>

        <div className="p-4 border-t border-border/60">
          <button
            type="button"
            onClick={onSend}
            disabled={sending || !subject.trim() || !description.trim()}
            className="w-full px-4 py-2.5 bg-primary text-white rounded-lg text-[0.8125rem] disabled:opacity-60 hover:bg-primary/90 transition-colors"
            style={{ fontWeight: 600 }}
          >
            {sending ? "Sending..." : "Send reply via email"}
          </button>
        </div>
      </div>
    </div>
  );
}
