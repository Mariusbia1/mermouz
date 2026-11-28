import React from "react";
import { Link } from "react-router-dom";
import { Mail, Scale } from "lucide-react";
import { motion } from "framer-motion";
import { pageMotion } from "../config/motion";
import { useSiteContent } from "../hooks/useSiteContent";

export default function Legal() {
  const content = useSiteContent();

  return (
    <motion.main className="page inner-page privacy-page" {...pageMotion}>
      <header className="privacy-head">
        <span>MENTIONS LÉGALES</span>
        <h1>
          Informations légales
          <em> et transparence.</em>
        </h1>
        <p>
          Retrouvez ici les informations relatives à l’éditeur du site, à son
          hébergement, à la propriété intellectuelle et à l’utilisation de ce
          portfolio.
        </p>
      </header>

      <section className="privacy-intro" data-aos="fade-up">
        <Scale />
        <p>
          Ce site est le portfolio professionnel de{" "}
          <strong>{content.profile.fullName}</strong>. Il a pour objet de
          présenter ses réalisations, ses services de développement web et de
          permettre aux entreprises et particuliers de prendre contact pour
          leurs projets numériques.
        </p>
      </section>

      <section className="privacy-grid">
        <article data-aos="fade-up" data-aos-delay="0">
          <span>01</span>
          <h2>Éditeur du site</h2>
          <p>
            Le site est édité par <strong>{content.profile.fullName}</strong>,
            développeur web indépendant, basé à {content.profile.location}.
            Directeur de la publication : {content.profile.fullName}. Contact :{" "}
            {content.profile.email}.
          </p>
        </article>
        <article data-aos="fade-up" data-aos-delay="80">
          <span>02</span>
          <h2>Hébergement</h2>
          <p>
            Le site est hébergé par <strong>Vercel Inc.</strong>, 440 N Barranca
            Ave #4133, Covina, CA 91723, États-Unis (vercel.com). La base de
            données et le stockage des médias sont assurés par{" "}
            <strong>Supabase</strong>.
          </p>
        </article>
        <article data-aos="fade-up" data-aos-delay="160">
          <span>03</span>
          <h2>Propriété intellectuelle</h2>
          <p>
            L’ensemble des contenus présents sur ce site (textes, code source,
            design, visuels, captures de projets et éléments graphiques) est la
            propriété exclusive de {content.profile.fullName}, sauf mention
            contraire. Toute reproduction ou utilisation sans autorisation
            écrite préalable est interdite.
          </p>
        </article>
        <article data-aos="fade-up" data-aos-delay="0">
          <span>04</span>
          <h2>Responsabilité</h2>
          <p>
            Les informations publiées sur ce portfolio sont régulièrement mises
            à jour avec soin. Toutefois, l’éditeur ne saurait être tenu
            responsable d’éventuelles interruptions techniques, inexactitudes ou
            contenus accessibles via des liens externes.
          </p>
        </article>
        <article data-aos="fade-up" data-aos-delay="80">
          <span>05</span>
          <h2>Données personnelles</h2>
          <p>
            Les informations transmises via les formulaires de contact et de
            devis sont traitées de manière confidentielle. Pour en savoir plus
            sur la collecte et vos droits, consultez la{" "}
            <Link to="/confidentialite" style={{ color: "var(--blue)" }}>
              politique de confidentialité
            </Link>
            .
          </p>
        </article>
        <article data-aos="fade-up" data-aos-delay="160">
          <span>06</span>
          <h2>Droit applicable</h2>
          <p>
            Les présentes mentions légales sont régies par le droit en vigueur
            en République du Bénin. En cas de différend lié à l’utilisation du
            site, une solution amiable sera privilégiée avant toute action
            judiciaire.
          </p>
        </article>
      </section>

      <section className="privacy-contact" data-aos="zoom-in">
        <div>
          <span>UNE QUESTION LÉGALE OU UN SIGNALEMENT ?</span>
          <h2>Contactez-moi directement.</h2>
        </div>
        <a href={`mailto:${content.profile.email}`}>
          <Mail /> {content.profile.email}
        </a>
      </section>
    </motion.main>
  );
}
