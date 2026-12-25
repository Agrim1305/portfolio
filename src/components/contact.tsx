import Image from "next/image";
import { Mail } from "lucide-react";
import { CopyEmail } from "@/components/frame/copy-email";
import { Page } from "@/components/frame/page";
import { SocialLinks } from "@/components/social-links";

const EMAIL = "agrimsh22@gmail.com";

export function Contact() {
  return (
    <Page id="contact" title="I'm looking for a team to build with.">
      <Image src="/images/scenes/wave.svg" alt="" width={84} height={84} unoptimized className="contact-wave" />
      <p>An early-career software role, or a freelance project. I read every email.</p>
      <div className="contact-row" data-visual>
        <div className="contact-email">
          <a href={`mailto:${EMAIL}`}>
            <Mail aria-hidden />
            {EMAIL}
          </a>
          <CopyEmail email={EMAIL} />
        </div>
        <SocialLinks />
      </div>
      <dl className="work-rights">
        <dt>Work rights</dt>
        <dd>
          Full working rights in Australia. Eligible for the subclass 485 Temporary Graduate visa, so no sponsorship is
          needed.
        </dd>
      </dl>
      <footer>
        <span>© 2026 Agrim Sharma</span>
        <span>Adelaide, South Australia</span>
      </footer>
    </Page>
  );
}
