import { supabase } from "@/integrations/supabase/client";
import { createNotification } from "@/lib/notifications";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

export const updateOrderStatus = async (
  orderId: string,
  retailerId: string,
  status: Database["public"]["Enums"]["order_status"]
) => {
  const { error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", orderId);

  if (error) {
    toast.error(error.message);
    return;
  }

  toast.success("Order status updated");

  await createNotification(
    retailerId,
    "Order Status Updated",
    `Your order #${orderId.slice(0, 8)} is now ${status}`
  );
};