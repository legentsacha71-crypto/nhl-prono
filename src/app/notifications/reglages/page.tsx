import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import Screen, { ScreenTitle } from "@/components/Screen";
import Settings from "@/components/notifications/Settings";
import { readNotifPrefs } from "@/lib/notifPrefs";
import { getUnreadCount } from "@/lib/unreadCount";

// Réglages des notifications (menu, ou roue dentée de la page Notifications).
// getUser() plutôt que les infos du jeton de connexion : elles peuvent dater
// d'avant le dernier changement de réglage.
export default async function NotificationSettingsPage() {
  void getUnreadCount();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <Screen>
      <ScreenTitle back={{ href: "/notifications", label: "Retour aux notifications" }}>Réglages</ScreenTitle>
      <p className="mx-4 mb-4 text-[17px] leading-[23px] text-soft">Choisis ce que tu reçois sur ton téléphone.</p>
      <Settings userId={user.id} initialPrefs={readNotifPrefs(user.user_metadata)} />
    </Screen>
  );
}
