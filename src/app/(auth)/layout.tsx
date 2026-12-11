import { Logo } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr]">
      <div className="aurora" /><div className="hexgrid" />
      <section className="hidden lg:flex flex-col justify-between p-12 relative">
        <Logo size={40} />
        <div className="max-w-xl">
          <p className="font-display text-6xl font-bold leading-[1.02]">Your journey begins before Day One.</p>
          <p className="mt-6 text-lg text-muted max-w-md">Play, learn and meet your future colleagues while you wait to join Hexaware. Every quest you take here is optional — and every one of them is more fun with your batch.</p>
        </div>
        <p className="text-sm text-muted">For selected Hexaware Segue candidates. Accounts are created by the Segue engagement team.</p>
      </section>
      <main className="flex items-center justify-center p-5 md:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8"><Logo size={36} id="lg-auth-m" /></div>
          {children}
        </div>
      </main>
    </div>
  );
}
