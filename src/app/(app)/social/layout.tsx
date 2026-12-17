import { SocialProvider } from "@/components/social/SocialProvider";

export default function SocialLayout({ children }: { children: React.ReactNode }) {
  return <SocialProvider>{children}</SocialProvider>;
}
