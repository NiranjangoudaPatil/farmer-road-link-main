import { supabase } from "@/integrations/supabase/client";

declare global {
  interface Window {
    Razorpay: any;
  }
}

export const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

interface PaymentOptions {
  orderId: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  onSuccess: (paymentId: string, razorpayData: any) => void;
  onFailure: (error: string) => void;
}

export const initiatePayment = async (options: PaymentOptions) => {
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    options.onFailure('Failed to load payment gateway');
    return;
  }

  // Create Razorpay order via edge function
const { data: sessionData } = await supabase.auth.getSession();

if (!sessionData.session) {
  options.onFailure("User not logged in");
  return;
}

const { data, error } = await supabase.functions.invoke("create-order", {
  body: {
    amount: options.amount,
    order_id: options.orderId,
  },
  headers: {
    Authorization: `Bearer ${sessionData.session.access_token}`,
  },
});

  if (error || !data) {
    options.onFailure('Failed to create payment order');
    return;
  }

  const rzpOptions = {
    key: data.razorpay_key_id,
    amount: data.amount,
    currency: data.currency,
    name: 'FarmLink',
    description: `Order #${options.orderId.slice(0, 8)}`,
    order_id: data.razorpay_order_id,
    prefill: {
      name: options.customerName,
      email: options.customerEmail,
    },
    theme: {
      color: '#2D6A4F',
    },
handler: async (response: any) => {
  try {
    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session) {
      options.onFailure("User not authenticated");
      return;
    }

    const { data: verifyResult, error: verifyError } =
      await supabase.functions.invoke("verify-payment", {
        body: {
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
          farmlink_order_id: options.orderId,
        },
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
        },
      });

    if (verifyError || !verifyResult?.success) {
      console.error("Payment verification failed:", verifyError);
      options.onFailure("Payment verification failed");
      return;
    }

    // Payment verified successfully
    options.onSuccess(response.razorpay_payment_id, response);

  } catch (err) {
    console.error("Verification error:", err);
    options.onFailure("Payment verification failed");
  }
},
    modal: {
      ondismiss: () => {
        options.onFailure('Payment cancelled');
      },
    },
  };

  const rzp = new window.Razorpay(rzpOptions);

  // 🔴 Add failure handler here
rzp.on("payment.failed", function (response: any) {
  console.error("Payment failed:", response.error);
  options.onFailure(response.error.description);
});

  rzp.open();
};
