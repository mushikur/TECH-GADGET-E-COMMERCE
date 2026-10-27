import { CircleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({ message, onRetry, retryLabel = "Try again" }: ErrorStateProps) {
  return (
    <div className="rounded-card border border-error/30 bg-error/5 p-5" role="alert">
      <div className="flex items-start gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-error" aria-hidden="true" />
        <div>
          <p className="font-medium text-foreground">{message}</p>
          {onRetry ? (
            <Button className="mt-4" variant="outline" size="sm" type="button" onClick={onRetry}>
              {retryLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

