import EnglishAuthProvider from "@/lib/EnglishAuthProvider";

export default function SignupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <EnglishAuthProvider>{children}</EnglishAuthProvider>;
}
