import { serve } from "https://deno.land/std/http/server.ts";
import { Resend } from "https://esm.sh/resend";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  //"Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
   // "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {

//   if (req.method !== "OPTIONS") {
//   // Allow requests even if Authorization header is missing
//   const authHeader = req.headers.get("authorization");
//   if (!authHeader) {
//     console.warn("No auth header provided, continuing anyway");
//   }
// }

if (req.method === "OPTIONS") {
  return new Response(null, {
    status: 200,
    headers: corsHeaders,
  });
}

  try {

    const { email, subject, message } = await req.json();

    const response = await resend.emails.send({
      from: "FarmLink <onboarding@resend.dev>",
      to: email,
      subject: subject,
      html: `<p>${message}</p>`
    });

    return new Response(
      JSON.stringify(response),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );

  } catch (error) {

    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );

  }

});