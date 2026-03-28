import { Bell } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/hooks/useNotifications";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const NotificationBell = () => {
  const { user } = useAuth();
  const { notifications, reload } = useNotifications(user?.id || "");
  const [open, setOpen] = useState(false);

  const handleToggle = async () => {
  if (open && notifications.length > 0) {
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user?.id)
      .eq("is_read", false);

    reload();
  }

  setOpen(!open);
};

  return (
    <div className="relative">
      <button
        onClick={handleToggle}
        className="relative p-2"
      >
        <Bell className="h-5 w-5" />

        {notifications.length > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full px-1">
            {notifications.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 bg-white border rounded-lg shadow-lg z-50">
          <div className="p-3 font-semibold border-b">
            Notifications
          </div>

          {notifications.length === 0 ? (
            <p className="p-3 text-sm text-gray-500">
              No notifications
            </p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-3 border-b text-sm">
                <p className="font-medium">{n.title}</p>
                <p className="text-gray-500">{n.message}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;