import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Search, ShoppingCart, MapPin, CreditCard, AlertTriangle, Map as MapIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import Navbar from "@/components/Navbar";
import DeliveryLocationDialog from "@/components/map/DeliveryLocationDialog";
import DeliveryDistanceMap, { calculateDistanceKm, estimateDeliveryHours } from "@/components/map/DeliveryDistanceMap";
import type { Tables } from "@/integrations/supabase/types";
import type { Database } from "@/integrations/supabase/types";
import { sendOrderPlacedEmail, sendPaymentSuccessEmail } from "@/lib/notifications";
import { initiatePayment } from "@/lib/razorpay";
import { createNotification } from "@/lib/notifications";


type Product = Tables<"products"> & {
  reviews?: {
    id: string
    rating: number
    comment: string
    created_at: string
  }[]
};
type ProductCategory = Database["public"]["Enums"]["product_category"];

const getDistanceWarning = (
  product: Product,
  deliveryLocation?: { lat: number; lng: number } | null
): { warning: string; distanceKm: number } | null => {
  const shelfLife = product.shelf_life_hours;
  if (!shelfLife || !product.latitude || !product.longitude || !deliveryLocation) return null;

  const distanceKm = calculateDistanceKm(
    product.latitude, product.longitude,
    deliveryLocation.lat, deliveryLocation.lng
  );
  const deliveryHours = estimateDeliveryHours(distanceKm);

  if (deliveryHours >= shelfLife * 0.8) {
    return {
      warning: `⚠️ This product has a shelf life of ${shelfLife}h but estimated delivery takes ~${deliveryHours}h (${distanceKm.toFixed(0)} km). Quality may degrade significantly during transport.`,
      distanceKm,
    };
  }
  if (shelfLife <= 48 && distanceKm > 100) {
    return {
      warning: `⚠️ Perishable product (${shelfLife}h shelf life) with ${distanceKm.toFixed(0)} km delivery distance. Quality may not be maintained.`,
      distanceKm,
    };
  }
  return null;
};

