import Link from "next/link";
import AuthFrame from "@/components/auth/AuthFrame";
import LoginForm from "@/components/auth/LoginForm";
import SocialLoginButtons from "@/components/SocialLoginButtons";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;

  return (
    <AuthFrame>
      <h1 className="font-poster mb-5 text-center text-[25px] leading-[31px]">
        Trouve le score,
        <br />
        bats tes potes
      </h1>
      {message && (
        <p role="status" className="mb-4 text-center text-[17px] leading-[23px] text-soft">
          {message}
        </p>
      )}
      <SocialLoginButtons />
      <LoginForm initial={{ error }} />
      <Link href="/signup" className="btn-soft tap mt-3 w-full">
        Créer un compte
      </Link>
    </AuthFrame>
  );
}
