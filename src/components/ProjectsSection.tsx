import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { getAllProjects } from "../lib/content";
import { toolCaseStudySlugs } from "../data/tools";

export default function ProjectsSection() {
  // Case studies that belong to a released tool live under Tools instead.
  const [featured, ...projects] = getAllProjects().filter((project) => !toolCaseStudySlugs.has(project.slug));
  if (!featured) return null;

  return (
    <section className="editorial-section" id="projects" tabIndex={-1} aria-labelledby="projects-heading">
      <h2 id="projects-heading">Selected work</h2>
      <article className="editorial-feature">
        <p className="editorial-meta">{featured.role || featured.category}</p>
        <h3><Link to={`/projects/${featured.slug}`}>{featured.title}<ArrowUpRight aria-hidden="true" /></Link></h3>
        <p>{featured.description}</p>
      </article>

      <ul className="editorial-list">
        {projects.map((project) => (
          <li key={project.slug}>
            <h3><Link to={`/projects/${project.slug}`}>{project.title}<ArrowUpRight aria-hidden="true" /></Link></h3>
            <p>{project.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
