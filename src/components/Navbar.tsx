import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Sprout, LogOut, ShoppingCart, Package, User, Shield } from "lucide-react";
import NotificationBell from "./NotificationBell";

const Navbar = () => {
  const { user, role, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <nav className="sticky top-0 z-50 border-b bg-card/80 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <Sprout className="h-7 w-7 text-primary" />
          <span className="font-display text-xl font-bold text-foreground">FarmLink</span>
        </Link>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              {role === "admin" && (
                <Link to="/admin">
                  <Button variant="ghost" size="sm">
                    <Shield className="mr-2 h-4 w-4" />
                    Admin Portal
                  </Button>
                </Link>
              )}
              {role === "farmer" && (
  <>
    <a href="#my-products">
      <Button variant="ghost" size="sm">
        <Package className="mr-2 h-4 w-4" />
        My Products
      </Button>
    </a>

    <Link to="/farmer/incoming-orders">
      <Button variant="ghost" size="sm">
        <ShoppingCart className="mr-2 h-4 w-4" />
        Incoming Orders
      </Button>
    </Link>
  </>
)}
              {role === "retailer" && (
                <>
                  <Link to="/marketplace">
                    <Button variant="ghost" size="sm">
                      <ShoppingCart className="mr-2 h-4 w-4" />
                      Marketplace
                    </Button>
                  </Link>
                  <Link to="/retailer/orders">
                    <Button variant="ghost" size="sm">
                      <Package className="mr-2 h-4 w-4" />
                      My Orders
                    </Button>
                  </Link>
                </>
              )}

              {/* 🔔 ADD NOTIFICATION BELL HERE */}
    <NotificationBell />

              <div className="flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{profile?.full_name}</span>
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground capitalize">{role}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Link to="/marketplace">
                <Button variant="ghost" size="sm">Browse Products</Button>
              </Link>
              <Link to="/auth">
                <Button size="sm">Get Started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
