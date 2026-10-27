import type { Transition, Variants } from "framer-motion";

export const motionTransition: Transition = { duration: 0.24, ease: [0.2, 0.75, 0.2, 1] };

export const motionPresets: Record<"page" | "fadeUp" | "fadeIn" | "scale" | "hoverLift" | "imageZoom" | "button" | "modal" | "drawer", Variants> = {
  page: { hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0 } },
  fadeUp: { hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0 } },
  fadeIn: { hidden: { opacity: 0 }, visible: { opacity: 1 } },
  scale: { hidden: { opacity: 0, scale: 0.97 }, visible: { opacity: 1, scale: 1 } },
  hoverLift: { rest: { y: 0 }, hover: { y: -4 } },
  imageZoom: { rest: { scale: 1 }, hover: { scale: 1.045 } },
  button: { rest: { scale: 1 }, hover: { scale: 1.015 }, tap: { scale: 0.985 } },
  modal: { hidden: { opacity: 0, scale: 0.96, y: 10 }, visible: { opacity: 1, scale: 1, y: 0 } },
  drawer: { hidden: { x: "100%" }, visible: { x: 0 } },
};

