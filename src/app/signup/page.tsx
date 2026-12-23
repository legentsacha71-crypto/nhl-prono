import AuthFrame from "@/components/auth/AuthFrame";
import SignupForm from "@/components/auth/SignupForm";
import SocialLoginButtons from "@/components/SocialLoginButtons";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; invitation?: string }>;
}) {
  const { error, invitation } = await searchParams;

  return (
    <AuthFrame>
      <SignupForm initial={{ error }}>
        <h1 className="font-poster text-balance text-center text-[25px] leading-[31px]">
          {invitation ? "Un pote t’invite dans sa ligue" : "Crée ton compte"}
        </h1>
        <p className="mb-5 mt-2 text-center text-[17px] leading-[23px] text-soft">
          {invitation ? "Crée ton compte et tu la rejoins tout de suite." : "C’est gratuit, sans argent en jeu."}
        </p>
        <SocialLoginButtons />
      </SignupForm>
    </AuthFrame>
  );
}
