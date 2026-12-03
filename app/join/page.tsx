import { Student } from "@/components/student";
import { PreviewNotice } from "@/components/preview-notice";
import { classroomConfigured } from "@/lib/environment";
export const dynamic = "force-dynamic";
export default function Page() {
  return classroomConfigured() ? <Student /> : <PreviewNotice student />;
}
