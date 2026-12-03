import { Workspace } from "@/components/workspace";
import { PreviewNotice } from "@/components/preview-notice";
import { classroomConfigured } from "@/lib/environment";
export const dynamic = "force-dynamic";
export default function Page() {
  return classroomConfigured() ? <Workspace /> : <PreviewNotice />;
}
