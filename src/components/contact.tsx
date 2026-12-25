import { Mail } from "lucide-react";
import { CopyEmail } from "@/components/frame/copy-email";
import { Page } from "@/components/frame/page";
import { SocialLinks } from "@/components/social-links";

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
        <SocialLinks />
      </div>
      <footer>
        <span>© 2026 Agrim Sharma</span>
        <span>Adelaide, with full working rights in Australia</span>
      </footer>
    </Page>
  );
}
