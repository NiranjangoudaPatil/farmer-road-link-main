import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const AdminOrdersTab = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
      if (data) {
        const userIds = [...new Set(data.flatMap(o => [o.retailer_id, o.farmer_id]))];
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
        const nameMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
        setOrders(data.map(o => ({ ...o, retailer_name: nameMap.get(o.retailer_id) || "Unknown", farmer_name: nameMap.get(o.farmer_id) || "Unknown" })));
      }
      setLoading(false);
    };
    fetch();
  }, []);

  if (loading) return <p className="py-8 text-center text-muted-foreground">Loading...</p>;

  return (
    <Card>
      <CardHeader><CardTitle className="font-display">All Orders ({orders.length})</CardTitle></CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">No orders yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Retailer</TableHead>
                <TableHead>Farmer</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map(o => (
                <TableRow key={o.id}>
                  <TableCell className="font-mono text-sm">{o.id.slice(0, 8)}</TableCell>
                  <TableCell>{o.retailer_name}</TableCell>
                  <TableCell>{o.farmer_name}</TableCell>
                  <TableCell className="font-semibold">₹{o.total_amount}</TableCell>
                  <TableCell><Badge variant="secondary" className="capitalize">{o.status}</Badge></TableCell>
                  <TableCell>
  {o.payment_status === "paid" && (
    <Badge className="bg-green-600 text-white">Paid</Badge>
  )}

  {o.payment_status === "pending" && (
    <Badge variant="outline">Pending</Badge>
  )}
</TableCell>
                  <TableCell className="text-muted-foreground">{new Date(o.created_at).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminOrdersTab;
