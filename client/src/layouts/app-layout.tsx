import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Outlet, ScrollRestoration, useLocation } from "react-router";

import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { StoreContactLinks } from "@/components/layout/store-contact-links";
import { cn } from "@/lib/cn";
import { motionPresets, motionTransition } from "@/motion/presets";

export function AppLayout() {
  const location = useLocation();
  const reducedMotion = useReducedMotion();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header />
      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={location.pathname} initial={reducedMotion ? false : "hidden"} animate="visible" {...(reducedMotion ? {} : { exit: "hidden" })} variants={motionPresets.page} transition={motionTransition}>
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
      <StoreContactLinks floating className={cn(
        "fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[35]",
        location.pathname === "/checkout" && "max-lg:bottom-[calc(5.5rem+env(safe-area-inset-bottom))]",
      )} />
      <ScrollRestoration />
    </div>
  );
}

