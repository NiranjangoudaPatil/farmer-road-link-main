import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Leaf, TrendingUp, Shield, Users } from "lucide-react";
import heroImage from "@/assets/hero-farm.jpg";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const LandingPage = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const checkUserSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        // User is logged in, redirect to appropriate dashboard
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: roleData } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
          if (roleData?.role === "admin") navigate("/admin");
          else if (roleData?.role === "farmer") navigate("/farmer/dashboard");
          else navigate("/marketplace");
        }
      }
    };

    checkUserSession();
  }, [navigate]);

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroImage} alt="Fresh farm produce" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-foreground/80 via-foreground/60 to-foreground/30" />
        </div>
        <div className="container relative z-10 flex min-h-[85vh] flex-col justify-center py-20">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="max-w-2xl"
          >
            <span className="mb-4 inline-block rounded-full border border-primary-foreground/30 bg-primary/20 px-4 py-1.5 text-sm font-medium text-primary-foreground backdrop-blur-sm">
              🌾 Farm-to-Retail, Direct & Fair
            </span>
            <h1 className="mb-6 text-5xl font-bold leading-tight text-primary-foreground md:text-6xl lg:text-7xl">
              Fresh From the <span className="text-secondary">Farm</span> to Your Store
            </h1>
            <p className="mb-8 max-w-lg text-lg text-primary-foreground/80">
              Connect directly with local farmers. Eliminate middlemen, get fresher produce at better prices, and support sustainable agriculture.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link to="/auth?role=farmer">
                <Button size="lg" className="gap-2 text-base">
                  Join as Farmer <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/auth?role=retailer">
                <Button size="lg" variant="outline" className="gap-2 border-primary-foreground/30 text-base text-primary-foreground hover:bg-primary-foreground/10">
                  Join as Retailer <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-16 text-center"
          >
            <h2 className="mb-4 text-4xl font-bold">Why Choose FarmLink?</h2>
            <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
              Our platform bridges the gap between farmers and retailers, creating a transparent and efficient agricultural marketplace.
            </p>
          </motion.div>

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Leaf, title: "Farm Fresh", desc: "Get produce directly from verified local farmers with guaranteed freshness." },
              { icon: TrendingUp, title: "Better Prices", desc: "Eliminate middlemen costs. Farmers earn more, retailers pay less." },
              { icon: Shield, title: "Secure Payments", desc: "Safe and transparent transactions with order tracking." },
              { icon: Users, title: "Direct Connection", desc: "Communicate directly with farmers for custom orders and bulk deals." },
            ].map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="group rounded-2xl border bg-card p-8 transition-all hover:shadow-lg hover:shadow-primary/5"
              >
                <div className="mb-4 inline-flex rounded-xl bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="mb-2 text-xl font-semibold font-display">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t bg-primary/5 py-20">
        <div className="container text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="mb-4 text-4xl font-bold">Ready to Get Started?</h2>
            <p className="mx-auto mb-8 max-w-xl text-lg text-muted-foreground">
              Join thousands of farmers and retailers already trading on FarmLink.
            </p>
            <Link to="/auth">
              <Button size="lg" className="gap-2 text-base">
                Create Free Account <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12">
        <div className="container text-center text-sm text-muted-foreground">
          <p>© 2026 FarmLink. Connecting Farms to Retail.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
