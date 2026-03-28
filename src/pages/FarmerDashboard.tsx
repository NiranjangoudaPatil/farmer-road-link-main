import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Package, Edit2, Trash2, TrendingUp } from "lucide-react";
import { sendOrderUpdateEmail, sendTrackingEmail } from "@/lib/notifications";
import Navbar from "@/components/Navbar";
import FarmerAnalytics from "@/components/farmer/FarmerAnalytics";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import type { Database } from "@/integrations/supabase/types";
import { createNotification } from "@/lib/notifications";

type Product = Tables<"products">;
type ProductCategory = Database["public"]["Enums"]["product_category"];

const categories: { value: ProductCategory; label: string }[] = [
  { value: "vegetables", label: "🥬 Vegetables" },
  { value: "fruits", label: "🍎 Fruits" },
  { value: "grains", label: "🌾 Grains" },
  { value: "dairy", label: "🥛 Dairy" },
  { value: "herbs", label: "🌿 Herbs" },
  { value: "other", label: "📦 Other" },
];

const FarmerDashboard = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Tables<"orders">[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [isVerified, setIsVerified] = useState<boolean | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [selectedProductReviews, setSelectedProductReviews] = useState<{
  name: string;
  reviews: any[];
} | null>(null);
  

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ProductCategory>("vegetables");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("kg");
  const [quantity, setQuantity] = useState("");
  const [location, setLocation] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [shelfLife, setShelfLife] = useState("168");

  const fetchData = async () => {
    if (!user) return;
    const [prodRes, orderRes, profileRes, reviewRes] = await Promise.all([
  supabase
    .from("products")
    .select("*")
    .eq("farmer_id", user.id)
    .order("created_at", { ascending: false }),

  supabase
    .from("orders")
    .select("*")
    .eq("farmer_id", user.id)
    .order("created_at", { ascending: false }),

  supabase
    .from("profiles")
    .select("is_verified")
    .eq("user_id", user.id)
    .maybeSingle(),

  supabase
    .from("reviews")
    .select("id, product_id, rating, comment, reviewer_id")
    .eq("farmer_id", user.id)
]);
    if (prodRes.data) setProducts(prodRes.data);
    if (orderRes.data) setOrders(orderRes.data);
    if (profileRes.data) setIsVerified((profileRes.data as any).is_verified ?? false);
    if (reviewRes.data) setReviews(reviewRes.data);
  };

  useEffect(() => { fetchData(); }, [user]);

  const resetForm = () => {
    setName(""); setDescription(""); setCategory("vegetables");
    setPrice(""); setUnit("kg"); setQuantity(""); setLocation(""); setShelfLife("168");
    setEditProduct(null);
  };


  const getLatLng = async (address: string) => {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`
    );

    const data = await res.json();

    if (!data || data.length === 0) {
      throw new Error("Invalid location");
    }

    return {
      lat: parseFloat(data[0].lat),
      lng: parseFloat(data[0].lon)
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch location");
  }
};

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    let imageUrl = null;

if (image) {
  const fileExt = image.name.split('.').pop();
  const fileName = `${Date.now()}.${fileExt}`;
  const filePath = `products/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(filePath, image, {
      cacheControl: "3600",
      upsert: false
    });

  if (uploadError) {
    console.error(uploadError);
  } else {
    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(filePath);

    imageUrl = data.publicUrl;
  }
}

    let latitude = null;
let longitude = null;

if (location.trim()) {
  try {
    const coords = await getLatLng(location);
    latitude = coords.lat;
    longitude = coords.lng;
  } catch (err) {
    toast.error("Invalid location. Please enter a correct place.");
    return;
  }
}

const productData: any = {
  farmer_id: user.id,
  name: name.trim(),
  description: description.trim() || null,
  category,
  price_per_unit: parseFloat(price),
  unit,
  quantity_available: parseFloat(quantity),
  location: location.trim() || null,
  latitude,
  longitude,
  shelf_life_hours: parseInt(shelfLife) || 168,
  image_url: imageUrl
};
    let error;
    if (editProduct) {
      ({ error } = await supabase.from("products").update(productData).eq("id", editProduct.id));
    } else {
      ({ error } = await supabase.from("products").insert(productData));
    }

    if (error) {
      toast.error(error.message);
    } else {
      toast.success(editProduct ? "Product updated!" : "Product added!");
      resetForm();
      setDialogOpen(false);
      fetchData();
    }
  };

  const handleEdit = (product: Product) => {
    setEditProduct(product);
    setName(product.name);
    setDescription(product.description || "");
    setCategory(product.category);
    setPrice(String(product.price_per_unit));
    setUnit(product.unit);
    setQuantity(String(product.quantity_available));
    setLocation(product.location || "");
    setShelfLife(String((product as any).shelf_life_hours || 168));
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Product deleted"); fetchData(); }
  };

  const handleOrderStatus = async (orderId: string, status: Database["public"]["Enums"]["order_status"]) => {

  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  // If farmer confirms order reduce stock
  if (status === "confirmed") {

  // Get order items
  const { data: items } = await supabase
    .from("order_items")
    .select("product_id, quantity")
    .eq("order_id", orderId);


  if (!items) return;

  for (const item of items) {

    // Get product stock
    const { data: product } = await supabase
      .from("products")
      .select("quantity_available")
      .eq("id", item.product_id)
      .single();

    if (!product) continue;

    if (product.quantity_available < item.quantity) {
    toast.error("Not enough stock available");
    return;
  }

    const newStock = product.quantity_available - item.quantity;

    await supabase
      .from("products")
      .update({ quantity_available: newStock })
      .eq("id", item.product_id);
  }
}

  // Update order status
  const { error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", orderId);

    if (!error && status === "confirmed") {

  const { data: retailerProfile } = await supabase
    .from("profiles")
    .select("email")
    .eq("user_id", order.retailer_id)
    .single();

  if (retailerProfile?.email) {
    await supabase.functions.invoke("send-email", {
      body: {
        email: retailerProfile.email,
        subject: "Order Confirmed",
        message: `Your order ${orderId.slice(0,8)} has been confirmed by the farmer.`
      }
    });
  }

}

  if (error) {
    toast.error(error.message);
  } else {
    toast.success("Order status updated");
  }

  await createNotification(
  order.retailer_id,
  "Order Status Updated",
  `Your order #${order.id.slice(0,8)} is now ${status}`
);

  fetchData();
};

  const totalRevenue = orders.filter(o => o.status === "delivered").reduce((sum, o) => sum + Number(o.total_amount), 0);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-8">
        {/* Verification Banner */}
        {isVerified === false && (
          <div className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center">
            <p className="font-medium text-destructive">⚠️ Your account is pending admin verification.</p>
            <p className="text-sm text-muted-foreground">Please ensure your license number is submitted. You cannot list products until verified.</p>
          </div>
        )}
        {isVerified === true && (
          <div className="mb-6 rounded-lg border border-primary/30 bg-primary/5 p-4 text-center">
            <p className="font-medium text-primary">✅ Your account is verified. You can list and sell products.</p>
          </div>
        )}
        {/* Stats */}
        <div className="mb-8 grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="rounded-xl bg-primary/10 p-3"><Package className="h-6 w-6 text-primary" /></div>
              <div><p className="text-sm text-muted-foreground">Active Products</p><p className="text-2xl font-bold">{products.filter(p => p.is_available).length}</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="rounded-xl bg-secondary/10 p-3"><TrendingUp className="h-6 w-6 text-secondary" /></div>
              <div><p className="text-sm text-muted-foreground">Total Orders</p><p className="text-2xl font-bold">{orders.length}</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="rounded-xl bg-success/10 p-3"><TrendingUp className="h-6 w-6 text-success" /></div>
              <div><p className="text-sm text-muted-foreground">Revenue</p><p className="text-2xl font-bold">₹{totalRevenue.toFixed(2)}</p></div>
            </CardContent>
          </Card>
        </div>

        {/* Products */}
        {/* Products */}
<div id="my-products" className="mb-6 flex items-center justify-between">
  <h2 className="font-display text-2xl font-bold">My Products</h2>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="gap-2" disabled={!isVerified}><Plus className="h-4 w-4" /> Add Product</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-display">{editProduct ? "Edit Product" : "Add New Product"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Product Name</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={(v) => setCategory(v as ProductCategory)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {categories.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label>Price (₹)</Label>
                    <Input type="number" step="0.01" value={price} onChange={e => setPrice(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label>Unit</Label>
                    <Select value={unit} onValueChange={setUnit}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="kg">kg</SelectItem>
                        <SelectItem value="quintal">quintal</SelectItem>
                        <SelectItem value="dozen">dozen</SelectItem>
                        <SelectItem value="piece">piece</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Quantity</Label>
                    <Input type="number" step="0.01" value={quantity} onChange={e => setQuantity(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={description} onChange={e => setDescription(e.target.value)} />
                </div>

                <div className="space-y-2">
  <Label>Product Image</Label>
  <Input
    type="file"
    accept="image/*"
    onChange={(e) => setImage(e.target.files?.[0] || null)}
  />
</div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Location</Label>
                    <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Pune, Maharashtra" />
                  </div>
                  <div className="space-y-2">
                    <Label>Shelf Life (hours)</Label>
                    <Input type="number" value={shelfLife} onChange={e => setShelfLife(e.target.value)} placeholder="e.g. 48" />
                  </div>
                </div>
                <Button type="submit" className="w-full">{editProduct ? "Update Product" : "Add Product"}</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {products.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">No products yet. Add your first product to start selling!</CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* {products.map(product => (
              <Card key={product.id} className="overflow-hidden"> */}
             {products.map((product) => {

  const productReviews = reviews.filter(
    (r) => r.product_id === product.id
  );

  const avgRating =
    productReviews.length > 0
      ? (
          productReviews.reduce((sum, r) => sum + r.rating, 0) /
          productReviews.length
        ).toFixed(1)
      : null;

  return (
    <Card key={product.id} className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <Badge variant="secondary" className="mb-2 capitalize">
              {product.category}
            </Badge>
            <CardTitle className="font-display text-lg">
              {product.name}
            </CardTitle>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {/* ✅ ADD IMAGE HERE (TOP OF CARD) */}
  {product.image_url && (
    <img
      src={product.image_url}
      alt={product.name}
      className="w-full h-40 object-cover rounded-md mb-3"
    />
  )}

  {/* description */}
  {product.description && (
    <p className="mb-3 text-sm text-muted-foreground">
      {product.description}
    </p>
  )}

  {/* price */}
  <div className="flex items-center justify-between text-sm">
    <span className="font-semibold text-primary">
      ₹{product.price_per_unit}/{product.unit}
    </span>
    <span className="text-muted-foreground">
      {product.quantity_available} {product.unit} available
    </span>
  </div>

        {product.location && (
          <p className="mt-2 text-xs text-muted-foreground">
            📍 {product.location}
          </p>
        )}

        {/* ✅ ADD THIS */}
        {avgRating && (
          <p
            className="mt-2 text-sm text-yellow-600 cursor-pointer hover:underline"
            onClick={() =>
              setSelectedProductReviews({
  name: product.name,
  reviews: productReviews,
})
            }
          >
            ⭐ {avgRating} ({productReviews.length} reviews)
          </p>
        )}
      </CardContent>
    </Card>
  );
})}  {/* ✅ THIS LINE IS CRITICAL */}
          </div>
        )}

        {/* Orders section
        {orders.length > 0 && (
          <div className="mt-12">
            <h2 className="mb-6 font-display text-2xl font-bold">Incoming Orders</h2>
            <div className="space-y-4">
              {orders.map(order => (
                <Card key={order.id}>
                  <CardContent className="flex items-center justify-between p-6">
                    <div>
                      <p className="font-medium">Order #{order.id.slice(0, 8)}</p>
                      <p className="text-sm text-muted-foreground">Total: ₹{order.total_amount} • {new Date(order.created_at).toLocaleDateString()}</p>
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
    onClick={() => handleOrderStatus(order.id, "confirmed")}
  >
    Confirm
  </Button>
)}
                      {order.status === "confirmed" && (
                        <Button size="sm" onClick={() => handleOrderStatus(order.id, "shipped")}>Mark Shipped</Button>
                      )}
                      {order.status === "shipped" && (
                        <Button size="sm" onClick={() => handleOrderStatus(order.id, "delivered")}>Mark Delivered</Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )} */}

        {/* Analytics Section */}
        <FarmerAnalytics />

{/* ✅ ADD THIS MODAL HERE */}
<Dialog
  open={!!selectedProductReviews}
  onOpenChange={() => setSelectedProductReviews(null)}
>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>
        Reviews - {selectedProductReviews?.name}
      </DialogTitle>
    </DialogHeader>

    <div className="max-h-72 overflow-y-auto space-y-3">
      {selectedProductReviews?.reviews?.length ? (
        selectedProductReviews.reviews.map((r: any) => (
          <div key={r.id} className="border-b pb-2">
            ⭐ {r.rating}
            <p className="text-sm text-muted-foreground">
              {r.comment}
            </p>
          </div>
        ))
      ) : (
        <p className="text-center text-sm text-muted-foreground">
          No reviews yet
        </p>
      )}
    </div>
  </DialogContent>
</Dialog>

</div>  {/* ← keep this closing div */}
</div>
      
  );
};

export default FarmerDashboard;
