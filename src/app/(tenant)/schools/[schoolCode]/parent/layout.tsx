import { requireSession } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ParentNav } from "@/components/layout/parent-nav";

interface ParentLayoutProps {
  children: React.ReactNode;
  params: Promise<{ schoolCode: string }>;
}

export default async function ParentLayout({ children, params }: ParentLayoutProps) {
  const { schoolCode } = await params;
  const session = await requireSession();
  const { role, name, uniqueId } = session.user;

  // Only parents access this layout
  if (role !== "PARENT") {
    redirect(`/schools/${schoolCode}/dashboard`);
  }

  // Fetch school name for nav branding
  let schoolName = schoolCode;
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { slug: schoolCode },
      select: { name: true },
    });
    if (tenant?.name) {
      schoolName = tenant.name;
    }
  } catch {
    // Fall back gracefully
  }

  const userName = name ?? uniqueId ?? "Parent";

  return (
    <div className="min-h-screen bg-background relative overflow-hidden flex flex-col">
      {/* Dynamic background lighting for the parent app layout */}
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-green-500/10 rounded-full mix-blend-multiply filter blur-[100px] opacity-40 animate-blob pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-primary/10 rounded-full mix-blend-multiply filter blur-[150px] opacity-50 animate-blob animation-delay-2000 pointer-events-none" />
      
      <div className="relative z-10 flex flex-col flex-1">
        <ParentNav
          schoolCode={schoolCode}
          schoolName={schoolName}
          userName={userName}
        />
        <main className="flex-1 px-4 lg:px-8 pb-8 pt-4 custom-scrollbar overflow-y-auto max-h-[calc(100vh-5rem)]">
          {children}
        </main>
      </div>
    </div>
  );
}
