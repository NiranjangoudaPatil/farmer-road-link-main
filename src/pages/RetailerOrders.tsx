import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Package, Truck, CheckCircle, Clock, XCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import ReviewDialog from "@/components/retailer/ReviewDialog";
import type { Tables } from "@/integrations/supabase/types";
//import { openRazorpayCheckout } from "@/lib/razorpay";
import { initiatePayment } from "@/lib/razorpay";

const statusSteps = ["pending", "confirmed", "shipped", "delivered"] as const;

const statusIcons: Record<string, React.ReactNode> = {
  pending: <Clock className="h-5 w-5" />,
  confirmed: <CheckCircle className="h-5 w-5" />,
  shipped: <Truck className="h-5 w-5" />,
  delivered: <Package className="h-5 w-5" />,
  cancelled: <XCircle className="h-5 w-5" />,
};

const RetailerOrders = () => {
  const { session } = useAuth();
  const { user } = useAuth();
  const [orders, setOrders] = useState<
  (Tables<"orders"> & { order_items: { product_id: string }[] })[]
>([]);
  const [reviewedOrders, setReviewedOrders] = useState<Set<string>>(new Set());
  const fetchOrders = async () => {
    if (!user) return;
    const { data } = await supabase
  .from("orders")
  .select(`
    *,
    order_items (
      product_id
    )
  `).eq("retailer_id", user.id).order("created_at", { ascending: false });
    if (data) setOrders(data);
    // Check which orders have reviews
    const { data: reviews } = await supabase
  .from("reviews")
  .select("order_id, product_id")
  .eq("reviewer_id", user.id);

if (reviews) {
  setReviewedOrders(
    new Set(reviews.map(r => `${r.order_id}-${r.product_id}`))
  );
}
  };
  useEffect(() => { fetchOrders(); }, [user]);

  // Subscribe to realtime order updates
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('order-updates')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `retailer_id=eq.${user.id}` },
        (payload) => {
          const updated = payload.new as Tables<"orders">;
          setOrders(prev => prev.map(o => o.id === updated.id ? updated : o));
          toast.info(`Order #${updated.id.slice(0, 8)} is now ${updated.status}`);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const cancelOrder = async (orderId: string) => {
    const { error } = await supabase.from("orders").update({ status: "cancelled" as const }).eq("id", orderId);
    if (error) toast.error(error.message);
    else { toast.success("Order cancelled"); fetchOrders(); }
  };

  const getStepIndex = (status: string) => {
    if (status === "cancelled") return -1;
    return statusSteps.indexOf(status as typeof statusSteps[number]);
  };

  const statusColor = (status: string) => {
    switch (status) {
      case "pending": return "secondary";
      case "confirmed": return "default";
      case "shipped": return "default";
      case "delivered": return "default";
      case "cancelled": return "destructive";
      default: return "secondary";
    }
  };


 const handlePayment = async (order: Tables<"orders">) => {

  const { data: userData } = await supabase.auth.getUser();

  if (!userData.user) {
    toast.error("User not authenticated");
    return;
  }

  initiatePayment({
    orderId: order.id,
    amount: Number(order.total_amount),
    customerName: userData.user.user_metadata?.full_name || "Retailer",
    customerEmail: userData.user.email || "",

    onSuccess: () => {
      toast.success("Payment successful!");
      fetchOrders();

      setTimeout(() => {
  fetchOrders();
}, 1000);
    },

    onFailure: (error) => {
      toast.error(error);
    },
  });

};


  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-8">
        <h1 className="mb-6 font-display text-3xl font-bold">My Orders</h1>
        {orders.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">No orders yet. Visit the marketplace to start ordering!</CardContent></Card>
        ) : (
          <div className="space-y-6">
            {orders.map(order => {
              const currentStep = getStepIndex(order.status);
              const isCancelled = order.status === "cancelled";

              return (
                <Card key={order.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="font-display text-lg">Order #{order.id.slice(0, 8)}</CardTitle>
                        <p className="text-sm text-muted-foreground">
                          ₹{order.total_amount} • {new Date(order.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">

  <Badge variant={statusColor(order.status) as any} className="capitalize">
    {order.status}
  </Badge>

  {order.payment_status === "paid" && (
    <Badge className="bg-green-600 text-white">
      Paid
    </Badge>
  )}

  {order.payment_status === "pending" && (
  <Badge variant="outline">
    Payment Pending
  </Badge>
)}

  {order.status === "confirmed" && order.payment_status !== "paid" && (
  <Button
    size="sm"
    onClick={() => handlePayment(order)}
  >
    Pay Now
  </Button>
)}
                       {order.status?.toLowerCase() === "delivered" &&
  order.order_items?.map((item) => (
    <ReviewDialog
      key={item.product_id}
      orderId={order.id}
      farmerId={order.farmer_id}
      productId={item.product_id}
      existingReview={reviewedOrders.has(`${order.id}-${item.product_id}`)}
    />
))}
                        {order.status === "pending" && (
                          <Button size="sm" variant="outline" onClick={() => cancelOrder(order.id)}>Cancel</Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {/* Order Tracking Timeline */}
                    {!isCancelled ? (
                      <div className="mt-2">
                        <p className="mb-3 text-sm font-medium text-muted-foreground">Order Tracking</p>
                        <div className="flex items-center justify-between">
                          {statusSteps.map((step, index) => {
                            const isCompleted = index <= currentStep;
                            const isCurrent = index === currentStep;
                            return (
                              <div key={step} className="flex flex-1 items-center">
                                <div className="flex flex-col items-center">
                                  <div className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                                    isCompleted
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-muted-foreground/30 bg-muted text-muted-foreground"
                                  } ${isCurrent ? "ring-2 ring-primary/30 ring-offset-2" : ""}`}>
                                    {statusIcons[step]}
                                  </div>
                                  <span className={`mt-2 text-xs capitalize ${isCompleted ? "font-semibold text-primary" : "text-muted-foreground"}`}>
                                    {step}
                                  </span>
                                </div>
                                {index < statusSteps.length - 1 && (
                                  <div className={`mx-2 h-0.5 flex-1 ${index < currentStep ? "bg-primary" : "bg-muted-foreground/20"}`} />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center gap-2 rounded-lg bg-destructive/5 p-3 text-destructive">
                        <XCircle className="h-5 w-5" />
                        <span className="text-sm font-medium">This order has been cancelled</span>
                      </div>
                    )}
                    {order.notes && (
                      <p className="mt-3 text-xs text-muted-foreground">
                        💳 {order.notes}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default RetailerOrders;
