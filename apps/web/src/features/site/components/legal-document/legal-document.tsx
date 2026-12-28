import type { LegalPageContent } from "@core/copy/legal.copy";

type LegalDocumentProps = {
  content: LegalPageContent;
};

/** Renders a structured public legal page such as Privacy Policy or Terms of Use. */
export function LegalDocument({ content }: LegalDocumentProps) {
  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl px-4 py-12">
      <article className="flex flex-col gap-8">
        <header className="flex flex-col gap-3 border-b border-border pb-6">
          <div aria-hidden="true" className="h-1 w-10 bg-crimson" />
          <h1 className="font-display text-3xl text-primary md:text-4xl">{content.heading}</h1>
          <p className="text-sm text-muted-foreground">{content.updatedLabel}</p>
          <p className="text-base leading-relaxed text-foreground">{content.intro}</p>
        </header>
        {content.sections.map((section) => (
          <section key={section.id} aria-labelledby={section.id} className="flex flex-col gap-3">
            <h2 id={section.id} className="text-xl font-semibold text-primary">
              {section.heading}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="leading-relaxed text-foreground">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
