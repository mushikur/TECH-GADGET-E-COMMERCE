import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, LoaderCircle, ShieldCheck, XCircle } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link, useNavigate, useParams } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import { motionPresets, motionTransition } from "@/motion/presets";
import { paymentService } from "@/services/payment-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function PaymentPage() {
  const { orderNumber = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const confirmationToken = sessionStorage.getItem(`order-confirmation:${orderNumber}`) ?? undefined;
  const idempotencyStorageKey = `payment-idempotency:${orderNumber}`;
  const attemptStorageKey = `payment-attempt:${orderNumber}`;
  const idempotencyKey = sessionStorage.getItem(idempotencyStorageKey) ?? `payment_${crypto.randomUUID().replaceAll("-", "_")}`;
  sessionStorage.setItem(idempotencyStorageKey, idempotencyKey);
  const session = useQuery({
    queryKey: ["payment-session", orderNumber],
    queryFn: async () => {
      const result = await paymentService.initiate(orderNumber, confirmationToken, idempotencyKey);
      if (result.action?.attemptToken) sessionStorage.setItem(attemptStorageKey, result.action.attemptToken);
      return result;
    },
    enabled: Boolean(orderNumber), retry: false,
  });
  const completion = useMutation({
    mutationFn: (outcome: "success" | "failed" | "cancelled") => {
      const attemptToken = sessionStorage.getItem(attemptStorageKey);
      if (!attemptToken) throw new Error("This demo session token is unavailable. Restart checkout to create a new payment session.");
      return paymentService.completeDemo(attemptToken, outcome);
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["order-confirmation", orderNumber] });
      if (result.payment.status === "paid") navigate(`/order-confirmation/${orderNumber}`, { replace: true });
    },
  });

  if (session.isPending) return <div className="page-container py-16"><LoadingState label="Creating a secure payment session…" /></div>;
  if (session.isError || !session.data) return <div className="page-container py-16"><ErrorState message={getErrorMessage(session.error)} onRetry={() => void session.refetch()} /></div>;
  if (!session.data.requiresPayment) return <div className="page-container py-16"><ErrorState message="This order uses Cash on Delivery; no online payment is required." /><Button asChild className="mt-4"><Link to={`/order-confirmation/${orderNumber}`}>View order</Link></Button></div>;
  const payment = session.data.payment;
  const finalStatus = completion.data?.payment.status;
  return <section className="page-container py-10 sm:py-16"><motion.div initial={reducedMotion ? false : "hidden"} animate="visible" variants={motionPresets.fadeUp} transition={motionTransition} className="mx-auto max-w-xl"><div className="mb-6 text-center"><span className="mx-auto grid size-14 place-items-center rounded-full bg-accent/30 text-primary"><ShieldCheck className="size-7" /></span><p className="mt-5 text-xs font-bold uppercase tracking-[.2em] text-primary">Protected payment session</p><h1 className="type-heading mt-2">Complete payment</h1><p className="mt-2 text-sm text-muted">Order <span className="font-mono font-semibold text-foreground">{orderNumber}</span></p></div><Card className="overflow-hidden"><div className="border-b border-warning/25 bg-warning/10 p-4 text-warning"><div className="flex gap-3"><AlertTriangle className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">Demo payment — no real money moves</p><p className="mt-1 text-sm leading-5">A successful result is stored as <strong>demo simulated</strong>, never as live-provider verification.</p></div></div></div><div className="p-5 sm:p-7"><dl className="grid gap-3 text-sm"><div className="flex justify-between"><dt className="text-muted">Provider</dt><dd className="font-semibold capitalize">{payment.provider.replaceAll("-", " ")}</dd></div><div className="flex justify-between"><dt className="text-muted">Amount</dt><dd className="text-lg font-bold">{formatMoney(payment.amount ?? 0)}</dd></div><div className="flex justify-between"><dt className="text-muted">Mode</dt><dd className="font-semibold text-warning">DEMO</dd></div></dl>{completion.isError ? <p className="mt-5 rounded-card bg-error/10 p-3 text-sm text-error" role="alert">{getErrorMessage(completion.error)}</p> : null}{finalStatus && finalStatus !== "paid" ? <div className="mt-5 rounded-card bg-background p-4 text-center"><XCircle className="mx-auto size-7 text-error" /><p className="mt-2 font-semibold capitalize">Demo payment {finalStatus}</p><p className="mt-1 text-sm text-muted">The order was not marked as paid.</p></div> : null}<div className="mt-6 grid gap-3 sm:grid-cols-3"><Button disabled={completion.isPending || Boolean(finalStatus)} onClick={() => completion.mutate("success")}><CheckCircle2 className="size-4" />Simulate success</Button><Button variant="outline" disabled={completion.isPending || Boolean(finalStatus)} onClick={() => completion.mutate("failed")}>Simulate failure</Button><Button variant="ghost" disabled={completion.isPending || Boolean(finalStatus)} onClick={() => completion.mutate("cancelled")}>Cancel</Button></div>{completion.isPending ? <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted"><LoaderCircle className="size-4 animate-spin" />Recording demo result…</p> : null}</div></Card></motion.div></section>;
}
