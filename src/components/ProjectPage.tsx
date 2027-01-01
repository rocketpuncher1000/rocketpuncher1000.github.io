import { useLoaderData, useParams } from "react-router-dom";
import { getProjectBySlug, getProjectPosition } from "../lib/content";
import ReadingPage, { ReadingNotFound } from "./ReadingPage";

const back = { to: "/#projects", title: "Back to projects" };

function projectLink(slug: string | null) {
  const project = getProjectBySlug(slug ?? undefined);
  return project ? { to: `/projects/${project.slug}`, title: project.title } : undefined;
}

export default function ProjectPage() {
  const { slug } = useParams<{ slug: string }>();
  const body = useLoaderData<string | null>();
  const project = getProjectBySlug(slug);
  if (!project) return <ReadingNotFound title="Project not found" back={back} />;

  const { previousSlug, nextSlug } = getProjectPosition(slug);
  const details = [
    { label: "Status", value: project.status },
    { label: "Tools", value: project.tools.join(", ") },
    { label: "Workflow", value: project.workflow.join(", ") },
    ...project.details,
  ].filter(({ label, value }) => label && value);

  return (
    <ReadingPage
      title={project.title}
      description={project.description}
      path={`/projects/${project.slug}`}
      back={back}
      byline={<>Christine Mosqueda{project.role && ` · ${project.role}`}</>}
      body={body}
      coverImage={project.coverImage}
      previous={projectLink(previousSlug)}
      next={projectLink(nextSlug)}
    >
      {!!details.length && (
        <details className="editorial-project-details">
          <summary>Project details</summary>
          <dl>
            {details.map(({ label, value }, index) => (
              <div key={`${label}-${index}`}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        </details>
      )}
    </ReadingPage>
  );
}
