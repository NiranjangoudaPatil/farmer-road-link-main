import { supabase } from "@/integrations/supabase/client";

export const createNotification = async (
  userId: string,
  title: string,
  message: string
) => {
  const { error } = await supabase.from("notifications").insert([
    {
      user_id: userId,
      title,
      message,
      is_read: false
    }
  ]);

  if (error) {
    console.error("Notification error:", error);
  }
};

export const sendEmailNotification = async (
  to: string,
  subject: string,
  _type: 'registration' | 'order_placed' | 'order_update' | 'order_tracking' | 'payment_success',
  data: Record<string, string>
) => {
  try {

    // get logged-in user session
    //const { data: { session } } = await supabase.auth.getSession();

    const { data: result, error } = await supabase.functions.invoke("send-email", {
  body: {
    email: to,
    subject,
    message: `<pre>${JSON.stringify(data, null, 2)}</pre>`
  }
});

    if (error) {
      console.error("Email notification error:", error);
      return null;
    }

    return result;

  } catch (err) {
    console.error("Failed to send email:", err);
  }
};


export const sendRegistrationEmail = async (email: string, name: string, role: string) => {
  return sendEmailNotification(
    email,
    `Welcome to FarmLink, ${name}!`,
    'registration',
    { name, role, app_url: window.location.origin }
  );
};

export const sendOrderPlacedEmail = async (
  email: string,
  name: string,
  orderId: string,
  amount: string,
  isFarmer: boolean
) => {
  return sendEmailNotification(
    email,
    isFarmer ? `New Order Received - #${orderId.slice(0, 8)}` : `Order Confirmed - #${orderId.slice(0, 8)}`,
    'order_placed',
    { name, order_id: orderId.slice(0, 8), amount, status: 'Pending', is_farmer: String(isFarmer) }
  );
};

export const sendOrderUpdateEmail = async (
  email: string,
  name: string,
  orderId: string,
  newStatus: string
) => {
  return sendEmailNotification(
    email,
    `Order #${orderId.slice(0, 8)} - ${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}`,
    'order_update',
    { name, order_id: orderId.slice(0, 8), new_status: newStatus }
  );
};

export const sendTrackingEmail = async (
  email: string,
  name: string,
  orderId: string,
  currentStatus: string
) => {
  return sendEmailNotification(
    email,
    `Tracking Update for Order #${orderId.slice(0, 8)}`,
    'order_tracking',
    { name, order_id: orderId.slice(0, 8), current_status: currentStatus }
  );
};

export const sendPaymentSuccessEmail = async (
  email: string,
  name: string,
  orderId: string,
  amount: string,
  paymentId: string
) => {
  return sendEmailNotification(
    email,
    `Payment Successful - Order #${orderId.slice(0, 8)}`,
    'payment_success',
    { name, order_id: orderId.slice(0, 8), amount, payment_id: paymentId }
  );
};
