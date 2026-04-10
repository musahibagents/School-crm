import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { User, Phone, Mail, Users, KeyRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface Props {
  params: Promise<{ schoolCode: string }>;
}

export default async function ParentProfilePage({ params }: Props) {
  const { schoolCode } = await params;
  const session = await requireRole(["PARENT"]);
  const userId = session.user.id!;

  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      guardianStudents: {
        where: { student: { isActive: true } },
        include: {
          student: {
            include: {
              class: true,
              section: true,
            },
          },
        },
        orderBy: { isPrimary: "desc" },
      },
    },
  });

  if (!guardianProfile) {
    return (
      <div className="max-w-7xl mx-auto space-y-6 py-6 px-4 lg:px-0">
        <h1 className="text-2xl font-bold font-display text-foreground">My Profile</h1>
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-6 text-center">
            <p className="text-sm text-amber-700">
              Guardian profile not found. Please contact the school administration.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const children = guardianProfile.guardianStudents;

  return (
    <div className="max-w-7xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">My Profile</h1>
        <Button variant="outline" asChild>
          <Link href={`/schools/${schoolCode}/change-password`}>
            <KeyRound className="w-4 h-4 mr-2" />
            Change Password
          </Link>
        </Button>
      </div>

      {/* Guardian Details */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Guardian Information
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Full Name</p>
            <p className="text-base font-medium text-foreground">
              {guardianProfile.user.name ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Relationship</p>
            <p className="text-base font-medium text-foreground">
              {children[0]?.relationship ?? "—"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm text-muted-foreground">Phone</p>
              <p className="text-base font-medium text-foreground">
                {guardianProfile.user.phone ?? "—"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="text-base font-medium text-foreground">
                {guardianProfile.user.email ?? "—"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Linked Children */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Linked Children
          </CardTitle>
        </CardHeader>
        <CardContent>
          {children.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No children linked to your account.
            </p>
          ) : (
            <div className="space-y-3">
              {children.map((gs) => (
                <div
                  key={gs.student.id}
                  className="flex items-center justify-between p-4 rounded-lg border border-border"
                >
                  <div>
                    <p className="font-medium text-foreground">{gs.student.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {gs.student.class?.name ?? "—"}
                      {gs.student.section?.name ? ` — Section ${gs.student.section.name}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Adm. No: {gs.student.admissionNumber}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {gs.isPrimary && (
                      <Badge variant="secondary">Primary</Badge>
                    )}
                    <Badge
                      className={
                        gs.student.isActive
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
                      }
                    >
                      {gs.student.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
