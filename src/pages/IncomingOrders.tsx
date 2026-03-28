import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import { updateOrderStatus } from "@/lib/orders";

const IncomingOrders = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);

  const fetchOrders = async () => {
    if (!user) return;

    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("farmer_id", user.id)
      .order("created_at", { ascending: false });

    if (data) setOrders(data);
  };

  useEffect(() => {
    fetchOrders();
  }, [user]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="container py-8">
        <h2 className="mb-6 font-display text-2xl font-bold">
          Incoming Orders
        </h2>

        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardContent className="flex items-center justify-between p-6">
                <div>
                  <p className="font-medium">
                    Order #{order.id.slice(0, 8)}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Total: ₹{order.total_amount} •{" "}
                    {new Date(order.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-3">

  <Badge
    className="capitalize"
    variant={order.status === "delivered" ? "default" : "secondary"}
  >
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

  {order.status === "pending" && (
    <Button
      size="sm"
      onClick={() => updateOrderStatus(order.id, order.retailer_id, "confirmed")}
    >
      Confirm
    </Button>
  )}

  {order.status === "confirmed" && (
    <Button
      size="sm"
      onClick={() => updateOrderStatus(order.id, order.retailer_id, "shipped")}
    >
      Mark Shipped
    </Button>
  )}

  {order.status === "shipped" && (
    <Button
      size="sm"
      onClick={() => updateOrderStatus(order.id, order.retailer_id, "delivered")}
    >
      Mark Delivered
    </Button>
  )}

</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export default IncomingOrders;