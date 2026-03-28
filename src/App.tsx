import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import FarmerDashboard from "./pages/FarmerDashboard";
import Marketplace from "./pages/Marketplace";
import RetailerOrders from "./pages/RetailerOrders";
import AdminDashboard from "./pages/AdminDashboard";
import NotFound from "./pages/NotFound";
import IncomingOrders from "@/pages/IncomingOrders";



// Remove this once the session logic is fixed
// if (process.env.NODE_ENV === 'development') {
//   localStorage.clear();
// }

const queryClient = new QueryClient();

const App = () => {

  useEffect(() => {
  const { data: authListener } = supabase.auth.onAuthStateChange(
    (event, session) => {
      if (session) {
        console.log("User logged in:", session.user);
      }
    }
  );

  return () => {
    authListener.subscription.unsubscribe();
  };
}, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/farmer/dashboard" element={<FarmerDashboard />} />
              <Route
  path="/farmer/incoming-orders"
  element={<IncomingOrders />}
/>
              <Route path="/marketplace" element={<Marketplace />} />
              <Route path="/retailer/orders" element={<RetailerOrders />} />
              <Route path="/admin" element={<AdminDashboard />} />
              
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;