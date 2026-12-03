import { TeacherRoom } from "@/components/teacher-room";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <TeacherRoom id={(await params).id} />;
}