const Marketplace = () => {
  const { user, role, profile } = useAuth();
  //const isRetailer = role && role.toLowerCase().includes("retailer");
  //const isRetailer = true; // TEMP FIX FOR DEBUG
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [cart, setCart] = useState<Map<string, { product: Product; qty: number }>>(new Map());
  const [placing, setPlacing] = useState(false);
  const [qtyInput, setQtyInput] = useState<Record<string, number>>({});
  const [selectedProductReviews, setSelectedProductReviews] = useState<Product | null>(null);
  const [shelfLifeWarning, setShelfLifeWarning] = useState<{ product: Product; warning: string; distanceKm?: number } | null>(null);
  const [deliveryLocation, setDeliveryLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [warningProduct, setWarningProduct] = useState<Product | null>(null);

  useEffect(() => {
    const fetchProducts = async () => {
      const { data } = await supabase
  .from("products")
  .select(`
    *,
    reviews!reviews_product_id_fkey (
      id,
      rating,
      comment,
      created_at
    )
  `)
  .eq("is_available", true)
  .gt("quantity_available", 0)
  .order("created_at", { ascending: false });

      if (data) setProducts(data);
    };
    fetchProducts();
  }, []);

  const filtered = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.description?.toLowerCase().includes(search.toLowerCase()));
    const matchesCategory = categoryFilter === "all" || p.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const isProductAvailable = (
  product: Product,
  deliveryLocation: { lat: number; lng: number } | null
): boolean => {

  // ✅ If no delivery location → allow all
  if (!deliveryLocation) return true;

  if (!product.latitude || !product.longitude) return true;

  const distance = calculateDistanceKm(
    product.latitude,
    product.longitude,
    deliveryLocation.lat,
    deliveryLocation.lng
  );

  const isPerishable = (product.shelf_life_hours ?? 0) <= 96;

  if (isPerishable && distance > 70) return false;
  if (distance >= 100 && distance <= 150 && isPerishable) return false;
  if (distance > 150 && isPerishable) return false;

  return true;
};


const addToCart = (product: Product, qty: number) => {

  if (!deliveryLocation && role === "retailer") {
    toast.info("Please set your delivery location first");
    setShowLocationPicker(true);
    return;
  }

  // 🚨 NEW STRICT CHECK
  const available = isProductAvailable(product, deliveryLocation);

  if (!available) {
    toast.error("❌ Product not available for your location");
    return; // ⛔ STOP HERE
  }

  // Optional warning (for borderline cases only)
  const result = getDistanceWarning(product, deliveryLocation);
  if (result) {
    setShelfLifeWarning({
      product,
      warning: result.warning,
      distanceKm: result.distanceKm
    });
    setWarningProduct(product);
    return;
  }

  doAddToCart(product, qty);
};

  const doAddToCart = (product: Product, qty: number) => {
    const existing = cart.get(product.id);
    const newCart = new Map(cart);
    newCart.set(product.id, { product, qty: (existing?.qty || 0) + qty });
    setCart(newCart);
    toast.success(`Added ${product.name} to cart`);
  };

  const openReviewModal = (product: Product) => {
  setSelectedProductReviews(product);
};

  const getProductDistance = (product: Product): number | null => {
    if (!product.latitude || !product.longitude || !deliveryLocation) return null;
    return calculateDistanceKm(product.latitude, product.longitude, deliveryLocation.lat, deliveryLocation.lng);
  };

  const placeOrder = async () => {
    if (!user || cart.size === 0) return;
    setPlacing(true);

    const farmerGroups = new Map<string, { product: Product; qty: number }[]>();
    cart.forEach(({ product, qty }) => {
      const items = farmerGroups.get(product.farmer_id) || [];
      items.push({ product, qty });
      farmerGroups.set(product.farmer_id, items);
    });

    const createdOrders: { id: string; amount: number; farmerId: string }[] = [];

    for (const [farmerId, items] of farmerGroups) {
      const totalAmount = items.reduce((sum, i) => sum + i.product.price_per_unit * i.qty, 0);

      const { data: order, error: orderError } = await supabase.from("orders").insert({
        retailer_id: user.id,
        farmer_id: farmerId,
        total_amount: totalAmount,
        notes: deliveryLocation ? `Delivery: ${deliveryLocation.address} (${deliveryLocation.lat.toFixed(4)}, ${deliveryLocation.lng.toFixed(4)})` : undefined,
      }).select().single();

      if (orderError || !order) {
        toast.error("Failed to place order: " + (orderError?.message || "Unknown error"));
        setPlacing(false);
        return;
      }

      /* ✅ ADD NOTIFICATION HERE */

try {
  await supabase.from("notifications").insert({
    user_id: farmerId,
    role: "farmer",
    title: "New Order Received",
    message: `Order #${order.id.slice(0,8)} placed`,
    type: "order"
  });
} catch (err) {
  console.log("Notification failed", err);
}

      const orderItems = items.map(i => ({
        order_id: order.id,
        product_id: i.product.id,
        quantity: i.qty,
        price_per_unit: i.product.price_per_unit,
        total_price: i.product.price_per_unit * i.qty,
      }));

      const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
      if (itemsError) {
        toast.error("Failed to add order items: " + itemsError.message);
        setPlacing(false);
        return;
      }

      createdOrders.push({ id: order.id, amount: totalAmount, farmerId });
    }

    const retailerName = profile?.full_name || "Retailer";
    for (const order of createdOrders) {
      sendOrderPlacedEmail(user.email || "", retailerName, order.id, String(order.amount), false);
      const { data: farmerProfile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", order.farmerId)
        .maybeSingle();
    }

    const totalPayment = createdOrders.reduce((sum, o) => sum + o.amount, 0);
    const primaryOrderId = createdOrders[0].id;

    initiatePayment({
      orderId: primaryOrderId,
      amount: totalPayment,
      customerName: retailerName,
      customerEmail: user.email || "",
//       onSuccess: async (paymentId, razorpayData) => {

//   try {

//     // await fetch(
//     //   "https://pvizonaztendghzpkij.supabase.co/functions/v1/razorpay/verify-payment",
//     //   {
//     //     method: "POST",
//     //     headers: {
//     //       "Content-Type": "application/json"
//     //     },
//     //     body: JSON.stringify({
//     //       razorpay_order_id: razorpayData.razorpay_order_id,
//     //       razorpay_payment_id: razorpayData.razorpay_payment_id,
//     //       razorpay_signature: razorpayData.razorpay_signature,
//     //       farmlink_order_id: primaryOrderId
//     //     })
//     //   }
//     // );

//     toast.success("Payment successful! Order confirmed.");

//     sendPaymentSuccessEmail(
//       user.email || "",
//       retailerName,
//       primaryOrderId,
//       String(totalPayment),
//       paymentId
//     );

//   } catch (err) {

//     console.error(err);
//     toast.error("Payment verification failed");

//   }

//   setCart(new Map());
//   setPlacing(false);
// },

onSuccess: async (paymentId) => {

  toast.success("Payment successful! Order confirmed.");

  const farmerId = Array.from(cart.values())[0].product.farmer_id;


  for (const item of cart.values()) {
  await createNotification(
    item.product.farmer_id,
    "New Order Received",
    `You received a new order #${primaryOrderId}`
  );
}

  sendPaymentSuccessEmail(
    user.email || "",
    retailerName,
    primaryOrderId,
    String(totalPayment),
    paymentId
  );

  setCart(new Map());
  setPlacing(false);
},
      onFailure: (error) => {
        toast.info("Order placed but payment pending. You can pay later.");
        setCart(new Map());
        setPlacing(false);
      },
    });
  };

  const cartTotal = Array.from(cart.values()).reduce((sum, { product, qty }) => sum + product.price_per_unit * qty, 0);
  
// ✅ DEBUG
console.log("ROLE VALUE:", role);
console.log("USER:", user);
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-8">
        <div className="mb-8">
          <h1 className="mb-2 font-display text-3xl font-bold">Marketplace</h1>
          <p className="text-muted-foreground">Browse fresh produce directly from local farmers</p>
        </div>

{/* Delivery Location Bar */}

        {/* Filters */}
        <div className="mb-8 flex flex-wrap gap-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-10" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="vegetables">🥬 Vegetables</SelectItem>
              <SelectItem value="fruits">🍎 Fruits</SelectItem>
              <SelectItem value="grains">🌾 Grains</SelectItem>
              <SelectItem value="dairy">🥛 Dairy</SelectItem>
              <SelectItem value="herbs">🌿 Herbs</SelectItem>
              <SelectItem value="other">📦 Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Product grid */}
          <div>
            {filtered.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-muted-foreground">No products found. Try adjusting your filters.</CardContent></Card>
            ) : (
              //<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div key={role} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map(product => {
                  const available = isProductAvailable(product, deliveryLocation);
                  

  const avgRating =
    product.reviews && product.reviews.length > 0
      ? (
          product.reviews.reduce((sum, r) => sum + r.rating, 0) /
          product.reviews.length
        ).toFixed(1)
      : null;
                  const distance = getProductDistance(product);
                  return (
                    <Card key={product.id} className="flex flex-col h-full overflow-hidden transition-all hover:shadow-md">
                      <CardHeader className="pb-3">

                        {product.image_url && (
    <img
      src={product.image_url}
      alt={product.name}
      className="w-full h-40 object-cover rounded-md mb-2"
    />
                        )}

  
                        <div className="flex items-center justify-between">
                          <Badge variant="secondary" className="mb-1 w-fit capitalize">{product.category}</Badge>
                          {distance !== null && (
                            <Badge variant="outline" className="mb-1 text-xs">
                              📍 {distance.toFixed(0)} km
                            </Badge>
                          )}
                        </div>
                        <CardTitle className="font-display text-lg">{product.name}</CardTitle>
                       {avgRating && (
  <p
    className="text-sm text-yellow-600 cursor-pointer hover:underline"
    onClick={() => openReviewModal(product)}
  >
    ⭐ {avgRating} ({product.reviews?.length} reviews)
  </p>
)}
                      </CardHeader>
                      {/* <CardContent className="flex flex-col h-full"> */}
                      <CardContent className="flex flex-col h-full justify-between">
                        {/* <div> */}
                        <div className="flex-grow">
                        {product.description && <p className="mb-3 text-sm text-muted-foreground line-clamp-2">{product.description}</p>}
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-lg font-bold text-primary">₹{product.price_per_unit}<span className="text-sm font-normal text-muted-foreground">/{product.unit}</span></span>
                          <span className="text-sm text-muted-foreground">{product.quantity_available} available</span>
                        </div>
                        {product.location && (
                          <p className="mb-2 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{product.location}</p>
                        )}
                        
                        
                        {/*
                        {product.reviews && product.reviews.length > 0 && (
  <div className="mt-2 border-t pt-2">
    {product.reviews.slice(0,2).map((review) => (
      <div key={review.id} className="text-xs text-muted-foreground">
        ⭐ {review.rating} — {review.comment}
      </div>
    ))}
  </div>
)}
*/}
                        {product.shelf_life_hours && product.shelf_life_hours <= 48 && (
                          <p className="mb-2 flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="h-3 w-3" />Shelf life: {product.shelf_life_hours}h</p>
                        )}
                        {distance !== null && product.shelf_life_hours && estimateDeliveryHours(distance) >= product.shelf_life_hours * 0.8 && (
                          <p className="mb-2 flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="h-3 w-3" />Delivery may exceed shelf life</p>
                        )}
                        </div>
                       {/* {role && role.toLowerCase().includes("retailer") && (
  <> */}
  {role && role.toLowerCase().includes("retailer") && (
  <div className="mt-auto">
    <Input
      type="number"
      min="1"
      max={product.quantity_available}
      value={qtyInput[product.id] || 1}
      onChange={(e) =>
        setQtyInput({
          ...qtyInput,
          [product.id]: Number(e.target.value),
        })
      }
      className="mb-2"
    />

    {available ? (
      <Button
        className="w-full gap-2"
        size="sm"
        onClick={() => addToCart(product, qtyInput[product.id] || 1)}
      >
        <ShoppingCart className="h-4 w-4" />
        Add to Cart
      </Button>
    ) : (
      <>
        <p className="text-red-500 text-xs mb-1 text-center">
          Not available for your location
        </p>
        <Button disabled className="w-full bg-gray-400">
          Not Available
        </Button>
      </>
    )}
  {/* </> */}
  </div>
)}
                        {!user && (
                          <p className="text-center text-xs text-muted-foreground">Sign in as retailer to order</p>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
</div>
          {/* Cart sidebar */}
          {role && role.toLowerCase().includes("retailer") && (
            <div className="lg:sticky lg:top-24 lg:self-start">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 font-display">
                    <ShoppingCart className="h-5 w-5" /> Cart ({cart.size})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {cart.size === 0 ? (
                    <p className="text-sm text-muted-foreground">Your cart is empty</p>
                  ) : (
                    <>
                      <div className="space-y-3 mb-4">
                        {Array.from(cart.values()).map(({ product, qty }) => {
                          const dist = getProductDistance(product);
                          return (
                            <div key={product.id} className="flex items-center justify-between text-sm">
                              <div>
                                <p className="font-medium">{product.name}</p>
                                <p className="text-muted-foreground">{qty} × ₹{product.price_per_unit}</p>
                                {dist !== null && (
                                  <p className="text-xs text-muted-foreground">📍 {dist.toFixed(0)} km away</p>
                                )}
                              </div>
                              <span className="font-semibold">₹{(product.price_per_unit * qty).toFixed(2)}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="border-t pt-3">
                        <div className="mb-4 flex justify-between font-semibold">
                          <span>Total</span>
                          <span>₹{cartTotal.toFixed(2)}</span>
                        </div>
                        <Button className="w-full gap-2" onClick={placeOrder} disabled={placing}>
                          <CreditCard className="h-4 w-4" />
                          {placing ? "Processing..." : "Pay & Place Order"}
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Location Picker Dialog */}
      <DeliveryLocationDialog
        open={showLocationPicker}
        onOpenChange={setShowLocationPicker}
        onConfirm={(loc) => {
          setDeliveryLocation(loc);
          toast.success("Delivery location set!");
        }}
        currentLocation={deliveryLocation || undefined}
      />

      {/* Shelf life / distance warning dialog */}
      <AlertDialog open={!!shelfLifeWarning} onOpenChange={(open) => { if (!open) { setShelfLifeWarning(null); setWarningProduct(null); } }}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 font-display">
              <AlertTriangle className="h-5 w-5 text-destructive" /> Delivery Warning
            </AlertDialogTitle>
            <AlertDialogDescription>
              {shelfLifeWarning?.warning}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {/* Show map if both locations available */}
          {warningProduct?.latitude && warningProduct?.longitude && deliveryLocation && (
            <DeliveryDistanceMap
              farmerLocation={{ lat: warningProduct.latitude, lng: warningProduct.longitude, label: warningProduct.location || "Farm" }}
              retailerLocation={{ lat: deliveryLocation.lat, lng: deliveryLocation.lng, label: deliveryLocation.address }}
              distanceKm={shelfLifeWarning?.distanceKm || 0}
              height="200px"
            />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (shelfLifeWarning) { doAddToCart(shelfLifeWarning.product,1); setShelfLifeWarning(null); setWarningProduct(null); } }}>
              Add Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


      {/* ✅ Review Modal */}
<AlertDialog
  open={!!selectedProductReviews}
  onOpenChange={() => setSelectedProductReviews(null)}
>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>
        Reviews - {selectedProductReviews?.name}
      </AlertDialogTitle>
    </AlertDialogHeader>

    <div className="max-h-60 overflow-y-auto space-y-2">
      {selectedProductReviews?.reviews?.map((r) => (
        <div key={r.id} className="border-b pb-2">
          ⭐ {r.rating}
          <p className="text-sm text-muted-foreground">{r.comment}</p>
        </div>
      ))}
    </div>

    <AlertDialogFooter>
      <AlertDialogCancel>Close</AlertDialogCancel>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
    </div>
  );
};

export default Marketplace;
