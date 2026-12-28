import { ProjectDetailClient } from "./ProjectDetailClient";

export function generateStaticParams() {
  return [{ id: "default" }];
}

export default function ProjectDetailPage() {
  return <ProjectDetailClient />;
}
