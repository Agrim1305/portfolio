import { Mail } from "lucide-react";
import { CopyEmail } from "@/components/frame/copy-email";
import { Page } from "@/components/frame/page";
import { GITHUB_URL, GithubIcon, LINKEDIN_URL, LinkedinIcon } from "@/components/social-links";

const EMAIL = "agrimsh22@gmail.com";

export function Contact() {
  return (
    <Page id="contact" title="I'm looking for a team to build with.">
      <p>An early-career software role, or a freelance project. I read every email.</p>
      <div className="contact-row">
        <div className="contact-email">
          <a href={`mailto:${EMAIL}`}>
            <Mail aria-hidden />
            {EMAIL}
          </a>
          <CopyEmail email={EMAIL} />
        </div>
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
          <GithubIcon />
        </a>
        <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
          <LinkedinIcon />
        </a>
      </div>
      <footer>
        <span>© 2026 Agrim Sharma</span>
        <span>Adelaide, with full working rights in Australia</span>
      </footer>
    </Page>
  );
}
