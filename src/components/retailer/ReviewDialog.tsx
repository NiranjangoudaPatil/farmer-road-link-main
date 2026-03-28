import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Star, MessageSquare } from "lucide-react";

interface ReviewDialogProps {
  orderId: string;
  farmerId: string;
  productId: string;
  existingReview?: boolean;
}

const ReviewDialog = ({ orderId, farmerId, productId, existingReview }: ReviewDialogProps) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user || rating === 0) { toast.error("Please select a rating"); return; }
    setSubmitting(true);

    const { error } = await supabase.from("reviews").insert({
  order_id: orderId,
  product_id: productId,   // ⭐ THIS IS THE IMPORTANT FIX
  reviewer_id: user.id,
  farmer_id: farmerId,
  rating: rating,
  comment: comment
});

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Review submitted!");
      setOpen(false);
      setRating(0);
      setComment("");
    }
    setSubmitting(false);
  };

  if (existingReview) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-1">
          <MessageSquare className="h-4 w-4" /> Review
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display">Leave a Review</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium">Rating</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map(i => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setRating(i)}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(0)}
                  className="transition-transform hover:scale-110"
                >
                  <Star className={`h-8 w-8 ${i <= (hover || rating) ? "fill-secondary text-secondary" : "text-muted-foreground/30"}`} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Comment (optional)</p>
            <Textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Share your experience..." />
          </div>
          <Button onClick={handleSubmit} disabled={submitting || rating === 0} className="w-full">
            {submitting ? "Submitting..." : "Submit Review"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ReviewDialog;
