import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Package, ShoppingCart, Star } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const COLORS = ["hsl(153, 50%, 27%)", "hsl(36, 80%, 55%)", "hsl(0, 84%, 60%)", "hsl(200, 60%, 50%)", "hsl(280, 50%, 50%)", "hsl(100, 40%, 40%)"];

const AdminAnalyticsTab = () => {
  const [stats, setStats] = useState({ farmers: 0, retailers: 0, products: 0, orders: 0, revenue: 0, reviews: 0 });
  const [ordersByStatus, setOrdersByStatus] = useState<{ name: string; value: number }[]>([]);
  const [monthlyOrders, setMonthlyOrders] = useState<{ month: string; orders: number; revenue: number }[]>([]);

  useEffect(() => {
    const fetch = async () => {
      const [rolesRes, productsRes, ordersRes, reviewsRes] = await Promise.all([
        supabase.from("user_roles").select("role"),
        supabase.from("products").select("*", { count: "exact", head: true }),
        supabase.from("orders").select("*"),
        supabase.from("reviews").select("*", { count: "exact", head: true }),
      ]);

      const roles = rolesRes.data || [];
      const orders = ordersRes.data || [];

      setStats({
        farmers: roles.filter(r => r.role === "farmer").length,
        retailers: roles.filter(r => r.role === "retailer").length,
        products: productsRes.count || 0,
        orders: orders.length,
        revenue: orders.filter(o => o.status === "delivered").reduce((s, o) => s + Number(o.total_amount), 0),
        reviews: reviewsRes.count || 0,
      });

      // Orders by status
      const statusCounts: Record<string, number> = {};
      orders.forEach(o => { statusCounts[o.status] = (statusCounts[o.status] || 0) + 1; });
      setOrdersByStatus(Object.entries(statusCounts).map(([name, value]) => ({ name, value })));

      // Monthly orders (last 6 months)
      const monthly: Record<string, { orders: number; revenue: number }> = {};
      orders.forEach(o => {
        const m = new Date(o.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short" });
        if (!monthly[m]) monthly[m] = { orders: 0, revenue: 0 };
        monthly[m].orders++;
        monthly[m].revenue += Number(o.total_amount);
      });
      setMonthlyOrders(Object.entries(monthly).slice(-6).map(([month, d]) => ({ month, ...d })));
    };
    fetch();
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Farmers", value: stats.farmers, icon: Users, color: "bg-primary/10 text-primary" },
          { label: "Retailers", value: stats.retailers, icon: Users, color: "bg-secondary/10 text-secondary" },
          { label: "Products", value: stats.products, icon: Package, color: "bg-accent/10 text-accent-foreground" },
          { label: "Orders", value: stats.orders, icon: ShoppingCart, color: "bg-primary/10 text-primary" },
          { label: "Revenue", value: `₹${stats.revenue}`, icon: ShoppingCart, color: "bg-success/10 text-success" },
          { label: "Reviews", value: stats.reviews, icon: Star, color: "bg-secondary/10 text-secondary" },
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
          <CardHeader><CardTitle className="font-display text-lg">Monthly Orders & Revenue</CardTitle></CardHeader>
          <CardContent>
            {monthlyOrders.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={monthlyOrders}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="orders" fill="hsl(153, 50%, 27%)" name="Orders" />
                  <Bar dataKey="revenue" fill="hsl(36, 80%, 55%)" name="Revenue (₹)" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-muted-foreground">No data yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="font-display text-lg">Orders by Status</CardTitle></CardHeader>
          <CardContent>
            {ordersByStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={ordersByStatus} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`}>
                    {ordersByStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-muted-foreground">No data yet</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminAnalyticsTab;
