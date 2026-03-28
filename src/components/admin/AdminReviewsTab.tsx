import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Star } from "lucide-react";

const AdminReviewsTab = () => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from("reviews").select("*").order("created_at", { ascending: false });
      if (data && data.length > 0) {
        const userIds = [...new Set(data.flatMap(r => [r.reviewer_id, r.farmer_id]))];
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
        const nameMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
        setReviews(data.map(r => ({ ...r, reviewer_name: nameMap.get(r.reviewer_id) || "Unknown", farmer_name: nameMap.get(r.farmer_id) || "Unknown" })));
      }
      setLoading(false);
    };
    fetch();
  }, []);

  if (loading) return <p className="py-8 text-center text-muted-foreground">Loading...</p>;

  return (
    <Card>
      <CardHeader><CardTitle className="font-display">All Reviews ({reviews.length})</CardTitle></CardHeader>
      <CardContent>
        {reviews.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">No reviews yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reviewer</TableHead>
                <TableHead>Farmer</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Comment</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reviews.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.reviewer_name}</TableCell>
                  <TableCell>{r.farmer_name}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`h-4 w-4 ${i < r.rating ? "fill-secondary text-secondary" : "text-muted-foreground/30"}`} />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate">{r.comment || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminReviewsTab;
