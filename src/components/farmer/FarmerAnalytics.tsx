import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Star, TrendingUp, DollarSign, Package } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

const FarmerAnalytics = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({ totalOrders: 0, completed: 0, revenue: 0, avgRating: 0, reviewCount: 0 });
  const [monthlyData, setMonthlyData] = useState<{ month: string; orders: number; revenue: number }[]>([]);
  const [topProducts, setTopProducts] = useState<{ name: string; sold: number }[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const [ordersRes, reviewsRes, itemsRes] = await Promise.all([
        supabase.from("orders").select("*").eq("farmer_id", user.id),
        supabase.from("reviews").select("*").eq("farmer_id", user.id).order("created_at", { ascending: false }).limit(5),
        supabase.from("order_items").select("product_id, quantity, order_id"),
      ]);

      const orders = ordersRes.data || [];
      const revs = reviewsRes.data || [];
      const completed = orders.filter(o => o.status === "delivered");
      const revenue = completed.reduce((s, o) => s + Number(o.total_amount), 0);

      // Get all reviews for avg
      const { data: allReviews } = await supabase.from("reviews").select("rating").eq("farmer_id", user.id);
      const avgRating = allReviews && allReviews.length > 0
        ? allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length : 0;

      setStats({ totalOrders: orders.length, completed: completed.length, revenue, avgRating, reviewCount: allReviews?.length || 0 });

      // Reviewer names
      if (revs.length > 0) {
        const reviewerIds = revs.map(r => r.reviewer_id);
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", reviewerIds);
        const nameMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
        setReviews(revs.map(r => ({ ...r, reviewer_name: nameMap.get(r.reviewer_id) || "Retailer" })));
      }

      // Monthly data
      const monthly: Record<string, { orders: number; revenue: number }> = {};
      orders.forEach(o => {
        const m = new Date(o.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short" });
        if (!monthly[m]) monthly[m] = { orders: 0, revenue: 0 };
        monthly[m].orders++;
        if (o.status === "delivered") monthly[m].revenue += Number(o.total_amount);
      });
      setMonthlyData(Object.entries(monthly).slice(-6).map(([month, d]) => ({ month, ...d })));

      // Top products
      const orderIds = new Set(orders.map(o => o.id));
      const items = (itemsRes.data || []).filter(i => orderIds.has(i.order_id));
      const productQty: Record<string, number> = {};
      items.forEach(i => { productQty[i.product_id] = (productQty[i.product_id] || 0) + Number(i.quantity); });
      const topIds = Object.entries(productQty).sort((a, b) => b[1] - a[1]).slice(0, 5);
      if (topIds.length > 0) {
        const { data: products } = await supabase.from("products").select("id, name").in("id", topIds.map(t => t[0]));
        const pMap = new Map(products?.map(p => [p.id, p.name]) || []);
        setTopProducts(topIds.map(([id, sold]) => ({ name: pMap.get(id) || "Unknown", sold })));
      }
    };
    fetch();
  }, [user]);

  return (
    <div className="mt-12 space-y-6">
      <h2 className="font-display text-2xl font-bold">Sales Analytics</h2>

      <div className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Total Orders", value: stats.totalOrders, icon: Package, color: "bg-primary/10 text-primary" },
          { label: "Completed", value: stats.completed, icon: TrendingUp, color: "bg-success/10 text-success" },
          { label: "Revenue", value: `₹${stats.revenue.toFixed(0)}`, icon: DollarSign, color: "bg-secondary/10 text-secondary" },
          { label: "Avg Rating", value: stats.avgRating > 0 ? `${stats.avgRating.toFixed(1)} ⭐` : "N/A", icon: Star, color: "bg-accent/10 text-accent-foreground" },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <div className={`rounded-xl p-2 ${s.color}`}><s.icon className="h-5 w-5" /></div>
              <div><p className="text-xs text-muted-foreground">{s.label}</p><p className="text-lg font-bold">{s.value}</p></div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="font-display text-lg">Monthly Sales</CardTitle></CardHeader>
          <CardContent>
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="orders" fill="hsl(153, 50%, 27%)" name="Orders" />
                  <Bar dataKey="revenue" fill="hsl(36, 80%, 55%)" name="Revenue (₹)" />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="py-8 text-center text-muted-foreground">No data yet</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="font-display text-lg">Top Products</CardTitle></CardHeader>
          <CardContent>
            {topProducts.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topProducts} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" fontSize={12} />
                  <YAxis dataKey="name" type="category" fontSize={12} width={100} />
                  <Tooltip />
                  <Bar dataKey="sold" fill="hsl(153, 50%, 27%)" name="Units Sold" />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="py-8 text-center text-muted-foreground">No sales data yet</p>}
          </CardContent>
        </Card>
      </div>

      {/* Recent Reviews */}
      <Card>
        <CardHeader><CardTitle className="font-display text-lg">Recent Reviews ({stats.reviewCount} total)</CardTitle></CardHeader>
        <CardContent>
          {reviews.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">No reviews yet.</p>
          ) : (
            <div className="space-y-4">
              {reviews.map(r => (
                <div key={r.id} className="flex items-start gap-3 rounded-lg border p-3">
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`h-4 w-4 ${i < r.rating ? "fill-secondary text-secondary" : "text-muted-foreground/30"}`} />
                    ))}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">{r.reviewer_name}</p>
                    {r.comment && <p className="text-sm text-muted-foreground">{r.comment}</p>}
                    <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default FarmerAnalytics;
