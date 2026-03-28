import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import LocationPickerMap from "./LocationPickerMap";
import { MapPin } from "lucide-react";

interface DeliveryLocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (location: { lat: number; lng: number; address: string }) => void;
  currentLocation?: { lat: number; lng: number; address?: string };
}

const DeliveryLocationDialog = ({
  open,
  onOpenChange,
  onConfirm,
  currentLocation,
}: DeliveryLocationDialogProps) => {
  const [selected, setSelected] = useState<{ lat: number; lng: number; address: string } | null>(
    currentLocation ? { ...currentLocation, address: currentLocation.address || "" } : null
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <MapPin className="h-5 w-5 text-primary" /> Set Delivery Location
          </DialogTitle>
          <DialogDescription>
            Click on the map or search to set your delivery address. This is used to calculate delivery distance and product freshness feasibility.
          </DialogDescription>
        </DialogHeader>
        <LocationPickerMap
          value={selected || undefined}
          onChange={setSelected}
          height="300px"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!selected}
            onClick={() => {
              if (selected) {
                onConfirm(selected);
                onOpenChange(false);
              }
            }}
          >
            Confirm Location
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeliveryLocationDialog;
