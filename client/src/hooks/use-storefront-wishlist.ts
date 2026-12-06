import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";

import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { accountService } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function useStorefrontWishlist() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const customer = user?.role === "customer" ? user : undefined;
  const queryKey = ["account-wishlist", customer?.id];
  const query = useQuery({ queryKey, queryFn: accountService.wishlist, enabled: Boolean(customer) });
  const wishlisted = new Set(query.data?.map(({ id }) => id));
  const mutation = useMutation({
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) => remove ? accountService.removeWishlist(id) : accountService.saveWishlist(id),
    onSuccess: (products) => {
      queryClient.setQueryData(queryKey, products);
      void queryClient.invalidateQueries({ queryKey: ["account-dashboard"] });
    },
    onError: (error) => toast(getErrorMessage(error), "error"),
  });

  function toggleWishlist(id: string) {
    if (loading || mutation.isPending) return;
    if (!customer) {
      void navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }
    if (query.isPending) return;
    mutation.mutate({ id, remove: wishlisted.has(id) });
  }

  return { wishlisted, toggleWishlist };
}
