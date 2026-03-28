import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { CheckCircle, XCircle } from "lucide-react";

interface UserWithRole {
  user_id: string;
  full_name: string;
  location: string | null;
  phone: string | null;
  license_number: string | null;
  is_verified: boolean;
  role: string;
}

const AdminUsersTab = () => {
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    const { data: roles } = await supabase.from("user_roles").select("user_id, role");
    if (!roles) { setLoading(false); return; }

    const userIds = roles.map(r => r.user_id);
    if (userIds.length === 0) { setLoading(false); return; }

    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, full_name, location, phone, license_number, is_verified")
      .in("user_id", userIds);

    if (profiles) {
      const merged = profiles.map(p => {
        const role = roles.find(r => r.user_id === p.user_id);
        return { ...p, role: role?.role || "unknown" };
      });
      setUsers(merged as UserWithRole[]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleVerify = async (userId: string, verify: boolean) => {
    const { error } = await supabase.from("profiles").update({ is_verified: verify }).eq("user_id", userId);
    if (error) toast.error(error.message);
    else { toast.success(verify ? "User verified!" : "Verification revoked"); fetchUsers(); }
  };

  if (loading) return <p className="py-8 text-center text-muted-foreground">Loading...</p>;

  const farmers = users.filter(u => u.role === "farmer");
  const retailers = users.filter(u => u.role === "retailer");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="font-display">Farmers ({farmers.length})</CardTitle></CardHeader>
        <CardContent>
          {farmers.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">No farmers registered.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>License</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {farmers.map(f => (
                  <TableRow key={f.user_id}>
                    <TableCell className="font-medium">{f.full_name}</TableCell>
                    <TableCell>{f.location || "—"}</TableCell>
                    <TableCell>{f.phone || "—"}</TableCell>
                    <TableCell>{f.license_number ? <code className="rounded bg-muted px-2 py-1 text-sm">{f.license_number}</code> : <span className="text-muted-foreground italic">N/A</span>}</TableCell>
                    <TableCell>
                      {f.is_verified ? (
                        <Badge className="bg-primary/10 text-primary border-primary/20"><CheckCircle className="mr-1 h-3 w-3" />Verified</Badge>
                      ) : (
                        <Badge variant="destructive" className="bg-destructive/10 text-destructive border-destructive/20"><XCircle className="mr-1 h-3 w-3" />Unverified</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {f.is_verified ? (
                        <Button size="sm" variant="outline" onClick={() => handleVerify(f.user_id, false)}>Revoke</Button>
                      ) : (
                        <Button size="sm" onClick={() => handleVerify(f.user_id, true)} disabled={!f.license_number}><CheckCircle className="mr-1 h-4 w-4" />Verify</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="font-display">Retailers ({retailers.length})</CardTitle></CardHeader>
        <CardContent>
          {retailers.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">No retailers registered.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {retailers.map(r => (
                  <TableRow key={r.user_id}>
                    <TableCell className="font-medium">{r.full_name}</TableCell>
                    <TableCell>{r.location || "—"}</TableCell>
                    <TableCell>{r.phone || "—"}</TableCell>
                    <TableCell>
                      {r.is_verified ? (
                        <Badge className="bg-primary/10 text-primary border-primary/20"><CheckCircle className="mr-1 h-3 w-3" />Active</Badge>
                      ) : (
                        <Badge variant="secondary">Pending</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.is_verified ? (
                        <Button size="sm" variant="outline" onClick={() => handleVerify(r.user_id, false)}>Deactivate</Button>
                      ) : (
                        <Button size="sm" onClick={() => handleVerify(r.user_id, true)}>Activate</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminUsersTab;
