import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";

interface Props {
  params: { schoolCode: string };
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

export default async function AlumniLandingPage({ params }: Props) {
  const { schoolCode } = params;

  const tenant = await prisma.tenant.findFirst({
    where: { schoolCode: { equals: schoolCode, mode: "insensitive" } },
    select: { id: true, name: true, city: true, address: true },
  });

  if (!tenant) notFound();

  const [verifiedCount, recentAlumni] = await Promise.all([
    prisma.alumniProfile.count({ where: { tenantId: tenant.id, isVerified: true } }),
    prisma.alumniProfile.findMany({
      where: { tenantId: tenant.id, isVerified: true },
      orderBy: { registeredAt: "desc" },
      take: 6,
      select: {
        id: true,
        graduationYear: true,
        currentInstitution: true,
        currentCity: true,
        student: { select: { name: true } },
      },
    }),
  ]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Hero */}
      <div className="bg-gradient-to-r from-blue-700 to-indigo-700 text-white py-16 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-blue-200 text-sm font-medium uppercase tracking-widest mb-2">
            Alumni Portal
          </p>
          <h1 className="text-4xl md:text-5xl font-bold mb-3">{tenant.name}</h1>
          {tenant.city && (
            <p className="text-blue-200 text-base">{tenant.city}</p>
          )}
          <p className="text-blue-100 text-lg mt-4 max-w-2xl mx-auto">
            Connect with your school community. Share your achievements and stay
            in touch with fellow alumni.
          </p>

          {/* Stats */}
          <div className="mt-8 inline-block bg-white/10 backdrop-blur rounded-2xl px-8 py-4">
            <p className="text-3xl font-bold">{verifiedCount}</p>
            <p className="text-blue-200 text-sm">Verified Alumni</p>
          </div>

          {/* CTAs */}
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href={`/alumni/${schoolCode}/register`}
              className="px-8 py-3 bg-white text-blue-700 font-bold rounded-xl hover:bg-blue-50 transition-colors shadow-lg"
            >
              Register as Alumni
            </Link>
            <Link
              href={`/alumni/${schoolCode}/directory`}
              className="px-8 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-500 transition-colors border border-blue-400 shadow-lg"
            >
              Browse Directory
            </Link>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-12 space-y-12">
        {/* About section */}
        <section className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: "🎓",
              title: "Self-Registration",
              description:
                "Alumni can register themselves using their admission number and date of birth.",
            },
            {
              icon: "✅",
              title: "School Verified",
              description:
                "The school team reviews and verifies each profile before it appears in the directory.",
            },
            {
              icon: "🤝",
              title: "Stay Connected",
              description:
                "Share your current institution, city, and LinkedIn profile with the community.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm text-center"
            >
              <div className="text-3xl mb-3">{item.icon}</div>
              <h3 className="font-semibold text-foreground mb-2">{item.title}</h3>
              <p className="text-sm text-gray-500">{item.description}</p>
            </div>
          ))}
        </section>

        {/* Recent alumni */}
        {recentAlumni.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-foreground">Recent Alumni</h2>
              <Link
                href={`/alumni/${schoolCode}/directory`}
                className="text-sm text-blue-600 hover:text-blue-800 font-medium"
              >
                View all →
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {recentAlumni.map((a) => (
                <div
                  key={a.id}
                  className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-shadow"
                >
                  {/* Initials avatar */}
                  <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-base font-bold text-blue-700 mb-3">
                    {getInitials(a.student.name)}
                  </div>
                  <p className="font-semibold text-foreground">{a.student.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Class of {a.graduationYear}
                  </p>
                  {a.currentInstitution && (
                    <p className="text-sm text-gray-600 mt-1">{a.currentInstitution}</p>
                  )}
                  {a.currentCity && (
                    <p className="text-xs text-gray-400 mt-0.5">{a.currentCity}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Registration CTA */}
        <section className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-8 text-center text-white">
          <h2 className="text-2xl font-bold mb-2">Are you an alumnus?</h2>
          <p className="text-blue-100 mb-6">
            Join the community. It takes just two minutes to register.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href={`/alumni/${schoolCode}/register`}
              className="px-6 py-3 bg-white text-blue-700 font-bold rounded-xl hover:bg-blue-50 transition-colors"
            >
              Register
            </Link>
            <Link
              href={`/alumni/${schoolCode}/directory`}
              className="px-6 py-3 bg-blue-500 text-white font-bold rounded-xl hover:bg-blue-400 transition-colors border border-blue-400"
            >
              Sign In
            </Link>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="border-t border-gray-200 py-6 text-center text-sm text-gray-400">
        <p>{tenant.name} Alumni Portal</p>
      </footer>
    </main>
  );
}
