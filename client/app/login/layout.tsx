import EnglishAuthProvider from "@/lib/EnglishAuthProvider";

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <EnglishAuthProvider>{children}</EnglishAuthProvider>;
}
