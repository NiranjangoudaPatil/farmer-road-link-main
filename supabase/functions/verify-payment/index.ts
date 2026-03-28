import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, farmlink_order_id } = await req.json();

  const secret = Deno.env.get("RAZORPAY_KEY_SECRET")!;

  const body = razorpay_order_id + "|" + razorpay_payment_id;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(body)
  );

  const expectedSignature = Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (expectedSignature !== razorpay_signature) {
    return new Response(
      JSON.stringify({ error: "Payment verification failed" }),
      { status: 400, headers: corsHeaders }
    );
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  await supabase
    .from("orders")
    .update({
      status: "confirmed",
      razorpay_payment_id: razorpay_payment_id
    })
    .eq("id", farmlink_order_id);

  return new Response(
    JSON.stringify({ success: true }),
    { headers: corsHeaders }
  );
});