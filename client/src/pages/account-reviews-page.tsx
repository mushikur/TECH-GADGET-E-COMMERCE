import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Star } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AccountPageHeading, StatusBadge } from "@/components/account/account-ui";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/form-controls";
import { Modal } from "@/components/ui/overlays";
import { Rating } from "@/components/ui/rating";
import { accountService, type EligibleReview } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

function ReviewForm({ item, onDone }: { item: EligibleReview; onDone: () => void }) {
  const client = useQueryClient();
  const [error, setError] = useState("");
  const mutation = useMutation({ mutationFn: accountService.createReview, onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ["account-reviews"] }), client.invalidateQueries({ queryKey: ["account-review-eligible"] }), client.invalidateQueries({ queryKey: ["account-dashboard"] })]); onDone(); }, onError: (caught) => setError(getErrorMessage(caught)) });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); const title = String(data.get("title") ?? "").trim(); mutation.mutate({ productId: item.productId, orderNumber: item.orderNumber, rating: Number(data.get("rating")), ...(title ? { title } : {}), body: String(data.get("body") ?? "") }); }
  return <form className="grid gap-4" onSubmit={submit}><div className="rounded-card bg-background p-3"><p className="font-semibold">{item.productName}</p><p className="mt-1 text-xs text-muted">Order {item.orderNumber} · {item.sku}</p></div><Select label="Rating" name="rating" defaultValue="5"><option value="5">5 — Excellent</option><option value="4">4 — Very good</option><option value="3">3 — Good</option><option value="2">2 — Fair</option><option value="1">1 — Poor</option></Select><Input label="Review title" name="title" maxLength={160} placeholder="What stood out?" /><Textarea label="Your review" name="body" minLength={10} maxLength={3000} required placeholder="Share useful details about quality, performance and real-world use." hint="Reviews are linked to this delivered order and moderated before publication." />{error ? <p role="alert" className="text-sm text-error">{error}</p> : null}<Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Submitting…" : "Submit verified review"}</Button></form>;
}

export function AccountReviewsPage() {
  const [selected, setSelected] = useState<EligibleReview>();
  const reviews = useQuery({ queryKey: ["account-reviews"], queryFn: () => accountService.reviews() });
  const eligible = useQuery({ queryKey: ["account-review-eligible"], queryFn: accountService.eligibleReviews });
  if (reviews.isPending || eligible.isPending) return <LoadingState label="Loading reviews…" />;
  if (reviews.isError || eligible.isError) return <ErrorState message={getErrorMessage(reviews.error ?? eligible.error)} onRetry={() => { void reviews.refetch(); void eligible.refetch(); }} />;
  return <div><AccountPageHeading eyebrow="Verified voice" title="Reviews" description="Only delivered products purchased through your account are eligible. One review is allowed per product." />
    {eligible.data.length ? <Card className="mb-6 p-5 sm:p-6"><div className="flex items-center gap-2"><CheckCircle2 className="size-5 text-success" /><h3 className="font-semibold">Ready to review</h3></div><div className="mt-4 grid gap-3 sm:grid-cols-2">{eligible.data.map((item) => <button key={item.productId} type="button" onClick={() => setSelected(item)} className="flex min-h-20 items-center gap-3 rounded-card border border-line p-3 text-left transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{item.image ? <img src={item.image.url} alt={item.image.alt} className="size-14 rounded-lg bg-background object-contain" /> : <span className="grid size-14 place-items-center rounded-lg bg-background"><Star className="size-5 text-primary" /></span>}<span className="min-w-0"><span className="block truncate font-semibold">{item.productName}</span><span className="mt-1 block text-xs text-muted">Purchased {new Date(item.purchasedAt).toLocaleDateString("en-BD", { dateStyle: "medium" })}</span></span></button>)}</div></Card> : null}
    {reviews.data.items.length ? <div className="grid gap-4">{reviews.data.items.map((review) => <Card key={review.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{review.product?.name ?? "Purchased product"}</h3><p className="mt-1 text-xs text-muted">Order {review.order?.orderNumber}</p></div><StatusBadge value={review.status} /></div><div className="mt-3"><Rating value={review.rating} /></div>{review.title ? <h4 className="mt-3 font-semibold">{review.title}</h4> : null}<p className="mt-2 text-sm leading-6 text-muted">{review.body}</p><p className="mt-3 text-xs text-muted">Submitted {new Date(review.createdAt).toLocaleDateString("en-BD", { dateStyle: "medium" })} · Verified purchase</p></Card>)}</div> : <EmptyState title="No reviews yet" description="Delivered purchases eligible for review will appear above." />}
    <Modal open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(undefined); }} title="Write a verified review" description="Helpful, honest feedback supports better buying decisions.">{selected ? <ReviewForm item={selected} onDone={() => setSelected(undefined)} /> : null}</Modal>
  </div>;
}
