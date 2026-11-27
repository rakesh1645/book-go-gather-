import { Link } from "react-router";
import { motion } from "motion/react";
import { Home, Search, ArrowLeft } from "lucide-react";

export function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center max-w-md"
      >
        <div className="w-20 h-20 bg-primary/8 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-primary/15">
          <span className="text-[2rem] text-primary" style={{ fontWeight: 800 }}>404</span>
        </div>
        <h1 className="text-[1.75rem] text-foreground mb-3" style={{ fontWeight: 700 }}>
          Page Not Found
        </h1>
        <p className="text-[0.9375rem] text-muted-foreground mb-8 leading-relaxed">
          The page you're looking for doesn't exist or has been moved. Let's get you back on track.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white px-6 py-3 rounded-xl text-[0.875rem] hover:shadow-lg hover:shadow-primary/25 transition-all"
            style={{ fontWeight: 600 }}
          >
            <Home className="w-4 h-4" /> Go Home
          </Link>
          <Link
            to="/events"
            className="flex items-center gap-2 border border-border/60 px-6 py-3 rounded-xl text-[0.875rem] text-foreground hover:bg-secondary transition-colors"
            style={{ fontWeight: 500 }}
          >
            <Search className="w-4 h-4" /> Browse Events
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
