import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";

interface CheckoutActionProps {
  valid: boolean;
  label?: string;
  className?: string;
  size?: "default" | "sm" | "lg";
  onNavigate?: () => void;
}

export function CheckoutAction({ valid, label = "Continue to checkout", className, size = "lg", onNavigate }: CheckoutActionProps) {
  if (!valid) {
    return <Button size={size} className={className} disabled title="Resolve cart issues before checkout">{label}<ArrowRight className="size-4" /></Button>;
  }

  return <Button asChild size={size} className={className}><Link to="/checkout" onClick={onNavigate}>{label}<ArrowRight className="size-4" /></Link></Button>;
}

