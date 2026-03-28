import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";

interface ProductWithFarmer {
  id: string;
  name: string;
  category: string;
  price_per_unit: number;
  unit: string;
  quantity_available: number;
  is_available: boolean;
  location: string | null;
  farmer_id: string;
  farmer_name?: string;
  shelf_life_hours?: number | null;
}

const AdminProductsTab = () => {
  const [products, setProducts] = useState<ProductWithFarmer[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = async () => {
    const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    if (!data) { setLoading(false); return; }

    // Get farmer names
    const farmerIds = [...new Set(data.map(p => p.farmer_id))];
    const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", farmerIds);
    const nameMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);

    setProducts(data.map(p => ({ ...p, farmer_name: nameMap.get(p.farmer_id) || "Unknown" })) as ProductWithFarmer[]);
    setLoading(false);
  };

  useEffect(() => { fetchProducts(); }, []);

  const toggleAvailability = async (id: string, available: boolean) => {
    const { error } = await supabase.from("products").update({ is_available: available }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success(available ? "Product enabled" : "Product disabled"); fetchProducts(); }
  };

  if (loading) return <p className="py-8 text-center text-muted-foreground">Loading...</p>;

  return (
    <Card>
      <CardHeader><CardTitle className="font-display">All Products ({products.length})</CardTitle></CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">No products listed.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Farmer</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Shelf Life</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell><Badge variant="secondary" className="capitalize">{p.category}</Badge></TableCell>
                  <TableCell>{p.farmer_name}</TableCell>
                  <TableCell>₹{p.price_per_unit}/{p.unit}</TableCell>
                  <TableCell>{p.quantity_available}</TableCell>
                  <TableCell>{p.shelf_life_hours ? `${p.shelf_life_hours}h` : "—"}</TableCell>
                  <TableCell>
                    <Badge variant={p.is_available ? "default" : "secondary"}>
                      {p.is_available ? "Active" : "Disabled"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => toggleAvailability(p.id, !p.is_available)}>
                      {p.is_available ? <><EyeOff className="mr-1 h-4 w-4" />Disable</> : <><Eye className="mr-1 h-4 w-4" />Enable</>}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminProductsTab;
