import { AuthScreen } from "@/components/auth";
import { PreviewNotice } from "@/components/preview-notice";
import { classroomConfigured } from "@/lib/environment";
export const dynamic = "force-dynamic";
export default function Page() {
  return classroomConfigured() ? <AuthScreen confirm /> : <PreviewNotice />;
}
